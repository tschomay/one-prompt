// Procedural music and sound: a buzzing drone, two synthesized kettle drums, a piston tick, and a wobbling steam-calliope lead.
// One mode and tempo per act. Every cue has a visual twin; the game never needs sound.
// No AudioContext exists until sound is switched on (`ensure()` is the only place one is created).

const MODES = [
  [0, 2, 4, 7, 9],            // 1 rooftops: open pentatonic
  [0, 2, 4, 5, 7, 9, 10],     // 2 market: bright, a flat seventh
  [0, 2, 4, 7, 9],            // 3 cumulus: pentatonic, higher
  [0, 2, 3, 5, 7, 9, 10],     // 4 hail: dorian
  [0, 1, 4, 5, 7, 8, 10],     // 5 thunder: a dark second
  [0, 2, 4, 6, 7, 9, 11],     // 6 festival: a raised fourth
  [0, 3, 5, 7, 10],           // 7 corsair fleet: minor pentatonic
  [0, 2, 4, 6, 9],            // 8 jet stream: airy
  [0, 2, 3, 7, 8],            // 9 aurora: sparse and strange
  [0, 1, 4, 5, 7, 8, 11],     // 10 monsoon: everything at once
];
const ROOTS = [62, 64, 67, 60, 59, 65, 62, 66, 61, 60];
const TEMPO = [88, 96, 84, 100, 104, 112, 108, 116, 80, 120];
// 16-step hand-drum patterns: 'd' = low drum, 't' = high drum, 'k' = rim click, '.' = rest
const GROOVES = [
  'd..t..t.d.t.t...', 'd.t.k.t.d.tkt.k.', 'd...t...d..t....', 'd.tkd.t.dkt.d.t.', 'd..dt.k.d..dt.kk',
  'd.ttk.t.d.ttkkt.', 'd.t.dkt.d.t.dkt.', 'dk.tdk.tdk.tdkt.', 'd.......t...k...', 'dtkd.tkdtkd.tkdt',
];

const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);

export class Audio {
  constructor() {
    this.ctx = null;
    this.enabled = false;
    this.musicOn = true;
    this.sfxOn = true;
    this.act = 0;
    this.intensity = 0.5;   // 0 menus · 0.5 sky · 1 boss
    this.step = 0;
    this.nextT = 0;
    this.timer = null;
    this.lastFire = 0; this.lastCog = 0;
    this.contexts = 0;      // counted by the sound-off test
  }

