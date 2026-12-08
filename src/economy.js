// TapZone Arcade Economy & Prize Match Controller for 3-Minute Blitz Chess
(function (global) {
  "use strict";

  const FIREBASE_DB_URL = "https://tapzone-arcade-default-rtdb.asia-southeast1.firebasedatabase.app";
  const FIREBASE_APP_CDN = "https://www.gstatic.com/firebasejs/10.12.2/firebase-app-compat.js";
  const FIREBASE_DB_CDN = "https://www.gstatic.com/firebasejs/10.12.2/firebase-database-compat.js";
  const APP_NAME = "tapzone-chess-economy";

  const MAX_SOLO_WINS_PER_DAY = 5;
  const MAX_FRIEND_MATCHES_PER_DAY = 2;
  const MAX_TOURNEY_WINS_PER_DAY = 2;

  const COSTS = {
    free: 0,
    solo: 100,
    "1v1": 200,
    tournament: 250,
  };

  const PRIZES = {
    solo: 0.25,
    "1v1": 0.45,
    tournament: 0.75,
  };

  const tg = global.Telegram && global.Telegram.WebApp;

  function resolveUid() {
    try {
      const tgId = tg && tg.initDataUnsafe && tg.initDataUnsafe.user && tg.initDataUnsafe.user.id;
      if (tgId) return String(tgId);
    } catch (_) {}
    try {
      const urlUid = new URLSearchParams(global.location.search).get("uid");
      if (urlUid && urlUid.trim() && urlUid.trim() !== "guest_browser") {
        try { localStorage.setItem("tz_uid", urlUid.trim()); } catch (_) {}
        return urlUid.trim();
      }
    } catch (_) {}
    try {
      const verified = (localStorage.getItem("tz_verified_uid") || "").trim();
      if (verified && verified !== "guest_browser") return verified;
      const stored = (localStorage.getItem("tz_uid") || "").trim();
      if (stored && stored !== "guest_browser") return stored;
      const generated = "web_" + Math.random().toString(36).slice(2, 10);
      localStorage.setItem("tz_uid", generated);
      return generated;
    } catch (_) {}
    return "web_" + Math.random().toString(36).slice(2, 10);
  }

  const uid = resolveUid();

  let dbInstance = null;
  let userRef = null;
  const listeners = new Set();

  const userData = {
    coins: 100,
    wallet: 0,
    referredBy: null,
    matchesPlayed: 0,
    referralRewarded: false,
    chessSoloDate: "",
    chessSoloWins: 0,
    chessFriendLog: {},
    chessTourneyDate: "",
    chessTourneyWins: 0,
  };

  function getTodayStr() {
    const d = new Date();
    return (
      d.getFullYear() +
      "-" +
      String(d.getMonth() + 1).padStart(2, "0") +
      "-" +
      String(d.getDate()).padStart(2, "0")
    );
  }

  function sanitizeKey(str) {
    return String(str || "friend").replace(/[.#$\[\]/\s]+/g, "_").slice(0, 48) || "friend";
  }

  function loadScript(src) {
    return new Promise((resolve, reject) => {
      const existing = document.querySelector(`script[src="${src}"]`);
      if (existing) {
        if (existing.dataset.loaded === "1") return resolve();
        existing.addEventListener("load", () => resolve(), { once: true });
        existing.addEventListener("error", () => reject(new Error("Script load failed")), { once: true });
        return;
      }
      const s = document.createElement("script");
      s.src = src;
      s.async = true;
      s.onload = () => {
        s.dataset.loaded = "1";
        resolve();
      };
      s.onerror = () => reject(new Error("Script load failed"));
      document.head.appendChild(s);
    });
  }

  async function getDb() {
    if (dbInstance) return dbInstance;
    if (!global.firebase || !global.firebase.initializeApp) {
      await loadScript(FIREBASE_APP_CDN);
    }
    if (!global.firebase || !global.firebase.database) {
      await loadScript(FIREBASE_DB_CDN);
    }
    const fb = global.firebase;
    const existing = fb.apps && fb.apps.find((a) => a.name === APP_NAME);
    const app = existing || fb.initializeApp({ databaseURL: FIREBASE_DB_URL }, APP_NAME);
    dbInstance = fb.database(app);
    return dbInstance;
  }

  function notifyListeners() {
    const snapshot = getSnapshot();
    listeners.forEach((fn) => {
      try {
        fn(snapshot);
      } catch (_) {}
    });
  }

  function getSnapshot() {
    const today = getTodayStr();
    return {
      uid,
      coins: Math.max(0, Math.floor(Number(userData.coins || 0))),
      wallet: Math.max(0, Number(userData.wallet || 0)),
      soloWinsToday: userData.chessSoloDate === today ? userData.chessSoloWins : 0,
      maxSoloWins: MAX_SOLO_WINS_PER_DAY,
      tourneyWinsToday: userData.chessTourneyDate === today ? userData.chessTourneyWins : 0,
      maxTourneyWins: MAX_TOURNEY_WINS_PER_DAY,
      friendLog: userData.chessFriendLog || {},
      maxFriendMatches: MAX_FRIEND_MATCHES_PER_DAY,
    };
  }

  function subscribe(fn) {
    if (typeof fn !== "function") return () => {};
    listeners.add(fn);
    fn(getSnapshot());
    return () => listeners.delete(fn);
  }

  let isFirebaseCoinsLoaded = false;
  let serverCoins = 0;

  function writeLastCoinSource(targetUid, delta, before, after) {
    try {
      if (!targetUid) return;
      fetch(`${FIREBASE_DB_URL}/users/${encodeURIComponent(targetUid)}/lastCoinSource.json`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ repo: "blitz-chess", delta, before, after, ts: Date.now() }),
        keepalive: true,
      }).catch(() => {});
    } catch (_) {}
  }

  async function init() {
    try {
      const db = await getDb();
      userRef = db.ref(`users/${uid}`);
      userRef.on("value", (snap) => {
        const val = snap.val();
        if (!val) {
          const initial = {
            coins: 100,
            wallet: 0,
            referredBy: null,
            matchesPlayed: 0,
            referralRewarded: false,
          };
          serverCoins = initial.coins;
          isFirebaseCoinsLoaded = true;
          userRef.set(initial).catch(() => {});
          Object.assign(userData, initial);
        } else {
          serverCoins = typeof val.coins === "number" ? Math.max(0, Math.floor(val.coins)) : 0;
          userData.coins = serverCoins;
          isFirebaseCoinsLoaded = true;
          userData.wallet = typeof val.wallet === "number" ? val.wallet : 0;
          userData.referredBy = val.referredBy || null;
          userData.matchesPlayed = typeof val.matchesPlayed === "number" ? val.matchesPlayed : 0;
          userData.referralRewarded = Boolean(val.referralRewarded);
          userData.chessSoloDate = val.chessSoloDate || val.soloPrizeDate || "";
          userData.chessSoloWins =
            typeof val.chessSoloWins === "number"
              ? val.chessSoloWins
              : typeof val.soloPrizeWins === "number"
              ? val.soloPrizeWins
              : 0;
          userData.chessFriendLog = val.chessFriendLog || {};
          userData.chessTourneyDate = val.chessTourneyDate || "";
          userData.chessTourneyWins = typeof val.chessTourneyWins === "number" ? val.chessTourneyWins : 0;
        }
        notifyListeners();
      });
    } catch (_) {}
  }

  async function deductCoinsTx(cost) {
    if (cost <= 0) return true;
    if (!isFirebaseCoinsLoaded) return false;
    const db = await getDb();
    const ref = db.ref(`users/${uid}/coins`);
    let beforeVal = serverCoins;
    const res = await ref.transaction((curr) => {
      const val = typeof curr === "number" ? curr : serverCoins;
      beforeVal = val;
      if (val < cost) return; // abort
      return val - cost;
    });
    if (res.committed) {
      const afterVal = Math.max(0, Math.floor(Number(res.snapshot.val() || 0)));
      serverCoins = afterVal;
      writeLastCoinSource(uid, -cost, beforeVal, afterVal);
    }
    return res.committed;
  }

  async function enterMode(mode, friendRaw) {
    const snap = getSnapshot();
    const today = getTodayStr();

    if (mode === "free") {
      return { ok: true, mode: "free" };
    }

    if (mode === "solo") {
      if (snap.soloWinsToday >= MAX_SOLO_WINS_PER_DAY) {
        return { ok: false, error: "⏳ Daily Solo Prize limit (5/5 wins) reached!" };
      }
      if (snap.coins < COSTS.solo) {
        return { ok: false, error: "⚠️ Need 100 Coins for Solo Prize Match!" };
      }
      try {
        const committed = await deductCoinsTx(COSTS.solo);
        if (!committed) return { ok: false, error: "⚠️ Insufficient Coins (need 100)!" };
        return { ok: true, mode: "solo" };
      } catch (_) {
        return { ok: false, error: "⚠️ Network error. Try again." };
      }
    }

    if (mode === "1v1") {
      const fKey = sanitizeKey(friendRaw || "friend");
      const logKey = `${today}_${fKey}`;
      const used = Number((userData.chessFriendLog && userData.chessFriendLog[logKey]) || 0);
      if (used >= MAX_FRIEND_MATCHES_PER_DAY) {
        return { ok: false, error: "⏳ Max 2 prize matches/day with this friend!" };
      }
      if (snap.coins < COSTS["1v1"]) {
        return { ok: false, error: "⚠️ Need 200 Coins for 1v1 Challenge!" };
      }
      try {
        const committed = await deductCoinsTx(COSTS["1v1"]);
        if (!committed) return { ok: false, error: "⚠️ Insufficient Coins (need 200)!" };
        const db = await getDb();
        await db
          .ref(`users/${uid}/chessFriendLog/${logKey}`)
          .transaction((c) => (typeof c === "number" ? c : 0) + 1);
        return { ok: true, mode: "1v1", friendKey: fKey };
      } catch (_) {
        return { ok: false, error: "⚠️ Network error. Try again." };
      }
    }

    if (mode === "tournament") {
      if (snap.tourneyWinsToday >= MAX_TOURNEY_WINS_PER_DAY) {
        return { ok: false, error: "⏳ Daily Tournament limit (2/2 wins) reached!" };
      }
      if (snap.coins < COSTS.tournament) {
        return { ok: false, error: "⚠️ Need 250 Coins for Blitz Tournament!" };
      }
      try {
        const committed = await deductCoinsTx(COSTS.tournament);
        if (!committed) return { ok: false, error: "⚠️ Insufficient Coins (need 250)!" };
        return { ok: true, mode: "tournament" };
      } catch (_) {
        return { ok: false, error: "⚠️ Network error. Try again." };
      }
    }

    return { ok: false, error: "Unknown mode" };
  }

  const WINNERS_RTDB_URL = `${FIREBASE_DB_URL}/winners.json`;
  const _reportedWinKeys = new Set();
  function getPlayerDisplayName() {
    try {
      const q = new URLSearchParams(global.location.search).get("uname");
      if (q && q.trim()) {
        const clean = q.trim().slice(0, 24);
        try { localStorage.setItem("tz_verified_name", clean); } catch (_) {}
        return clean;
      }
    } catch (_) {}
    try {
      const tgFirst = tg?.initDataUnsafe?.user?.first_name;
      if (tgFirst && String(tgFirst).trim()) return String(tgFirst).trim().slice(0, 24);
    } catch (_) {}
    try {
      const lsName = localStorage.getItem("tz_verified_name");
      if (lsName && lsName.trim() && lsName.trim() !== "Explorer") return lsName.trim().slice(0, 24);
    } catch (_) {}
    return "Player";
  }
  function reportLiveWinner(gameTitle, rewardText, eventKey) {
    try {
      if (!rewardText) return;
      if (eventKey) {
        if (_reportedWinKeys.has(eventKey)) return;
        _reportedWinKeys.add(eventKey);
      }
      fetch(WINNERS_RTDB_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: getPlayerDisplayName(),
          game: gameTitle,
          reward: String(rewardText).trim(),
          uid: uid,
          ts: Date.now(),
        }),
        keepalive: true,
      }).catch(() => {});
    } catch (_) {}
  }

  async function settleMatch({ mode, won, tourneyChampion = false }) {
    const today = getTodayStr();
    let prizeAwarded = 0;

    try {
      const db = await getDb();

      if (won && mode === "solo") {
        const winsToday = userData.chessSoloDate === today ? userData.chessSoloWins : 0;
        if (winsToday < MAX_SOLO_WINS_PER_DAY) {
          await db.ref(`users/${uid}`).update({
            chessSoloDate: today,
            chessSoloWins: winsToday + 1,
          });
          await db.ref(`users/${uid}/wallet`).transaction((w) => {
            const curr = typeof w === "number" ? w : 0;
            return Math.round((curr + PRIZES.solo) * 100) / 100;
          });
          prizeAwarded = PRIZES.solo;
          reportLiveWinner("Blitz Chess", `₹${PRIZES.solo.toFixed(2)}`, `chess_solo_${today}_${winsToday + 1}`);
        }
      } else if (won && mode === "1v1") {
        await db.ref(`users/${uid}/wallet`).transaction((w) => {
          const curr = typeof w === "number" ? w : 0;
          return Math.round((curr + PRIZES["1v1"]) * 100) / 100;
        });
        prizeAwarded = PRIZES["1v1"];
        reportLiveWinner("Blitz Chess", `₹${PRIZES["1v1"].toFixed(2)}`, `chess_1v1_${Date.now()}`);
      } else if (won && mode === "tournament" && tourneyChampion) {
        const tWinsToday = userData.chessTourneyDate === today ? userData.chessTourneyWins : 0;
        if (tWinsToday < MAX_TOURNEY_WINS_PER_DAY) {
          await db.ref(`users/${uid}`).update({
            chessTourneyDate: today,
            chessTourneyWins: tWinsToday + 1,
          });
          await db.ref(`users/${uid}/wallet`).transaction((w) => {
            const curr = typeof w === "number" ? w : 0;
            return Math.round((curr + PRIZES.tournament) * 100) / 100;
          });
          prizeAwarded = PRIZES.tournament;
          reportLiveWinner("Blitz Chess", `₹${PRIZES.tournament.toFixed(2)}`, `chess_tourney_${today}_${tWinsToday + 1}`);
        }
      } else if (won) {
        reportLiveWinner("Blitz Chess", "Match Win", `chess_free_${Date.now()}`);
      }

      // Standard TapZone Referral Reward
      const mpTx = await db
        .ref(`users/${uid}/matchesPlayed`)
        .transaction((m) => (typeof m === "number" ? m : 0) + 1);
      const newMatches = mpTx.snapshot.val() || 0;

      const userSnap = await db.ref(`users/${uid}`).once("value");
      const u = userSnap.val() || {};
      if (u.referredBy && u.referredBy !== uid && u.referralRewarded !== true && newMatches >= 2) {
        const refTx = await db.ref(`users/${uid}/referralRewarded`).transaction((flag) => {
          if (flag === true) return;
          return true;
        });
        if (refTx.committed) {
          const refCoinTx = await db
            .ref(`users/${u.referredBy}/coins`)
            .transaction((c) => (typeof c === "number" ? c : 0) + 250);
          if (refCoinTx && refCoinTx.committed) {
            const afterRef = Math.max(0, Math.floor(Number(refCoinTx.snapshot.val() || 0)));
            writeLastCoinSource(u.referredBy, 250, Math.max(0, afterRef - 250), afterRef);
          }
        }
      }
    } catch (_) {}

    return { prizeAwarded };
  }

  function share1v1Challenge(friendCode) {
    const code = sanitizeKey(friendCode || `chess_${uid.slice(-4)}`);
    const baseUrl = "https://blitz-chess.vercel.app/";
    const shareTarget = `${baseUrl}?challenge=${encodeURIComponent(code)}&ref=${encodeURIComponent(uid)}`;
    const text = `⚔️ Challenge me in 3-Minute Blitz Chess on TapZone Arcade! Room: ${code}`;
    const tgShareUrl = `https://t.me/share/url?url=${encodeURIComponent(shareTarget)}&text=${encodeURIComponent(text)}`;

    try {
      if (tg && typeof tg.openTelegramLink === "function") {
        tg.openTelegramLink(tgShareUrl);
        return;
      }
    } catch (_) {}
    global.open(tgShareUrl, "_blank", "noopener");
  }

  init();

  global.BlitzEconomy = {
    uid,
    COSTS,
    PRIZES,
    subscribe,
    getSnapshot,
    enterMode,
    settleMatch,
    share1v1Challenge,
  };
})(window);
