// The music of "The journey": 18 seconds at 120 BPM, one bar per year, built on the chords of each year's boot chime,
// with that year's sound (square waves in 1993, glass in 2026). Synthesized with Web Audio in an offline context inside
// Chrome: no samples, no libraries. Writes music.wav (48 kHz stereo) and music.json with the bar times.
//
//   node synth-music.mjs [out folder, .]
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const OUT = process.argv[2] ?? '.';
const SECONDS = 18.6;
const RATE = 48000;

/** the synthesizer and the score: they run inside the page */
async function score({ seconds, rate }) {
  const ctx = new OfflineAudioContext(2, Math.ceil(seconds * rate), rate);
  const BPM = 120;
  const B = 60 / BPM; // un quarto
  const BAR = B * 4;
  const S = B / 4; // un sedicesimo
  const mtof = (m) => 440 * 2 ** ((m - 69) / 12);
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

  // bus: music → (2008 pump) → compressor → out; reverb send
  const out = ctx.createDynamicsCompressor();
  out.threshold.value = -14;
  out.ratio.value = 3;
  out.attack.value = 0.01;
  out.release.value = 0.2;
  const hp = ctx.createBiquadFilter();
  hp.type = 'highpass';
  hp.frequency.value = 28;
  out.connect(hp).connect(ctx.destination);
  const pump = ctx.createGain();
  pump.connect(out);
  const verb = ctx.createConvolver();
  const ir = ctx.createBuffer(2, rate * 2.8, rate);
  for (let ch = 0; ch < 2; ch += 1) {
    const d = ir.getChannelData(ch);
    for (let i = 0; i < d.length; i += 1) d[i] = (rnd() * 2 - 1) * (1 - i / d.length) ** 3;
  }
  verb.buffer = ir;
  const verbIn = ctx.createGain();
  verbIn.gain.value = 0.5;
  verbIn.connect(verb).connect(pump);

  const noiseBuf = ctx.createBuffer(1, rate * 2, rate);
  const nd = noiseBuf.getChannelData(0);
  for (let i = 0; i < nd.length; i += 1) nd[i] = rnd() * 2 - 1;

  // narrow pulse wave (25%) for 1993, like the sound chips of early computers
  const pulse = (() => {
    const n = 32;
    const real = new Float32Array(n);
    const imag = new Float32Array(n);
    for (let k = 1; k < n; k += 1) imag[k] = (2 / (k * Math.PI)) * Math.sin(k * Math.PI * 0.25) * 1;
    for (let k = 1; k < n; k += 1) { real[k] = imag[k]; imag[k] = 0; }
    return ctx.createPeriodicWave(real, imag);
  })();

  /** one note: oscillators (with detuned voices), envelope, filter, pan, reverb */
  function note(m, t, d, o = {}) {
    const { type = 'sine', g = 0.1, a = 0.005, r = 0.08, detune = [0], partials = [1], wet = 0.2, pan = 0, lp = null, lpEnv = null, glide = null } = o;
    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, t);
    env.gain.linearRampToValueAtTime(g, t + a);
    env.gain.setTargetAtTime(o.sustain ?? g * 0.7, t + a, Math.max(0.02, d / 3));
    env.gain.setTargetAtTime(0.0001, t + d, r / 3);
    let head = env;
    if (lp) {
      const f = ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.Q.value = o.q ?? 0.8;
      f.frequency.setValueAtTime(lp, t);
      if (lpEnv) f.frequency.exponentialRampToValueAtTime(lpEnv, t + (o.lpTime ?? d));
      env.connect(f);
      head = f;
    }
    const p = ctx.createStereoPanner();
    p.pan.value = pan;
    head.connect(p).connect(pump);
    if (wet > 0) { const s = ctx.createGain(); s.gain.value = wet; p.connect(s).connect(verbIn); }
    partials.forEach((mult, i) => {
      for (const cents of detune) {
        const osc = ctx.createOscillator();
        if (type === 'pulse') osc.setPeriodicWave(pulse); else osc.type = type;
        osc.frequency.setValueAtTime(mtof(m) * mult, t);
        if (glide) osc.frequency.exponentialRampToValueAtTime(mtof(glide) * mult, t + d);
        osc.detune.value = cents;
        const pg = ctx.createGain();
        pg.gain.value = (o.pw ? o.pw[i] : 1 / (i + 1) ** 1.5) / detune.length;
        osc.connect(pg).connect(env);
        osc.start(t);
        osc.stop(t + d + r + 0.1);
      }
    });
  }
  const chord = (ms, t, d, o) => ms.forEach((m, i) => note(m, t, d, { ...o, pan: (o?.pan ?? 0) + (i - (ms.length - 1) / 2) * (o?.spread ?? 0.12) }));

  function noise(t, d, o = {}) {
    const { g = 0.1, type = 'highpass', f = 6000, f2 = null, q = 0.7, a = 0.001, wet = 0.05, pan = 0 } = o;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    src.loop = true;
    const filt = ctx.createBiquadFilter();
    filt.type = type;
    filt.Q.value = q;
    filt.frequency.setValueAtTime(f, t);
    if (f2) filt.frequency.exponentialRampToValueAtTime(f2, t + d);
    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, t);
    if (o.swell) {
      env.gain.exponentialRampToValueAtTime(g, t + d);
      env.gain.exponentialRampToValueAtTime(0.0001, t + d + 0.03);
    } else {
      env.gain.linearRampToValueAtTime(g, t + a);
      env.gain.exponentialRampToValueAtTime(0.0001, t + d);
    }
    const p = ctx.createStereoPanner();
    p.pan.value = pan;
    src.connect(filt).connect(env).connect(p).connect(pump);
    if (wet > 0) { const s = ctx.createGain(); s.gain.value = wet; p.connect(s).connect(verbIn); }
    src.start(t, rnd());
    src.stop(t + d + 0.1);
  }

  function kick(t, o = {}) {
    const { g = 0.5, from = 140, to = 44, d = 0.32, type = 'sine' } = o;
    const osc = ctx.createOscillator();
    if (type === 'pulse') osc.setPeriodicWave(pulse); else osc.type = type;
    osc.frequency.setValueAtTime(from, t);
    osc.frequency.exponentialRampToValueAtTime(to, t + (o.drop ?? 0.09));
    const env = ctx.createGain();
    env.gain.setValueAtTime(g, t);
    env.gain.exponentialRampToValueAtTime(0.0001, t + d);
    osc.connect(env).connect(out);
    osc.start(t);
    osc.stop(t + d + 0.05);
    if (o.click !== false) noise(t, 0.012, { g: g * 0.12, f: 3000 });
  }
  const snare = (t, o = {}) => {
    noise(t, o.d ?? 0.16, { g: o.g ?? 0.16, type: 'bandpass', f: o.f ?? 2200, q: 0.9, wet: o.wet ?? 0.15 });
    note(o.m ?? 55, t, 0.06, { type: 'triangle', g: (o.g ?? 0.16) * 0.6, r: 0.05, wet: 0 });
  };
  const clap = (t, g = 0.14) => [0, 0.011, 0.022].forEach((dt) => noise(t + dt, 0.11, { g, type: 'bandpass', f: 1500, q: 1.4, wet: 0.25 }));
  const hat = (t, g = 0.04, d = 0.04, pan = 0.2) => noise(t, d, { g, f: 8000, pan, wet: 0.02 });

  /** the 2008 pump: the music ducks on every kick and comes back */
  const duck = (t) => { pump.gain.setValueAtTime(0.35, t); pump.gain.setTargetAtTime(1, t + 0.02, 0.09); };
  pump.gain.setValueAtTime(1, 0);

  const bars = [];
  const at = (bar) => bar * BAR;

  // 0 · 2026 intro: a glass Gmaj9, bells, a breath rising into the first jump
  {
    const t = at(0);
    bars.push({ bar: 0, era: '2026', t });
    chord([55, 59, 62, 66, 69], t, BAR + 0.2, { type: 'sawtooth', g: 0.035, a: 0.7, r: 0.4, detune: [-9, 0, 9], lp: 600, lpEnv: 2600, lpTime: BAR, wet: 0.5, spread: 0.25 });
    note(31, t + 0.2, BAR - 0.2, { type: 'sine', g: 0.1, a: 0.5, r: 0.2, wet: 0 });
    [79, 74, 78, 81, 86, 81].forEach((m, i) => note(m, t + 0.5 + i * (S * 2), 0.6, { partials: [1, 2.76, 5.4], g: 0.05, r: 0.5, wet: 0.6, pan: i % 2 ? 0.35 : -0.35 }));
    [1, 2, 3].forEach((b) => hat(t + b * B, 0.02));
    noise(t + B * 2.4, B * 1.55, { g: 0.09, type: 'bandpass', f: 400, f2: 6000, q: 2, swell: true, wet: 0.3 });
  }

  // 1 · 2020: soft keys, quiet kick, shaker
  {
    const t = at(1);
    bars.push({ bar: 1, era: '2020', t });
    chord([55, 59, 62, 67], t, B * 1.6, { partials: [1, 2], pw: [1, 0.25], g: 0.07, r: 0.3, wet: 0.35, detune: [-4, 4] });
    chord([59, 62, 66, 69], t + B * 2.5, B * 1.3, { partials: [1, 2], pw: [1, 0.25], g: 0.06, r: 0.3, wet: 0.35, detune: [-4, 4] });
    note(43, t, B * 1.4, { g: 0.13, r: 0.1, wet: 0 });
    note(43, t + B * 2.5, B, { g: 0.12, r: 0.1, wet: 0 });
    [0, 2.5].forEach((b) => kick(t + b * B, { g: 0.32, from: 110, to: 45 }));
    [1, 3].forEach((b) => snare(t + b * B, { g: 0.09, f: 1600, d: 0.12 }));
    for (let i = 0; i < 16; i += 1) hat(t + i * S + (i % 2 ? 0.02 : 0), i % 2 ? 0.018 : 0.03, 0.03, 0.3);
  }

  // 2 · 2014: flat and clean, four on the floor, claps, plucked C arpeggio
  {
    const t = at(2);
    bars.push({ bar: 2, era: '2014', t });
    [0, 1, 2, 3].forEach((b) => kick(t + b * B, { g: 0.42 }));
    [1, 3].forEach((b) => clap(t + b * B));
    [0, 1, 2, 3].forEach((b) => noise(t + b * B + B / 2, 0.09, { g: 0.04, f: 7000, pan: -0.2 }));
    [72, 67, 76, 67, 79, 67, 76, 67].forEach((m, i) => note(m, t + i * (S * 2), 0.18, { type: 'triangle', g: 0.07, r: 0.08, wet: 0.2, pan: i % 2 ? 0.25 : -0.25 }));
    for (let i = 0; i < 8; i += 1) note(36, t + i * (S * 2), 0.2, { type: 'triangle', g: 0.12, r: 0.05, wet: 0 });
    chord([60, 64, 67], t, BAR, { type: 'square', g: 0.012, a: 0.05, lp: 1800, wet: 0.3 });
  }

  // 3 · 2008: glossy electro, pumping saw chords, opening filter
  {
    const t = at(3);
    bars.push({ bar: 3, era: '2008', t });
    [0, 1, 2, 3].forEach((b) => { kick(t + b * B, { g: 0.5, from: 160 }); duck(t + b * B); });
    [1, 3].forEach((b) => { clap(t + b * B, 0.16); snare(t + b * B, { g: 0.08 }); });
    for (let i = 0; i < 8; i += 1) {
      chord([57, 60, 64, 67], t + i * (S * 2), S * 1.6, { type: 'sawtooth', g: 0.045, r: 0.05, detune: [-12, 12], lp: 700 + i * 380, wet: 0.15, spread: 0.2 });
      note(33, t + i * (S * 2) + S, S * 1.2, { type: 'sawtooth', g: 0.08, r: 0.03, lp: 500, wet: 0 });
      hat(t + i * (S * 2) + S, 0.035, 0.05, 0.25);
    }
  }

  // 4 · 2003: water and chorus, broken beat, bells on Dmaj7
  {
    const t = at(4);
    bars.push({ bar: 4, era: '2003', t });
    chord([62, 66, 69, 73], t, BAR, { type: 'sine', g: 0.05, a: 0.25, detune: [-8, 8], wet: 0.55, spread: 0.3 });
    note(38, t, B * 1.5, { g: 0.13, r: 0.1, wet: 0 });
    note(45, t + B * 2.75, B, { g: 0.11, r: 0.1, wet: 0 });
    [0, 1.75, 2.5].forEach((b) => kick(t + b * B, { g: 0.38 }));
    [1, 3].forEach((b) => snare(t + b * B, { g: 0.13, f: 2600 }));
    snare(t + 3.75 * B, { g: 0.05, f: 2600 });
    for (let i = 0; i < 16; i += 1) hat(t + i * S, 0.022, 0.025, -0.3);
    [74, 78, 81, 85, 81, 78].forEach((m, i) => note(m, t + B + i * (S * 1.33), 0.5, { partials: [1, 2.76], g: 0.035, r: 0.4, wet: 0.6, pan: i % 2 ? 0.4 : -0.4 }));
  }

  // 5 · 1998: half time, triangle with harmonics, Fmaj9
  {
    const t = at(5);
    bars.push({ bar: 5, era: '1998', t });
    chord([53, 57, 60, 64, 67], t, B * 1.8, { type: 'triangle', partials: [1, 2, 3], g: 0.05, r: 0.4, wet: 0.35 });
    chord([57, 60, 64, 67], t + B * 2.5, B * 1.2, { type: 'triangle', partials: [1, 2, 3], g: 0.04, r: 0.3, wet: 0.35 });
    note(41, t, B * 2, { g: 0.13, r: 0.1, wet: 0, glide: 41 });
    note(41, t + B * 2.75, B, { g: 0.12, r: 0.1, wet: 0 });
    [0, 0.75, 2.75].forEach((b) => kick(t + b * B, { g: 0.36, from: 120 }));
    snare(t + 2 * B, { g: 0.16, f: 1800, d: 0.22, wet: 0.35 });
    for (let i = 0; i < 8; i += 1) hat(t + i * (S * 2), 0.025, 0.05, 0.15);
  }

  // 6 · 1993: 8-bit chip, pulse arpeggio, square bass, noise drums
  {
    const t = at(6);
    bars.push({ bar: 6, era: '1993', t });
    const arp = [72, 76, 79, 84];
    for (let i = 0; i < 16; i += 1) note(arp[i % 4], t + i * S, S * 0.9, { type: 'pulse', g: 0.1, a: 0.001, r: 0.01, wet: 0.06, sustain: 0.09 });
    for (let i = 0; i < 8; i += 1) note(i % 2 ? 48 : 36, t + i * (S * 2), S * 1.7, { type: 'square', g: 0.09, a: 0.001, r: 0.01, wet: 0, sustain: 0.08 });
    [0, 2].forEach((b) => kick(t + b * B, { g: 0.45, type: 'pulse', from: 180, to: 50, d: 0.15, click: false }));
    [1, 3].forEach((b) => noise(t + b * B, 0.12, { g: 0.2, type: 'highpass', f: 1200, wet: 0 }));
    for (let i = 0; i < 8; i += 1) noise(t + i * (S * 2) + S, 0.03, { g: 0.04, f: 9000, wet: 0 });
  }

  // 7 · rewind: one hit per year going back, faster and higher, then a moment of silence
  {
    const t = at(7);
    bars.push({ bar: 7, era: 'rewind', t });
    const hits = [0, 0.32, 0.6, 0.85, 1.07, 1.26, 1.42, 1.55, 1.65];
    const types = ['pulse', 'triangle', 'sine', 'sawtooth', 'triangle', 'sine', 'sawtooth', 'sawtooth', 'sawtooth'];
    hits.forEach((dt, i) => {
      chord([62 + i, 66 + i, 69 + i], t + dt, 0.12, { type: types[i], g: 0.04, r: 0.05, lp: 3000, wet: 0.2 });
      kick(t + dt, { g: 0.3 + i * 0.02, from: 130 + i * 10 });
    });
    noise(t, BAR * 0.86, { g: 0.12, type: 'bandpass', f: 300, f2: 9000, q: 3, swell: true, wet: 0.3 });
    note(38, t, BAR * 0.86, { type: 'sawtooth', g: 0.05, glide: 62, lp: 400, lpEnv: 3000, wet: 0.1 });
  }

  // 8 · landing in 2026: a big hit, full Gmaj9, bells, a long tail
  {
    const t = at(8);
    bars.push({ bar: 8, era: '2026', t });
    kick(t, { g: 0.75, from: 120, to: 32, d: 1.4, drop: 0.25 });
    noise(t, 1.8, { g: 0.07, f: 5000, wet: 0.6 });
    chord([43, 55, 59, 62, 66, 69, 74], t, BAR * 1.1, { type: 'sawtooth', g: 0.03, a: 0.02, r: 0.6, detune: [-10, 0, 10], lp: 3200, lpEnv: 900, lpTime: BAR, wet: 0.6, spread: 0.18 });
    note(31, t, BAR, { g: 0.14, r: 0.4, wet: 0 });
    [86, 81, 78, 74, 79].forEach((m, i) => note(m, t + 0.25 + i * S * 2, 0.9, { partials: [1, 2.76, 5.4], g: 0.04, r: 0.7, wet: 0.7, pan: i % 2 ? 0.4 : -0.4 }));
  }

  const buf = await ctx.startRendering();
  // normalise to -1 dBFS peak
  let peak = 0;
  for (let ch = 0; ch < 2; ch += 1) for (const v of buf.getChannelData(ch)) peak = Math.max(peak, Math.abs(v));
  const gain = 0.89 / peak;
  const n = buf.length;
  const view = new DataView(new ArrayBuffer(44 + n * 4));
  const w = (o, s) => [...s].forEach((c, i) => view.setUint8(o + i, c.charCodeAt(0)));
  w(0, 'RIFF'); view.setUint32(4, 36 + n * 4, true); w(8, 'WAVE'); w(12, 'fmt ');
  view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, 2, true);
  view.setUint32(24, rate, true); view.setUint32(28, rate * 4, true); view.setUint16(32, 4, true); view.setUint16(34, 16, true);
  w(36, 'data'); view.setUint32(40, n * 4, true);
  const L = buf.getChannelData(0);
  const R = buf.getChannelData(1);
  for (let i = 0; i < n; i += 1) {
    view.setInt16(44 + i * 4, Math.max(-1, Math.min(1, L[i] * gain)) * 0x7fff, true);
    view.setInt16(46 + i * 4, Math.max(-1, Math.min(1, R[i] * gain)) * 0x7fff, true);
  }
  return { bytes: Array.from(new Uint8Array(view.buffer)), peak, bars, bpm: BPM };
}

const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  await page.setContent('<!doctype html><html><body></body></html>');
  const res = await page.evaluate(score, { seconds: SECONDS, rate: RATE });
  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, 'music.wav'), Buffer.from(res.bytes));
  writeFileSync(join(OUT, 'music.json'), JSON.stringify({ bpm: res.bpm, bars: res.bars, seconds: SECONDS }, null, 2));
  console.log('music.wav', `raw peak ${res.peak.toFixed(3)}`, `${res.bars.length} bars`);
} finally {
  await browser.close();
}
