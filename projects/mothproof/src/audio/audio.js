// Procedural audio: kalimba + felt piano + treadle-click shuffle. Everything synthesised live; never required.
const SCALES = {
  major: [0, 2, 4, 5, 7, 9, 11], dorian: [0, 2, 3, 5, 7, 9, 10], mixo: [0, 2, 4, 5, 7, 9, 10], minor: [0, 2, 3, 5, 7, 8, 10],
};
const CHAPTER_MUSIC = [
  { root: 60, scale: 'major', tempo: 92, prog: [[0, 2, 4], [5, 0, 2], [3, 5, 0], [4, 6, 1]], motif: [0, 2, 4, 2, 4, 5, 4, 2] },
  { root: 57, scale: 'dorian', tempo: 88, prog: [[0, 2, 4], [3, 5, 0], [0, 2, 4], [4, 6, 1]], motif: [4, 2, 0, 2, 4, 6, 5, 4] },
  { root: 62, scale: 'mixo', tempo: 96, prog: [[0, 2, 4], [6, 1, 3], [3, 5, 0], [0, 2, 4]], motif: [0, 4, 2, 4, 5, 4, 2, 1] },
  { root: 53, scale: 'minor', tempo: 80, prog: [[0, 2, 4], [5, 0, 2], [3, 5, 0], [4, 6, 1]], motif: [2, 4, 2, 0, 1, 2, 4, 2] },
  { root: 60, scale: 'major', tempo: 90, prog: [[0, 2, 4], [3, 5, 0], [5, 0, 2], [4, 6, 1]], motif: [0, 2, 4, 7, 4, 2, 4, 0] },
];
const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
const BABBLE = { tuppence: [430, 'triangle', 0.9], gus: [130, 'sawtooth', 0.35], dunstan: [760, 'square', 0.4], duchess: [250, 'sine', 1.0], marl: [330, 'triangle', 0.8], note: [520, 'sine', 0.3] };

