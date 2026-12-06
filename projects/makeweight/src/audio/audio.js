// Procedural seaside café music and porcelain SFX. Lovely, never required: every cue here has a
// visual twin in the UI. Instruments: Karplus–Strong plucked strings (mandolin + pizzicato bass,
// rendered once per pitch into buffers), a two-reed "musette" accordion (detuned saws), brushed
// noise, and modal porcelain clinks. Music is a 3/4 waltz per chapter.

const A4 = 440;
const mtof = (m) => A4 * Math.pow(2, (m - 69) / 12);

const CHAPTERS = {
  0: { key: 62, tempo: 92, prog: [[0, 4, 7], [9, 12, 16], [5, 9, 12], [7, 11, 14]], mel: 'title' },
  1: { key: 65, tempo: 104, prog: [[0, 4, 7], [5, 9, 12], [7, 11, 14], [0, 4, 7]], mel: 'whit' },
  2: { key: 62, tempo: 98, prog: [[0, 4, 7], [-3, 0, 4], [5, 9, 12], [7, 11, 14]], mel: 'harbour' },
  3: { key: 64, tempo: 96, prog: [[0, 3, 7], [5, 8, 12], [-2, 2, 5], [7, 11, 14]], mel: 'cistern' },
  4: { key: 67, tempo: 108, prog: [[0, 4, 7], [4, 7, 11], [5, 9, 12], [7, 11, 14]], mel: 'upper' },
  5: { key: 65, tempo: 90, prog: [[0, 4, 7], [9, 12, 16], [5, 9, 12], [7, 11, 14]], mel: 'keepers' },
  9: { key: 65, tempo: 88, prog: [[0, 4, 7], [9, 12, 16], [5, 9, 12], [7, 11, 14], [0, 4, 7], [5, 9, 12], [7, 11, 14], [0, 4, 7]], mel: 'finale' },
};

// Melodies as scale-degree semitone offsets per beat (null = rest), 3 beats per bar.
const MEL = {
  whit: [12, null, 16, 19, null, 16, 17, 16, 14, 12, null, null, 9, 12, 14, 16, null, 14, 12, null, 11, 12, null, null],
  title: [7, null, 9, 12, null, 11, 9, null, 7, 4, null, null, 5, null, 7, 9, null, 7, 5, 4, 2, 4, null, null],
  harbour: [4, 7, 12, null, 11, 9, 7, null, 4, 2, null, null, 5, 9, 12, null, 11, 9, 7, 11, 14, 12, null, null],
  cistern: [12, null, 15, 14, null, 12, 10, null, 8, 7, null, null, 8, 10, 12, 10, null, 8, 7, 5, 3, 2, null, null],
  upper: [12, 14, 16, 19, null, 16, 21, 19, 16, 14, null, null, 12, 16, 19, 24, null, 21, 19, 18, 16, 19, null, null],
  // the Keepers' theme: the first half (Nanette) and the answer (Bartolo); finale plays both together
  keepers: [7, null, 9, 12, null, null, 11, 9, 7, null, null, null, null, null, null, null, null, null, null, null, null, null, null, null],
  finale: [7, null, 9, 12, null, null, 11, 9, 7, null, 4, 5, 7, null, 9, 5, null, 4, 2, null, 4, 0, null, null,
    12, null, 16, 19, null, 16, 17, 16, 14, 12, null, null, 9, 12, 14, 16, null, 14, 12, null, 11, 12, null, null],
};

export class Audio {
  constructor() {
    this.ctx = null;
    this.settings = { music: 0.7, sfx: 0.85, muted: false };
    this.chapter = null;
    this.bufCache = new Map();
    this.timer = null;
    this.onCue = null; // visual twin hook for music-synced visuals (optional)
  }

