import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { Chess, type Square, type PieceSymbol } from 'chess.js';
import { RotateCcw } from 'lucide-react';
import { ChessPiece } from './ChessPieces';
import { getBoardTheme } from '../themes';
import type { BoardArrow } from './ChessBoard';
import type { BoardThemeId, PieceColor, PieceType } from '../types';

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
const RANKS = ['8', '7', '6', '5', '4', '3', '2', '1'];

const SQUARE_SIZE = 1.0;
const BOARD_SPAN = SQUARE_SIZE * 8;
const BOARD_TOP_Y = 0.22;

interface ChessBoard3DProps {
  fen: string;
  orientation: PieceColor;
  themeId: BoardThemeId;
  showCoordinates?: boolean;
  showLegalMoves?: boolean;
  interactive?: boolean;
  allowedColor?: PieceColor | 'both' | null;
  lastMove?: { from: string; to: string } | null;
  arrows?: BoardArrow[];
  onMove?: (from: string, to: string, promotion?: PieceType) => boolean | void;
  onIllegalMove?: (from: string, to: string, color: PieceColor) => void;
  promotionTitle?: string;
  onFallbackTo2D?: () => void;
  className?: string;
}

// Convert algebraic square (e.g. 'e4') to world X,Z centered around (0,0)
function squareToWorld(sq: string): { x: number; z: number } {
  const f = FILES.indexOf(sq[0]);
  const r = Number(sq[1]) - 1; // 0 = rank 1 (bottom), 7 = rank 8 (top)
  return {
    x: (f - 3.5) * SQUARE_SIZE,
    z: (3.5 - r) * SQUARE_SIZE,
  };
}

// Generate subtle procedural stone/wood grain CanvasTexture for rich PBR squares
function createSurfaceTexture(baseHex: string, veinHex: string, seedOffset: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, size, size);

    // Subtle layered mineral/grain streaks
    ctx.strokeStyle = veinHex;
    ctx.lineCap = 'round';
    for (let i = 0; i < 22; i++) {
      const y = ((i * 37 + seedOffset * 19) % size);
      ctx.globalAlpha = 0.04 + ((i + seedOffset) % 5) * 0.015;
      ctx.lineWidth = 1.5 + (i % 4) * 1.4;
      ctx.beginPath();
      ctx.moveTo(0, y);
      for (let x = 0; x <= size; x += 32) {
        const wave = Math.sin((x + i * 17 + seedOffset * 11) * 0.03) * (6 + (i % 4) * 2);
        ctx.lineTo(x, y + wave);
      }
      ctx.stroke();
    }

    // Fine subtle micro-speckle for realistic tactile sheen
    for (let i = 0; i < 160; i++) {
      const sx = (i * 73 + seedOffset * 31) % size;
      const sy = (i * 97 + seedOffset * 17) % size;
      ctx.globalAlpha = 0.03;
      ctx.fillStyle = i % 2 === 0 ? '#ffffff' : '#000000';
      ctx.fillRect(sx, sy, 2, 2);
    }
    ctx.globalAlpha = 1;
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

// Create crisp coordinate plaque texture for the board rim
function createCoordTexture(label: string, colorHex: string): THREE.CanvasTexture {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, size, size);
    ctx.fillStyle = colorHex;
    ctx.font = 'bold 34px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, size / 2, size / 2 + 2);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Helper to create a smooth turned Staunton profile from (radius, y) pairs
function latheProfile(points: Array<[number, number]>, segments = 22): THREE.LatheGeometry {
  const vecs = points.map(([r, y]) => new THREE.Vector2(Math.max(0.002, r), y));
  const geo = new THREE.LatheGeometry(vecs, segments);
  geo.computeVertexNormals();
  return geo;
}

interface PieceGeometryBank {
  pawnBody: THREE.BufferGeometry;
  pawnHead: THREE.BufferGeometry;
  rookBody: THREE.BufferGeometry;
  rookMerlon: THREE.BufferGeometry;
  bishopBody: THREE.BufferGeometry;
  bishopOrb: THREE.BufferGeometry;
  knightBase: THREE.BufferGeometry;
  knightHead: THREE.BufferGeometry;
  queenBody: THREE.BufferGeometry;
  queenOrb: THREE.BufferGeometry;
  queenSpike: THREE.BufferGeometry;
  kingBody: THREE.BufferGeometry;
  kingCrossV: THREE.BufferGeometry;
  kingCrossH: THREE.BufferGeometry;
  collarRing: THREE.BufferGeometry;
  dispose: () => void;
}

