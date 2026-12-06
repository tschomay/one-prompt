// Procedural hotel-lobby jazz trio (walking upright bass, FM electric piano, brushes, a muted
// horn for the porter's theme) and every sound effect. All WebAudio, nothing downloaded.
// Every cue here has a visual twin in the UI; sound is never required.

const SWING = 0.62; // long-short eighths
let ctx = null, master, musicBus, sfxBus, verb;
let settings = { sound: true, music: 0.7, sfx: 0.9 };
let seq = null;

function ensure() {
  if (ctx) return ctx;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  master = ctx.createGain(); master.gain.value = settings.sound ? 0.9 : 0;
  const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 3;
  master.connect(comp); comp.connect(ctx.destination);
  musicBus = ctx.createGain(); musicBus.gain.value = settings.music * 0.5; musicBus.connect(master);
  sfxBus = ctx.createGain(); sfxBus.gain.value = settings.sfx; sfxBus.connect(master);
  // small room reverb from a generated impulse
  verb = ctx.createConvolver();
  const len = ctx.sampleRate * 1.6, ir = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2); }
  verb.buffer = ir;
  const vg = ctx.createGain(); vg.gain.value = 0.22; verb.connect(vg); vg.connect(master);
  return ctx;
}
export function unlock() { const c = ensure(); if (c && c.state === 'suspended') c.resume(); }
export function applySettings(s) {
  settings = { ...settings, ...s };
  if (!ctx) return;
  master.gain.setTargetAtTime(settings.sound ? 0.9 : 0, ctx.currentTime, 0.05);
  musicBus.gain.setTargetAtTime(settings.music * 0.5, ctx.currentTime, 0.1);
  sfxBus.gain.setTargetAtTime(settings.sfx, ctx.currentTime, 0.05);
}

const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);

function env(g, t, a, peak, d, sustain = 0.0001) {
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(peak, t + a);
  g.gain.exponentialRampToValueAtTime(Math.max(sustain, 0.0001), t + a + d);
}

// ── instruments ────────────────────────────────────────────────
function bass(m, t, dur, out = musicBus) {
  const o = ctx.createOscillator(), o2 = ctx.createOscillator(), g = ctx.createGain(), f = ctx.createBiquadFilter();
  o.type = 'sine'; o2.type = 'triangle';
  o.frequency.value = mtof(m); o2.frequency.value = mtof(m) * 1.002;
  f.type = 'lowpass'; f.frequency.setValueAtTime(900, t); f.frequency.exponentialRampToValueAtTime(220, t + 0.25);
  const g2 = ctx.createGain(); g2.gain.value = 0.35;
  o2.connect(g2); g2.connect(f); o.connect(f); f.connect(g); g.connect(out);
  env(g, t, 0.012, 0.55, Math.min(dur, 0.6), 0.02);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.05);
  o.start(t); o2.start(t); o.stop(t + dur + 0.1); o2.stop(t + dur + 0.1);
}
function epiano(m, t, dur, vel = 0.12, out = musicBus) {
  const car = ctx.createOscillator(), mod = ctx.createOscillator(), mg = ctx.createGain(), g = ctx.createGain();
  car.type = 'sine'; mod.type = 'sine';
  car.frequency.value = mtof(m); mod.frequency.value = mtof(m) * 1.0;
  mg.gain.setValueAtTime(mtof(m) * 1.4, t); mg.gain.exponentialRampToValueAtTime(mtof(m) * 0.1, t + 0.5);
  mod.connect(mg); mg.connect(car.frequency); car.connect(g); g.connect(out); g.connect(verb);
  env(g, t, 0.006, vel, 0.25, vel * 0.35);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.4);
  car.start(t); mod.start(t); car.stop(t + dur + 0.5); mod.stop(t + dur + 0.5);
}
let noiseBuf = null;
function noise() {
  if (noiseBuf) return noiseBuf;
  noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return noiseBuf;
}
function brush(t, vel = 0.06, len = 0.18, freq = 5000, out = musicBus) {
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = noise(); f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = 0.7;
  s.connect(f); f.connect(g); g.connect(out);
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vel, t + len * 0.4); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  s.start(t, Math.random() * 0.5); s.stop(t + len + 0.05);
}
function horn(m, t, dur, vel = 0.09, out = musicBus) {
  const o = ctx.createOscillator(), f = ctx.createBiquadFilter(), g = ctx.createGain(), lfo = ctx.createOscillator(), lg = ctx.createGain();
  o.type = 'sawtooth'; o.frequency.value = mtof(m);
  lfo.frequency.value = 5.2; lg.gain.value = mtof(m) * 0.006; lfo.connect(lg); lg.connect(o.frequency);
  f.type = 'lowpass'; f.Q.value = 6; f.frequency.setValueAtTime(500, t); f.frequency.linearRampToValueAtTime(1500, t + 0.12); f.frequency.linearRampToValueAtTime(900, t + dur);
  o.connect(f); f.connect(g); g.connect(out); g.connect(verb);
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vel, t + 0.06); g.gain.setValueAtTime(vel, t + dur - 0.06); g.gain.linearRampToValueAtTime(0.0001, t + dur);
  o.start(t); lfo.start(t); o.stop(t + dur + 0.05); lfo.stop(t + dur + 0.05);
}

