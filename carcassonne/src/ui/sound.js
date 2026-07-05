// WebAudio-synthesised sound effects — no audio assets, fully offline.

const Sound = (() => {
  let ctx = null;
  let muted = localStorage.getItem('carc_muted') === '1';

  function ac() {
    if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  // one enveloped oscillator note
  function note(freq, { type = 'sine', t0 = 0, dur = 0.12, vol = 0.18, glide = 0 } = {}) {
    if (muted) return;
    const c = ac();
    const start = c.currentTime + t0;
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, start);
    if (glide) o.frequency.exponentialRampToValueAtTime(glide, start + dur);
    g.gain.setValueAtTime(0.0001, start);
    g.gain.exponentialRampToValueAtTime(vol, start + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    o.connect(g).connect(c.destination);
    o.start(start);
    o.stop(start + dur + 0.05);
  }

  return {
    get muted() { return muted; },
    toggleMute() {
      muted = !muted;
      localStorage.setItem('carc_muted', muted ? '1' : '0');
      return muted;
    },
    tap() { note(660, { type: 'triangle', dur: 0.06, vol: 0.1 }); },
    place() { note(220, { type: 'triangle', dur: 0.09, vol: 0.22, glide: 160 }); },
    rotate() { note(440, { type: 'square', dur: 0.05, vol: 0.06 }); },
    confirm() { note(330, { dur: 0.1 }); note(495, { t0: 0.07, dur: 0.12 }); },
    meeple() { note(520, { type: 'triangle', dur: 0.08, vol: 0.15, glide: 700 }); },
    undo() { note(500, { type: 'triangle', dur: 0.1, vol: 0.12, glide: 240 }); },
    score(points) {
      const n = Math.min(5, 2 + (points >> 2));
      for (let i = 0; i < n; i++) note(523 * Math.pow(1.335, i), { t0: i * 0.09, dur: 0.14, vol: 0.16 });
    },
    pass() { note(392, { dur: 0.16, vol: 0.1, glide: 294 }); },
    fanfare() {
      [523, 659, 784, 1047].forEach((f, i) => note(f, { t0: i * 0.16, dur: i === 3 ? 0.5 : 0.16, vol: 0.2 }));
      [262, 330, 392, 523].forEach((f, i) => note(f, { t0: i * 0.16, dur: i === 3 ? 0.5 : 0.16, vol: 0.12, type: 'triangle' }));
    },
  };
})();
