// Procedural WebAudio: a kalimba-like bell per season, a warm drone, a bee hum, and SFX.
// Every cue has a visual twin in the game (see src/render/board.js and src/ui/ui.js).
// Created only after a user gesture (the Begin button), as mobile browsers require.

const NOTE = (n) => 440 * Math.pow(2, (n - 69) / 12);
// Season scales (MIDI notes): a pentatonic kalimba motif over a drone root.
const SEASON = [
  { root: 57, scale: [0, 2, 4, 7, 9], motif: [0, 2, 4, 2, 0, 4, 3, 2] },
  { root: 55, scale: [0, 2, 4, 7, 9], motif: [4, 2, 0, 2, 4, 7, 4, 2] },
  { root: 53, scale: [0, 2, 3, 7, 10], motif: [0, 3, 2, 0, 4, 3, 2, 0] },
  { root: 57, scale: [0, 2, 4, 7, 9], motif: [0, 2, 4, 7, 9, 7, 4, 2] },
];

export class Sound {
  constructor() {
    this.ctx = null;
    this.enabled = true;
    this.season = 0;
    this.timer = null;
    this.step = 0;
  }

  ensure() {
    if (this.ctx) return this.ctx;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.7;
    this.master.connect(this.ctx.destination);
    this.bus = this.ctx.createBiquadFilter();
    this.bus.type = 'lowpass';
    this.bus.frequency.value = 2400;
    this.bus.connect(this.master);
    return this.ctx;
  }

  setEnabled(on) {
    this.enabled = on;
    if (this.master) this.master.gain.setTargetAtTime(on ? 0.7 : 0, this.ctx.currentTime, 0.05);
    if (on) this.ensure();
  }

  // One bell: sine carrier with a decaying FM modulator.
  bell(freq, when, { dur = 1.2, vol = 0.22, mod = 2.01 } = {}) {
    const c = this.ctx;
    if (!c || !this.enabled) return;
    const t = Math.max(c.currentTime, when);
    const car = c.createOscillator();
    const mo = c.createOscillator();
    const mg = c.createGain();
    const g = c.createGain();
    car.frequency.value = freq;
    mo.frequency.value = freq * mod;
    mg.gain.setValueAtTime(freq * 0.9, t);
    mg.gain.exponentialRampToValueAtTime(0.001, t + dur * 0.5);
    mo.connect(mg).connect(car.frequency);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    car.connect(g).connect(this.bus);
    car.start(t); mo.start(t);
    car.stop(t + dur + 0.05); mo.stop(t + dur + 0.05);
  }

  noise(when, dur, vol, freq) {
    const c = this.ctx;
    if (!c || !this.enabled) return;
    const t = Math.max(c.currentTime, when);
    const buf = c.createBuffer(1, Math.floor(c.sampleRate * dur), c.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
    const src = c.createBufferSource();
    const f = c.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = freq;
    const g = c.createGain();
    g.gain.value = vol;
    src.buffer = buf;
    src.connect(f).connect(g).connect(this.bus);
    src.start(t);
  }

  // SFX
  plant() { if (!this.ready()) return; this.bell(NOTE(76), this.ctx.currentTime, { dur: 0.5, vol: 0.18 }); }
  ripen() { if (!this.ready()) return; [79, 83, 86].forEach((n, i) => this.bell(NOTE(n), this.ctx.currentTime + i * 0.09, { dur: 0.9, vol: 0.2 })); }
  spare() { if (!this.ready()) return; this.bell(NOTE(91), this.ctx.currentTime, { dur: 0.35, vol: 0.16, mod: 3 }); }
  tick() { if (!this.ready()) return; [72, 76, 79, 84].forEach((n, i) => this.bell(NOTE(n), this.ctx.currentTime + i * 0.07, { dur: 0.7, vol: 0.2 })); }
  flinch() { if (!this.ready()) return; this.noise(this.ctx.currentTime, 0.12, 0.25, 180); }
  endDay() { if (!this.ready()) return; [88, 84, 81].forEach((n, i) => this.bell(NOTE(n), this.ctx.currentTime + i * 0.22, { dur: 1.6, vol: 0.09, mod: 4.1 })); this.noise(this.ctx.currentTime, 1.6, 0.03, 4200); }
  blip(pitch) { if (!this.ready()) return; this.bell(NOTE(pitch), this.ctx.currentTime, { dur: 0.09, vol: 0.05, mod: 1.5 }); }
  fanfare() { if (!this.ready()) return; [72, 76, 79, 84, 86].forEach((n, i) => this.bell(NOTE(n), this.ctx.currentTime + i * 0.12, { dur: 1.4, vol: 0.2 })); }
  closed() { if (!this.ready()) return; [67, 63, 60].forEach((n, i) => this.bell(NOTE(n), this.ctx.currentTime + i * 0.28, { dur: 1.2, vol: 0.14, mod: 1.5 })); }

  ready() {
    if (!this.enabled) return false;
    return !!this.ensure();
  }

  // The bed: a drone and a looping motif, one bar per 2.4 s.
  startMusic(season = 0) {
    if (!this.ready()) return;
    this.stopMusic();
    this.season = season % SEASON.length;
    const s = SEASON[this.season];
    const c = this.ctx;
    const drone = c.createOscillator();
    const dg = c.createGain();
    drone.type = 'sine';
    drone.frequency.value = NOTE(s.root - 12);
    dg.gain.value = 0.035;
    drone.connect(dg).connect(this.bus);
    drone.start();
    this.drone = drone;
    this.drone_gain = dg;
    this.step = 0;
    const beat = 0.3;
    const tick = () => {
      if (!this.enabled || !this.ctx) return;
      const when = this.ctx.currentTime + 0.05;
      const degree = s.motif[this.step % s.motif.length];
      const midi = s.root + 12 + s.scale[degree % s.scale.length] + Math.floor(degree / s.scale.length) * 12;
      if (this.step % 2 === 0) this.bell(NOTE(midi), when, { dur: 1.4, vol: 0.07, mod: 2.0 });
      this.step++;
      this.timer = setTimeout(tick, beat * 1000);
    };
    tick();
  }

  stopMusic() {
    clearTimeout(this.timer);
    this.timer = null;
    if (this.drone) {
      try { this.drone.stop(); } catch { /* already stopped */ }
      this.drone = null;
    }
  }
}
