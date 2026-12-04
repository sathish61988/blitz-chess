// Procedural Web Audio API sound effects for 3-Minute Blitz Chess
(function (global) {
  "use strict";

  let ctx = null;
  let muted = false;
  let paused = false;

  try {
    muted = localStorage.getItem("blitz_chess_muted") === "1";
  } catch (_) {}

  function ensureContext() {
    if (muted || paused) return null;
    if (!ctx) {
      const AC = global.AudioContext || global.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    }
    if (ctx.state === "suspended") {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function unlock() {
    if (muted || paused) return;
    ensureContext();
  }

  function tone({
    freq = 440,
    endFreq = null,
    type = "sine",
    duration = 0.08,
    gain = 0.14,
    delay = 0,
  }) {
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
  }

  function isMuted() {
    return muted;
  }

  function setPaused(val) {
    paused = Boolean(val);
  }

  global.BlitzAudio = {
    unlock,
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