  // The only place an AudioContext is made. Called from a user gesture, and only when sound is on.
  ensure() {
    if (!this.enabled) return false;
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return true; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    this.ctx = new AC();
    this.contexts++;
    window.__audioContexts = (window.__audioContexts || 0) + 1;
    const c = this.ctx;
    this.master = c.createGain(); this.master.gain.value = 0.8; this.master.connect(c.destination);
    this.musicBus = c.createGain(); this.musicBus.gain.value = this.musicOn ? 0.5 : 0; this.musicBus.connect(this.master);
    this.sfxBus = c.createGain(); this.sfxBus.gain.value = this.sfxOn ? 0.7 : 0; this.sfxBus.connect(this.master);
    // a soft room
    this.verb = c.createConvolver();
    const len = c.sampleRate * 1.6, ir = c.createBuffer(2, len, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3); }
    this.verb.buffer = ir;
    this.verbGain = c.createGain(); this.verbGain.gain.value = 0.22;
    this.verb.connect(this.verbGain); this.verbGain.connect(this.master);
    this.noise = c.createBuffer(1, c.sampleRate, c.sampleRate);
    const nd = this.noise.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
    this.startDrone();
    this.nextT = c.currentTime + 0.1;
    this.timer = setInterval(() => this.schedule(), 50);
    return true;
  }

  setEnabled(on) {
    this.enabled = on;
    if (on) this.ensure();
    else if (this.ctx) this.ctx.suspend();
  }
  setMusic(on) { this.musicOn = on; if (this.musicBus) this.musicBus.gain.setTargetAtTime(on ? 0.5 : 0, this.ctx.currentTime, 0.2); }
  setSfx(on) { this.sfxOn = on; if (this.sfxBus) this.sfxBus.gain.setTargetAtTime(on ? 0.7 : 0, this.ctx.currentTime, 0.1); }
  setAct(a) {
    if (a === this.act) return;
    this.act = a;
    if (this.drone) this.retuneDrone();
  }
  setIntensity(x) { this.intensity = x; }

  // ---------- the drone: four detuned saws through a moving band-pass (a buzzing, breathing bed) ----------
  startDrone() {
    const c = this.ctx;
    this.drone = { oscs: [], filt: c.createBiquadFilter(), gain: c.createGain(), lfo: c.createOscillator(), lfoG: c.createGain() };
    const d = this.drone;
    d.filt.type = 'bandpass'; d.filt.Q.value = 3; d.filt.frequency.value = 700;
    d.gain.gain.value = 0.06;
    d.lfo.frequency.value = 0.13; d.lfoG.gain.value = 380;
    d.lfo.connect(d.lfoG); d.lfoG.connect(d.filt.frequency); d.lfo.start();
    for (let i = 0; i < 4; i++) {
      const o = c.createOscillator(); o.type = 'sawtooth'; o.detune.value = (i - 1.5) * 6;
      o.connect(d.filt); o.start(); d.oscs.push(o);
    }
    d.filt.connect(d.gain); d.gain.connect(this.musicBus); d.gain.connect(this.verb);
    this.retuneDrone();
  }
  retuneDrone() {
    const root = ROOTS[this.act] - 24, t = this.ctx.currentTime;
    const notes = [root, root + 7, root + 12, root + 7];
    this.drone.oscs.forEach((o, i) => o.frequency.setTargetAtTime(mtof(notes[i]), t, 0.8));
  }

  schedule() {
    const c = this.ctx;
    if (!c || c.state !== 'running') return;
    const spb = 60 / TEMPO[this.act] / 4;
    while (this.nextT < c.currentTime + 0.15) {
      this.playStep(this.step, this.nextT);
      this.step = (this.step + 1) % 64;
      this.nextT += spb;
    }
  }

  playStep(s, t) {
    const g = GROOVES[this.act][s % 16];
    const inten = this.intensity;
    if (inten > 0.2 || s % 4 === 0) {
      if (g === 'd') this.drum(t, 'low', inten);
      else if (g === 't' && inten > 0.2) this.drum(t, 'high', inten);
      else if (g === 'k' && inten > 0.6) this.drum(t, 'rim', inten);
    }
    // the calliope: a phrase every 2 bars, resting the other bars
    if (s % 32 === 0) this.phrase = this.makePhrase(s);
    const ph = this.phrase;
    if (ph && ph[s % 32] !== undefined && (inten > 0.1 || s % 64 < 32)) this.flute(t, ph[s % 32].n, ph[s % 32].len * (60 / TEMPO[this.act] / 4));
  }

  makePhrase(s) {
    const mode = MODES[this.act], root = ROOTS[this.act] + 12;
    const ph = {};
    const seed = (s / 32 + this.act * 7) | 0;
    let r = (seed * 9301 + 49297) % 233280;
    const rnd = () => { r = (r * 9301 + 49297) % 233280; return r / 233280; };
    let deg = Math.floor(rnd() * mode.length);
    let pos = 0;
    const rest = (s / 32) % 2 === 1 && this.intensity < 0.9;
    if (rest) return ph;
    while (pos < 28) {
      const len = [2, 2, 3, 4, 6][Math.floor(rnd() * 5)];
      deg += Math.floor(rnd() * 5) - 2;
      deg = Math.max(-2, Math.min(mode.length + 3, deg));
      const oct = Math.floor(deg / mode.length), di = ((deg % mode.length) + mode.length) % mode.length;
      ph[pos] = { n: root + mode[di] + oct * 12, len };
      pos += len + (rnd() < 0.25 ? 2 : 0);
    }
    return ph;
  }

  drum(t, kind, inten) {
    const c = this.ctx;
    const out = c.createGain(); out.connect(this.musicBus);
    if (kind === 'low') {
      // a low hand drum whose pitch glides up as the palm presses
      const o = c.createOscillator(); o.type = 'sine';
      o.frequency.setValueAtTime(78, t); o.frequency.exponentialRampToValueAtTime(118, t + 0.18);
      out.gain.setValueAtTime(0.0001, t); out.gain.exponentialRampToValueAtTime(0.42 * (0.6 + inten * 0.4), t + 0.008); out.gain.exponentialRampToValueAtTime(0.0001, t + 0.45);
      o.connect(out); o.start(t); o.stop(t + 0.5);
    } else if (kind === 'high') {
      // a tuned high drum: a ringing partial plus a bright slap
      const o = c.createOscillator(); o.type = 'sine';
      const f = mtof(ROOTS[this.act] + 12);
      o.frequency.setValueAtTime(f * 1.02, t); o.frequency.exponentialRampToValueAtTime(f, t + 0.05);
      out.gain.setValueAtTime(0.0001, t); out.gain.exponentialRampToValueAtTime(0.16, t + 0.004); out.gain.exponentialRampToValueAtTime(0.0001, t + 0.3);
      o.connect(out); o.start(t); o.stop(t + 0.32);
      const n = c.createBufferSource(); n.buffer = this.noise;
      const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 3200; bp.Q.value = 1.4;
      const ng = c.createGain(); ng.gain.setValueAtTime(0.12, t); ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.04);
      n.connect(bp); bp.connect(ng); ng.connect(out); n.start(t); n.stop(t + 0.05);
    } else {
      const n = c.createBufferSource(); n.buffer = this.noise;
      const hp = c.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 5000;
      out.gain.setValueAtTime(0.07, t); out.gain.exponentialRampToValueAtTime(0.0001, t + 0.03);
      n.connect(hp); hp.connect(out); n.start(t); n.stop(t + 0.04);
    }
  }

  flute(t, midi, dur) {
    const c = this.ctx;
    const f = mtof(midi);
    const g = c.createGain(); g.connect(this.musicBus); g.connect(this.verb);
    // a steam whistle: a triangle with a reedy square octave, and a wide, quick wobble
    const o = c.createOscillator(); o.type = 'triangle'; o.frequency.value = f;
    const o2 = c.createOscillator(); o2.type = 'square'; o2.frequency.value = f * 2; const g2 = c.createGain(); g2.gain.value = 0.045;
    const vib = c.createOscillator(); vib.frequency.value = 6.4; const vg = c.createGain(); vg.gain.setValueAtTime(0, t); vg.gain.linearRampToValueAtTime(f * 0.016, t + Math.min(0.3, dur));
    vib.connect(vg); vg.connect(o.frequency); vg.connect(o2.frequency);
    const peak = 0.075;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + 0.06); g.gain.setTargetAtTime(peak * 0.7, t + 0.08, 0.2);
    g.gain.setTargetAtTime(0.0001, t + dur * 0.9, 0.08);
    // steam hiss: band-passed noise at the pitch
    const n = c.createBufferSource(); n.buffer = this.noise; n.loop = true;
    const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = f * 2; bp.Q.value = 6;
    const ng = c.createGain(); ng.gain.setValueAtTime(0.0001, t); ng.gain.exponentialRampToValueAtTime(0.05, t + 0.03); ng.gain.exponentialRampToValueAtTime(0.008, t + 0.15);
    n.connect(bp); bp.connect(ng); ng.connect(g);
    o.connect(g); o2.connect(g2); g2.connect(g);
    const end = t + dur + 0.4;
    for (const x of [o, o2, vib, n]) { x.start(t); x.stop(end); }
  }

  // ---------- sound effects ----------
  sfx(name, arg = 0) {
    if (!this.ctx || this.ctx.state !== 'running') return;
    const c = this.ctx, t = c.currentTime;
    const tone = (f, dur, type = 'sine', vol = 0.2, at = 0, glide = 0) => {
      const o = c.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t + at);
      if (glide) o.frequency.exponentialRampToValueAtTime(f * glide, t + at + dur);
      const g = c.createGain(); g.gain.setValueAtTime(0.0001, t + at); g.gain.exponentialRampToValueAtTime(vol, t + at + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + at + dur);
      o.connect(g); g.connect(this.sfxBus); o.start(t + at); o.stop(t + at + dur + 0.02);
    };
    const noise = (dur, freq, vol = 0.2, type = 'bandpass', at = 0) => {
      const n = c.createBufferSource(); n.buffer = this.noise;
      const f = c.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = 0.8;
      const g = c.createGain(); g.gain.setValueAtTime(vol, t + at); g.gain.exponentialRampToValueAtTime(0.0001, t + at + dur);
      n.connect(f); f.connect(g); g.connect(this.sfxBus); n.start(t + at); n.stop(t + at + dur + 0.02);
    };
    const mode = MODES[this.act], root = ROOTS[this.act] + 12;
    switch (name) {
      case 'fire':   // a soft gun tick, at most every 90 ms
        if (t - this.lastFire < 0.09) return;
        this.lastFire = t;
        noise(0.04, 3200, 0.035); tone(220, 0.04, 'square', 0.015, 0, 0.6);
        break;
      case 'cog':   // a bright ping that climbs as cogs come in quick succession
        if (t - this.lastCog < 0.05) return;
        this.cogRun = t - this.lastCog < 0.4 ? Math.min(7, (this.cogRun || 0) + 1) : 0;
        this.lastCog = t;
        tone(mtof(root + 12 + mode[this.cogRun % mode.length]), 0.12, 'triangle', 0.06);
        break;
      case 'burst':   // the steam burst: a hiss and a thump
        noise(0.6, 4000, 0.22, 'highpass'); tone(90, 0.3, 'sine', 0.3, 0, 0.5);
        break;
      case 'levelup': for (let i = 0; i < 5; i++) tone(mtof(root + mode[i % mode.length] + 12), 0.25, 'triangle', 0.09, i * 0.05); break;
      case 'pick': noise(0.08, 900, 0.2, 'lowpass'); tone(mtof(root), 0.2, 'square', 0.05, 0.02); tone(mtof(root + 7), 0.25, 'triangle', 0.07, 0.08); break;
      case 'kill': noise(0.14, 1800, 0.18); tone(mtof(root + 12), 0.25, 'triangle', 0.08, 0.02); break;
      case 'hit': noise(0.35, 900, 0.35); tone(110, 0.35, 'sine', 0.3, 0, 0.5); break;
      case 'phase': tone(mtof(root - 24), 1.4, 'sine', 0.25); tone(mtof(root - 12 + 7), 1.2, 'triangle', 0.08, 0.05); noise(0.8, 300, 0.08, 'lowpass'); break;
      case 'bossdown': for (let i = 0; i < 6; i++) tone(mtof(root + mode[i % mode.length] + 12), 0.9, 'triangle', 0.1, i * 0.07); noise(1.2, 7000, 0.12, 'highpass'); break;
      case 'won': for (let i = 0; i < 4; i++) tone(mtof(root + mode[(i * 2) % mode.length]), 0.6, 'sine', 0.12, i * 0.09); break;
      case 'lost': tone(mtof(root), 0.9, 'sine', 0.2, 0, 0.5); break;
      case 'beam': noise(0.25, 2500, 0.12); break;
      case 'tap': tone(880, 0.05, 'triangle', 0.08); break;
      case 'note': tone(mtof(root + 12), 0.3, 'sine', 0.08); tone(mtof(root + 19), 0.3, 'sine', 0.06, 0.08); break;
      default:
    }
  }
}
