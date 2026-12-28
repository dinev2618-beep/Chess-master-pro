/// <reference lib="webworker" />
import { analyzeGameMoves, findComputerMove, searchPosition, searchTopLines } from './chessEngine';
import type { EngineMoveRequest, EngineMoveResponse } from '../types';

self.onmessage = (event: MessageEvent<EngineMoveRequest>) => {
  const req = event.data;

  try {
    if (req.type === 'bestmove') {
      const res = req.difficulty
        ? findComputerMove(req.fen, req.difficulty)
        : searchPosition(req.fen, { depth: req.depth ?? 4, timeLimitMs: req.movetimeMs ?? 1600, qDepthLimit: 3, useBook: false });

      const response: EngineMoveResponse = {
        type: 'bestmove',
        id: req.id,
        move: res.bestMove
          ? {
              from: res.bestMove.from,
              to: res.bestMove.to,
              promotion: res.bestMove.promotion,
              san: res.bestMove.san,
            }
          : undefined,
        score: res.scoreWhite,
        mate: res.mateWhite,
        depth: res.depth,
        pv: res.pv,
      };
      self.postMessage(response);
      return;
    }

    if (req.type === 'topmoves') {
      const res = searchTopLines(req.fen, {
        depth: req.depth ?? 4,
        timeLimitMs: req.movetimeMs ?? 1500,
        qDepthLimit: 3,
        multiPv: req.multiPv ?? 3,
        useBook: req.useBook ?? true,
      });

      const response: EngineMoveResponse = {
        type: 'topmoves',
        id: req.id,
        move: res.candidates[0]
          ? {
              from: res.candidates[0].from,
              to: res.candidates[0].to,
              promotion: res.candidates[0].promotion,
              san: res.candidates[0].san,
            }
          : undefined,
        score: res.scoreWhite,
        mate: res.mateWhite,
        depth: res.depth,
        pv: res.pv,
        candidates: res.candidates,
        isBook: res.isBook,
      };
      self.postMessage(response);
      return;
    }

    if (req.type === 'analyze' && req.moves && req.gameId) {
      const analysisDepth = req.depth === 4 ? 4 : req.depth === 3 ? 3 : 2;
      const totalMoves = req.moves.length;

      const fullAnalysis = analyzeGameMoves(req.gameId, req.moves, analysisDepth, (analyzedMove, progress) => {
        const progressMsg: EngineMoveResponse = {
          type: 'analysis_progress',
          id: req.id,
          analyzedMove,
          progress,
          totalMoves,
        };
        self.postMessage(progressMsg);
      });

      const doneMsg: EngineMoveResponse = {
        type: 'analysis_complete',
        id: req.id,
        analysis: fullAnalysis,
        progress: 100,
        totalMoves,
      };
      self.postMessage(doneMsg);
      return;
    }
  } catch (err) {
    const errMsg: EngineMoveResponse = {
      type: 'error',
      id: req.id,
      error: err instanceof Error ? err.message : 'Engine error',
    };
    self.postMessage(errMsg);
  }
};