export class Audio {
  constructor() { this.ctx = null; this.enabled = true; this.music = 0.6; this.sfxVol = 0.8; this.mode = 'off'; this.chapter = 0; this.intensity = 0; this.step = 0; this.next = 0; this.last = {}; this.log = []; }
  ensure() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return true; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return false;
    try { this.ctx = new AC(); } catch { return false; }
    const c = this.ctx;
    this.master = c.createGain(); this.master.gain.value = this.enabled ? 1 : 0;
    const comp = c.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 4;
    this.musicBus = c.createGain(); this.sfxBus = c.createGain(); this.musicBus.gain.value = this.music * 0.55; this.sfxBus.gain.value = this.sfxVol * 0.8;
    this.lp = c.createBiquadFilter(); this.lp.type = 'lowpass'; this.lp.frequency.value = 3200; this.musicBus.connect(this.lp); this.lp.connect(comp); this.sfxBus.connect(comp); comp.connect(this.master); this.master.connect(c.destination);
    // short feedback echo for kalimba warmth
    this.delay = c.createDelay(0.6); this.delay.delayTime.value = 0.28; const fb = c.createGain(); fb.gain.value = 0.28; const wet = c.createGain(); wet.gain.value = 0.22;
    this.lp.connect(this.delay); this.delay.connect(fb); fb.connect(this.delay); this.delay.connect(wet); wet.connect(comp);
    const nb = c.createBuffer(1, c.sampleRate, c.sampleRate), d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; this.noise = nb;
    this.timer = setInterval(() => this.schedule(), 90); this.next = c.currentTime + 0.1;
    return true;
  }
  setEnabled(on) { this.enabled = on; if (this.master) this.master.gain.setTargetAtTime(on ? 1 : 0, this.ctx.currentTime, 0.05); }
  setVolumes(music, sfx) { this.music = music; this.sfxVol = sfx; if (this.ctx) { this.musicBus.gain.value = music * 0.55; this.sfxBus.gain.value = sfx * 0.8; } }
  setMode(mode, chapter = 0, intensity = 0) { if (mode !== this.mode || chapter !== this.chapter) { this.step = 0; } this.mode = mode; this.chapter = chapter; this.intensity = intensity; if (this.lp) this.lp.frequency.setTargetAtTime(mode === 'night' ? 4200 : 2600, this.ctx.currentTime, 0.3); }
  // ---- synthesis helpers ----
  env(g, t, a, d, peak) { g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); }
  tone(f, t, d, type = 'sine', peak = 0.2, dest = null, slide = 0, a = 0.005) {
    const c = this.ctx, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, f * slide), t + d);
    this.env(g, t, a, d, peak); o.connect(g); g.connect(dest || this.sfxBus); o.start(t); o.stop(t + d + a + 0.05); return o;
  }
  hit(t, d, peak, hp, lp, dest = null) { const c = this.ctx, s = c.createBufferSource(); s.buffer = this.noise; const h = c.createBiquadFilter(); h.type = 'highpass'; h.frequency.value = hp; const l = c.createBiquadFilter(); l.type = 'lowpass'; l.frequency.value = lp; const g = c.createGain(); this.env(g, t, 0.002, d, peak); s.connect(h); h.connect(l); l.connect(g); g.connect(dest || this.sfxBus); s.start(t, Math.random() * 0.5); s.stop(t + d + 0.05); }
  kalimba(m, t, vel = 0.5) { const f = mtof(m), b = this.musicBus; this.tone(f, t, 0.9, 'sine', 0.16 * vel, b); this.tone(f * 2.76, t, 0.12, 'sine', 0.05 * vel, b); this.tone(f * 5.4, t, 0.05, 'sine', 0.02 * vel, b); this.hit(t, 0.015, 0.03 * vel, 3000, 9000, b); }
  piano(m, t, vel = 0.5) { const f = mtof(m), c = this.ctx, o = c.createOscillator(), g = c.createGain(), lp = c.createBiquadFilter(); o.type = 'triangle'; o.frequency.value = f; lp.type = 'lowpass'; lp.frequency.setValueAtTime(1400, t); lp.frequency.exponentialRampToValueAtTime(380, t + 1.2); this.env(g, t, 0.012, 1.4, 0.13 * vel); o.connect(lp); lp.connect(g); g.connect(this.musicBus); o.start(t); o.stop(t + 1.5); }
  bass(m, t, vel = 0.5) { this.tone(mtof(m - 12), t, 0.35, 'triangle', 0.22 * vel, this.musicBus, 0.97); }
  midi(deg, oct = 0) { const m = CHAPTER_MUSIC[this.chapter] || CHAPTER_MUSIC[0], sc = SCALES[m.scale]; const n = sc.length; const o = Math.floor(deg / n); return m.root + sc[((deg % n) + n) % n] + (o + oct) * 12; }

  schedule() {
    if (!this.ctx || this.ctx.state !== 'running' || this.mode === 'off') return;
    const m = CHAPTER_MUSIC[this.chapter] || CHAPTER_MUSIC[0], c = this.ctx;
    const sec = 60 / m.tempo / 2;
    while (this.next < c.currentTime + 0.35) {
      const s = this.step % 8, bar = Math.floor(this.step / 8) % 4, ch = m.prog[bar], t = this.next + (s % 2 ? sec * 0.22 : 0);
      const night = this.mode === 'night', calm = this.mode === 'plan' || this.mode === 'map', k = this.intensity;
      const arp = [0, 1, 2, 1, 2, 1, 2, 1][s];
      if (this.mode === 'title' || this.mode === 'ending' || this.mode === 'win') {
        if (s % 2 === 0) this.kalimba(this.midi(ch[arp % 3], 1), t, 0.55);
        if (s === 0) { ch.forEach((d, i) => this.piano(this.midi(d, -1), t + i * 0.02, 0.5)); this.bass(this.midi(ch[0]), t, 0.5); }
        if (s === 4 && this.mode !== 'win') this.piano(this.midi(ch[1], -1), t, 0.35);
        if (s % 2 === 1 && this.mode === 'ending') this.kalimba(this.midi(m.motif[s] || 0, 2), t, 0.35);
      } else {
        if (calm) { if (s % 2 === 0) this.kalimba(this.midi(ch[arp % 3], 1), t, 0.4); if (s === 0) { this.piano(this.midi(ch[0], -1), t, 0.35); this.piano(this.midi(ch[2], -1), t, 0.28); } }
        if (night) {
          this.kalimba(this.midi(ch[arp % 3], 1), t, 0.38 + k * 0.1);
          if (s === 0 || s === 4) { ch.forEach((d, i) => this.piano(this.midi(d, -1), t + i * 0.015, 0.45)); this.bass(this.midi(ch[0]), t, 0.6); }
          if (s % 2 === 0 || k > 0.5) this.kalimba(this.midi(m.motif[s], 2), t, 0.34);
          // treadle shuffle: ticks every step, thump on 1 & 3, click on 2 & 4
          this.hit(t, 0.02, 0.05 + (s % 2 ? 0 : 0.03), 5000, 12000, this.musicBus);
          if (s === 0 || s === 4) this.tone(90, t, 0.16, 'sine', 0.2, this.musicBus, 0.5);
          if (s === 2 || s === 6) this.hit(t, 0.04, 0.08, 1800, 6000, this.musicBus);
        }
      }
      this.next += sec; this.step++;
    }
  }

  // ---- sfx ----
  throttled(name, gap = 0.05) { const t = this.ctx.currentTime; if (this.last[name] && t - this.last[name] < gap) return false; this.last[name] = t; return true; }
  play(name, arg) {
    if (!this.ctx || !this.enabled || this.ctx.state !== 'running') return;
    if (!this.throttled(name, name === 'hit' ? 0.04 : name === 'pin' ? 0.05 : 0.02)) return;
    const c = this.ctx, t = c.currentTime + 0.005, n = c.currentTime;
    this.log.push(name); if (this.log.length > 60) this.log.shift();
    switch (name) {
      case 'tap': this.tone(660, t, 0.05, 'triangle', 0.1); break;
      case 'select': this.tone(520, t, 0.07, 'triangle', 0.12); this.tone(780, t + 0.05, 0.08, 'triangle', 0.1); break;
      case 'build': this.tone(196, t, 0.12, 'sine', 0.35, null, 0.6); this.tone(880, t + 0.04, 0.12, 'triangle', 0.14); this.hit(t, 0.05, 0.1, 400, 3000); break;
      case 'sell': this.tone(520, t, 0.1, 'triangle', 0.12, null, 0.5); this.hit(t + 0.03, 0.05, 0.06, 2000, 6000); break;
      case 'upgrade': [392, 523, 659].forEach((f, i) => this.tone(f, t + i * 0.07, 0.25, 'triangle', 0.15)); break;
      case 'no': this.tone(160, t, 0.09, 'square', 0.1); this.tone(130, t + 0.1, 0.12, 'square', 0.1); break;
      case 'night': [196, 247, 294].forEach((f, i) => this.tone(f, t + i * 0.12, 0.5, 'sine', 0.14)); break;
      case 'pin': this.tone(1500, t, 0.05, 'triangle', 0.08, null, 0.7); break;
      case 'shears': this.hit(t, 0.03, 0.14, 3000, 9000); this.hit(t + 0.07, 0.04, 0.12, 3500, 9500); break;
      case 'sachet': this.tone(880, t, 0.5, 'sine', 0.07); this.tone(1318, t + 0.05, 0.5, 'sine', 0.05); break;
      case 'thimble': this.tone(1046, t, 0.7, 'sine', 0.1); this.tone(2093, t, 0.4, 'sine', 0.04); break;
      case 'hit': this.hit(t, 0.025, 0.07, 800, 5000); break;
      case 'die': { const f = 500 + Math.random() * 300; this.tone(f, t, 0.12, 'square', 0.07, null, 2.2); this.hit(t, 0.06, 0.08, 500, 4000); } break;
      case 'bite': this.tone(110, t, 0.35, 'sawtooth', 0.22, null, 0.4); this.hit(t, 0.2, 0.18, 100, 900); break;
      case 'spawn': this.hit(t, 0.08, 0.05, 300, 1500); break;
      case 'dust': this.hit(t, 0.4, 0.14, 200, 1200); break;
      case 'dawn': [523, 659, 784, 1046].forEach((f, i) => { this.tone(f, t + i * 0.1, 0.5, 'triangle', 0.13); this.tone(f * 2, t + i * 0.1, 0.3, 'sine', 0.04); }); break;
      case 'won': [523, 659, 784, 1046, 1318].forEach((f, i) => { this.tone(f, t + i * 0.12, 0.8, 'triangle', 0.15); this.tone(f / 2, t + i * 0.12, 0.8, 'sine', 0.1); }); break;
      case 'lost': [392, 330, 262, 196].forEach((f, i) => this.tone(f, t + i * 0.2, 0.6, 'triangle', 0.14)); break;
      case 'tuckered': [196, 247, 330].forEach((f, i) => this.tone(f, t, 3.5 - i * 0.2, 'sine', 0.1 - i * 0.02, null, 0.97, 0.9)); break;
      case 'star': this.tone(1318 + (arg || 0) * 200, t, 0.4, 'triangle', 0.14); break;
      case 'warm': [262, 330, 392, 523, 659].forEach((f, i) => this.tone(f, t + i * 0.18, 2.4, 'sine', 0.1, null, 1, 0.3)); break;
      case 'ding': this.tone(1568, t, 0.3, 'triangle', 0.1); break;
      default: break;
    }
  }
  babble(who) {
    if (!this.ctx || !this.enabled || this.ctx.state !== 'running') return;
    const b = BABBLE[who] || BABBLE.note, t = this.ctx.currentTime + 0.005;
    const f = b[0] * (0.85 + Math.random() * 0.4); const o = this.tone(f, t, 0.06, b[1], 0.07 * b[2], null, 0.9 + Math.random() * 0.3); void o;
  }
  handleEvents(events) {
    for (const e of events) {
      if (e.e === 'shoot') this.play(e.type === 'shears' ? 'shears' : 'pin');
      else if (e.e === 'pulse') this.play(e.type === 'sachet' ? 'sachet' : 'thimble');
      else if (['build', 'sell', 'upgrade', 'hit', 'die', 'bite', 'spawn', 'dust', 'dawn', 'won', 'lost', 'tuckered'].includes(e.e)) this.play(e.e);
      else if (e.e === 'night') this.play('night');
    }
  }
}
export const audio = new Audio();