// ── tunes ──────────────────────────────────────────────────────
// Each cue: key root, tempo, a 4-bar progression of [root, chord tones] (semitones from key).
const PROG_MINOR = [[2, [0, 3, 6, 10]], [7, [0, 4, 7, 10]], [0, [0, 3, 7, 11]], [0, [0, 3, 7, 9]]]; // iiø V i(maj7) i6
const PROG_MAJOR = [[0, [0, 4, 7, 11]], [9, [0, 3, 7, 10]], [2, [0, 3, 7, 10]], [7, [0, 4, 7, 10]]]; // I vi ii V
const CUES = {
  title: { key: 41, bpm: 92, prog: PROG_MINOR, theme: true },
  case: { key: 43, bpm: 104, prog: PROG_MINOR },
  deduce: { key: 38, bpm: 112, prog: PROG_MINOR, busy: true },
  ending: { key: 41, bpm: 84, prog: PROG_MAJOR, theme: true },
};
// The porter's theme: a little 4-bar melody (beats, semitones from key, length in beats).
const THEME = [[0, 7, 1], [1, 10, 0.5], [1.5, 12, 1.5], [4, 15, 1], [5, 14, 0.5], [5.5, 12, 1], [6.5, 10, 1.5],
  [8, 7, 1], [9, 5, 0.5], [9.5, 7, 1], [10.5, 3, 1.5], [12, 2, 1], [13, 3, 0.5], [13.5, 7, 2.5]];

