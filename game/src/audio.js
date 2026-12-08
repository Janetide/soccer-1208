// Pocket Cup: every sound is synthesized with WebAudio — no audio files, no
// network. Sounds stay silent until the first key or click (browsers block
// audio before a gesture), and M toggles mute at any time.

export function makeAudio() {
  const state = { ctx: null, muted: false, cheerGain: null };

  function context() {
    if (state.ctx) return state.ctx;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      state.ctx = new AC();
    } catch {
      state.ctx = null;
    }
    return state.ctx;
  }

  // Call from any user gesture so later sounds are allowed to play.
  function unlock() {
    const ctx = context();
    if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
  }

  function tone(freq, dur, type, vol, slideTo) {
    if (state.muted) return;
    const ctx = context();
    if (!ctx) return;
    try {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type || 'sine';
      osc.frequency.setValueAtTime(freq, ctx.currentTime);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + dur);
      gain.gain.setValueAtTime(vol || 0.15, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
      osc.connect(gain).connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + dur + 0.02);
    } catch { /* sound is decoration; never break the game */ }
  }

  function noise(dur, vol, filterFreq) {
    if (state.muted) return;
    const ctx = context();
    if (!ctx) return;
    try {
      const len = Math.floor(ctx.sampleRate * dur);
      const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = filterFreq || 1200;
      filter.Q.value = 0.8;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(vol || 0.2, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
      src.connect(filter).connect(gain).connect(ctx.destination);
      src.start();
    } catch { /* sound is decoration; never break the game */ }
  }

  return {
    unlock,
    toggleMute() {
      state.muted = !state.muted;
      return state.muted;
    },
    get muted() {
      return state.muted;
    },
    click() {
      tone(660, 0.07, 'triangle', 0.08);
    },
    kick(power) {
      // A boot on the ball: a low thump plus a short noise burst.
      tone(150, 0.09, 'sine', 0.25, 60);
      noise(0.06, 0.12 * (power || 1), 900);
    },
    bounce() {
      tone(220, 0.05, 'sine', 0.08, 140);
    },
    whistle(long) {
      // Two blasts for a goal or full time, one short blast otherwise.
      tone(2350, 0.22, 'square', 0.06);
      setTimeout(() => tone(2350, long ? 0.55 : 0.18, 'square', 0.06), 260);
      if (long) setTimeout(() => tone(2350, 0.55, 'square', 0.06), 950);
    },
    cheer() {
      // The crowd: a rising wash of noise, loud for two seconds.
      noise(2.2, 0.35, 1000);
      setTimeout(() => noise(1.6, 0.22, 1400), 250);
    },
    goalHorn() {
      tone(196, 0.5, 'sawtooth', 0.1, 196);
      setTimeout(() => tone(262, 0.5, 'sawtooth', 0.1, 262), 180);
    },
  };
}