function createPieceGeometryBank(): PieceGeometryBank {
  const pawnBody = latheProfile([
    [0.32, 0.0],
    [0.33, 0.04],
    [0.29, 0.09],
    [0.22, 0.14],
    [0.14, 0.34],
    [0.11, 0.50],
    [0.17, 0.53],
    [0.17, 0.56],
    [0.10, 0.58],
  ]);
  const pawnHead = new THREE.SphereGeometry(0.145, 20, 14);

  const rookBody = latheProfile([
    [0.35, 0.0],
    [0.36, 0.05],
    [0.32, 0.10],
    [0.25, 0.16],
    [0.20, 0.48],
    [0.24, 0.62],
    [0.29, 0.68],
    [0.29, 0.80],
    [0.20, 0.80],
    [0.20, 0.72],
    [0.01, 0.72],
  ]);
  const rookMerlon = new THREE.BoxGeometry(0.11, 0.13, 0.09);

  const bishopBody = latheProfile([
    [0.34, 0.0],
    [0.35, 0.05],
    [0.30, 0.11],
    [0.23, 0.16],
    [0.14, 0.48],
    [0.18, 0.62],
    [0.20, 0.65],
    [0.13, 0.68],
    [0.17, 0.80],
    [0.14, 0.96],
    [0.04, 1.07],
  ]);
  const bishopOrb = new THREE.SphereGeometry(0.055, 14, 10);

  const knightBase = latheProfile([
    [0.34, 0.0],
    [0.35, 0.05],
    [0.31, 0.11],
    [0.24, 0.17],
    [0.22, 0.25],
    [0.01, 0.25],
  ]);
  // Sculpted bevelled Staunton Knight silhouette profile
  const kShape = new THREE.Shape();
  kShape.moveTo(-0.18, 0.0);
  kShape.quadraticCurveTo(-0.22, 0.22, -0.13, 0.42);
  kShape.quadraticCurveTo(-0.08, 0.56, 0.0, 0.64);
  kShape.lineTo(0.02, 0.72); // ear back
  kShape.lineTo(0.09, 0.64);
  kShape.quadraticCurveTo(0.20, 0.62, 0.29, 0.49); // forehead to snout
  kShape.quadraticCurveTo(0.32, 0.43, 0.25, 0.37); // nose tip
  kShape.lineTo(0.14, 0.38); // jaw under
  kShape.quadraticCurveTo(0.08, 0.28, 0.15, 0.15); // chest arch
  kShape.quadraticCurveTo(0.20, 0.06, 0.18, 0.0);
  kShape.closePath();

  const knightHead = new THREE.ExtrudeGeometry(kShape, {
    depth: 0.18,
    bevelEnabled: true,
    bevelThickness: 0.04,
    bevelSize: 0.032,
    bevelSegments: 3,
    curveSegments: 10,
  });
  knightHead.translate(0, 0, -0.09);
  knightHead.computeVertexNormals();

  const queenBody = latheProfile([
    [0.37, 0.0],
    [0.38, 0.05],
    [0.33, 0.11],
    [0.25, 0.18],
    [0.16, 0.58],
    [0.22, 0.76],
    [0.24, 0.80],
    [0.15, 0.83],
    [0.24, 1.06],
    [0.19, 1.09],
    [0.10, 1.12],
  ]);
  const queenOrb = new THREE.SphereGeometry(0.07, 16, 12);
  const queenSpike = new THREE.SphereGeometry(0.04, 10, 8);

  const kingBody = latheProfile([
    [0.38, 0.0],
    [0.39, 0.06],
    [0.34, 0.12],
    [0.26, 0.19],
    [0.17, 0.62],
    [0.23, 0.84],
    [0.25, 0.88],
    [0.16, 0.92],
    [0.24, 1.16],
    [0.18, 1.24],
    [0.05, 1.28],
  ]);
  const kingCrossV = new THREE.BoxGeometry(0.075, 0.28, 0.075);
  const kingCrossH = new THREE.BoxGeometry(0.22, 0.07, 0.07);
  const collarRing = new THREE.TorusGeometry(0.295, 0.022, 8, 28);

  const all: THREE.BufferGeometry[] = [
    pawnBody,
    pawnHead,
    rookBody,
    rookMerlon,
    bishopBody,
    bishopOrb,
    knightBase,
    knightHead,
    queenBody,
    queenOrb,
    queenSpike,
    kingBody,
    kingCrossV,
    kingCrossH,
    collarRing,
  ];

  return {
    pawnBody,
    pawnHead,
    rookBody,
    rookMerlon,
    bishopBody,
    bishopOrb,
    knightBase,
    knightHead,
    queenBody,
    queenOrb,
    queenSpike,
    kingBody,
    kingCrossV,
    kingCrossH,
    collarRing,
    dispose: () => all.forEach((g) => g.dispose()),
  };
}

