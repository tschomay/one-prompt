// Procedural audio: a tiny WebAudio synth, a generative score that brightens with the sun, and
// every sound effect. Nothing here is required to play — every cue also has a visual twin.

const A4 = 440;
const midi = (m) => A4 * Math.pow(2, (m - 69) / 12);

// Chapter moods: root note, scale (semitones), tempo, progression (scale degrees, 0-based).
const MOODS = {
  title: { root: 62, scale: [0, 2, 4, 7, 9], tempo: 72, prog: [0, 5, 3, 4], bright: 0.6 },
  1: { root: 65, scale: [0, 2, 4, 7, 9], tempo: 84, prog: [0, 3, 5, 4], bright: 0.8 },
  2: { root: 67, scale: [0, 2, 4, 7, 9], tempo: 92, prog: [0, 4, 5, 3], bright: 0.9 },
  3: { root: 62, scale: [0, 2, 3, 7, 9], tempo: 70, prog: [0, 3, 6, 4], bright: 0.55 },
  4: { root: 64, scale: [0, 2, 4, 7, 9], tempo: 78, prog: [0, 5, 3, 4], bright: 0.7 },
  5: { root: 60, scale: [0, 2, 4, 7, 11], tempo: 66, prog: [0, 5, 3, 4], bright: 0.6 },
  night: { root: 57, scale: [0, 2, 3, 7, 10], tempo: 58, prog: [0, 3, 5, 4], bright: 0.3 },
  eclipse: { root: 57, scale: [0, 2, 4, 7, 9], tempo: 54, prog: [0, 3, 0, 4], bright: 0.25 },
  credits: { root: 62, scale: [0, 2, 4, 7, 9], tempo: 76, prog: [0, 5, 3, 4], bright: 0.75 },
};
// Major-scale degrees for chords
const MAJOR = [0, 2, 4, 5, 7, 9, 11];
// Dot's theme (scale degrees in MAJOR, durations in eighths)
const THEME = [[4, 1], [2, 1], [1, 1], [2, 1], [4, 2], [5, 1], [4, 1], [2, 2], [0, 4]];

export class Audio {
  constructor() {
    this.ctx = null;
    this.settings = { sound: true, music: 0.7, sfx: 0.8 };
    this.mood = 'title';
    this.brightness = 0.7;
    this.bar = 0;
    this.step = 0;
    this.nextTime = 0;
    this.running = false;
    this.themeAt = 2;
  }