  unlock() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    const c = this.ctx;
    this.master = c.createGain();
    this.comp = c.createDynamicsCompressor();
    this.comp.threshold.value = -16;
    this.comp.ratio.value = 3;
    this.master.connect(this.comp).connect(c.destination);
    this.musicBus = c.createGain();
    this.sfxBus = c.createGain();
    this.musicBus.connect(this.master);
    this.sfxBus.connect(this.master);
    // a short room: two feedback delays as a cheap café reverb
    this.verb = c.createGain();
    this.verb.gain.value = 0.18;
    const d1 = c.createDelay(); d1.delayTime.value = 0.067;
    const d2 = c.createDelay(); d2.delayTime.value = 0.113;
    const fb = c.createGain(); fb.gain.value = 0.42;
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2600;
    this.verb.connect(d1); d1.connect(d2); d2.connect(lp); lp.connect(fb); fb.connect(d1); lp.connect(this.master);
    this.apply();
    if (this.pendingChapter !== undefined) { const p = this.pendingChapter; this.pendingChapter = undefined; this.music(p); }
  }

  apply() {
    if (!this.ctx) return;
    const m = this.settings.muted ? 0 : 1;
    this.musicBus.gain.setTargetAtTime(this.settings.music * 0.55 * m, this.ctx.currentTime, 0.1);
    this.sfxBus.gain.setTargetAtTime(this.settings.sfx * 0.9 * m, this.ctx.currentTime, 0.05);
  }

  set(settings) { Object.assign(this.settings, settings); this.apply(); }

  // ---- instruments ----------------------------------------------------------------------------
  ksBuffer(midi, decay = 0.996, bright = 0.5, len = 1.4) {
    const key = `${midi}-${decay}-${bright}-${len}`;
    if (this.bufCache.has(key)) return this.bufCache.get(key);
    const c = this.ctx;
    const sr = c.sampleRate;
    const n = Math.floor(sr * len);
    const buf = c.createBuffer(1, n, sr);
    const out = buf.getChannelData(0);
    const period = Math.max(2, Math.round(sr / mtof(midi)));
    const ring = new Float32Array(period);
    let seed = midi * 7919;
    const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647 * 2 - 1; };
    for (let i = 0; i < period; i++) ring[i] = rnd() * (0.5 + bright * 0.5);
    let idx = 0, prev = 0;
    for (let i = 0; i < n; i++) {
      const cur = ring[idx];
      const next = ring[(idx + 1) % period];
      const v = decay * (bright * cur + (1 - bright) * 0.5 * (cur + next));
      ring[idx] = v;
      out[i] = cur * 0.6 + prev * 0.4;
      prev = cur;
      idx = (idx + 1) % period;
    }
    // soft attack/release to avoid clicks
    for (let i = 0; i < 64; i++) out[i] *= i / 64;
    for (let i = 0; i < 400; i++) out[n - 1 - i] *= i / 400;
    this.bufCache.set(key, buf);
    return buf;
  }

  pluck(midi, t, vel = 0.5, { bus = this.musicBus, decay = 0.996, bright = 0.55, len = 1.4, verb = true } = {}) {
    const c = this.ctx;
    const src = c.createBufferSource();
    src.buffer = this.ksBuffer(Math.round(midi), decay, bright, len);
    const g = c.createGain();
    g.gain.value = vel;
    src.connect(g).connect(bus);
    if (verb) g.connect(this.verb);
    src.start(t);
  }

  reed(midis, t, dur, vel = 0.12) {
    const c = this.ctx;
    const g = c.createGain();
    const lp = c.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 1900;
    lp.Q.value = 0.7;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vel, t + 0.04);
    g.gain.setValueAtTime(vel * 0.85, t + dur * 0.6);
    g.gain.linearRampToValueAtTime(0, t + dur);
    g.connect(lp).connect(this.musicBus);
    lp.connect(this.verb);
    for (const m of midis) for (const det of [-6, 7]) {
      const o = c.createOscillator();
      o.type = 'sawtooth';
      o.frequency.value = mtof(m);
      o.detune.value = det;
      o.connect(g);
      o.start(t);
      o.stop(t + dur + 0.05);
    }
  }

  noise(t, dur, { freq = 3000, q = 0.8, vel = 0.05, type = 'bandpass', bus = this.musicBus, sweep = 0 } = {}) {
    const c = this.ctx;
    if (!this.noiseBuf) {
      this.noiseBuf = c.createBuffer(1, c.sampleRate, c.sampleRate);
      const d = this.noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    const src = c.createBufferSource();
    src.buffer = this.noiseBuf;
    const f = c.createBiquadFilter();
    f.type = type;
    f.frequency.setValueAtTime(freq, t);
    if (sweep) f.frequency.exponentialRampToValueAtTime(Math.max(60, freq * sweep), t + dur);
    f.Q.value = q;
    const g = c.createGain();
    g.gain.setValueAtTime(vel, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f).connect(g).connect(bus);
    src.start(t, Math.random() * 0.5);
    src.stop(t + dur + 0.05);
  }

  clink(freq, t, vel = 0.12, decay = 0.5) {
    const c = this.ctx;
    for (const [ratio, amp] of [[1, 1], [2.76, 0.5], [5.4, 0.25], [8.93, 0.12]]) {
      const o = c.createOscillator();
      o.type = 'sine';
      o.frequency.value = freq * ratio;
      const g = c.createGain();
      g.gain.setValueAtTime(vel * amp, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + decay / ratio + 0.05);
      o.connect(g).connect(this.sfxBus);
      g.connect(this.verb);
      o.start(t);
      o.stop(t + decay + 0.1);
    }
  }

  blip(freq, t, dur = 0.06, vel = 0.08, type = 'triangle', slide = 1) {
    const c = this.ctx;
    const o = c.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slide !== 1) o.frequency.exponentialRampToValueAtTime(freq * slide, t + dur);
    const g = c.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vel, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(this.sfxBus);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  // ---- music ----------------------------------------------------------------------------------
  music(chapter) {
    if (!this.ctx) { this.pendingChapter = chapter; return; }
    if (this.chapter === chapter && this.timer) return;
    this.stopMusic();
    this.chapter = chapter;
    const spec = CHAPTERS[chapter] || CHAPTERS[1];
    const beat = 60 / spec.tempo;
    let next = this.ctx.currentTime + 0.15;
    let step = 0;
    const mel = MEL[spec.mel];
    const bars = spec.prog.length;
    const loopBeats = Math.max(bars * 3, mel.length);
    this.timer = setInterval(() => {
      if (!this.ctx) return;
      while (next < this.ctx.currentTime + 0.25) {
        const bi = step % loopBeats;
        const bar = Math.floor(bi / 3) % bars;
        const beatInBar = bi % 3;
        const chord = spec.prog[bar].map((x) => x + spec.key);
        const swing = beatInBar === 1 ? 0.012 : 0;
        if (beatInBar === 0) {
          this.pluck(chord[0] - 24, next, 0.55, { decay: 0.994, bright: 0.25, len: 1.6 });
        } else {
          this.reed(chord.map((m) => m - 12 + (m - spec.key > 9 ? -12 : 0)), next + swing, beat * 0.55, 0.045);
          this.noise(next + swing, 0.12, { freq: 5000, vel: 0.02 });
        }
        const note = mel[bi % mel.length];
        if (note !== null && note !== undefined) {
          const m = spec.key + note;
          this.pluck(m, next, 0.32, { decay: 0.9965, bright: 0.6 });
          // mandolin tremolo on held notes
          if (mel[(bi + 1) % mel.length] === null) for (let k = 1; k < 4; k++) this.pluck(m, next + k * beat * 0.22, 0.16 - k * 0.03, { decay: 0.996, bright: 0.6 });
          if (spec.mel === 'finale' && bi < 24) this.reed([m - 12], next, beat * 0.9, 0.035); // the Keepers' theme, both halves together
        }
        next += beat;
        step++;
      }
    }, 60);
  }

  stopMusic() {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    this.chapter = null;
  }

  // ---- sfx ------------------------------------------------------------------------------------
  sfx(name, o = {}) {
    if (!this.ctx || this.settings.muted) return;
    const t = this.ctx.currentTime + 0.01;
    const voice = VOICE[o.who] || VOICE.default;
    switch (name) {
      case 'pick': this.clink(Math.min(voice.f * 2, 2000), t, 0.06, 0.25); break;
      case 'hop': this.blip(voice.f, t, 0.08, 0.07, 'triangle', 1.5); this.clink(voice.f * 1.5, t + 0.32, 0.05, 0.2); break;
      case 'shove': this.noise(t, 0.25, { freq: 400 + (o.w || 1) * 30, q: 1.2, vel: 0.08, bus: this.sfxBus }); break;
      case 'swing': {
        this.noise(t, 0.55, { freq: 700, q: 6, vel: 0.05, bus: this.sfxBus, sweep: 0.6 });
        const thud = 90 - Math.min(5, o.delta || 1) * 8;
        this.blip(thud, t + 0.45, 0.25, o.cargoOnly ? 0.25 : 0.16, 'sine', 0.6);
        this.clink(520, t + 0.48, 0.05, 0.3);
        break;
      }
      case 'level': this.clink(784, t + 0.35, 0.09, 0.9); this.clink(1175, t + 0.45, 0.07, 0.9); break;
      case 'crack': this.noise(t, 0.09, { freq: 4500, q: 3, vel: 0.12, bus: this.sfxBus }); this.clink(1900, t, 0.09, 0.15); break;
      case 'strain': this.blip(110, t, 0.3, 0.1, 'sawtooth', 0.85); break;
      case 'bonk': this.blip(220, t, 0.12, 0.08, 'square', 0.7); break;
      case 'huff': this.noise(t, 0.3, { freq: 900, q: 0.7, vel: 0.07, bus: this.sfxBus, sweep: 0.5 }); break;
      case 'fill': for (let k = 0; k < 6; k++) this.blip(300 + k * 70, t + k * 0.05, 0.05, 0.05, 'sine', 1.3); this.noise(t, 0.4, { freq: 1200, vel: 0.05, bus: this.sfxBus }); break;
      case 'pour': this.noise(t, 0.6, { freq: 2000, q: 0.9, vel: 0.08, bus: this.sfxBus, sweep: 0.3 }); break;
      case 'solve': { const base = 72; [0, 4, 7, 12, 16].forEach((d, k) => this.pluck(base + d, t + k * 0.09, 0.4, { bus: this.sfxBus, len: 1.8 })); break; }
      case 'undo': this.blip(600, t, 0.1, 0.05, 'triangle', 0.6); break;
      case 'restart': this.blip(500, t, 0.2, 0.05, 'triangle', 0.4); break;
      case 'tick': this.clink(1500, t, 0.025, 0.08); break;
      case 'voice': this.blip(voice.f * (0.9 + Math.random() * 0.25), t, voice.d, voice.v, voice.type); break;
      case 'page': this.noise(t, 0.12, { freq: 6000, q: 0.5, vel: 0.02, bus: this.sfxBus }); break;
      case 'chapter': [0, 7, 12].forEach((d, k) => this.pluck(65 + d, t + k * 0.12, 0.35, { bus: this.sfxBus, len: 1.6 })); break;
      default: break;
    }
  }
}

const VOICE = {
  whit: { f: 1250, d: 0.045, v: 0.05, type: 'triangle' },
  gran: { f: 980, d: 0.06, v: 0.04, type: 'sine' },
  tare: { f: 330, d: 0.09, v: 0.03, type: 'sine' },
  hearsay: { f: 760, d: 0.05, v: 0.045, type: 'square' },
  rumour: { f: 690, d: 0.05, v: 0.045, type: 'square' },
  bartolo: { f: 150, d: 0.09, v: 0.08, type: 'sawtooth' },
  brioche: { f: 300, d: 0.07, v: 0.06, type: 'triangle' },
  nanette: { f: 520, d: 0.07, v: 0.05, type: 'sawtooth' },
  narrator: { f: 400, d: 0.03, v: 0.0, type: 'sine' },
  default: { f: 700, d: 0.05, v: 0.04, type: 'triangle' },
};
