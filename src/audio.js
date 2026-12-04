// Procedural Web Audio API SFX & Royal Tournament BGM for 3-Minute Blitz Chess
(function (global) {
  "use strict";

  let ctx = null;
  let muted = false;
  let paused = false;
  let bgmStarted = false;
  let bgmTimer = null;
  let bgmStep = 0;
  let tensionMode = false;

  try {
    muted = localStorage.getItem("blitz_chess_muted") === "1";
  } catch (_) {}

  function ensureContext() {
    if (!ctx) {
      const AC = global.AudioContext || global.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    }
    if (!muted && !paused && ctx.state === "suspended") {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function unlock() {
    const c = ensureContext();
    if (c && !bgmStarted) {
      startBgmLoop();
    }
  }

  function tone({
    freq = 440,
    endFreq = null,
    type = "sine",
    duration = 0.08,
    gain = 0.14,
    delay = 0,
  }) {
    if (muted || paused) return;
    const c = ensureContext();
    if (!c) return;
    const now = c.currentTime + delay;
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
    }
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(gain, now + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(g);
    g.connect(c.destination);
    osc.start(now);
    osc.stop(now + duration + 0.015);
  }

  function noiseBurst({ duration = 0.045, filterFreq = 900, gain = 0.1, delay = 0 }) {
    if (muted || paused) return;
    const c = ensureContext();
    if (!c) return;
    const sampleRate = c.sampleRate;
    const length = Math.max(1, Math.floor(sampleRate * duration));
    const buffer = c.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (length * 0.35));
    }
    const src = c.createBufferSource();
    src.buffer = buffer;

    const filter = c.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.value = filterFreq;
    filter.Q.value = 1.6;

    const g = c.createGain();
    const now = c.currentTime + delay;
    g.gain.setValueAtTime(gain, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    src.connect(filter);
    filter.connect(g);
    g.connect(c.destination);
    src.start(now);
  }

  // Atmospheric Royal Tournament Synth Pad + Subtle Rhythmic Pulse
  const CHORDS = [
    [130.81, 196.0, 233.08, 311.13], // Cm7
    [116.54, 174.61, 207.65, 293.66], // Bb6/9
    [103.83, 155.56, 196.0, 261.63], // Abmaj7
    [98.0, 146.83, 196.0, 246.94],   // Gsus/G
  ];

  function playPadChord(freqs, durSec) {
    if (muted || paused) return;
    const c = ensureContext();
    if (!c || c.state !== "running") return;
    const now = c.currentTime;
    for (let i = 0; i < freqs.length; i++) {
      const osc = c.createOscillator();
      const g = c.createGain();
      osc.type = i === 0 ? "triangle" : "sine";
      osc.frequency.setValueAtTime(freqs[i], now);
      const peak = i === 0 ? 0.032 : 0.018;
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(peak, now + 0.35);
      g.gain.setValueAtTime(peak * 0.8, now + durSec - 0.35);
      g.gain.exponentialRampToValueAtTime(0.0001, now + durSec);
      osc.connect(g);
      g.connect(c.destination);
      osc.start(now);
      osc.stop(now + durSec + 0.04);
    }
  }

  function scheduleBgmTick() {
    if (bgmTimer) clearTimeout(bgmTimer);
    const intervalMs = tensionMode ? 480 : 720;
    bgmTimer = setTimeout(() => {
      if (!muted && !paused && ctx && ctx.state === "running") {
        const chordIdx = Math.floor(bgmStep / 4) % CHORDS.length;
        const chord = CHORDS[chordIdx];
        if (bgmStep % 4 === 0) {
          playPadChord(chord, (intervalMs * 4) / 1000);
        }
        // Subtle tournament pulse
        const pulseNote = chord[(bgmStep % 3) + 1] * (tensionMode ? 2 : 1);
        tone({
          freq: pulseNote,
          type: "sine",
          duration: 0.14,
          gain: tensionMode ? 0.024 : 0.014,
        });
        bgmStep++;
      }
      scheduleBgmTick();
    }, intervalMs);
  }

  function startBgmLoop() {
    if (bgmStarted) return;
    bgmStarted = true;
    scheduleBgmTick();
  }

  function setTension(val) {
    tensionMode = Boolean(val);
  }

  function playSelect() {
    tone({ freq: 520, endFreq: 420, type: "triangle", duration: 0.035, gain: 0.06 });
  }

  function playMove() {
    noiseBurst({ duration: 0.04, filterFreq: 820, gain: 0.12 });
    tone({ freq: 210, endFreq: 135, type: "triangle", duration: 0.055, gain: 0.13 });
  }

  function playCapture() {
    noiseBurst({ duration: 0.06, filterFreq: 1350, gain: 0.18 });
    tone({ freq: 280, endFreq: 95, type: "sawtooth", duration: 0.085, gain: 0.12 });
    tone({ freq: 160, endFreq: 80, type: "triangle", duration: 0.09, gain: 0.15, delay: 0.015 });
  }

  function playCastle() {
    playMove();
    noiseBurst({ duration: 0.04, filterFreq: 950, gain: 0.11, delay: 0.09 });
    tone({ freq: 245, endFreq: 155, type: "triangle", duration: 0.06, gain: 0.13, delay: 0.09 });
  }

  function playCheck() {
    tone({ freq: 660, type: "triangle", duration: 0.09, gain: 0.15 });
    tone({ freq: 880, type: "triangle", duration: 0.14, gain: 0.16, delay: 0.08 });
  }

  function playPromote() {
    tone({ freq: 523.25, type: "triangle", duration: 0.08, gain: 0.12, delay: 0 });
    tone({ freq: 659.25, type: "triangle", duration: 0.08, gain: 0.12, delay: 0.06 });
    tone({ freq: 783.99, type: "triangle", duration: 0.14, gain: 0.14, delay: 0.12 });
  }

  function playLowTime() {
    tone({ freq: 980, endFreq: 840, type: "sine", duration: 0.035, gain: 0.05 });
  }

  function playGameOver(outcome) {
    if (outcome === "win") {
      tone({ freq: 523.25, type: "triangle", duration: 0.11, gain: 0.14, delay: 0 });
      tone({ freq: 659.25, type: "triangle", duration: 0.11, gain: 0.14, delay: 0.1 });
      tone({ freq: 783.99, type: "triangle", duration: 0.14, gain: 0.15, delay: 0.2 });
      tone({ freq: 1046.5, type: "triangle", duration: 0.28, gain: 0.17, delay: 0.32 });
    } else if (outcome === "loss") {
      tone({ freq: 392.0, type: "sawtooth", duration: 0.14, gain: 0.09, delay: 0 });
      tone({ freq: 349.23, type: "sawtooth", duration: 0.14, gain: 0.09, delay: 0.13 });
      tone({ freq: 293.66, type: "triangle", duration: 0.28, gain: 0.13, delay: 0.26 });
    } else {
      tone({ freq: 440, type: "triangle", duration: 0.12, gain: 0.11, delay: 0 });
      tone({ freq: 440, type: "triangle", duration: 0.18, gain: 0.11, delay: 0.15 });
    }
  }

  function setMuted(val) {
    muted = Boolean(val);
    try {
      localStorage.setItem("blitz_chess_muted", muted ? "1" : "0");
    } catch (_) {}
    if (ctx) {
      if (muted && ctx.state === "running") {
        ctx.suspend().catch(() => {});
      } else if (!muted && !paused && ctx.state === "suspended") {
        ctx.resume().catch(() => {});
      }
    }
  }

  function isMuted() {
    return muted;
  }

  function setPaused(val) {
    paused = Boolean(val);
    if (ctx) {
      if (paused && ctx.state === "running") {
        ctx.suspend().catch(() => {});
      } else if (!paused && !muted && ctx.state === "suspended") {
        ctx.resume().catch(() => {});
      }
    }
  }

  // Auto-unlock on first pointer/touch gesture
  ["pointerdown", "touchstart", "keydown"].forEach((evt) => {
    global.addEventListener(evt, unlock, { once: true, passive: true });
  });

  global.BlitzAudio = {
    unlock,
    setTension,
    playSelect,
    playMove,
    playCapture,
    playCastle,
    playCheck,
    playPromote,
    playLowTime,
    playGameOver,
    setMuted,
    isMuted,
    setPaused,
  };
})(window);
