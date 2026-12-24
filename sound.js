// Every sound is synthesised here, so there are no audio files. Silent until the visitor turns it on.
window.sound = (() => {
  let ctx = null, out, hiss, air, rain, buzz, on = false; const plucks = {};
  function start() {
    ctx = new AudioContext(); out = ctx.createGain(); out.gain.value = 0; const limit = ctx.createDynamicsCompressor(); out.connect(limit).connect(ctx.destination);
    hiss = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate); const d = hiss.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    air = bed('lowpass', 340, 0.09); rain = bed('highpass', 2400, 0);
    const slow = ctx.createOscillator(), depth = ctx.createGain(); slow.frequency.value = 0.11; depth.gain.value = 0.04; slow.connect(depth).connect(air.gain); slow.start(); // the night air swells
    const wing = ctx.createOscillator(), wobble = ctx.createOscillator(), by = ctx.createGain(), tone = filter('bandpass', 620, 0.8); wing.type = 'sawtooth'; wing.frequency.value = 188; wobble.frequency.value = 7; by.gain.value = 13; wobble.connect(by).connect(wing.frequency); buzz = ctx.createGain(); buzz.gain.value = 0; wing.connect(tone).connect(buzz).connect(out); wing.start(); wobble.start();
  }
  const filter = (type, f, q = 0.7) => { const n = ctx.createBiquadFilter(); n.type = type; n.frequency.value = f; n.Q.value = q; return n; };
  function bed(type, f, level) { const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = hiss; s.loop = true; g.gain.value = level; s.connect(filter(type, f)).connect(g).connect(out); s.start(); return g; }
  // a burst of filtered noise: [time, frequency] and [time, level] points
  function burst(type, q, sweep, shape, at = 0) {
    const t = ctx.currentTime + at, s = ctx.createBufferSource(), f = filter(type, sweep[0][1], q), g = ctx.createGain(), end = shape.at(-1)[0]; s.buffer = hiss; g.gain.setValueAtTime(0.0001, t); f.frequency.setValueAtTime(sweep[0][1], t);
    sweep.slice(1).forEach(([x, y]) => f.frequency.exponentialRampToValueAtTime(y, t + x)); shape.forEach(([x, y]) => g.gain.exponentialRampToValueAtTime(Math.max(y, 0.0001), t + x)); s.connect(f).connect(g).connect(out); s.start(t, Math.random() * Math.max(0, 2.9 - end)); s.stop(t + end);
  }
  function thump(from, to, time, level) { const t = ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(to, t + time); g.gain.setValueAtTime(level, t); g.gain.exponentialRampToValueAtTime(0.0001, t + time); o.connect(g).connect(out); o.start(t); o.stop(t + time); }
  function pluck(f, level) { // Karplus-Strong: noise circling a delay line turns into a string
    if (!plucks[f]) { const r = ctx.sampleRate, n = Math.round(r / f), b = ctx.createBuffer(1, r * 1.8, r), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = i < n ? Math.random() * 2 - 1 : (d[i - n] + d[i - n + 1]) * 0.4975; plucks[f] = b; }
    const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = plucks[f]; g.gain.value = level; s.connect(filter('lowpass', 1500)).connect(g).connect(out); s.start();
  }
  const play = {
    thwip() { burst('bandpass', 2.2, [[0, 700], [0.07, 5200], [0.17, 1500]], [[0.012, 0.75], [0.07, 0.4], [0.19, 0]]); thump(240, 90, 0.07, 0.25); },
    splat() { burst('lowpass', 0.7, [[0, 1900], [0.09, 260]], [[0.004, 0.5], [0.1, 0]]); thump(170, 60, 0.11, 0.35); },
    twang(i) { pluck([73, 82, 98, 110, 131, 147][i % 6], 0.34); },
    tear() { for (let i = 0; i < 5; i++) burst('bandpass', 1.4, [[0, 3200 - i * 350], [0.05, 900]], [[0.002, 0.6], [0.06, 0]], i * 0.035); pluck(62, 0.5); },
    skitter() { for (let i = 0; i < 9; i++) burst('bandpass', 3, [[0, 2600 + Math.random() * 1500], [0.02, 1800]], [[0.002, 0.14], [0.022, 0]], i * 0.045 + Math.random() * 0.015); },
    wrap() { for (let i = 0; i < 9; i++) burst('bandpass', 2, [[0, 900], [0.09, 2600], [0.17, 1100]], [[0.04, 0.16], [0.18, 0]], i * 0.21); },
    land() { thump(120, 48, 0.2, 0.4); pluck(73, 0.3); },
    thunder(wait) { burst('lowpass', 0.5, [[0, 700], [0.35, 190], [2.8, 60]], [[0.03, 0.8], [0.3, 0.5], [0.7, 0.65], [2.8, 0]], wait); },
  };
  document.addEventListener('visibilitychange', () => { if (ctx && on) document.hidden ? ctx.suspend() : ctx.resume(); });
  return {
    play(name, arg) { if (on && ctx.state === 'running') play[name]?.(arg); },
    levels(r, b) { if (!on) return; rain.gain.setTargetAtTime(r * 0.055, ctx.currentTime, 0.4); buzz.gain.setTargetAtTime(b * 0.07, ctx.currentTime, 0.05); },
    toggle() { if (!ctx) start(); on = !on; ctx.resume(); out.gain.cancelScheduledValues(ctx.currentTime); out.gain.setTargetAtTime(on ? 0.9 : 0, ctx.currentTime, 0.12); if (!on) setTimeout(() => on || ctx.suspend(), 700); return on; },
  };
})();