  /** Must be called from a user gesture (iOS). Safe to call repeatedly. */
  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      const ctx = (this.ctx = new AC());
      this.master = ctx.createGain();
      this.comp = ctx.createDynamicsCompressor();
      this.comp.threshold.value = -14;
      this.comp.ratio.value = 3;
      this.master.connect(this.comp).connect(ctx.destination);
      this.musicBus = ctx.createGain();
      this.sfxBus = ctx.createGain();
      this.musicFilter = ctx.createBiquadFilter();
      this.musicFilter.type = 'lowpass';
      this.musicFilter.frequency.value = 3000;
      this.musicBus.connect(this.musicFilter).connect(this.master);
      this.sfxBus.connect(this.master);
      this.reverb = ctx.createConvolver();
      this.reverb.buffer = this.impulse(2.8);
      this.wet = ctx.createGain();
      this.wet.gain.value = 0.32;
      this.reverb.connect(this.wet).connect(this.master);
      this.noiseBuf = this.makeNoise();
      this.apply(this.settings);
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
    if (!this.running) this.start();
  }

  apply(s) {
    this.settings = { ...this.settings, ...s };
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.master.gain.setTargetAtTime(this.settings.sound ? 0.9 : 0, t, 0.05);
    this.musicBus.gain.setTargetAtTime(this.settings.music * 0.55, t, 0.1);
    this.sfxBus.gain.setTargetAtTime(this.settings.sfx * 0.9, t, 0.05);
  }

  impulse(sec) {
    const ctx = this.ctx;
    const len = Math.floor(ctx.sampleRate * sec);
    const b = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = b.getChannelData(c);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6);
    }
    return b;
  }

  makeNoise() {
    const ctx = this.ctx;
    const b = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return b;
  }

  // ------------------------------------------------------------------ voices

  env(g, t, a, peak, dur) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(peak, t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + dur);
  }

  /** FM bell / marimba. */
  pluck(freq, t, { dur = 1.2, vel = 0.3, ratio = 3.01, index = 2.2, bus = this.musicBus, send = 0.35, type = 'sine' } = {}) {
    const ctx = this.ctx;
    const car = ctx.createOscillator();
    const mod = ctx.createOscillator();
    const mg = ctx.createGain();
    const g = ctx.createGain();
    car.type = type;
    car.frequency.value = freq;
    mod.frequency.value = freq * ratio;
    mg.gain.setValueAtTime(freq * index, t);
    mg.gain.exponentialRampToValueAtTime(freq * 0.05, t + dur * 0.6);
    mod.connect(mg).connect(car.frequency);
    car.connect(g);
    g.connect(bus);
    if (send) { const s = ctx.createGain(); s.gain.value = send; g.connect(s).connect(this.reverb); }
    this.env(g, t, 0.005, vel, dur);
    car.start(t); mod.start(t);
    car.stop(t + dur + 0.05); mod.stop(t + dur + 0.05);
  }

  pad(freqs, t, dur, vel = 0.06) {
    const ctx = this.ctx;
    const g = ctx.createGain();
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 500 + this.brightness * 1400;
    f.Q.value = 0.4;
    g.connect(f).connect(this.musicBus);
    const s = ctx.createGain();
    s.gain.value = 0.6;
    f.connect(s).connect(this.reverb);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vel, t + dur * 0.35);
    g.gain.linearRampToValueAtTime(0.0001, t + dur * 1.05);
    for (const fr of freqs) for (const det of [-6, 6]) {
      const o = ctx.createOscillator();
      o.type = 'sawtooth';
      o.frequency.value = fr;
      o.detune.value = det;
      o.connect(g);
      o.start(t);
      o.stop(t + dur * 1.1);
    }
  }

  bass(freq, t, dur, vel = 0.14) {
    const ctx = this.ctx;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = 'triangle';
    o.frequency.value = freq;
    o.connect(g).connect(this.musicBus);
    this.env(g, t, 0.02, vel, dur);
    o.start(t);
    o.stop(t + dur + 0.1);
  }

  noise(t, dur, { freq = 2000, q = 1, vel = 0.2, type = 'bandpass', bus = this.sfxBus, sweep = null } = {}) {
    const ctx = this.ctx;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.setValueAtTime(freq, t);
    if (sweep) f.frequency.exponentialRampToValueAtTime(sweep, t + dur);
    f.Q.value = q;
    const g = ctx.createGain();
    src.connect(f).connect(g).connect(bus);
    this.env(g, t, 0.005, vel, dur);
    src.start(t, Math.random() * 0.5);
    src.stop(t + dur + 0.05);
  }

  tone(freq, t, dur, { type = 'sine', vel = 0.2, to = null, bus = this.sfxBus, send = 0.2 } = {}) {
    const ctx = this.ctx;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
    o.connect(g).connect(bus);
    if (send) { const s = ctx.createGain(); s.gain.value = send; g.connect(s).connect(this.reverb); }
    this.env(g, t, 0.004, vel, dur);
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  // ------------------------------------------------------------------ the score

  setMood(name) {
    if (!MOODS[name] || this.mood === name) return;
    this.mood = name;
    this.bar = 0;
    this.step = 0;
    this.themeAt = name === 'credits' || name === 'eclipse' ? 0 : 2;
  }

  setBrightness(b) {
    this.brightness = b;
    if (this.ctx) this.musicFilter.frequency.setTargetAtTime(700 + b * 5200, this.ctx.currentTime, 0.3);
  }

  start() {
    this.running = true;
    this.nextTime = this.ctx.currentTime + 0.1;
    this.timer = setInterval(() => this.schedule(), 40);
  }

  schedule() {
    if (!this.ctx || this.ctx.state !== 'running') return;
    const m = MOODS[this.mood];
    const eighth = 60 / m.tempo / 2;
    while (this.nextTime < this.ctx.currentTime + 0.2) {
      this.playStep(m, this.nextTime, eighth);
      this.nextTime += eighth;
      this.step++;
      if (this.step % 8 === 0) this.bar++;
    }
  }

  playStep(m, t, eighth) {
    const s = this.step % 8;
    const deg = m.prog[this.bar % m.prog.length];
    const chordRoot = m.root + MAJOR[deg % 7] - 12;
    const third = m.root + MAJOR[(deg + 2) % 7] + (deg + 2 >= 7 ? 12 : 0) - 12;
    const fifth = m.root + MAJOR[(deg + 4) % 7] + (deg + 4 >= 7 ? 12 : 0) - 12;
    if (s === 0) {
      this.pad([midi(chordRoot), midi(third), midi(fifth)], t, eighth * 8, this.mood === 'eclipse' ? 0.05 : 0.04);
      this.bass(midi(chordRoot - 12), t, eighth * 3);
    }
    if (s === 4 && this.mood !== 'eclipse') this.bass(midi(chordRoot - 12 + 7), t, eighth * 2, 0.08);
    // Dot's theme every few bars, otherwise sparse generative melody
    const themeBar = this.bar % 8 === this.themeAt || this.bar % 8 === this.themeAt + 1;
    if (themeBar) {
      const off = (this.bar % 8 === this.themeAt ? 0 : 8) + s;
      let acc = 0;
      for (const [d, len] of THEME) {
        if (acc === off) this.pluck(midi(m.root + 12 + MAJOR[d]), t, { dur: eighth * len * 2.2, vel: 0.12, ratio: 2.0, index: 1.2 });
        acc += len;
      }
      return;
    }
    const density = this.mood === 'eclipse' || this.mood === 'night' ? 0.18 : 0.32 + this.brightness * 0.2;
    if (Math.random() < density && (s % 2 === 0 || Math.random() < 0.3)) {
      const choices = [chordRoot + 24, third + 24, fifth + 24, m.root + 12 + m.scale[Math.floor(Math.random() * m.scale.length)]];
      const note = choices[Math.floor(Math.random() * choices.length)];
      this.pluck(midi(note), t, { dur: 1.4, vel: 0.07 + Math.random() * 0.05 });
    }
    if (this.mood === 'eclipse' && s === 6 && Math.random() < 0.6) this.pluck(midi(m.root + 36 + m.scale[Math.floor(Math.random() * 5)]), t, { dur: 3, vel: 0.05, ratio: 4.01, index: 1 });
  }

  // ------------------------------------------------------------------ effects

  sfx(name, opt = {}) {
    if (!this.ctx || !this.settings.sound) return;
    const t = this.ctx.currentTime + 0.01;
    const pent = [0, 2, 4, 7, 9, 12, 14];
    switch (name) {
      case 'tick': this.pluck(midi(76 + pent[(opt.stop ?? 0) % 7]), t, { dur: 0.5, vel: 0.16, ratio: 5.01, index: 1.4, bus: this.sfxBus }); break;
      case 'block':
        this.tone(220, t, 0.25, { type: 'triangle', vel: 0.28, to: 110, send: 0 });
        this.tone(1100, t + 0.03, 0.12, { type: 'sine', vel: 0.12, to: 1700 });
        this.tone(1700, t + 0.15, 0.12, { type: 'sine', vel: 0.1, to: 1200 });
        break;
      case 'step': this.pluck(midi(84 + [0, 2, 4][Math.floor(Math.random() * 3)]), t, { dur: 0.18, vel: 0.07, ratio: 1.0, index: 0.6, bus: this.sfxBus, send: 0.1 }); break;
      case 'nope': this.tone(330, t, 0.12, { type: 'triangle', vel: 0.12, to: 260 }); this.tone(300, t + 0.12, 0.14, { type: 'triangle', vel: 0.1, to: 220 }); break;
      case 'sprout':
        this.noise(t, 0.08, { freq: 2500, vel: 0.15 });
        [0, 4, 7, 12, 16].forEach((n, i) => this.pluck(midi(72 + n), t + i * 0.06, { dur: 0.6, vel: 0.12, bus: this.sfxBus }));
        break;
      case 'melt':
        for (let i = 0; i < 6; i++) this.noise(t + i * 0.05, 0.04, { freq: 3000 + Math.random() * 2000, q: 6, vel: 0.1 });
        [0, 1, 2].forEach((i) => this.tone(1200 - i * 180, t + 0.35 + i * 0.22, 0.12, { vel: 0.1, to: 700 - i * 100 }));
        break;
      case 'solve':
        [0, 4, 7, 11, 14, 19].forEach((n, i) => this.pluck(midi(72 + n), t + i * 0.08, { dur: 1.6, vel: 0.13, bus: this.sfxBus, send: 0.5 }));
        this.noise(t + 0.3, 1.2, { freq: 6000, q: 0.5, vel: 0.04, type: 'highpass' });
        break;
      case 'ui': this.tone(900, t, 0.06, { vel: 0.08, to: 1200, send: 0 }); break;
      case 'undo': this.noise(t, 0.22, { freq: 3000, sweep: 500, vel: 0.12 }); break;
      case 'hint': [12, 16, 19, 24].forEach((n, i) => this.pluck(midi(76 + n), t + i * 0.07, { dur: 0.8, vel: 0.06, ratio: 4.01, bus: this.sfxBus })); break;
      case 'select': this.tone(200, t, 0.18, { type: 'triangle', vel: 0.15, to: 260 }); break;
      case 'lean': this.tone(400, t, 0.8, { type: 'sine', vel: 0.12, to: 300 }); this.noise(t, 0.6, { freq: 800, vel: 0.05 }); break;
      case 'rise': [0, 7, 12, 16, 19].forEach((n, i) => this.pluck(midi(62 + n), t + i * 0.12, { dur: 1.8, vel: 0.1, bus: this.sfxBus, send: 0.6 })); break;
      case 'eclipse':
        this.tone(55, t, 6, { type: 'sine', vel: 0.35, to: 49, send: 0.6 });
        [57, 64, 69, 73, 76].forEach((n, i) => this.pad([midi(n)], t + i * 0.4, 6, 0.03));
        break;
      case 'shimmer': [24, 28, 31, 36].forEach((n, i) => this.pluck(midi(72 + n), t + i * 0.11, { dur: 2, vel: 0.05, ratio: 4.01, bus: this.sfxBus, send: 0.8 })); break;
      default: break;
    }
  }

  /** A syllable blip in a character's voice (from story.json). */
  blip(voice) {
    if (!this.ctx || !this.settings.sound || !voice || voice.kind !== 'blip') return;
    const t = this.ctx.currentTime + 0.005;
    const f = voice.base + (Math.random() - 0.5) * voice.spread;
    const ctx = this.ctx;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = voice.wave || 'sine';
    o.frequency.setValueAtTime(f, t);
    o.frequency.exponentialRampToValueAtTime(f * (0.85 + Math.random() * 0.3), t + 0.07);
    if (voice.vibrato) {
      const l = ctx.createOscillator();
      const lg = ctx.createGain();
      l.frequency.value = voice.vibrato;
      lg.gain.value = f * 0.04;
      l.connect(lg).connect(o.frequency);
      l.start(t);
      l.stop(t + 0.12);
    }
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 2400;
    o.connect(lp).connect(g).connect(this.sfxBus);
    this.env(g, t, 0.008, voice.wave === 'square' ? 0.035 : 0.07, 0.08);
    o.start(t);
    o.stop(t + 0.12);
  }
}