function buildPieceMesh(
  type: PieceType,
  color: PieceColor,
  bank: PieceGeometryBank,
  bodyMat: THREE.Material,
  goldAccentMat: THREE.Material
): THREE.Group {
  const group = new THREE.Group();
  group.userData = { pieceType: type, pieceColor: color };

  const addPart = (geo: THREE.BufferGeometry, mat: THREE.Material, y = 0, x = 0, z = 0) => {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
  };

  // Subtle metallic base collar ring for luxury silhouette separation
  const ring = new THREE.Mesh(bank.collarRing, goldAccentMat);
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.065;
  const ringScale = type === 'p' ? 0.88 : type === 'k' || type === 'q' ? 1.07 : 0.97;
  ring.scale.setScalar(ringScale);
  group.add(ring);

  if (type === 'p') {
    addPart(bank.pawnBody, bodyMat);
    addPart(bank.pawnHead, bodyMat, 0.70);
  } else if (type === 'r') {
    addPart(bank.rookBody, bodyMat);
    for (let i = 0; i < 6; i++) {
      const angle = (i / 6) * Math.PI * 2;
      const m = addPart(bank.rookMerlon, bodyMat, 0.85, Math.cos(angle) * 0.22, Math.sin(angle) * 0.22);
      m.rotation.y = -angle + Math.PI / 2;
    }
  } else if (type === 'b') {
    addPart(bank.bishopBody, bodyMat);
    addPart(bank.bishopOrb, goldAccentMat, 1.11);
  } else if (type === 'n') {
    addPart(bank.knightBase, bodyMat);
    const head = addPart(bank.knightHead, bodyMat, 0.21);
    // Rotate knight to face opponent side (+Z for black, -Z for white)
    head.rotation.y = color === 'w' ? Math.PI / 2 : -Math.PI / 2;
  } else if (type === 'q') {
    addPart(bank.queenBody, bodyMat);
    addPart(bank.queenOrb, goldAccentMat, 1.18);
    for (let i = 0; i < 8; i++) {
      const angle = (i / 8) * Math.PI * 2;
      addPart(bank.queenSpike, goldAccentMat, 1.09, Math.cos(angle) * 0.21, Math.sin(angle) * 0.21);
    }
  } else if (type === 'k') {
    addPart(bank.kingBody, bodyMat);
    addPart(bank.kingCrossV, goldAccentMat, 1.40);
    addPart(bank.kingCrossH, goldAccentMat, 1.44);
  }

  return group;
}

interface PieceAnim {
  mesh: THREE.Group;
  startX: number;
  startZ: number;
  endX: number;
  endZ: number;
  t: number; // 0..1
  dur: number;
}

