// Fast Minimax + Alpha-Beta Pruning Chess AI with Piece-Square Tables
(function (global) {
  "use strict";

  const E = global.ChessEngine;

  const MATERIAL_CP = {
    p: 100,
    n: 320,
    b: 330,
    r: 500,
    q: 900,
    k: 20000,
  };

  // Piece-Square Tables from White's perspective (row 0 = rank 8, row 7 = rank 1)
  const PST = {
    p: [
       0,  0,  0,  0,  0,  0,  0,  0,
      50, 50, 50, 50, 50, 50, 50, 50,
      10, 10, 20, 30, 30, 20, 10, 10,
       5,  5, 10, 27, 27, 10,  5,  5,
       0,  0,  0, 24, 24,  0,  0,  0,
       5, -5,-10,  0,  0,-10, -5,  5,
       5, 10, 10,-22,-22, 10, 10,  5,
       0,  0,  0,  0,  0,  0,  0,  0,
    ],
    n: [
      -50,-40,-30,-30,-30,-30,-40,-50,
      -40,-20,  0,  0,  0,  0,-20,-40,
      -30,  0, 10, 15, 15, 10,  0,-30,
      -30,  5, 15, 20, 20, 15,  5,-30,
      -30,  0, 15, 20, 20, 15,  0,-30,
      -30,  5, 10, 15, 15, 10,  5,-30,
      -40,-20,  0,  5,  5,  0,-20,-40,
      -50,-40,-30,-30,-30,-30,-40,-50,
    ],
    b: [
      -20,-10,-10,-10,-10,-10,-10,-20,
      -10,  0,  0,  0,  0,  0,  0,-10,
      -10,  0,  8, 12, 12,  8,  0,-10,
      -10,  6,  6, 12, 12,  6,  6,-10,
      -10,  0, 12, 12, 12, 12,  0,-10,
      -10, 10, 10, 10, 10, 10, 10,-10,
      -10,  6,  0,  0,  0,  0,  6,-10,
      -20,-10,-10,-10,-10,-10,-10,-20,
    ],
    r: [
       0,  0,  0,  0,  0,  0,  0,  0,
       5, 12, 12, 12, 12, 12, 12,  5,
      -5,  0,  0,  0,  0,  0,  0, -5,
      -5,  0,  0,  0,  0,  0,  0, -5,
      -5,  0,  0,  0,  0,  0,  0, -5,
      -5,  0,  0,  0,  0,  0,  0, -5,
      -5,  0,  0,  0,  0,  0,  0, -5,
       0,  0,  0,  6,  6,  0,  0,  0,
    ],
    q: [
      -20,-10,-10, -5, -5,-10,-10,-20,
      -10,  0,  0,  0,  0,  0,  0,-10,
      -10,  0,  5,  5,  5,  5,  0,-10,
       -5,  0,  5,  5,  5,  5,  0, -5,
        0,  0,  5,  5,  5,  5,  0, -5,
      -10,  5,  5,  5,  5,  5,  0,-10,
      -10,  0,  5,  0,  0,  0,  0,-10,
      -20,-10,-10, -5, -5,-10,-10,-20,
    ],
    k: [
      -30,-40,-40,-50,-50,-40,-40,-30,
      -30,-40,-40,-50,-50,-40,-40,-30,
      -30,-40,-40,-50,-50,-40,-40,-30,
      -30,-40,-40,-50,-50,-40,-40,-30,
      -20,-30,-30,-40,-40,-30,-30,-20,
      -10,-20,-20,-20,-20,-20,-20,-10,
       20, 20,  0,  0,  0,  0, 20, 20,
       20, 30, 10,  0,  0, 10, 30, 20,
    ],
  };

  function evaluateBoard(state) {
    const board = state.board;
    let score = 0;
    for (let sq = 0; sq < 64; sq++) {
      const p = board[sq];
      if (!p) continue;
      const lower = p.toLowerCase();
      const isWhite = p === p.toUpperCase();
      const pstSq = isWhite ? sq : (7 - Math.floor(sq / 8)) * 8 + (sq % 8);
      const val = MATERIAL_CP[lower] + PST[lower][pstSq];
      score += isWhite ? val : -val;
    }
    // Slight tempo bonus for side to move
    score += state.turn === "w" ? 12 : -12;
    return state.turn === "w" ? score : -score;
  }

  function scoreMoveForOrdering(m, ttBest) {
    if (ttBest && m.from === ttBest.from && m.to === ttBest.to && m.promo === ttBest.promo) {
      return 100000;
    }
    let s = 0;
    if (m.captured) {
      const victim = MATERIAL_CP[m.captured.toLowerCase()] || 100;
      const attacker = MATERIAL_CP[m.piece.toLowerCase()] || 100;
      s += 10000 + victim * 10 - attacker;
    }
    if (m.promo) {
      s += 9000 + (MATERIAL_CP[m.promo.toLowerCase()] || 0);
    }
    if (m.flags === "castleK" || m.flags === "castleQ") {
      s += 350;
    }
    // Center control bonus
    const r = Math.floor(m.to / 8);
    const c = m.to % 8;
    if (r >= 2 && r <= 5 && c >= 2 && c <= 5) s += 40;
    return s;
  }

  function orderMoves(moves, ttBest) {
    moves.sort((a, b) => scoreMoveForOrdering(b, ttBest) - scoreMoveForOrdering(a, ttBest));
  }

  function createSearchContext(timeLimitMs) {
    return {
      nodes: 0,
      aborted: false,
      deadline: performance.now() + timeLimitMs,
    };
  }

  function checkTimeout(ctx) {
    if ((ctx.nodes & 511) === 0 && performance.now() >= ctx.deadline) {
      ctx.aborted = true;
    }
    return ctx.aborted;
  }

  function quiescence(state, alpha, beta, qDepth, ctx) {
    ctx.nodes++;
    if (checkTimeout(ctx)) return 0;

    const standPat = evaluateBoard(state);
    if (standPat >= beta) return beta;
    if (alpha < standPat) alpha = standPat;
    if (qDepth <= 0) return alpha;

    const allMoves = E.generateLegalMoves(state);
    const captures = [];
    for (let i = 0; i < allMoves.length; i++) {
      const m = allMoves[i];
      if (m.captured || m.promo) captures.push(m);
    }
    orderMoves(captures, null);

    for (let i = 0; i < captures.length; i++) {
      const m = captures[i];
      const undo = E.applyMoveInPlace(state, m);
      const score = -quiescence(state, -beta, -alpha, qDepth - 1, ctx);
      E.revertMoveInPlace(state, m, undo);
      if (ctx.aborted) return 0;
      if (score >= beta) return beta;
      if (score > alpha) alpha = score;
    }
    return alpha;
  }

  function negamax(state, depth, ply, alpha, beta, ctx, useQuiescence) {
    ctx.nodes++;
    if (checkTimeout(ctx)) return 0;

    if (depth <= 0) {
      return useQuiescence ? quiescence(state, alpha, beta, 3, ctx) : evaluateBoard(state);
    }

    const moves = E.generateLegalMoves(state);
    if (moves.length === 0) {
      if (E.isKingInCheck(state.board, state.turn)) {
        return -50000 + ply;
      }
      return 0; // Stalemate
    }

    if (E.isInsufficientMaterial(state.board) || state.halfmove >= 100) {
      return 0;
    }

    orderMoves(moves, null);

    let bestScore = -Infinity;
    for (let i = 0; i < moves.length; i++) {
      const m = moves[i];
      const undo = E.applyMoveInPlace(state, m);
      const score = -negamax(state, depth - 1, ply + 1, -beta, -alpha, ctx, useQuiescence);
      E.revertMoveInPlace(state, m, undo);

      if (ctx.aborted) return 0;
      if (score > bestScore) bestScore = score;
      if (score > alpha) alpha = score;
      if (alpha >= beta) break;
    }
    return bestScore;
  }

  const DIFFICULTIES = {
    casual: { label: "Casual", maxDepth: 2, timeMs: 360, quiescence: false, noiseCp: 55 },
    club: { label: "Club", maxDepth: 3, timeMs: 600, quiescence: true, noiseCp: 12 },
    master: { label: "Blitz Master", maxDepth: 4, timeMs: 850, quiescence: true, noiseCp: 0 },
  };

  function chooseBestMove(originalState, difficultyKey = "club") {
    const cfg = DIFFICULTIES[difficultyKey] || DIFFICULTIES.club;
    const state = E.cloneState(originalState);
    const legal = E.generateLegalMoves(state);
    if (legal.length === 0) return null;
    if (legal.length === 1) return legal[0];

    const ctx = createSearchContext(cfg.timeMs);
    let bestMove = legal[0];
    let lastCompletedScores = null;

    for (let depth = 1; depth <= cfg.maxDepth; depth++) {
      orderMoves(legal, bestMove);
      let alpha = -Infinity;
      const beta = Infinity;
      let iterBestMove = legal[0];
      let iterBestScore = -Infinity;
      const iterScores = [];

      for (let i = 0; i < legal.length; i++) {
        const m = legal[i];
        const undo = E.applyMoveInPlace(state, m);
        const score = -negamax(state, depth - 1, 1, -beta, -alpha, ctx, cfg.quiescence);
        E.revertMoveInPlace(state, m, undo);

        if (ctx.aborted) break;
        iterScores.push({ move: m, score });
        if (score > iterBestScore) {
          iterBestScore = score;
          iterBestMove = m;
        }
        if (score > alpha) alpha = score;
      }

      if (ctx.aborted) break;
      bestMove = iterBestMove;
      lastCompletedScores = iterScores;
      if (iterBestScore > 45000) break; // Forced mate found
    }

    // For Casual (or slight variety in Club), optionally pick among near-top moves within noiseCp
    if (cfg.noiseCp > 0 && lastCompletedScores && lastCompletedScores.length > 1) {
      lastCompletedScores.sort((a, b) => b.score - a.score);
      const topScore = lastCompletedScores[0].score;
      const candidates = lastCompletedScores.filter((item) => topScore - item.score <= cfg.noiseCp);
      if (candidates.length > 1) {
        return candidates[Math.floor(Math.random() * candidates.length)].move;
      }
    }

    return bestMove;
  }

  function getBestMoveHint(state) {
    return chooseBestMove(state, "master");
  }

  global.ChessAI = {
    DIFFICULTIES,
    chooseBestMove,
    getBestMoveHint,
  };
})(window);
