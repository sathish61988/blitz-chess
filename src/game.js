// 3-Minute Blitz Chess — Game Controller, 4 Modes & TapZone Economy Integration
(function (global) {
  "use strict";

  try { window.Telegram?.WebApp?.ready(); } catch (_) {}

  const E = global.ChessEngine;
  const AI = global.ChessAI;
  const P = global.ChessPieces;
  const A = global.BlitzAudio;
  const ECO = global.BlitzEconomy;

  const INITIAL_CLOCK_MS = 180000; // 03:00

  const state = {
    screen: "start", // "start" | "game"
    mode: "free", // "free" | "solo" | "1v1" | "tournament"
    tourneyRound: 1, // 1 = Semifinal, 2 = Final
    chess: E.createInitialState(),
    status: null,
    playerColor: "w",
    difficulty: "club",
    clocksMs: { w: INITIAL_CLOCK_MS, b: INITIAL_CLOCK_MS },
    matchStarted: false,
    paused: false,
    gameOver: false,
    aiThinking: false,
    adInFlight: false,
    selectedSq: -1,
    hintMove: null,
    pendingPromo: null,
    lastTickMs: 0,
    lastLowSec: { w: 10, b: 10 },
    matchToken: 0,
  };

  // Screens & HUD
  const screenStart = document.getElementById("screen-start");
  const screenGame = document.getElementById("screen-game");
  const elHudCoins = document.getElementById("tzHudCoins");
  const elHudWallet = document.getElementById("tzHudWallet");
  const elSoloCap = document.getElementById("lbl-solo-cap");
  const elTourneyCap = document.getElementById("lbl-tourney-cap");
  const elFriendInput = document.getElementById("input-friend-code");

  const elBoard = document.getElementById("chessboard");
  const elStatusBanner = document.getElementById("status-banner");
  const elClockPlayer = document.getElementById("clock-player");
  const elClockOpponent = document.getElementById("clock-opponent");
  const elHudPlayer = document.getElementById("hud-player");
  const elHudOpponent = document.getElementById("hud-opponent");
  const elLblPlayerName = document.getElementById("lbl-player-name");
  const elLblOpponentName = document.getElementById("lbl-opponent-name");
  const elCapturedPlayer = document.getElementById("captured-player");
  const elCapturedOpponent = document.getElementById("captured-opponent");
  const elAdvPlayer = document.getElementById("adv-player");
  const elAdvOpponent = document.getElementById("adv-opponent");
  const elThinkingDot = document.getElementById("ai-thinking-dot");
  const elModeBadge = document.getElementById("lbl-mode-badge");

  const btnMute = document.getElementById("btn-mute");
  const btnStartMute = document.getElementById("btn-start-mute");
  const btnCameraToggle = document.getElementById("btn-camera-toggle");
  const elBoardPerspective = document.getElementById("boardPerspective");
  const elBoardFrame = document.getElementById("boardFrame");
  const elFxLayer = document.getElementById("fx-layer");
  const btnHint = document.getElementById("btn-hint");
  const lblHintText = document.getElementById("lbl-hint-text");
  const lblHintChip = document.getElementById("lbl-hint-chip");

  const modalPromo = document.getElementById("modal-promotion");
  const elPromoOptions = document.getElementById("promo-options");
  const modalGameOver = document.getElementById("modal-gameover");
  const elPrizeWonPill = document.getElementById("gameover-prize-pill");
  const btnPlayAgain = document.getElementById("btn-play-again");
  const modalAd = document.getElementById("modal-ad");
  const elToast = document.getElementById("tz-toast");

  let toastTimer = null;
  function showToast(msg) {
    if (!elToast) return;
    elToast.textContent = msg;
    elToast.classList.remove("hidden");
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      elToast.classList.add("hidden");
    }, 2600);
  }

  function formatClock(ms) {
    const clamped = Math.max(0, Math.ceil(ms / 1000));
    const mins = Math.floor(clamped / 60);
    const secs = clamped % 60;
    return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  }

  function updateMuteButtons() {
    const muted = A.isMuted();
    const icon = muted ? "🔇" : "🔊";
    if (btnMute) {
      btnMute.textContent = icon;
      btnMute.setAttribute("aria-pressed", String(!muted));
    }
    if (btnStartMute) {
      btnStartMute.textContent = icon;
      btnStartMute.setAttribute("aria-pressed", String(!muted));
    }
  }

  function showScreen(target) {
    state.screen = target;
    if (target === "start") {
      screenStart.classList.remove("hidden");
      screenGame.classList.add("hidden");
      state.paused = false;
      state.aiThinking = false;
      modalGameOver.classList.add("hidden");
      modalPromo.classList.add("hidden");
    } else {
      screenStart.classList.add("hidden");
      screenGame.classList.remove("hidden");
    }
  }

  function getModeBadgeText() {
    if (state.mode === "solo") return "SOLO PRIZE · 3:00";
    if (state.mode === "1v1") return "1V1 CHALLENGE · 3:00";
    if (state.mode === "tournament") {
      return state.tourneyRound === 1 ? "TOURNEY SF · 3:00" : "TOURNEY FINAL · 3:00";
    }
    return "FREE PLAY · 3:00";
  }

  function initMatch({ mode = state.mode, tourneyRound = 1 } = {}) {
    state.matchToken += 1;
    state.mode = mode;
    state.tourneyRound = tourneyRound;
    state.chess = E.createInitialState();
    state.status = E.getGameStatus(state.chess);
    state.clocksMs = { w: INITIAL_CLOCK_MS, b: INITIAL_CLOCK_MS };
    state.matchStarted = false;
    state.paused = false;
    state.gameOver = false;
    state.aiThinking = false;
    state.selectedSq = -1;
    state.hintMove = null;
    state.pendingPromo = null;
    state.lastTickMs = performance.now();
    state.lastLowSec = { w: 10, b: 10 };
    if (typeof A.setTension === "function") A.setTension(false);

    modalPromo.classList.add("hidden");
    modalGameOver.classList.add("hidden");
    elPrizeWonPill.classList.add("hidden");

    const diffLabel = (AI.DIFFICULTIES[state.difficulty] && AI.DIFFICULTIES[state.difficulty].label) || "Club";
    elModeBadge.textContent = getModeBadgeText();
    elLblPlayerName.textContent = `You (${state.playerColor === "w" ? "White" : "Black"})`;
    elLblOpponentName.textContent =
      state.mode === "tournament"
        ? `${state.tourneyRound === 1 ? "Semifinalist" : "Finalist"} AI · ${diffLabel}`
        : `Blitz AI · ${diffLabel}`;

    const isFree = state.mode === "free";
    lblHintText.textContent = isFree ? "💡 Best Move Hint" : "💡 Hint (Free Play)";
    lblHintChip.classList.toggle("hidden", !isFree);

    showScreen("game");
    renderAll();

    if (state.playerColor === "b") {
      scheduleAiTurn();
    }
  }

  function renderCapturedAndMaterial() {
    const info = E.getCapturedAndMaterial(state.chess.board);
    const playerIsWhite = state.playerColor === "w";
    const playerCaps = playerIsWhite ? info.capturedByWhite : info.capturedByBlack;
    const oppCaps = playerIsWhite ? info.capturedByBlack : info.capturedByWhite;

    elCapturedPlayer.innerHTML = playerCaps
      .map((p) => `<span class="captured-mini">${P.buildPieceSvg(p)}</span>`)
      .join("");
    elCapturedOpponent.innerHTML = oppCaps
      .map((p) => `<span class="captured-mini">${P.buildPieceSvg(p)}</span>`)
      .join("");

    const playerAdv = playerIsWhite ? info.whiteAdvantage : -info.whiteAdvantage;
    if (playerAdv > 0) {
      elAdvPlayer.textContent = `+${playerAdv}`;
      elAdvPlayer.classList.remove("hidden");
    } else {
      elAdvPlayer.classList.add("hidden");
    }

    if (playerAdv < 0) {
      elAdvOpponent.textContent = `+${-playerAdv}`;
      elAdvOpponent.classList.remove("hidden");
    } else {
      elAdvOpponent.classList.add("hidden");
    }
  }

  function renderClocks() {
    const pColor = state.playerColor;
    const oColor = E.opponent(pColor);
    const pMs = state.clocksMs[pColor];
    const oMs = state.clocksMs[oColor];

    elClockPlayer.textContent = formatClock(pMs);
    elClockOpponent.textContent = formatClock(oMs);

    const isPlayerTurn = !state.gameOver && state.chess.turn === pColor;
    const isOppTurn = !state.gameOver && state.chess.turn === oColor;

    elHudPlayer.classList.toggle("active-turn", isPlayerTurn);
    elHudOpponent.classList.toggle("active-turn", isOppTurn);

    elClockPlayer.classList.toggle("frozen", !state.matchStarted && !state.gameOver);
    elClockOpponent.classList.toggle("frozen", !state.matchStarted && !state.gameOver);

    elClockPlayer.classList.toggle("running", state.matchStarted && isPlayerTurn && !state.paused);
    elClockOpponent.classList.toggle("running", state.matchStarted && isOppTurn && !state.paused);

    elClockPlayer.classList.toggle("low-time", state.matchStarted && pMs <= 20000 && !state.gameOver);
    elClockOpponent.classList.toggle("low-time", state.matchStarted && oMs <= 20000 && !state.gameOver);
  }

  function renderStatusBanner() {
    if (state.gameOver) return;
    elThinkingDot.classList.toggle("hidden", !state.aiThinking);

    if (!state.matchStarted) {
      elStatusBanner.textContent = "Your turn · Clocks start on your first move";
      elStatusBanner.classList.remove("alert");
    } else if (state.status && state.status.inCheck) {
      const who = state.chess.turn === state.playerColor ? "You are in CHECK!" : "Blitz AI is in CHECK!";
      elStatusBanner.textContent = `⚠️ ${who}`;
      elStatusBanner.classList.add("alert");
    } else {
      elStatusBanner.classList.remove("alert");
      elStatusBanner.textContent =
        state.chess.turn === state.playerColor ? "Your turn" : "Blitz AI is thinking...";
    }

    const canHint =
      state.mode === "free" &&
      !state.gameOver &&
      !state.aiThinking &&
      !state.adInFlight &&
      state.chess.turn === state.playerColor;
    btnHint.disabled = !canHint;
  }

  function renderBoard() {
    const board = state.chess.board;
    const legal = state.status ? state.status.legalMoves : [];
    const selectedMoves =
      state.selectedSq !== -1 ? legal.filter((m) => m.from === state.selectedSq) : [];
    const targetMap = new Map();
    for (const m of selectedMoves) {
      if (!targetMap.has(m.to)) targetMap.set(m.to, m);
    }

    const checkedKingSq =
      state.status && state.status.inCheck ? E.findKing(board, state.chess.turn) : -1;
    const lastMove = state.chess.lastMove;
    const flipped = state.playerColor === "b";

    const frag = document.createDocumentFragment();

    for (let viewIdx = 0; viewIdx < 64; viewIdx++) {
      const vr = Math.floor(viewIdx / 8);
      const vc = viewIdx % 8;
      const r = flipped ? 7 - vr : vr;
      const c = flipped ? 7 - vc : vc;
      const sq = r * 8 + c;

      const isLight = (r + c) % 2 === 0;
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `sq ${isLight ? "sq--light" : "sq--dark"}`;
      btn.dataset.sq = String(sq);

      const fileChar = "abcdefgh"[c];
      const rankChar = String(8 - r);
      btn.setAttribute("aria-label", `${fileChar}${rankChar}`);

      if (sq === state.selectedSq) btn.classList.add("sq--selected");
      if (lastMove && (sq === lastMove.from || sq === lastMove.to)) btn.classList.add("sq--last");
      if (sq === checkedKingSq) btn.classList.add("sq--check");
      if (state.hintMove && (sq === state.hintMove.from || sq === state.hintMove.to)) {
        btn.classList.add("sq--hint");
      }

      if (vc === 0) {
        const rankEl = document.createElement("span");
        rankEl.className = "sq-coord-rank";
        rankEl.textContent = rankChar;
        btn.appendChild(rankEl);
      }
      if (vr === 7) {
        const fileEl = document.createElement("span");
        fileEl.className = "sq-coord-file";
        fileEl.textContent = fileChar;
        btn.appendChild(fileEl);
      }

      const piece = board[sq];
      if (piece) {
        btn.insertAdjacentHTML("beforeend", P.buildPieceSvg(piece));
      }

      const targetMove = targetMap.get(sq);
      if (targetMove) {
        const indicator = document.createElement("span");
        indicator.className = piece || targetMove.flags === "ep" ? "legal-cap" : "legal-dot";
        btn.appendChild(indicator);
      }

      frag.appendChild(btn);
    }

    elBoard.innerHTML = "";
    elBoard.appendChild(frag);
  }

  function renderAll() {
    renderBoard();
    renderCapturedAndMaterial();
    renderClocks();
    renderStatusBanner();
  }

  function handleSquareTap(sq) {
    A.unlock();
    if (
      state.screen !== "game" ||
      state.gameOver ||
      state.paused ||
      state.aiThinking ||
      state.adInFlight ||
      state.pendingPromo ||
      state.chess.turn !== state.playerColor
    ) {
      return;
    }

    const piece = state.chess.board[sq];
    const legal = state.status.legalMoves;

    if (state.selectedSq !== -1) {
      if (sq === state.selectedSq) {
        state.selectedSq = -1;
        renderBoard();
        return;
      }

      const matching = legal.filter((m) => m.from === state.selectedSq && m.to === sq);
      if (matching.length > 0) {
        if (matching.length > 1 || matching[0].promo) {
          openPromotionSelector(matching);
        } else {
          executeMove(matching[0], true);
        }
        return;
      }
    }

    if (piece && E.pieceColor(piece) === state.playerColor) {
      const hasMoves = legal.some((m) => m.from === sq);
      state.selectedSq = sq;
      if (hasMoves) A.playSelect();
      renderBoard();
    } else if (state.selectedSq !== -1) {
      state.selectedSq = -1;
      renderBoard();
    }
  }

  function openPromotionSelector(promoMoves) {
    state.pendingPromo = promoMoves;
    elPromoOptions.innerHTML = "";
    for (const move of promoMoves) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "promo-btn";
      btn.innerHTML = P.buildPieceSvg(move.promo);
      btn.addEventListener("click", () => {
        modalPromo.classList.add("hidden");
        state.pendingPromo = null;
        executeMove(move, true);
      });
      elPromoOptions.appendChild(btn);
    }
    modalPromo.classList.remove("hidden");
  }

  function sqToViewPos(sq) {
    const r = Math.floor(sq / 8);
    const c = sq % 8;
    const flipped = state.playerColor === "b";
    const vr = flipped ? 7 - r : r;
    const vc = flipped ? 7 - c : c;
    return { vr, vc };
  }

  function animatePieceGlide(move) {
    if (!elFxLayer || !move) return;
    const fromPos = sqToViewPos(move.from);
    const toPos = sqToViewPos(move.to);
    const cellPct = 12.5;
    const ghost = document.createElement("div");
    ghost.className = "fx-glide-piece";
    ghost.style.width = `${cellPct}%`;
    ghost.style.height = `${cellPct}%`;
    ghost.style.left = `${fromPos.vc * cellPct}%`;
    ghost.style.top = `${fromPos.vr * cellPct}%`;
    ghost.innerHTML = P.buildPieceSvg(move.promo || move.piece);
    elFxLayer.appendChild(ghost);

    const dx = (toPos.vc - fromPos.vc) * 100;
    const dy = (toPos.vr - fromPos.vr) * 100;
    requestAnimationFrame(() => {
      ghost.style.transform = `translate(${dx}%, ${dy}%)`;
    });
    setTimeout(() => {
      ghost.remove();
    }, 220);
  }

  function spawnCaptureBurst(sq) {
    if (!elFxLayer) return;
    const { vr, vc } = sqToViewPos(sq);
    const cx = (vc + 0.5) * 12.5;
    const cy = (vr + 0.5) * 12.5;
    for (let i = 0; i < 12; i++) {
      const spark = document.createElement("span");
      spark.className = "fx-spark";
      spark.style.left = `${cx}%`;
      spark.style.top = `${cy}%`;
      const angle = (Math.PI * 2 * i) / 12 + Math.random() * 0.3;
      const dist = 18 + Math.random() * 26;
      spark.style.setProperty("--tx", `${Math.cos(angle) * dist}px`);
      spark.style.setProperty("--ty", `${Math.sin(angle) * dist}px`);
      elFxLayer.appendChild(spark);
      setTimeout(() => spark.remove(), 500);
    }
    if (elBoardFrame) {
      elBoardFrame.classList.remove("shake-board");
      void elBoardFrame.offsetWidth;
      elBoardFrame.classList.add("shake-board");
    }
  }

  function spawnCheckmateConfetti() {
    const colors = ["#fcd34d", "#f59e0b", "#00f0ff", "#34d399", "#f8fafc"];
    for (let i = 0; i < 28; i++) {
      const c = document.createElement("span");
      c.className = "fx-confetti";
      c.style.left = `${Math.random() * 100}vw`;
      c.style.background = colors[i % colors.length];
      c.style.animationDelay = `${Math.random() * 0.45}s`;
      c.style.animationDuration = `${1.6 + Math.random() * 1.1}s`;
      document.body.appendChild(c);
      setTimeout(() => c.remove(), 2900);
    }
  }

  function executeMove(move, byPlayer) {
    state.selectedSq = -1;
    state.hintMove = null;

    if (byPlayer && !state.matchStarted) {
      state.matchStarted = true;
      state.lastTickMs = performance.now();
    }

    animatePieceGlide(move);
    if (move.captured) {
      spawnCaptureBurst(move.to);
    }

    state.chess = E.makeMove(state.chess, move);
    state.status = E.getGameStatus(state.chess);

    if (state.status.over) {
      if (move.captured) A.playCapture();
      else A.playMove();
      if (state.status.reason === "checkmate" && state.status.winner === state.playerColor) {
        spawnCheckmateConfetti();
      }
      renderAll();
      finishGame(state.status.winner, state.status.reason);
      return;
    }

    if (state.status.inCheck) {
      A.playCheck();
    } else if (move.promo) {
      A.playPromote();
    } else if (move.flags === "castleK" || move.flags === "castleQ") {
      A.playCastle();
    } else if (move.captured) {
      A.playCapture();
    } else {
      A.playMove();
    }

    renderAll();

    if (state.chess.turn !== state.playerColor) {
      scheduleAiTurn();
    }
  }

  function scheduleAiTurn() {
    if (state.screen !== "game" || state.gameOver || state.paused || state.aiThinking) return;
    if (state.chess.turn === state.playerColor) return;

    state.aiThinking = true;
    renderStatusBanner();
    const token = state.matchToken;

    setTimeout(() => {
      if (token !== state.matchToken || state.gameOver || state.screen !== "game") {
        state.aiThinking = false;
        return;
      }
      if (state.paused || state.adInFlight) {
        state.aiThinking = false;
        renderStatusBanner();
        return;
      }

      const aiMove = AI.chooseBestMove(state.chess, state.difficulty);
      state.aiThinking = false;
      if (aiMove) {
        executeMove(aiMove, false);
      } else {
        renderAll();
      }
    }, 140);
  }

  async function finishGame(winner, reason) {
    state.gameOver = true;
    state.aiThinking = false;
    renderAll();

    const won = winner === state.playerColor;
    const isTourneySemifinalWin = state.mode === "tournament" && state.tourneyRound === 1 && won;
    const isTourneyChampion = state.mode === "tournament" && state.tourneyRound === 2 && won;

    const badge = document.getElementById("gameover-badge");
    const title = document.getElementById("gameover-title");
    const sub = document.getElementById("gameover-reason");
    const goPlayer = document.getElementById("go-clock-player");
    const goOpp = document.getElementById("go-clock-opponent");

    const reasonText = {
      checkmate: "Checkmate",
      stalemate: "Draw by Stalemate",
      insufficient: "Draw by Insufficient Material",
      "fifty-move": "Draw by 50-Move Rule",
      timeout: "Time Out (00:00)",
    }[reason] || "Match Complete";

    if (isTourneySemifinalWin) {
      badge.textContent = "🔥";
      title.textContent = "Semifinal Won!";
      sub.textContent = `${reasonText} · Advance to Championship Final`;
      btnPlayAgain.textContent = "🏆 Play Final";
      btnPlayAgain.dataset.action = "tourney-final";
      A.playGameOver("win");
    } else if (won) {
      badge.textContent = "🏆";
      title.textContent = isTourneyChampion ? "Tournament Champion!" : "Victory!";
      sub.textContent = reasonText;
      btnPlayAgain.textContent = state.mode === "free" ? "▶ Play Again" : "🏁 Back to Modes";
      btnPlayAgain.dataset.action = state.mode === "free" ? "replay-free" : "to-modes";
      A.playGameOver("win");
    } else if (winner === "draw") {
      badge.textContent = "🤝";
      title.textContent = "Draw Match";
      sub.textContent = reasonText;
      btnPlayAgain.textContent = state.mode === "free" ? "▶ Play Again" : "🏁 Back to Modes";
      btnPlayAgain.dataset.action = state.mode === "free" ? "replay-free" : "to-modes";
      A.playGameOver("draw");
    } else {
      badge.textContent = "⏱️";
      title.textContent = reason === "timeout" ? "Time Expired" : "Defeat";
      sub.textContent = reasonText;
      btnPlayAgain.textContent = state.mode === "free" ? "▶ Play Again" : "🏁 Back to Modes";
      btnPlayAgain.dataset.action = state.mode === "free" ? "replay-free" : "to-modes";
      A.playGameOver("loss");
    }

    goPlayer.textContent = formatClock(state.clocksMs[state.playerColor]);
    goOpp.textContent = formatClock(state.clocksMs[E.opponent(state.playerColor)]);
    modalGameOver.classList.remove("hidden");

    // Settle economy & referral reward
    if (!isTourneySemifinalWin && ECO) {
      const { prizeAwarded } = await ECO.settleMatch({
        mode: state.mode,
        won,
        tourneyChampion: isTourneyChampion,
      });
      if (prizeAwarded > 0) {
        elPrizeWonPill.textContent = `+₹${prizeAwarded.toFixed(2)} Wallet Credited!`;
        elPrizeWonPill.classList.remove("hidden");
        showToast(`💳 +₹${prizeAwarded.toFixed(2)} added to Wallet!`);
      }
    }
  }

  // Blitz Clock Loop
  setInterval(() => {
    const now = performance.now();
    const dt = now - state.lastTickMs;
    state.lastTickMs = now;

    if (
      state.screen !== "game" ||
      !state.matchStarted ||
      state.paused ||
      state.gameOver ||
      state.adInFlight ||
      state.pendingPromo
    ) {
      return;
    }

    const active = state.chess.turn;
    state.clocksMs[active] = Math.max(0, state.clocksMs[active] - dt);

    const secLeft = Math.ceil(state.clocksMs[active] / 1000);
    if (typeof A.setTension === "function") {
      const minMs = Math.min(state.clocksMs.w, state.clocksMs.b);
      A.setTension(minMs <= 30000);
    }
    if (secLeft <= 10 && secLeft > 0 && secLeft < state.lastLowSec[active]) {
      state.lastLowSec[active] = secLeft;
      if (active === state.playerColor) {
        A.playLowTime();
      }
    }

    renderClocks();

    if (state.clocksMs[active] <= 0) {
      finishGame(E.opponent(active), "timeout");
    }
  }, 100);

  // AdsGram Integration (Rewarded Hints & Post-Match Transitions)
  const ADSGRAM_BLOCK_ID = "63871";

  function getAdsgramBlockId() {
    try {
      const qBlock = new URLSearchParams(window.location.search).get("blockId");
      if (qBlock && qBlock.trim()) return String(qBlock.trim());
    } catch (_) {}
    return String(ADSGRAM_BLOCK_ID);
  }

  function showRewardedAd(onReward, onError) {
    const initData = window.Telegram?.WebApp?.initData;
    if (!initData || typeof initData !== "string" || !initData.trim()) {
      showToast("Ads are only available inside Telegram.");
      if (typeof onError === "function") onError(new Error("missing_init_data"));
      return Promise.resolve(false);
    }
    if (!window.Adsgram || typeof window.Adsgram.init !== "function") {
      showToast("Ads are currently unavailable. Try again in a moment.");
      if (typeof onError === "function") onError(new Error("adsgram_unavailable"));
      return Promise.resolve(false);
    }
    try {
      const controller = window.Adsgram.init({ blockId: getAdsgramBlockId() });
      if (!controller || typeof controller.show !== "function") {
        throw new Error("adsgram_controller_invalid");
      }
      return Promise.resolve(controller.show())
        .then((result) => {
          if (result && result.done === false) {
            if (typeof onError === "function") onError(new Error("ad_skipped"));
            return false;
          }
          if (typeof onReward === "function") onReward(result);
          return true;
        })
        .catch((err) => {
          console.error(err);
          const msg = err?.description
            ? `⏳ ${err.description}`
            : "Ads are currently unavailable. Try again in a moment.";
          showToast(msg);
          if (typeof onError === "function") onError(err);
          return false;
        });
    } catch (err) {
      console.error(err);
      showToast("Ads are currently unavailable. Try again in a moment.");
      if (typeof onError === "function") onError(err);
      return Promise.resolve(false);
    }
  }

  function runTransitionAd(purposeLabel, onComplete) {
    if (state.adInFlight) return;
    state.adInFlight = true;
    A.setPaused(true);

    let done = false;
    let fallbackTimer = null;

    function finishOnce() {
      if (done) return;
      done = true;
      if (fallbackTimer) clearTimeout(fallbackTimer);
      modalAd.classList.add("hidden");
      state.adInFlight = false;
      state.lastTickMs = performance.now();
      A.setPaused(state.paused);
      renderStatusBanner();
      if (typeof onComplete === "function") onComplete();
    }

    const initData = window.Telegram?.WebApp?.initData;
    if (!initData || typeof initData !== "string" || !initData.trim() || !window.Adsgram || typeof window.Adsgram.init !== "function") {
      finishOnce();
      return;
    }

    fallbackTimer = setTimeout(finishOnce, 6000);
    try {
      const adController = window.Adsgram.init({ blockId: getAdsgramBlockId() });
      if (adController && typeof adController.show === "function") {
        adController.show().then(finishOnce).catch(finishOnce);
        return;
      }
    } catch (_) {}
    finishOnce();
  }

  // Economy HUD & Start Screen Listeners
  if (ECO) {
    ECO.subscribe((snap) => {
      if (elHudCoins) elHudCoins.textContent = snap.coins.toLocaleString("en-IN");
      if (elHudWallet) elHudWallet.textContent = `₹${snap.wallet.toFixed(2)}`;
      if (elSoloCap) {
        elSoloCap.textContent = `Win +₹0.25 Wallet · Today: ${snap.soloWinsToday}/${snap.maxSoloWins} wins`;
      }
      if (elTourneyCap) {
        elTourneyCap.textContent = `Semifinal + Final → +₹0.75 Wallet · Today: ${snap.tourneyWinsToday}/${snap.maxTourneyWins}`;
      }
    });
  }

  document.getElementById("start-diff-selector").addEventListener("click", (e) => {
    const btn = e.target.closest(".seg-btn");
    if (!btn) return;
    state.difficulty = btn.dataset.diff;
    document.querySelectorAll("#start-diff-selector .seg-btn").forEach((b) => {
      b.classList.toggle("active", b === btn);
    });
  });

  document.getElementById("start-side-selector").addEventListener("click", (e) => {
    const btn = e.target.closest(".seg-btn");
    if (!btn) return;
    state.playerColor = btn.dataset.side;
    document.querySelectorAll("#start-side-selector .seg-btn").forEach((b) => {
      b.classList.toggle("active", b === btn);
    });
  });

  async function launchMode(mode) {
    A.unlock();
    if (!ECO) {
      initMatch({ mode: "free", tourneyRound: 1 });
      return;
    }
    const friendCode = elFriendInput ? elFriendInput.value.trim() : "";
    const res = await ECO.enterMode(mode, friendCode);
    if (!res.ok) {
      showToast(res.error || "Cannot start match");
      return;
    }
    if (mode === "solo") showToast("💰 -100 Coins · Solo Prize Match!");
    else if (mode === "1v1") showToast("⚔️ -200 Coins · 1v1 Challenge!");
    else if (mode === "tournament") showToast("🏆 -250 Coins · Semifinal Started!");
    initMatch({ mode, tourneyRound: 1 });
  }

  document.getElementById("btn-mode-free").addEventListener("click", () => launchMode("free"));
  document.getElementById("btn-mode-solo").addEventListener("click", () => launchMode("solo"));
  document.getElementById("btn-mode-1v1").addEventListener("click", () => launchMode("1v1"));
  document.getElementById("btn-mode-tourney").addEventListener("click", () => launchMode("tournament"));

  document.getElementById("btn-share-1v1").addEventListener("click", () => {
    if (ECO) ECO.share1v1Challenge(elFriendInput ? elFriendInput.value.trim() : "");
  });

  // Gameplay Controls
  elBoard.addEventListener("click", (e) => {
    const sqEl = e.target.closest(".sq");
    if (!sqEl) return;
    const sq = Number(sqEl.dataset.sq);
    if (!Number.isNaN(sq)) handleSquareTap(sq);
  });

  function toggleMute() {
    A.setMuted(!A.isMuted());
    updateMuteButtons();
    if (!A.isMuted()) {
      A.unlock();
      A.playSelect();
    }
  }

  btnMute.addEventListener("click", toggleMute);
  btnStartMute.addEventListener("click", toggleMute);

  if (btnCameraToggle && elBoardPerspective) {
    btnCameraToggle.addEventListener("click", () => {
      const isTop = elBoardPerspective.classList.toggle("top-view");
      btnCameraToggle.textContent = isTop ? "Top" : "3D";
    });
  }

  // Ambient floating dust particles
  (function initAmbientDust() {
    const canvas = document.getElementById("ambientCanvas");
    if (!canvas) return;
    const c = canvas.getContext("2d");
    if (!c) return;
    let w = (canvas.width = global.innerWidth);
    let h = (canvas.height = global.innerHeight);
    global.addEventListener("resize", () => {
      w = canvas.width = global.innerWidth;
      h = canvas.height = global.innerHeight;
    });
    const motes = Array.from({ length: 24 }, () => ({
      x: Math.random() * w,
      y: Math.random() * h,
      r: 0.8 + Math.random() * 1.6,
      vx: (Math.random() - 0.5) * 0.25,
      vy: -0.15 - Math.random() * 0.25,
      a: 0.15 + Math.random() * 0.35,
    }));
    function tick() {
      c.clearRect(0, 0, w, h);
      for (const m of motes) {
        m.x += m.vx;
        m.y += m.vy;
        if (m.y < -5) { m.y = h + 5; m.x = Math.random() * w; }
        if (m.x < -5) m.x = w + 5;
        if (m.x > w + 5) m.x = -5;
        c.fillStyle = `rgba(253, 224, 71, ${m.a})`;
        c.beginPath();
        c.arc(m.x, m.y, m.r, 0, Math.PI * 2);
        c.fill();
      }
      requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
  })();

  // Animated 3D Royal Arena Hero Banner on Start Screen
  (function initHeroBanner() {
    const canvas = document.getElementById("chessHeroCanvas");
    if (!canvas) return;
    const c = canvas.getContext("2d");
    if (!c) return;
    const W = canvas.width;
    const H = canvas.height;
    const sparks = Array.from({ length: 16 }, () => ({
      x: Math.random() * W,
      y: Math.random() * H,
      r: 1 + Math.random() * 1.8,
      vy: -0.25 - Math.random() * 0.35,
      a: 0.25 + Math.random() * 0.55,
    }));

    function drawHero(now) {
      if (state.screen === "start") {
        const t = now * 0.001;
        c.clearRect(0, 0, W, H);

        // Obsidian & gold radial backdrop
        const bg = c.createRadialGradient(W * 0.26, H * 0.2, 10, W * 0.45, H * 0.55, W * 0.8);
        bg.addColorStop(0, "#382811");
        bg.addColorStop(0.45, "#141a29");
        bg.addColorStop(1, "#05070d");
        c.fillStyle = bg;
        c.fillRect(0, 0, W, H);

        // Volumetric spotlight rays
        const beam = c.createLinearGradient(W * 0.26, 0, W * 0.26, H);
        beam.addColorStop(0, "rgba(253, 224, 71, 0.28)");
        beam.addColorStop(1, "rgba(245, 185, 66, 0)");
        c.fillStyle = beam;
        c.beginPath();
        c.moveTo(W * 0.16, 0);
        c.lineTo(W * 0.36, 0);
        c.lineTo(W * 0.52, H);
        c.lineTo(W * 0.02, H);
        c.closePath();
        c.fill();

        // 3D perspective chessboard on left half
        const topY = H * 0.58;
        const botY = H * 0.96;
        const cx = W * 0.26;
        const topW = 112;
        const botW = 168;
        for (let r = 0; r < 3; r++) {
          const r0 = r / 3;
          const r1 = (r + 1) / 3;
          const y0 = topY + (botY - topY) * r0;
          const y1 = topY + (botY - topY) * r1;
          const w0 = topW + (botW - topW) * r0;
          const w1 = topW + (botW - topW) * r1;
          for (let col = 0; col < 5; col++) {
            const c0 = col / 5;
            const c1 = (col + 1) / 5;
            c.fillStyle = (r + col) % 2 === 0 ? "#f3eedc" : "#5c3a21";
            c.beginPath();
            c.moveTo(cx - w0 * 0.5 + w0 * c0, y0);
            c.lineTo(cx - w0 * 0.5 + w0 * c1, y0);
            c.lineTo(cx - w1 * 0.5 + w1 * c1, y1);
            c.lineTo(cx - w1 * 0.5 + w1 * c0, y1);
            c.closePath();
            c.fill();
          }
        }

        // Sculpted Gold Knight & Obsidian King with gentle float
        const bob1 = Math.sin(t * 2) * 2;
        const bob2 = Math.cos(t * 1.8) * 2;

        // Gold Knight
        const kx = cx - 28;
        const ky = H * 0.74 + bob1;
        c.fillStyle = "rgba(0,0,0,0.5)";
        c.beginPath();
        c.ellipse(kx, H * 0.77, 15, 4.5, 0, 0, Math.PI * 2);
        c.fill();
        const kGrad = c.createLinearGradient(kx - 12, ky - 44, kx + 14, ky);
        kGrad.addColorStop(0, "#fef9c3");
        kGrad.addColorStop(0.5, "#f59e0b");
        kGrad.addColorStop(1, "#78350f");
        c.fillStyle = kGrad;
        c.strokeStyle = "#fef08a";
        c.lineWidth = 1.4;
        c.beginPath();
        c.moveTo(kx - 12, ky);
        c.lineTo(kx + 12, ky);
        c.lineTo(kx + 9, ky - 14);
        c.quadraticCurveTo(kx + 16, ky - 32, kx + 2, ky - 42);
        c.lineTo(kx - 14, ky - 32);
        c.quadraticCurveTo(kx - 14, ky - 23, kx - 5, ky - 22);
        c.closePath();
        c.fill();
        c.stroke();

        // Obsidian King
        const gx = cx + 24;
        const gy = H * 0.78 + bob2;
        c.fillStyle = "rgba(0,0,0,0.55)";
        c.beginPath();
        c.ellipse(gx, H * 0.81, 17, 5, 0, 0, Math.PI * 2);
        c.fill();
        const gGrad = c.createLinearGradient(gx - 14, gy - 54, gx + 14, gy);
        gGrad.addColorStop(0, "#475569");
        gGrad.addColorStop(0.5, "#1e293b");
        gGrad.addColorStop(1, "#020617");
        c.fillStyle = gGrad;
        c.strokeStyle = "#fcd34d";
        c.lineWidth = 1.5;
        c.beginPath();
        c.moveTo(gx, gy - 58);
        c.lineTo(gx, gy - 46);
        c.moveTo(gx - 5, gy - 53);
        c.lineTo(gx + 5, gy - 53);
        c.stroke();
        c.beginPath();
        c.moveTo(gx - 13, gy);
        c.lineTo(gx + 13, gy);
        c.lineTo(gx + 9, gy - 16);
        c.quadraticCurveTo(gx + 17, gy - 34, gx + 7, gy - 43);
        c.quadraticCurveTo(gx, gy - 48, gx - 7, gy - 43);
        c.quadraticCurveTo(gx - 17, gy - 34, gx - 9, gy - 16);
        c.closePath();
        c.fill();
        c.stroke();

        // Metallic 3D "BLITZ CHESS" Crest on right half
        c.save();
        const tx = W * 0.72;
        c.textAlign = "center";
        c.fillStyle = "rgba(245, 185, 66, 0.22)";
        c.font = "900 11px -apple-system, BlinkMacSystemFont, sans-serif";
        c.fillStyle = "#00f0ff";
        c.fillText("ROYAL 3D ARENA", tx, H * 0.31);

        const titleG = c.createLinearGradient(tx, H * 0.38, tx, H * 0.62);
        titleG.addColorStop(0, "#fef9c3");
        titleG.addColorStop(0.5, "#f5b942");
        titleG.addColorStop(1, "#b45309");
        c.fillStyle = titleG;
        c.font = "900 24px -apple-system, BlinkMacSystemFont, sans-serif";
        c.shadowColor = "rgba(0,0,0,0.75)";
        c.shadowBlur = 8;
        c.fillText("BLITZ CHESS", tx, H * 0.54);

        c.shadowBlur = 0;
        c.fillStyle = "#cbd5e1";
        c.font = "700 11px -apple-system, BlinkMacSystemFont, sans-serif";
        c.fillText("⚡ 3-MINUTE TOURNAMENT", tx, H * 0.73);
        c.restore();

        // Floating golden sparks
        for (const s of sparks) {
          s.y += s.vy;
          if (s.y < -4) { s.y = H + 4; s.x = Math.random() * W; }
          c.fillStyle = `rgba(253, 224, 71, ${s.a})`;
          c.beginPath();
          c.arc(s.x, s.y, s.r, 0, Math.PI * 2);
          c.fill();
        }
      }
      requestAnimationFrame(drawHero);
    }
    requestAnimationFrame(drawHero);
  })();

  document.getElementById("btn-modes-back").addEventListener("click", () => showScreen("start"));
  document.getElementById("btn-new-match").addEventListener("click", () => showScreen("start"));

  btnPlayAgain.addEventListener("click", () => {
    const action = btnPlayAgain.dataset.action;
    modalGameOver.classList.add("hidden");

    if (action === "tourney-final") {
      runTransitionAd("Advancing to Tournament Final...", () => {
        initMatch({ mode: "tournament", tourneyRound: 2 });
      });
    } else if (action === "replay-free") {
      runTransitionAd("Preparing next Blitz match...", () => {
        initMatch({ mode: "free", tourneyRound: 1 });
      });
    } else {
      runTransitionAd("Returning to Mode Select...", () => {
        showScreen("start");
      });
    }
  });

  document.getElementById("btn-change-setup").addEventListener("click", () => {
    modalGameOver.classList.add("hidden");
    showScreen("start");
  });

  btnHint.addEventListener("click", () => {
    if (
      state.mode !== "free" ||
      state.gameOver ||
      state.aiThinking ||
      state.adInFlight ||
      state.chess.turn !== state.playerColor
    ) {
      return;
    }
    state.adInFlight = true;
    btnHint.disabled = true;
    A.setPaused(true);
    showRewardedAd(
      () => {
        state.adInFlight = false;
        btnHint.disabled = false;
        state.lastTickMs = performance.now();
        A.setPaused(state.paused);
        if (state.gameOver || state.chess.turn !== state.playerColor) return;
        const best = AI.getBestMoveHint(state.chess);
        if (best) {
          state.hintMove = best;
          state.selectedSq = best.from;
          renderBoard();
          showToast(`💡 Hint: ${E.sqToAlgebraic(best.from)} → ${E.sqToAlgebraic(best.to)}`);
        }
      },
      () => {
        state.adInFlight = false;
        btnHint.disabled = false;
        state.lastTickMs = performance.now();
        A.setPaused(state.paused);
      }
    );
  });

  // TapZone Pause Hooks
  global.TapZonePauseHooks = {
    isActive() {
      return state.screen === "game" && !state.gameOver;
    },
    onPause() {
      state.paused = true;
      A.setPaused(true);
    },
    onResume() {
      state.paused = false;
      state.lastTickMs = performance.now();
      A.setPaused(false);
      renderClocks();
      if (state.screen === "game" && !state.gameOver && state.chess.turn !== state.playerColor && !state.aiThinking) {
        scheduleAiTurn();
      }
    },
    onRestart() {
      if (state.mode === "free") {
        initMatch({ mode: "free", tourneyRound: 1 });
      } else {
        showScreen("start");
      }
    },
    onUnlock() {
      state.aiThinking = false;
      state.adInFlight = false;
    },
  };

  // Boot
  try {
    global.Telegram?.WebApp?.ready?.();
    global.Telegram?.WebApp?.expand?.();
    const challenge = new URLSearchParams(global.location.search).get("challenge");
    if (challenge && elFriendInput) elFriendInput.value = challenge;
  } catch (_) {}

  updateMuteButtons();
  showScreen("start");
})(window);
