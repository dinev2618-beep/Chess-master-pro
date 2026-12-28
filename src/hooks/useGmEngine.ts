import { useCallback, useEffect, useRef, useState } from 'react';
import type { EngineCandidateMove, EngineMoveResponse } from '../types';

export interface GmEngineResult {
  fen: string;
  scoreWhite: number;
  mateWhite: number | null;
  depth: number;
  pv: string[];
  candidates: EngineCandidateMove[];
  isBook: boolean;
}

const MAX_CACHE_ENTRIES = 120;

export function useGmEngine() {
  const [result, setResult] = useState<GmEngineResult | null>(null);
  const [isEvaluating, setIsEvaluating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const workerRef = useRef<Worker | null>(null);
  const activeReqIdRef = useRef<string>('');
  const activeFenRef = useRef<string>('');
  const cacheRef = useRef<Map<string, GmEngineResult>>(new Map());
  const unmountedRef = useRef(false);

  const getWorker = useCallback((): Worker => {
    if (workerRef.current) return workerRef.current;
    const worker = new Worker(new URL('../engine/engineWorker.ts', import.meta.url), {
      type: 'module',
    });

    worker.onmessage = (event: MessageEvent<EngineMoveResponse>) => {
      const msg = event.data;
      if (unmountedRef.current) return;
      if (!activeReqIdRef.current || msg.id !== activeReqIdRef.current) return;
      const reqFen = activeFenRef.current;
      activeReqIdRef.current = '';

      if (msg.type === 'error') {
        setError(msg.error || 'GM engine evaluation failed.');
        setIsEvaluating(false);
        return;
      }

      if (msg.type === 'topmoves') {
        const next: GmEngineResult = {
          fen: reqFen,
          scoreWhite: typeof msg.score === 'number' ? msg.score : 0,
          mateWhite: msg.mate ?? null,
          depth: msg.depth ?? 0,
          pv: msg.pv ?? [],
          candidates: msg.candidates ?? [],
          isBook: Boolean(msg.isBook),
        };
        const cache = cacheRef.current;
        if (cache.size >= MAX_CACHE_ENTRIES) {
          const oldest = cache.keys().next().value;
          if (oldest) cache.delete(oldest);
        }
        cache.set(reqFen, next);
        setResult(next);
        setError(null);
        setIsEvaluating(false);
      }
    };

    worker.onerror = () => {
      if (unmountedRef.current) return;
      activeReqIdRef.current = '';
      setError('Unable to start GM engine worker.');
      setIsEvaluating(false);
    };

    workerRef.current = worker;
    return worker;
  }, []);

  const evaluate = useCallback(
    (
      fen: string,
      options: { multiPv?: number; depth?: number; movetimeMs?: number; useBook?: boolean } = {}
    ) => {
      if (!fen) return;

      const cacheKey = fen;
      const cached = cacheRef.current.get(cacheKey);
      if (cached) {
        activeReqIdRef.current = '';
        activeFenRef.current = fen;
        setResult(cached);
        setError(null);
        setIsEvaluating(false);
        return;
      }

      try {
        const worker = getWorker();
        const reqId = `gm_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
        activeReqIdRef.current = reqId;
        activeFenRef.current = fen;
        setIsEvaluating(true);
        setError(null);

        worker.postMessage({
          type: 'topmoves',
          id: reqId,
          fen,
          depth: options.depth ?? 4,
          movetimeMs: options.movetimeMs ?? 1400,
          multiPv: options.multiPv ?? 3,
          useBook: options.useBook ?? true,
        });
      } catch {
        activeReqIdRef.current = '';
        setError('GM engine unavailable.');
        setIsEvaluating(false);
      }
    },
    [getWorker]
  );

  const clear = useCallback(() => {
    activeReqIdRef.current = '';
    setResult(null);
    setError(null);
    setIsEvaluating(false);
  }, []);

  useEffect(() => {
    unmountedRef.current = false;
    return () => {
      unmountedRef.current = true;
      activeReqIdRef.current = '';
      workerRef.current?.terminate();
      workerRef.current = null;
    };
  }, []);

  return { result, isEvaluating, error, evaluate, clear };
}