export function playMusic(name) {
  if (!ensure()) return;
  if (seq && seq.name === name) return;
  stopMusic();
  const cue = CUES[name];
  const spb = 60 / cue.bpm;
  let bar = 0;
  const start = ctx.currentTime + 0.1;
  seq = { name, next: start, timer: null, cue };
  const schedule = () => {
    if (!seq || seq.name !== name) return;
    while (seq.next < ctx.currentTime + 0.6) {
      const t0 = seq.next;
      const [root, chord] = cue.prog[bar % cue.prog.length];
      const k = cue.key + (cue.theme && name === 'ending' && bar % 8 >= 4 ? 5 : 0);
      // walking bass: root, chord tone, chord tone, chromatic approach to next root
      const nextRoot = cue.prog[(bar + 1) % cue.prog.length][0];
      const line = [root, root + chord[1], root + chord[2], nextRoot + (Math.random() < 0.5 ? -1 : 1)];
      for (let b = 0; b < 4; b++) bass(k - 12 + line[b], t0 + b * spb, spb * 0.9);
      // piano comping: Charleston rhythm (1, and-of-2), sometimes busier
      const voicing = chord.map((n) => k + 12 + root + n).map((m) => (m > k + 26 ? m - 12 : m));
      const hits = cue.busy ? [0, 1 + SWING, 2.5 + 0.12, 3 + SWING] : [0, 1 + SWING];
      for (const h of hits) voicing.forEach((m, i) => epiano(m, t0 + h * spb + i * 0.008, spb * 0.6, 0.05));
      // brushes: swish on every beat, a tap on 2 and 4
      for (let b = 0; b < 4; b++) {
        brush(t0 + b * spb, 0.03, spb * 0.9, 3500);
        if (b % 2) brush(t0 + b * spb, 0.06, 0.09, 2200);
        brush(t0 + (b + SWING) * spb, 0.025, 0.07, 6000);
      }
      // the theme
      if (cue.theme && bar % 8 < 4) for (const [beat, n, len] of THEME) {
        if (beat >= (bar % 4) * 4 && beat < (bar % 4) * 4 + 4) horn(k + 12 + n, t0 + (beat - (bar % 4) * 4) * spb, len * spb * 0.95);
      }
      bar++;
      seq.next += 4 * spb;
    }
    seq.timer = setTimeout(schedule, 150);
  };
  schedule();
}
export function stopMusic() { if (seq) { clearTimeout(seq.timer); seq = null; } }

// ── sfx ───────────────────────────────────────────────────────
export function sfx(name, arg) {
  if (!ensure() || !settings.sound) return;
  const t = ctx.currentTime + 0.01;
  switch (name) {
    case 'tap': { brush(t, 0.12, 0.05, 1800, sfxBus); break; }
    case 'step': { brush(t, 0.08, 0.06, 900, sfxBus); break; }
    case 'glint': { [76, 79, 83, 88].forEach((m, i) => epiano(m, t + i * 0.06, 0.3, 0.07, sfxBus)); break; }
    case 'found': { [72, 76, 79, 84, 88].forEach((m, i) => epiano(m, t + i * 0.05, 0.4, 0.08, sfxBus)); brush(t, 0.08, 0.3, 7000, sfxBus); break; }
    case 'place': { bass(43, t, 0.15, sfxBus); brush(t, 0.1, 0.08, 1200, sfxBus); break; }
    case 'remove': { bass(38, t, 0.12, sfxBus); break; }
    case 'ok': { epiano(84, t, 0.3, 0.07, sfxBus); epiano(91, t + 0.07, 0.3, 0.05, sfxBus); break; }
    case 'bad': { bass(36, t, 0.2, sfxBus); epiano(61, t, 0.2, 0.05, sfxBus); break; }
    case 'open': { brush(t, 0.1, 0.25, 3000, sfxBus); break; }
    case 'ding': { // the reception bell
      for (const [r, v] of [[1, 0.2], [2.76, 0.08], [5.4, 0.04]]) {
        const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = 1320 * r; o.connect(g); g.connect(sfxBus); g.connect(verb);
        env(g, t, 0.002, v, 1.6); o.start(t); o.stop(t + 1.8);
      } break;
    }
    case 'solve': { sfx('ding'); [60, 64, 67, 71, 74].forEach((m, i) => epiano(m, t + 0.15 + i * 0.09, 1.2, 0.08, sfxBus)); horn(79, t + 0.6, 0.9, 0.08, sfxBus); break; }
    case 'sign': { for (let i = 0; i < 9; i++) brush(t + i * 0.09, 0.09, 0.07, 4000 + (i % 3) * 1500, sfxBus); break; }
    case 'voice': { // a short character blip under captions
      const base = { ermine: 74, hopwood: 69, vesper: 72, quill: 77, brock: 60, brunhilde: 57, tobias: 55, ledger: 84 }[arg] || 70;
      epiano(base + [0, 2, 4, -1][Math.floor(Math.random() * 4)], t, 0.08, 0.035, sfxBus); break;
    }
  }
}