export const ChessBoard3D: React.FC<ChessBoard3DProps> = React.memo(({
  fen,
  orientation,
  themeId,
  showCoordinates = true,
  showLegalMoves = true,
  interactive = true,
  allowedColor = 'both',
  lastMove = null,
  arrows = [],
  onMove,
  onIllegalMove,
  promotionTitle = 'Promote Pawn',
  onFallbackTo2D,
  className = '',
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [webglFailed, setWebglFailed] = useState(false);
  const [selectedSquare, setSelectedSquare] = useState<string | null>(null);
  const [pendingPromo, setPendingPromo] = useState<{ from: string; to: string; color: PieceColor } | null>(null);

  // Refs for latest React props inside persistent Three.js loop/handlers
  const fenRef = useRef(fen);
  const orientationRef = useRef(orientation);
  const themeIdRef = useRef(themeId);
  const showLegalRef = useRef(showLegalMoves);
  const showCoordsRef = useRef(showCoordinates);
  const interactiveRef = useRef(interactive);
  const allowedColorRef = useRef(allowedColor);
  const lastMoveRef = useRef(lastMove);
  const arrowsRef = useRef(arrows);
  const selectedRef = useRef<string | null>(null);
  const onMoveRef = useRef(onMove);
  const onIllegalMoveRef = useRef(onIllegalMove);

  fenRef.current = fen;
  orientationRef.current = orientation;
  themeIdRef.current = themeId;
  showLegalRef.current = showLegalMoves;
  showCoordsRef.current = showCoordinates;
  interactiveRef.current = interactive;
  allowedColorRef.current = allowedColor;
  lastMoveRef.current = lastMove;
  arrowsRef.current = arrows;
  selectedRef.current = selectedSquare;
  onMoveRef.current = onMove;
  onIllegalMoveRef.current = onIllegalMove;

  const sceneApiRef = useRef<{
    syncBoard: () => void;
    syncHighlights: () => void;
    syncTheme: () => void;
    resetCamera: () => void;
    syncArrows: () => void;
  } | null>(null);

  const chess = useMemo(() => {
    try {
      return new Chess(fen);
    } catch {
      return new Chess();
    }
  }, [fen]);

  const legalTargets = useMemo(() => {
    if (!selectedSquare || !interactive) return new Map<string, { capture: boolean; promotion: boolean }>();
    const moves = chess.moves({ square: selectedSquare as Square, verbose: true });
    const map = new Map<string, { capture: boolean; promotion: boolean }>();
    for (const m of moves) {
      map.set(m.to, {
        capture: Boolean(m.captured || m.flags.includes('e')),
        promotion: Boolean(m.promotion),
      });
    }
    return map;
  }, [selectedSquare, chess, interactive]);

  const legalTargetsRef = useRef(legalTargets);
  legalTargetsRef.current = legalTargets;

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = (() => {
      try {
        const gl = document.createElement('canvas').getContext('webgl2');
        if (!gl) return true;
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
        const gpu = String(gl.getParameter(param));
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
        alpha: false,
      });
    } catch {
      setWebglFailed(true);
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setSize(container.clientWidth || 480, container.clientHeight || 480);
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#0c0b0e');
    scene.fog = new THREE.Fog('#0c0b0e', 18, 36);

    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const width = container.clientWidth || 480;
    const height = container.clientHeight || 480;
    const camera = new THREE.PerspectiveCamera(36, width / height, 0.2, 60);
    const defaultCameraForOrientation = (ori: PieceColor) => {
      const zSign = ori === 'w' ? 1 : -1;
      return new THREE.Vector3(0, 8.6, 8.4 * zSign);
    };
    camera.position.copy(defaultCameraForOrientation(orientationRef.current));

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.08;
    controls.enablePan = false;
    controls.minDistance = 6.2;
    controls.maxDistance = 17.5;
    controls.minPolarAngle = 0.16;
    controls.maxPolarAngle = Math.PI * 0.44;
    controls.target.set(0, BOARD_TOP_Y, 0);
    controls.update();

    // Studio 3-point warm/cool lighting rig
    const hemi = new THREE.HemisphereLight('#bfd6f6', '#2a2016', 0.72);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight('#fff2d6', 1.85);
    keyLight.position.set(5.5, 11.5, 6.5);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 2;
    keyLight.shadow.camera.far = 28;
    keyLight.shadow.camera.left = -5.6;
    keyLight.shadow.camera.right = 5.6;
    keyLight.shadow.camera.top = 5.6;
    keyLight.shadow.camera.bottom = -5.6;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight('#f0ca69', 0.75);
    rimLight.position.set(-7, 5.5, -6.5);
    scene.add(rimLight);

    // Subtle dark pedestal table beneath the board so it grounds naturally
    const tableMat = new THREE.MeshStandardMaterial({ color: '#111014', roughness: 0.78, metalness: 0.12 });
    const table = new THREE.Mesh(new THREE.CylinderGeometry(11.5, 12.2, 0.2, 48), tableMat);
    table.position.y = -0.25;
    table.receiveShadow = true;
    scene.add(table);

    // Materials library
    const whitePieceMat = new THREE.MeshPhysicalMaterial({
      color: '#f2e8d4',
      roughness: 0.22,
      metalness: 0.05,
      clearcoat: 0.65,
      clearcoatRoughness: 0.18,
    });
    const blackPieceMat = new THREE.MeshPhysicalMaterial({
      color: '#1e1f26',
      roughness: 0.20,
      metalness: 0.28,
      clearcoat: 0.85,
      clearcoatRoughness: 0.14,
    });
    const goldAccentMat = new THREE.MeshStandardMaterial({
      color: '#d4af37',
      metalness: 0.92,
      roughness: 0.22,
    });

    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    let lightTex = createSurfaceTexture('#DFD2B5', '#b8a582', 1);
    let darkTex = createSurfaceTexture('#2A2622', '#171412', 4);
    lightTex.anisotropy = maxAniso;
    darkTex.anisotropy = maxAniso;

    const lightSqMat = new THREE.MeshStandardMaterial({ map: lightTex, roughness: 0.36, metalness: 0.04 });
    const darkSqMat = new THREE.MeshStandardMaterial({ map: darkTex, roughness: 0.32, metalness: 0.08 });
    const frameMat = new THREE.MeshStandardMaterial({ color: '#13110e', roughness: 0.42, metalness: 0.32 });

    // Bevelled board frame plinth
    const frameGroup = new THREE.Group();
    const basePlinth = new THREE.Mesh(new THREE.BoxGeometry(BOARD_SPAN + 0.96, BOARD_TOP_Y + 0.12, BOARD_SPAN + 0.96), frameMat);
    basePlinth.position.y = (BOARD_TOP_Y - 0.12) / 2;
    basePlinth.receiveShadow = true;
    basePlinth.castShadow = true;
    frameGroup.add(basePlinth);

    const goldRimGeo = new THREE.BoxGeometry(BOARD_SPAN + 0.14, 0.05, BOARD_SPAN + 0.14);
    const goldRim = new THREE.Mesh(goldRimGeo, goldAccentMat);
    goldRim.position.y = BOARD_TOP_Y - 0.02;
    frameGroup.add(goldRim);

    const outerTrimGeo = new THREE.BoxGeometry(BOARD_SPAN + 1.0, 0.04, BOARD_SPAN + 1.0);
    const outerTrim = new THREE.Mesh(outerTrimGeo, goldAccentMat);
    outerTrim.position.y = 0.02;
    frameGroup.add(outerTrim);
    scene.add(frameGroup);

    // Coordinate labels along board rim
    const coordsGroup = new THREE.Group();
    scene.add(coordsGroup);
    const buildCoords = () => {
      while (coordsGroup.children.length > 0) {
        const ch = coordsGroup.children.pop() as THREE.Mesh;
        ch.geometry.dispose();
        const mat = ch.material as THREE.MeshBasicMaterial;
        mat.map?.dispose();
        mat.dispose();
      }
      if (!showCoordsRef.current) return;
      const planeGeo = new THREE.PlaneGeometry(0.42, 0.42);
      for (let i = 0; i < 8; i++) {
        const fTex = createCoordTexture(FILES[i].toUpperCase(), '#e8ca68');
        const fMat = new THREE.MeshBasicMaterial({ map: fTex, transparent: true, depthWrite: false });
        const southLabel = new THREE.Mesh(planeGeo.clone(), fMat);
        southLabel.rotation.x = -Math.PI / 2;
        southLabel.position.set((i - 3.5) * SQUARE_SIZE, BOARD_TOP_Y + 0.008, BOARD_SPAN / 2 + 0.28);
        coordsGroup.add(southLabel);

        const rTex = createCoordTexture(String(i + 1), '#e8ca68');
        const rMat = new THREE.MeshBasicMaterial({ map: rTex, transparent: true, depthWrite: false });
        const westLabel = new THREE.Mesh(planeGeo.clone(), rMat);
        westLabel.rotation.x = -Math.PI / 2;
        westLabel.position.set(-(BOARD_SPAN / 2 + 0.28), BOARD_TOP_Y + 0.008, (3.5 - i) * SQUARE_SIZE);
        coordsGroup.add(westLabel);
      }
      planeGeo.dispose();
    };

    // 64 Interactive Board Squares
    const squareMeshes: THREE.Mesh[] = [];
    const squareGeo = new THREE.BoxGeometry(SQUARE_SIZE, 0.04, SQUARE_SIZE);
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const file = FILES[c];
        const rank = RANKS[r];
        const sq = `${file}${rank}`;
        const isLight = (c + r) % 2 === 0;
        const pos = squareToWorld(sq);
        const sqMesh = new THREE.Mesh(squareGeo, isLight ? lightSqMat : darkSqMat);
        sqMesh.position.set(pos.x, BOARD_TOP_Y - 0.015, pos.z);
        sqMesh.receiveShadow = true;
        sqMesh.userData = { square: sq };
        scene.add(sqMesh);
        squareMeshes.push(sqMesh);
      }
    }

    // Highlight overlays group (last move, selected, legal targets, check glow)
    const highlightsGroup = new THREE.Group();
    scene.add(highlightsGroup);

    const arrowGroup = new THREE.Group();
    scene.add(arrowGroup);

    // Sculpted Pieces bank & dynamic map
    const geomBank = createPieceGeometryBank();
    const piecesGroup = new THREE.Group();
    scene.add(piecesGroup);
    const activePieceMap = new Map<string, THREE.Group>(); // keyed by `${sq}`
    const animations: PieceAnim[] = [];

    // Camera glide target (cleared on arrival or user drag)
    let camTargetPos: THREE.Vector3 | null = null;
    controls.addEventListener('start', () => {
      camTargetPos = null;
    });

    // On-demand + animation render scheduler
    let frameId = 0;
    let disposed = false;
    let renderBusy = false;
    let renderDirty = false;
    let lastTickMs = performance.now();

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    };

    const requestRender = () => {
      if (disposed) return;
      if (renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      frameId = requestAnimationFrame(() => {
        if (disposed) return;
        renderDirty = false;

        const nowMs = performance.now();
        const dt = Math.min(0.05, Math.max(0.001, (nowMs - lastTickMs) / 1000));
        lastTickMs = nowMs;

        let needsMore = false;

        // Smooth exponential camera reset / orientation flip glide
        if (camTargetPos) {
          camera.position.x = THREE.MathUtils.damp(camera.position.x, camTargetPos.x, 6.5, dt);
          camera.position.y = THREE.MathUtils.damp(camera.position.y, camTargetPos.y, 6.5, dt);
          camera.position.z = THREE.MathUtils.damp(camera.position.z, camTargetPos.z, 6.5, dt);
          if (camera.position.distanceTo(camTargetPos) < 0.04) {
            camera.position.copy(camTargetPos);
            camTargetPos = null;
          } else {
            needsMore = true;
          }
        }

        // Smooth parabolic arc animations for moved pieces
        for (let i = animations.length - 1; i >= 0; i--) {
          const anim = animations[i];
          anim.t = Math.min(1, anim.t + dt / anim.dur);
          const ease = 1 - Math.pow(1 - anim.t, 3);
          const x = THREE.MathUtils.lerp(anim.startX, anim.endX, ease);
          const z = THREE.MathUtils.lerp(anim.startZ, anim.endZ, ease);
          const arcY = Math.sin(anim.t * Math.PI) * 0.55;
          anim.mesh.position.set(x, BOARD_TOP_Y + arcY, z);
          if (anim.t >= 1) {
            anim.mesh.position.set(anim.endX, BOARD_TOP_Y, anim.endZ);
            animations.splice(i, 1);
          } else {
            needsMore = true;
          }
        }

        controls.update();
        renderer.render(scene, camera);

        const done = () => {
          renderBusy = false;
          if (needsMore || renderDirty) requestRender();
        };
        if (isSoftwareGl) afterDraw(done);
        else done();
      });
    };

    controls.addEventListener('change', requestRender);

    const syncTheme = () => {
      const th = getBoardTheme(themeIdRef.current);
      lightTex.dispose();
      darkTex.dispose();
      lightTex = createSurfaceTexture(th.lightSquare, '#9a8b72', 1);
      darkTex = createSurfaceTexture(th.darkSquare, '#101014', 4);
      lightTex.anisotropy = maxAniso;
      darkTex.anisotropy = maxAniso;
      lightSqMat.map = lightTex;
      darkSqMat.map = darkTex;
      lightSqMat.needsUpdate = true;
      darkSqMat.needsUpdate = true;
      frameMat.color.set(th.frameBg);
      goldAccentMat.color.set(th.accentHex);
      buildCoords();
      requestRender();
    };

    const syncHighlights = () => {
      while (highlightsGroup.children.length > 0) {
        const obj = highlightsGroup.children.pop() as THREE.Mesh;
        obj.geometry.dispose();
        (obj.material as THREE.Material).dispose();
      }

      const addTile = (sq: string, colorHex: string, opacity: number) => {
        const pos = squareToWorld(sq);
        const geo = new THREE.PlaneGeometry(SQUARE_SIZE * 0.96, SQUARE_SIZE * 0.96);
        const mat = new THREE.MeshBasicMaterial({
          color: colorHex,
          transparent: true,
          opacity,
          depthWrite: false,
          polygonOffset: true,
          polygonOffsetFactor: -1,
          polygonOffsetUnits: -1,
        });
        const mesh = new THREE.Mesh(geo, mat);
        mesh.rotation.x = -Math.PI / 2;
        mesh.position.set(pos.x, BOARD_TOP_Y + 0.009, pos.z);
        highlightsGroup.add(mesh);
      };

      const lm = lastMoveRef.current;
      if (lm) {
        addTile(lm.from, '#d4af37', 0.28);
        addTile(lm.to, '#e8ca68', 0.42);
      }

      const sel = selectedRef.current;
      if (sel) {
        addTile(sel, '#f6e5a6', 0.50);
        // Lift selected piece gently for tactile clarity
        const selPiece = activePieceMap.get(sel);
        if (selPiece) selPiece.position.y = BOARD_TOP_Y + 0.14;
      }

      // Reset non-selected, non-animating pieces flush to board surface
      const animMeshes = new Set(animations.map((a) => a.mesh));
      activePieceMap.forEach((mesh, sq) => {
        if (sq !== sel && !animMeshes.has(mesh)) {
          mesh.position.y = BOARD_TOP_Y;
        }
      });

      // Legal move dots & capture rings
      if (showLegalRef.current && sel) {
        legalTargetsRef.current.forEach((info, sq) => {
          const pos = squareToWorld(sq);
          if (info.capture) {
            const geo = new THREE.RingGeometry(0.32, 0.44, 28);
            const mat = new THREE.MeshBasicMaterial({
              color: '#f6e5a6',
              transparent: true,
              opacity: 0.85,
              side: THREE.DoubleSide,
              depthWrite: false,
            });
            const m = new THREE.Mesh(geo, mat);
            m.rotation.x = -Math.PI / 2;
            m.position.set(pos.x, BOARD_TOP_Y + 0.016, pos.z);
            highlightsGroup.add(m);
          } else {
            const geo = new THREE.CircleGeometry(0.14, 20);
            const mat = new THREE.MeshBasicMaterial({
              color: '#e8ca68',
              transparent: true,
              opacity: 0.78,
              depthWrite: false,
            });
            const m = new THREE.Mesh(geo, mat);
            m.rotation.x = -Math.PI / 2;
            m.position.set(pos.x, BOARD_TOP_Y + 0.016, pos.z);
            highlightsGroup.add(m);
          }
        });
      }

      requestRender();
    };

    const syncArrows = () => {
      while (arrowGroup.children.length > 0) {
        const obj = arrowGroup.children.pop() as THREE.Mesh;
        obj.geometry.dispose();
        (obj.material as THREE.Material).dispose();
      }
      const list = arrowsRef.current;
      for (const arr of list) {
        const p1 = squareToWorld(arr.from);
        const p2 = squareToWorld(arr.to);
        const dx = p2.x - p1.x;
        const dz = p2.z - p1.z;
        const len = Math.hypot(dx, dz);
        if (len < 0.2) continue;
        const angle = Math.atan2(dx, dz);
        const colorHex = arr.color === 'teal' ? '#2dd4bf' : '#f6e5a6';

        const shaftLen = Math.max(0.1, len - 0.36);
        const shaftGeo = new THREE.BoxGeometry(0.11, 0.03, shaftLen);
        const mat = new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0.85 });
        const shaft = new THREE.Mesh(shaftGeo, mat);
        shaft.position.set(p1.x + (dx / len) * (shaftLen / 2), BOARD_TOP_Y + 0.12, p1.z + (dz / len) * (shaftLen / 2));
        shaft.rotation.y = angle;
        arrowGroup.add(shaft);

        const headGeo = new THREE.ConeGeometry(0.19, 0.34, 12);
        const head = new THREE.Mesh(headGeo, mat.clone());
        head.position.set(p2.x - (dx / len) * 0.16, BOARD_TOP_Y + 0.12, p2.z - (dz / len) * 0.16);
        head.rotation.x = Math.PI / 2;
        head.rotation.z = -angle;
        arrowGroup.add(head);
      }
      requestRender();
    };

    const syncBoard = () => {
      animations.length = 0;
      const prevMove = lastMoveRef.current;
      const existingBySq = new Map(activePieceMap);

      let c: Chess;
      try {
        c = new Chess(fenRef.current);
      } catch {
        c = new Chess();
      }
      const board = c.board();
      const nextMap = new Map<string, THREE.Group>();

      // Detect sliding moved piece to smoothly arc from -> to
      let animatedMesh: THREE.Group | null = null;
      if (prevMove) {
        const moverPrev = existingBySq.get(prevMove.from);
        const destCell = c.get(prevMove.to as Square);
        if (moverPrev && destCell && moverPrev.userData.pieceColor === destCell.color && moverPrev.userData.pieceType === destCell.type) {
          animatedMesh = moverPrev;
          existingBySq.delete(prevMove.from);
          const startPos = squareToWorld(prevMove.from);
          const endPos = squareToWorld(prevMove.to);
          animations.push({
            mesh: moverPrev,
            startX: startPos.x,
            startZ: startPos.z,
            endX: endPos.x,
            endZ: endPos.z,
            t: 0,
            dur: 0.25,
          });
        }
      }

      for (let r = 0; r < 8; r++) {
        for (let col = 0; col < 8; col++) {
          const piece = board[r][col];
          if (!piece) continue;
          const sq = `${FILES[col]}${RANKS[r]}`;
          const pos = squareToWorld(sq);

          if (prevMove && sq === prevMove.to && animatedMesh) {
            nextMap.set(sq, animatedMesh);
            continue;
          }

          const existing = existingBySq.get(sq);
          if (existing && existing.userData.pieceType === piece.type && existing.userData.pieceColor === piece.color) {
            existing.position.set(pos.x, BOARD_TOP_Y, pos.z);
            nextMap.set(sq, existing);
            existingBySq.delete(sq);
          } else {
            const mat = piece.color === 'w' ? whitePieceMat : blackPieceMat;
            const grp = buildPieceMesh(piece.type as PieceType, piece.color as PieceColor, geomBank, mat, goldAccentMat);
            grp.position.set(pos.x, BOARD_TOP_Y, pos.z);
            piecesGroup.add(grp);
            nextMap.set(sq, grp);
          }
        }
      }

      // Remove captured or replaced pieces
      existingBySq.forEach((oldMesh) => {
        piecesGroup.remove(oldMesh);
      });

      activePieceMap.clear();
      nextMap.forEach((v, k) => activePieceMap.set(k, v));

      syncHighlights();
      syncArrows();
      requestRender();
    };

    const resetCamera = () => {
      camTargetPos = defaultCameraForOrientation(orientationRef.current);
      requestRender();
    };

    sceneApiRef.current = { syncBoard, syncHighlights, syncTheme, resetCamera, syncArrows };

    // Raycast tap/click picking (ignores camera orbit drags >= 8px)
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let downX = 0;
    let downY = 0;

    const handlePointerDown = (e: PointerEvent) => {
      downX = e.clientX;
      downY = e.clientY;
    };

    const handlePointerUp = (e: PointerEvent) => {
      const dist = Math.hypot(e.clientX - downX, e.clientY - downY);
      if (dist > 8 || !interactiveRef.current) return;

      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);

      const hits = raycaster.intersectObjects(squareMeshes, false);
      if (hits.length === 0) {
        setSelectedSquare(null);
        return;
      }

      const sq = hits[0].object.userData.square as string;
      let c: Chess;
      try {
        c = new Chess(fenRef.current);
      } catch {
        return;
      }

      const curSel = selectedRef.current;
      if (curSel) {
        if (curSel === sq) {
          setSelectedSquare(null);
          return;
        }
        const moves = c.moves({ square: curSel as Square, verbose: true });
        const matching = moves.filter((m) => m.to === sq);
        if (matching.length > 0) {
          if (matching.some((m) => m.promotion)) {
            const p = c.get(curSel as Square);
            setPendingPromo({ from: curSel, to: sq, color: (p?.color ?? 'w') as PieceColor });
            setSelectedSquare(null);
            return;
          }
          onMoveRef.current?.(curSel, sq);
          setSelectedSquare(null);
          return;
        }
        const curPiece = c.get(curSel as Square);
        const targetPiece = c.get(sq as Square);
        const allowed = allowedColorRef.current;
        const switchingFriendly =
          targetPiece && targetPiece.color === c.turn() && allowed && (allowed === 'both' || allowed === targetPiece.color);
        if (!switchingFriendly && curPiece) {
          onIllegalMoveRef.current?.(curSel, sq, curPiece.color as PieceColor);
          setSelectedSquare(null);
          return;
        }
      }

      const piece = c.get(sq as Square);
      const allowed = allowedColorRef.current;
      if (piece && piece.color === c.turn() && allowed && (allowed === 'both' || allowed === piece.color)) {
        setSelectedSquare(sq);
      } else {
        setSelectedSquare(null);
      }
    };

    renderer.domElement.addEventListener('pointerdown', handlePointerDown);
    renderer.domElement.addEventListener('pointerup', handlePointerUp);

    // Resize observer
    const ro = new ResizeObserver(() => {
      if (disposed || !container) return;
      const w = container.clientWidth || 480;
      const h = container.clientHeight || 480;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      requestRender();
    });
    ro.observe(container);

    // Initial render
    syncTheme();
    syncBoard();
    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      ro.disconnect();
      renderer.domElement.removeEventListener('pointerdown', handlePointerDown);
      renderer.domElement.removeEventListener('pointerup', handlePointerUp);
      controls.dispose();
      geomBank.dispose();
      squareGeo.dispose();
      goldRimGeo.dispose();
      outerTrimGeo.dispose();
      lightTex.dispose();
      darkTex.dispose();
      lightSqMat.dispose();
      darkSqMat.dispose();
      whitePieceMat.dispose();
      blackPieceMat.dispose();
      goldAccentMat.dispose();
      frameMat.dispose();
      tableMat.dispose();
      scene.environment?.dispose();
      renderer.dispose();
      sceneApiRef.current = null;
    };
  }, []);

  // Sync dynamic React props smoothly without recreating WebGL context
  useEffect(() => {
    sceneApiRef.current?.syncBoard();
  }, [fen, lastMove]);

  useEffect(() => {
    sceneApiRef.current?.syncHighlights();
  }, [selectedSquare, showLegalMoves, legalTargets]);

  useEffect(() => {
    sceneApiRef.current?.syncTheme();
  }, [themeId, showCoordinates]);

  useEffect(() => {
    sceneApiRef.current?.syncArrows();
  }, [arrows]);

  useEffect(() => {
    sceneApiRef.current?.resetCamera();
  }, [orientation]);

  if (webglFailed) {
    return (
      <div className="flex aspect-square w-full flex-col items-center justify-center rounded-xl bg-[#121216] border border-[#D4AF37]/30 p-6 text-center">
        <p className="font-display text-base font-bold text-[#F5F1E8] mb-2">3D view unavailable on this device</p>
        <p className="text-xs text-[#A8A092] mb-4">Your browser does not have WebGL acceleration enabled.</p>
        {onFallbackTo2D && (
          <button
            type="button"
            onClick={onFallbackTo2D}
            className="h-10 rounded-xl gold-button px-4 text-xs font-bold"
          >
            Switch to 2D Board
          </button>
        )}
      </div>
    );
  }

  const promoChoices: PieceSymbol[] = ['q', 'r', 'b', 'n'];

  return (
    <div className={`relative aspect-square w-full overflow-hidden rounded-xl border border-[#D4AF37]/35 bg-[#0c0b0e] shadow-2xl ${className}`}>
      {/* Isolated WebGL mount container */}
      <div ref={mountRef} className="h-full w-full touch-none cursor-grab active:cursor-grabbing" />

      {/* Minimal non-blurred 3D Camera Hint & Reset button */}
      <div className="pointer-events-none absolute inset-x-0 bottom-2.5 z-10 flex items-center justify-between px-3">
        <span className="rounded-md bg-black/75 px-2.5 py-1 text-[10px] font-medium text-[#D2C9B8]">
          Drag to rotate · Tap to move
        </span>
        <button
          type="button"
          onClick={() => sceneApiRef.current?.resetCamera()}
          className="pointer-events-auto flex h-8 items-center gap-1 rounded-md bg-black/80 border border-[#D4AF37]/40 px-2.5 text-[11px] font-semibold text-[#E8CA68] hover:border-[#F6E5A6]"
          aria-label="Reset 3D camera"
        >
          <RotateCcw className="h-3 w-3" />
          <span>Reset view</span>
        </button>
      </div>

      {/* Pawn Promotion Picker (solid rgba surface — no backdrop-filter over WebGL) */}
      {pendingPromo && (
        <div className="absolute inset-0 z-40 flex items-center justify-center bg-black/82 p-4">
          <div className="view-enter w-full max-w-xs rounded-2xl bg-[#141418] border border-[#D4AF37]/45 p-4 shadow-2xl">
            <p className="text-center font-display text-base font-semibold text-[#F5F1E8] mb-3">
              {promotionTitle}
            </p>
            <div className="grid grid-cols-4 gap-2">
              {promoChoices.map((pt) => (
                <button
                  key={pt}
                  type="button"
                  onClick={() => {
                    const { from, to } = pendingPromo;
                    setPendingPromo(null);
                    onMove?.(from, to, pt as PieceType);
                  }}
                  className="flex aspect-square items-center justify-center rounded-xl bg-[#1F1E24] hover:bg-[#D4AF37]/20 border border-[#D4AF37]/25 hover:border-[#D4AF37] p-2 transition-colors min-h-[52px]"
                  aria-label={`Promote to ${pt}`}
                >
                  <ChessPiece type={pt as PieceType} color={pendingPromo.color} />
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setPendingPromo(null)}
              className="mt-3 w-full rounded-lg py-2 text-xs font-medium text-[#A8A092] hover:text-[#F5F1E8]"
            >
              Cancel
            </button>
          </div>
        </div>
      )}
    </div>
  );
});
ChessBoard3D.displayName = 'ChessBoard3D';
