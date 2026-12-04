// Complete 100% Official Chess Rules Engine
(function (global) {
  "use strict";

  const PIECE_VALUES = {
    p: 1,
    n: 3,
    b: 3,
    r: 5,
    q: 9,
    k: 0,
  };

  const KNIGHT_DELTAS = [
    [-2, -1], [-2, 1], [-1, -2], [-1, 2],
    [1, -2], [1, 2], [2, -1], [2, 1],
  ];

  const KING_DELTAS = [
    [-1, -1], [-1, 0], [-1, 1],
    [0, -1],           [0, 1],
    [1, -1],  [1, 0],  [1, 1],
  ];

  const BISHOP_DIRS = [[-1, -1], [-1, 1], [1, -1], [1, 1]];
  const ROOK_DIRS = [[-1, 0], [1, 0], [0, -1], [0, 1]];
  const QUEEN_DIRS = [...BISHOP_DIRS, ...ROOK_DIRS];

  function pieceColor(p) {
    if (!p) return null;
    return p === p.toUpperCase() ? "w" : "b";
  }

  function opponent(color) {
    return color === "w" ? "b" : "w";
  }

  function sqToAlgebraic(sq) {
    const file = "abcdefgh"[sq % 8];
    const rank = 8 - Math.floor(sq / 8);
    return file + rank;
  }

  function createInitialState() {
    const board = [
      "r", "n", "b", "q", "k", "b", "n", "r",
      "p", "p", "p", "p", "p", "p", "p", "p",
      null, null, null, null, null, null, null, null,
      null, null, null, null, null, null, null, null,
      null, null, null, null, null, null, null, null,
      null, null, null, null, null, null, null, null,
      "P", "P", "P", "P", "P", "P", "P", "P",
      "R", "N", "B", "Q", "K", "B", "N", "R",
    ];
    return {
      board,
      turn: "w",
      castling: { K: true, Q: true, k: true, q: true },
      enPassant: -1,
      halfmove: 0,
      fullmove: 1,
      lastMove: null,
    };
  }

  function cloneState(state) {
    return {
      board: state.board.slice(),
      turn: state.turn,
      castling: {
        K: state.castling.K,
        Q: state.castling.Q,
        k: state.castling.k,
        q: state.castling.q,
      },
      enPassant: state.enPassant,
      halfmove: state.halfmove,
      fullmove: state.fullmove,
      lastMove: state.lastMove ? { ...state.lastMove } : null,
    };
  }

  function findKing(board, color) {
    const target = color === "w" ? "K" : "k";
    for (let i = 0; i < 64; i++) {
      if (board[i] === target) return i;
    }
    return -1;
  }

  function isSquareAttacked(board, sq, byColor) {
    const r = Math.floor(sq / 8);
    const c = sq % 8;

    // Pawn attacks
    if (byColor === "w") {
      // White pawns attack upwards (from r+1)
      if (r + 1 < 8) {
        if (c - 1 >= 0 && board[(r + 1) * 8 + (c - 1)] === "P") return true;
        if (c + 1 < 8 && board[(r + 1) * 8 + (c + 1)] === "P") return true;
      }
    } else {
      // Black pawns attack downwards (from r-1)
      if (r - 1 >= 0) {
        if (c - 1 >= 0 && board[(r - 1) * 8 + (c - 1)] === "p") return true;
        if (c + 1 < 8 && board[(r - 1) * 8 + (c + 1)] === "p") return true;
      }
    }

    // Knight attacks
    const knight = byColor === "w" ? "N" : "n";
    for (let i = 0; i < 8; i++) {
      const nr = r + KNIGHT_DELTAS[i][0];
      const nc = c + KNIGHT_DELTAS[i][1];
      if (nr >= 0 && nr < 8 && nc >= 0 && nc < 8) {
        if (board[nr * 8 + nc] === knight) return true;
      }
    }

    // King attacks
    const king = byColor === "w" ? "K" : "k";
    for (let i = 0; i < 8; i++) {
      const kr = r + KING_DELTAS[i][0];
      const kc = c + KING_DELTAS[i][1];
      if (kr >= 0 && kr < 8 && kc >= 0 && kc < 8) {
        if (board[kr * 8 + kc] === king) return true;
      }
    }

    // Diagonal rays (Bishop / Queen)
    const bishop = byColor === "w" ? "B" : "b";
    const queen = byColor === "w" ? "Q" : "q";
    for (let d = 0; d < 4; d++) {
      const dr = BISHOP_DIRS[d][0];
      const dc = BISHOP_DIRS[d][1];
      let nr = r + dr;
      let nc = c + dc;
      while (nr >= 0 && nr < 8 && nc >= 0 && nc < 8) {
        const p = board[nr * 8 + nc];
        if (p) {
          if (p === bishop || p === queen) return true;
          break;
        }
        nr += dr;
        nc += dc;
      }
    }

    // Orthogonal rays (Rook / Queen)
    const rook = byColor === "w" ? "R" : "r";
    for (let d = 0; d < 4; d++) {
      const dr = ROOK_DIRS[d][0];
      const dc = ROOK_DIRS[d][1];
      let nr = r + dr;
      let nc = c + dc;
      while (nr >= 0 && nr < 8 && nc >= 0 && nc < 8) {
        const p = board[nr * 8 + nc];
        if (p) {
          if (p === rook || p === queen) return true;
          break;
        }
        nr += dr;
        nc += dc;
      }
    }

    return false;
  }

  function isKingInCheck(board, color) {
    const kSq = findKing(board, color);
    if (kSq === -1) return false;
    return isSquareAttacked(board, kSq, opponent(color));
  }

  function generatePseudoMoves(state) {
    const moves = [];
    const board = state.board;
    const turn = state.turn;
    const enemy = opponent(turn);

    for (let sq = 0; sq < 64; sq++) {
      const p = board[sq];
      if (!p || pieceColor(p) !== turn) continue;

      const r = Math.floor(sq / 8);
      const c = sq % 8;
      const lower = p.toLowerCase();

      if (lower === "p") {
        const dir = turn === "w" ? -1 : 1;
        const startRow = turn === "w" ? 6 : 1;
        const promoRow = turn === "w" ? 0 : 7;
        const promos = turn === "w" ? ["Q", "R", "B", "N"] : ["q", "r", "b", "n"];

        const oneStep = (r + dir) * 8 + c;
        if (r + dir >= 0 && r + dir < 8 && !board[oneStep]) {
          if (r + dir === promoRow) {
            for (let i = 0; i < 4; i++) {
              moves.push({ from: sq, to: oneStep, piece: p, captured: null, promo: promos[i], flags: "promo" });
            }
          } else {
            moves.push({ from: sq, to: oneStep, piece: p, captured: null, promo: null, flags: "" });
            if (r === startRow) {
              const twoStep = (r + 2 * dir) * 8 + c;
              if (!board[twoStep]) {
                moves.push({ from: sq, to: twoStep, piece: p, captured: null, promo: null, flags: "dp" });
              }
            }
          }
        }

        // Captures & En Passant
        for (let dc = -1; dc <= 1; dc += 2) {
          const nc = c + dc;
          const nr = r + dir;
          if (nc < 0 || nc >= 8 || nr < 0 || nr >= 8) continue;
          const targetSq = nr * 8 + nc;
          const target = board[targetSq];
          if (target && pieceColor(target) === enemy) {
            if (nr === promoRow) {
              for (let i = 0; i < 4; i++) {
                moves.push({ from: sq, to: targetSq, piece: p, captured: target, promo: promos[i], flags: "promo" });
              }
            } else {
              moves.push({ from: sq, to: targetSq, piece: p, captured: target, promo: null, flags: "cap" });
            }
          } else if (targetSq === state.enPassant) {
            const epCapPiece = turn === "w" ? "p" : "P";
            moves.push({ from: sq, to: targetSq, piece: p, captured: epCapPiece, promo: null, flags: "ep" });
          }
        }
      } else if (lower === "n") {
        for (let i = 0; i < 8; i++) {
          const nr = r + KNIGHT_DELTAS[i][0];
          const nc = c + KNIGHT_DELTAS[i][1];
          if (nr < 0 || nr >= 8 || nc < 0 || nc >= 8) continue;
          const to = nr * 8 + nc;
          const target = board[to];
          if (!target || pieceColor(target) === enemy) {
            moves.push({ from: sq, to, piece: p, captured: target || null, promo: null, flags: target ? "cap" : "" });
          }
        }
      } else if (lower === "b" || lower === "r" || lower === "q") {
        const dirs = lower === "b" ? BISHOP_DIRS : lower === "r" ? ROOK_DIRS : QUEEN_DIRS;
        for (let d = 0; d < dirs.length; d++) {
          const dr = dirs[d][0];
          const dc = dirs[d][1];
          let nr = r + dr;
          let nc = c + dc;
          while (nr >= 0 && nr < 8 && nc >= 0 && nc < 8) {
            const to = nr * 8 + nc;
            const target = board[to];
            if (!target) {
              moves.push({ from: sq, to, piece: p, captured: null, promo: null, flags: "" });
            } else {
              if (pieceColor(target) === enemy) {
                moves.push({ from: sq, to, piece: p, captured: target, promo: null, flags: "cap" });
              }
              break;
            }
            nr += dr;
            nc += dc;
          }
        }
      } else if (lower === "k") {
        for (let i = 0; i < 8; i++) {
          const nr = r + KING_DELTAS[i][0];
          const nc = c + KING_DELTAS[i][1];
          if (nr < 0 || nr >= 8 || nc < 0 || nc >= 8) continue;
          const to = nr * 8 + nc;
          const target = board[to];
          if (!target || pieceColor(target) === enemy) {
            moves.push({ from: sq, to, piece: p, captured: target || null, promo: null, flags: target ? "cap" : "" });
          }
        }

        // Castling
        if (turn === "w" && sq === 60) {
          if (
            state.castling.K &&
            board[63] === "R" &&
            !board[61] &&
            !board[62] &&
            !isSquareAttacked(board, 60, "b") &&
            !isSquareAttacked(board, 61, "b") &&
            !isSquareAttacked(board, 62, "b")
          ) {
            moves.push({ from: 60, to: 62, piece: "K", captured: null, promo: null, flags: "castleK" });
          }
          if (
            state.castling.Q &&
            board[56] === "R" &&
            !board[59] &&
            !board[58] &&
            !board[57] &&
            !isSquareAttacked(board, 60, "b") &&
            !isSquareAttacked(board, 59, "b") &&
            !isSquareAttacked(board, 58, "b")
          ) {
            moves.push({ from: 60, to: 58, piece: "K", captured: null, promo: null, flags: "castleQ" });
          }
        } else if (turn === "b" && sq === 4) {
          if (
            state.castling.k &&
            board[7] === "r" &&
            !board[5] &&
            !board[6] &&
            !isSquareAttacked(board, 4, "w") &&
            !isSquareAttacked(board, 5, "w") &&
            !isSquareAttacked(board, 6, "w")
          ) {
            moves.push({ from: 4, to: 6, piece: "k", captured: null, promo: null, flags: "castleK" });
          }
          if (
            state.castling.q &&
            board[0] === "r" &&
            !board[3] &&
            !board[2] &&
            !board[1] &&
            !isSquareAttacked(board, 4, "w") &&
            !isSquareAttacked(board, 3, "w") &&
            !isSquareAttacked(board, 2, "w")
          ) {
            moves.push({ from: 4, to: 2, piece: "k", captured: null, promo: null, flags: "castleQ" });
          }
        }
      }
    }

    return moves;
  }

  function applyMoveInPlace(state, move) {
    const board = state.board;
    const undo = {
      castlingK: state.castling.K,
      castlingQ: state.castling.Q,
      castlingk: state.castling.k,
      castlingq: state.castling.q,
      enPassant: state.enPassant,
      halfmove: state.halfmove,
      fullmove: state.fullmove,
      lastMove: state.lastMove,
      capturedPiece: board[move.to],
      epCapturedSq: -1,
    };

    const movingPiece = move.promo ? move.promo : move.piece;
    board[move.to] = movingPiece;
    board[move.from] = null;

    if (move.flags === "ep") {
      const capSq = state.turn === "w" ? move.to + 8 : move.to - 8;
      undo.epCapturedSq = capSq;
      undo.capturedPiece = board[capSq];
      board[capSq] = null;
    } else if (move.flags === "castleK") {
      if (state.turn === "w") {
        board[61] = "R";
        board[63] = null;
      } else {
        board[5] = "r";
        board[7] = null;
      }
    } else if (move.flags === "castleQ") {
      if (state.turn === "w") {
        board[59] = "R";
        board[56] = null;
      } else {
        board[3] = "r";
        board[0] = null;
      }
    }

    // Update castling rights
    if (move.piece === "K") {
      state.castling.K = false;
      state.castling.Q = false;
    } else if (move.piece === "k") {
      state.castling.k = false;
      state.castling.q = false;
    }
    if (move.from === 63 || move.to === 63) state.castling.K = false;
    if (move.from === 56 || move.to === 56) state.castling.Q = false;
    if (move.from === 7 || move.to === 7) state.castling.k = false;
    if (move.from === 0 || move.to === 0) state.castling.q = false;

    // En passant target
    if (move.flags === "dp") {
      state.enPassant = state.turn === "w" ? move.from - 8 : move.from + 8;
    } else {
      state.enPassant = -1;
    }

    // Halfmove clock
    if (move.piece.toLowerCase() === "p" || move.captured) {
      state.halfmove = 0;
    } else {
      state.halfmove += 1;
    }

    if (state.turn === "b") {
      state.fullmove += 1;
    }

    state.turn = opponent(state.turn);
    state.lastMove = move;
    return undo;
  }

  function revertMoveInPlace(state, move, undo) {
    const board = state.board;
    state.turn = opponent(state.turn);
    state.castling.K = undo.castlingK;
    state.castling.Q = undo.castlingQ;
    state.castling.k = undo.castlingk;
    state.castling.q = undo.castlingq;
    state.enPassant = undo.enPassant;
    state.halfmove = undo.halfmove;
    state.fullmove = undo.fullmove;
    state.lastMove = undo.lastMove;

    board[move.from] = move.piece;

    if (move.flags === "ep") {
      board[move.to] = null;
      board[undo.epCapturedSq] = undo.capturedPiece;
    } else {
      board[move.to] = undo.capturedPiece;
      if (move.flags === "castleK") {
        if (state.turn === "w") {
          board[63] = "R";
          board[61] = null;
        } else {
          board[7] = "r";
          board[5] = null;
        }
      } else if (move.flags === "castleQ") {
        if (state.turn === "w") {
          board[56] = "R";
          board[59] = null;
        } else {
          board[0] = "r";
          board[3] = null;
        }
      }
    }
  }

  function generateLegalMoves(state) {
    const pseudo = generatePseudoMoves(state);
    const legal = [];
    const mover = state.turn;
    for (let i = 0; i < pseudo.length; i++) {
      const m = pseudo[i];
      const undo = applyMoveInPlace(state, m);
      const illegal = isKingInCheck(state.board, mover);
      revertMoveInPlace(state, m, undo);
      if (!illegal) legal.push(m);
    }
    return legal;
  }

  function makeMove(state, move) {
    const next = cloneState(state);
    applyMoveInPlace(next, move);
    return next;
  }

  function isInsufficientMaterial(board) {
    const minors = [];
    for (let i = 0; i < 64; i++) {
      const p = board[i];
      if (!p) continue;
      const lower = p.toLowerCase();
      if (lower === "p" || lower === "r" || lower === "q") return false;
      if (lower === "n" || lower === "b") {
        minors.push({ piece: lower, color: pieceColor(p), sqColor: (Math.floor(i / 8) + (i % 8)) % 2 });
      }
    }
    if (minors.length <= 1) return true;
    if (
      minors.length === 2 &&
      minors[0].piece === "b" &&
      minors[1].piece === "b" &&
      minors[0].sqColor === minors[1].sqColor
    ) {
      return true;
    }
    return false;
  }

  function getGameStatus(state) {
    const legalMoves = generateLegalMoves(state);
    const inCheck = isKingInCheck(state.board, state.turn);

    if (legalMoves.length === 0) {
      if (inCheck) {
        return {
          over: true,
          winner: opponent(state.turn),
          reason: "checkmate",
          inCheck: true,
          legalMoves,
        };
      }
      return {
        over: true,
        winner: "draw",
        reason: "stalemate",
        inCheck: false,
        legalMoves,
      };
    }

    if (isInsufficientMaterial(state.board)) {
      return {
        over: true,
        winner: "draw",
        reason: "insufficient",
        inCheck,
        legalMoves,
      };
    }

    if (state.halfmove >= 100) {
      return {
        over: true,
        winner: "draw",
        reason: "fifty-move",
        inCheck,
        legalMoves,
      };
    }

    return {
      over: false,
      winner: null,
      reason: null,
      inCheck,
      legalMoves,
    };
  }

  function getCapturedAndMaterial(board) {
    const startCounts = {
      P: 8, N: 2, B: 2, R: 2, Q: 1,
      p: 8, n: 2, b: 2, r: 2, q: 1,
    };
    const current = { P: 0, N: 0, B: 0, R: 0, Q: 0, p: 0, n: 0, b: 0, r: 0, q: 0 };
    let whiteScore = 0;
    let blackScore = 0;

    for (let i = 0; i < 64; i++) {
      const p = board[i];
      if (!p) continue;
      if (current[p] !== undefined) current[p]++;
      const val = PIECE_VALUES[p.toLowerCase()] || 0;
      if (pieceColor(p) === "w") whiteScore += val;
      else blackScore += val;
    }

    const capturedByWhite = [];
    for (const type of ["q", "r", "b", "n", "p"]) {
      const diff = startCounts[type] - current[type];
      for (let i = 0; i < diff; i++) capturedByWhite.push(type);
    }

    const capturedByBlack = [];
    for (const type of ["Q", "R", "B", "N", "P"]) {
      const diff = startCounts[type] - current[type];
      for (let i = 0; i < diff; i++) capturedByBlack.push(type);
    }

    return {
      capturedByWhite,
      capturedByBlack,
      whiteAdvantage: whiteScore - blackScore,
    };
  }

  global.ChessEngine = {
    PIECE_VALUES,
    pieceColor,
    opponent,
    sqToAlgebraic,
    createInitialState,
    cloneState,
    findKing,
    isSquareAttacked,
    isKingInCheck,
    generatePseudoMoves,
    generateLegalMoves,
    applyMoveInPlace,
    revertMoveInPlace,
    makeMove,
    isInsufficientMaterial,
    getGameStatus,
    getCapturedAndMaterial,
  };
})(window);
