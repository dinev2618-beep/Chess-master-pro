import { BoardThemeId } from './types';

export interface BoardTheme {
  id: BoardThemeId;
  nameEn: string;
  nameSi: string;
  lightSquare: string;
  darkSquare: string;
  selectedSquare: string;
  lastMoveLight: string;
  lastMoveDark: string;
  coordLight: string;
  coordDark: string;
  frameBg: string;
  frameBorder: string;
  accentHex: string;
}

export const BOARD_THEMES: BoardTheme[] = [
  {
    id: 'obsidian-gold',
    nameEn: 'Obsidian Gold',
    nameSi: 'ඔබ්සිඩියන් ගෝල්ඩ්',
    lightSquare: '#DFD2B5',
    darkSquare: '#2A2622',
    selectedSquare: 'rgba(212, 175, 55, 0.52)',
    lastMoveLight: 'rgba(212, 175, 55, 0.36)',
    lastMoveDark: 'rgba(212, 175, 55, 0.30)',
    coordLight: '#4A4031',
    coordDark: '#D4AF37',
    frameBg: '#11100E',
    frameBorder: 'rgba(212, 175, 55, 0.35)',
    accentHex: '#D4AF37',
  },
  {
    id: 'royal-marble',
    nameEn: 'Royal Marble',
    nameSi: 'රාජකීය මාබල්',
    lightSquare: '#E7E3DC',
    darkSquare: '#3F434A',
    selectedSquare: 'rgba(212, 175, 55, 0.48)',
    lastMoveLight: 'rgba(202, 168, 72, 0.35)',
    lastMoveDark: 'rgba(202, 168, 72, 0.28)',
    coordLight: '#52565F',
    coordDark: '#E5DDD0',
    frameBg: '#141518',
    frameBorder: 'rgba(231, 227, 220, 0.25)',
    accentHex: '#C9A84C',
  },
  {
    id: 'tournament-emerald',
    nameEn: 'Tournament Emerald',
    nameSi: 'තරඟාවලි එමරල්ඩ්',
    lightSquare: '#E6E2CE',
    darkSquare: '#2E5945',
    selectedSquare: 'rgba(234, 197, 88, 0.52)',
    lastMoveLight: 'rgba(234, 197, 88, 0.38)',
    lastMoveDark: 'rgba(234, 197, 88, 0.28)',
    coordLight: '#2E5945',
    coordDark: '#E6E2CE',
    frameBg: '#101814',
    frameBorder: 'rgba(92, 150, 118, 0.32)',
    accentHex: '#D4AF37',
  },
  {
    id: 'walnut-heritage',
    nameEn: 'Walnut Heritage',
    nameSi: 'වෝල්නට් උරුමය',
    lightSquare: '#E3C8A4',
    darkSquare: '#6E472D',
    selectedSquare: 'rgba(230, 193, 90, 0.50)',
    lastMoveLight: 'rgba(218, 175, 65, 0.38)',
    lastMoveDark: 'rgba(218, 175, 65, 0.28)',
    coordLight: '#6E472D',
    coordDark: '#EBD3B2',
    frameBg: '#1B120C',
    frameBorder: 'rgba(212, 175, 55, 0.28)',
    accentHex: '#D4AF37',
  },
  {
    id: 'midnight-slate',
    nameEn: 'Midnight Slate',
    nameSi: 'මිඩ්නයිට් ස්ලේට්',
    lightSquare: '#CFD6DF',
    darkSquare: '#2B384B',
    selectedSquare: 'rgba(212, 175, 55, 0.46)',
    lastMoveLight: 'rgba(186, 158, 72, 0.36)',
    lastMoveDark: 'rgba(186, 158, 72, 0.28)',
    coordLight: '#2B384B',
    coordDark: '#D8DEE7',
    frameBg: '#0E1218',
    frameBorder: 'rgba(207, 214, 223, 0.22)',
    accentHex: '#D4AF37',
  },
];

export function getBoardTheme(id: BoardThemeId): BoardTheme {
  return BOARD_THEMES.find((t) => t.id === id) ?? BOARD_THEMES[0];
}
