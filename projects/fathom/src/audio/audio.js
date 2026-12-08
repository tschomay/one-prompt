// Fathom's sound: all of it synthesised here, none of it required. Every cue has a visual twin elsewhere
// (hurt = red flash + shake, soothe = ring, darter aim = white flash + line, sweep = hatched band, heartbeat = vignette).
// Music: glassy pads that sink with the depths, a sonar ping that plays more when the sea is busy, a heartbeat when it is
// dangerous, and a bare drone when Plink holds still. Nothing here can throw into the game.

const MODES = {
  bright: [0, 2, 4, 7, 9],
  dream: [0, 2, 3, 7, 9],
  deep: [0, 3, 5, 7, 10],
  warm: [0, 2, 4, 7, 9, 11],
};
const DEPTH_MODE = ['bright', 'bright', 'bright', 'dream', 'dream', 'dream', 'deep', 'dream', 'deep', 'deep', 'deep', 'warm'];
const PROGRESSIONS = [[0, 3, 1, 4], [0, 2, 4, 1], [0, 4, 3, 1]];
const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);

export function createAudio() {
  let ctx = null, master = null, musicBus = null, sfxBus = null, verbSend = null, pingBus = null, musicFilter = null, chargeOsc = null, chargeGain = null;
  const S = { music: true, sfx: true, scene: 'off', depth: 1, danger: 0, lowGlow: 0, still: false, ready: false, next: 0, beat: 0, bar: 0, timer: 0, moteStep: 0, moteT: -9, last: {}, duck: 0 };

  const safe = (fn) => (...a) => { try { return fn(...a); } catch { return undefined; } };

  function ensure() {
    if (ctx) return ctx;
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null;
    ctx = new AC({ latencyHint: 'interactive' });
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4; comp.attack.value = 0.01; comp.release.value = 0.25;
    master = ctx.createGain(); master.gain.value = 0.9; master.connect(comp); comp.connect(ctx.destination);
    // reverb: a decaying noise impulse
    const len = Math.floor(ctx.sampleRate * 2.6), ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); let lp = 0; for (let i = 0; i < len; i++) { lp += (Math.random() * 2 - 1 - lp) * 0.35; d[i] = lp * Math.pow(1 - i / len, 3.2); } }
    const conv = ctx.createConvolver(); conv.buffer = ir; const wet = ctx.createGain(); wet.gain.value = 0.55; conv.connect(wet); wet.connect(master);
    verbSend = ctx.createGain(); verbSend.gain.value = 1; verbSend.connect(conv);
    musicFilter = ctx.createBiquadFilter(); musicFilter.type = 'lowpass'; musicFilter.frequency.value = 1400; musicFilter.Q.value = 0.4;
    musicBus = ctx.createGain(); musicBus.gain.value = 0.0; musicBus.connect(musicFilter); musicFilter.connect(master);
    const mv = ctx.createGain(); mv.gain.value = 0.5; musicFilter.connect(mv); mv.connect(verbSend);
    sfxBus = ctx.createGain(); sfxBus.gain.value = 0.9; sfxBus.connect(master);
    const sv = ctx.createGain(); sv.gain.value = 0.32; sfxBus.connect(sv); sv.connect(verbSend);
    // sonar ping echo
    pingBus = ctx.createGain(); pingBus.gain.value = 0.7; pingBus.connect(musicFilter);
    const dl = ctx.createDelay(1.0); dl.delayTime.value = 0.375; const fb = ctx.createGain(); fb.gain.value = 0.38; const dlp = ctx.createBiquadFilter(); dlp.type = 'lowpass'; dlp.frequency.value = 2400;
    pingBus.connect(dl); dl.connect(dlp); dlp.connect(fb); fb.connect(dl); dlp.connect(musicFilter);
    // charge hum: a wind-up tone that follows the soothe ring
    chargeOsc = ctx.createOscillator(); chargeOsc.type = 'sine'; chargeOsc.frequency.value = 220; chargeGain = ctx.createGain(); chargeGain.gain.value = 0; chargeOsc.connect(chargeGain); chargeGain.connect(sfxBus); chargeOsc.start();
    S.ready = true; applyMusicGain();
    return ctx;
  }

  function applyMusicGain() {
    if (!ctx) return; const on = S.music && (S.scene === 'play' || S.scene === 'title' || S.scene === 'ending' || S.scene === 'pause' || S.scene === 'menu');
    const target = on ? (S.scene === 'pause' ? 0.12 : 0.34) : 0;
    musicBus.gain.setTargetAtTime(target, ctx.currentTime, 0.4);
    musicFilter.frequency.setTargetAtTime(S.scene === 'pause' ? 420 : 700 + 1600 * (S.scene === 'ending' ? 1 : 0.45 + 0.4 * S.danger) - (S.still ? 260 : 0), ctx.currentTime, 0.6);
  }

  // ── building blocks ──
  function env(g, t, a, peak, d, end = 0.0001) { g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(end, t + a + d); }
  function tone(bus, type, f0, f1, dur, peak, o = {}) {
    const t = (o.at ?? ctx.currentTime); const osc = ctx.createOscillator(); const g = ctx.createGain(); osc.type = type;
    osc.frequency.setValueAtTime(f0, t); if (f1 !== f0) osc.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur * (o.glide ?? 0.9));
    env(g, t, o.a ?? 0.006, peak, dur); let node = g; osc.connect(g);
    if (o.pan) { const p = ctx.createStereoPanner(); p.pan.value = o.pan; g.connect(p); node = p; }
    node.connect(bus); osc.start(t); osc.stop(t + (o.a ?? 0.006) + dur + 0.05);
  }
  function noise(bus, dur, peak, type, f, o = {}) {
    const t = ctx.currentTime + (o.delay || 0), n = Math.floor(ctx.sampleRate * dur), buf = ctx.createBuffer(1, n, ctx.sampleRate), d = buf.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource(); src.buffer = buf; const fl = ctx.createBiquadFilter(); fl.type = type; fl.frequency.setValueAtTime(f, t); if (o.sweep) fl.frequency.exponentialRampToValueAtTime(o.sweep, t + dur); fl.Q.value = o.q ?? 0.8;
    const g = ctx.createGain(); env(g, t, o.a ?? 0.004, peak, dur); src.connect(fl); fl.connect(g); g.connect(bus); src.start(t);
  }
  const throttle = (key, ms) => { const now = performance.now(); if (now - (S.last[key] || 0) < ms) return false; S.last[key] = now; return true; };
  const chord = (root, scale, deg) => { const L = scale.length; const pick = (k) => { const i = deg + k, oct = Math.floor(i / L); return root + scale[((i % L) + L) % L] + 12 * oct; }; return [pick(0), pick(2), pick(4)]; };
  const rootNote = () => 62 - Math.min(11, S.depth - 1) * 1.15;
  const scaleNow = () => MODES[DEPTH_MODE[Math.min(11, S.depth - 1)]];

  // ── music scheduler ──
  function bpm() { return 66 + Math.min(1, S.danger) * 14 + (S.scene === 'title' ? -6 : 0); }
  function scheduleBar(t, barIdx, beatDur) {
    const sc = scaleNow(), prog = PROGRESSIONS[(S.depth + 1) % PROGRESSIONS.length], deg = prog[barIdx % prog.length], root = rootNote();
    const notes = chord(root - 12, sc, deg); const len = beatDur * 4;
    notes.forEach((m, i) => {
      for (const dt of [-6, 6]) {
        const osc = ctx.createOscillator(); osc.type = i === 0 ? 'triangle' : 'sine'; osc.frequency.value = mtof(m); osc.detune.value = dt;
        const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.1 / (1 + i * 0.3), t + len * 0.4); g.gain.linearRampToValueAtTime(0.0001, t + len * 1.15);
        osc.connect(g); g.connect(musicBus); osc.start(t); osc.stop(t + len * 1.2);
      }
    });
    // a soft high shimmer when Plink holds still
    if (S.still && S.scene === 'play') { const m = chord(root + 12, sc, deg)[2]; tone(musicBus, 'sine', mtof(m), mtof(m), len * 0.9, 0.05, { a: len * 0.3 }); }
    if (S.scene === 'ending') { const m = chord(root, sc, deg); m.forEach((n) => tone(musicBus, 'sine', mtof(n + 12), mtof(n + 12), len, 0.04, { a: len * 0.3 })); }
  }
  function scheduleBeat(t, beat, beatDur) {
    const sc = scaleNow(), prog = PROGRESSIONS[(S.depth + 1) % PROGRESSIONS.length], deg = prog[Math.floor(beat / 4) % prog.length], root = rootNote();
    const ch = chord(root, sc, deg);
    const busy = S.scene === 'title' ? 0.4 : S.scene === 'ending' ? 0.55 : S.still ? 0.04 : 0.22 + 0.55 * S.danger;
    for (let k = 0; k < 2; k++) { // eighth notes
      if (Math.random() < busy * (k ? 0.6 : 1)) {
        const pool = [...ch, ch[0] + 12, ch[1] + 12, ch[2] + 12, root + sc[(Math.floor(Math.random() * sc.length))] + 12];
        const m = pool[Math.floor(Math.random() * pool.length)];
        tone(pingBus, 'sine', mtof(m + 12), mtof(m + 12), 0.7, 0.05, { at: t + k * beatDur * 0.5, a: 0.004 });
      }
    }
    // heartbeat: lub-dub every other beat when the sea is dangerous or Plink is hurt
    const hb = Math.max(S.danger - 0.25, S.lowGlow) * (S.still ? 0.25 : 1);
    if (S.scene === 'play' && hb > 0.12 && beat % 2 === 0) {
      tone(musicBus, 'sine', 62, 38, 0.22, 0.34 * Math.min(1, hb * 1.6), { at: t });
      tone(musicBus, 'sine', 56, 34, 0.2, 0.24 * Math.min(1, hb * 1.6), { at: t + beatDur * 0.32 });
    }
  }
  function tick() {
    if (!ctx || ctx.state !== 'running' || !S.music) return;
    const live = S.scene === 'play' || S.scene === 'title' || S.scene === 'ending' || S.scene === 'menu';
    if (!live) { S.next = Math.max(S.next, ctx.currentTime); return; }
    const beatDur = 60 / bpm();
    if (S.next < ctx.currentTime - 0.1) S.next = ctx.currentTime + 0.05;
    while (S.next < ctx.currentTime + 0.5) {
      if (S.beat % 4 === 0) scheduleBar(S.next, Math.floor(S.beat / 4), beatDur);
      scheduleBeat(S.next, S.beat, beatDur); S.next += beatDur; S.beat++;
    }
  }

  // ── sound effects ──
  const SFX = {
    fire: () => throttle('fire', 110) && tone(sfxBus, 'sine', 560 + Math.random() * 120, 1000, 0.07, 0.035),
    hit: () => throttle('hit', 45) && tone(sfxBus, 'triangle', 1500, 900, 0.04, 0.035),
    clink: () => throttle('clink', 60) && tone(sfxBus, 'sine', 2600, 2300, 0.09, 0.05),
    shieldBreak: () => { noise(sfxBus, 0.25, 0.1, 'highpass', 2500); tone(sfxBus, 'sine', 1800, 700, 0.3, 0.09); },
    kill: (ev) => { if (!throttle('kill', 35)) return; if (ev.boss) { tone(sfxBus, 'sine', 300, 40, 1.2, 0.3); noise(sfxBus, 0.8, 0.14, 'lowpass', 1800, { sweep: 120 }); } else { tone(sfxBus, 'sine', 380 + Math.random() * 100, 110, 0.14, 0.1); noise(sfxBus, 0.06, 0.04, 'highpass', 3000); } },
    mote: () => { if (!throttle('mote', 30)) return; const now = performance.now(); S.moteStep = now - S.moteT < 700 ? Math.min(S.moteStep + 1, 9) : 0; S.moteT = now; const sc = scaleNow(); const i = S.moteStep; const m = 74 + sc[i % sc.length] + 12 * Math.floor(i / sc.length); tone(sfxBus, 'sine', mtof(m), mtof(m), 0.22, 0.06, { a: 0.003 }); },
    hurt: () => { tone(sfxBus, 'sine', 160, 45, 0.45, 0.4); noise(sfxBus, 0.3, 0.13, 'lowpass', 900, { sweep: 120 }); S.duck = 1; if (musicBus) { musicBus.gain.setTargetAtTime(0.1, ctx.currentTime, 0.02); setTimeout(() => ctx && applyMusicGain(), 700); } },
    pulse: (ev) => { tone(sfxBus, 'sine', 90, 360, 0.6, 0.28, { a: 0.02 }); [0, 4, 7, 12].forEach((s, i) => tone(sfxBus, 'sine', mtof(81 + s), mtof(81 + s), 1.3, 0.05, { at: ctx.currentTime + i * 0.05 })); noise(sfxBus, 0.5, 0.06, 'bandpass', 600, { sweep: 2400 }); },
    levelup: () => [0, 4, 7, 12, 16].forEach((s, i) => tone(sfxBus, 'triangle', mtof(72 + s), mtof(72 + s), 0.35, 0.08, { at: ctx.currentTime + i * 0.065 })),
    pick: () => [0, 7, 12].forEach((s, i) => tone(sfxBus, 'sine', mtof(76 + s), mtof(76 + s), 0.7, 0.08, { at: ctx.currentTime + i * 0.03 })),
    aim: () => tone(sfxBus, 'triangle', 1480, 1480, 0.1, 0.05),
    dash: () => noise(sfxBus, 0.14, 0.08, 'bandpass', 800, { sweep: 2600 }),
    spit: () => tone(sfxBus, 'sine', 320, 180, 0.16, 0.08),
    shotPop: () => tone(sfxBus, 'sine', 700, 250, 0.08, 0.05),
    split: () => { tone(sfxBus, 'sine', 300, 100, 0.2, 0.14); tone(sfxBus, 'sine', 380, 120, 0.2, 0.1, { at: ctx.currentTime + 0.05 }); },
    mamaSpawn: () => tone(sfxBus, 'sine', 140, 90, 0.35, 0.15),
    boss: () => { tone(sfxBus, 'sawtooth', 55, 52, 1.8, 0.1, { a: 0.4 }); tone(sfxBus, 'sine', 110, 104, 1.8, 0.16, { a: 0.4 }); },
    bossPhase: () => { tone(sfxBus, 'sawtooth', 62, 50, 1.2, 0.1, { a: 0.2 }); noise(sfxBus, 0.8, 0.07, 'lowpass', 500); },
    ember: () => { [57, 61, 64, 69, 73].forEach((m, i) => tone(sfxBus, 'sine', mtof(m), mtof(m), 3.2, 0.1, { a: 0.05, at: ctx.currentTime + i * 0.06 })); noise(sfxBus, 1.0, 0.05, 'lowpass', 600); },
    sweepWarn: () => tone(sfxBus, 'sine', 90, 190, 0.7, 0.14, { a: 0.1 }),
    sweepGo: () => noise(sfxBus, 0.5, 0.12, 'bandpass', 300, { sweep: 1600 }),
    flowWarn: () => noise(sfxBus, 1.2, 0.04, 'bandpass', 400, { sweep: 900, a: 0.6 }),
    clear: () => [0, 4, 7, 11, 12, 16].forEach((s, i) => tone(sfxBus, 'sine', mtof(69 + s), mtof(69 + s), 1.6, 0.09, { a: 0.02, at: ctx.currentTime + i * 0.11 })),
    dead: () => { tone(sfxBus, 'sine', 440, 90, 1.4, 0.2); [0, 3, 7].forEach((s, i) => tone(sfxBus, 'sine', mtof(57 + s), mtof(57 + s), 2, 0.07, { at: ctx.currentTime + 0.15 + i * 0.05 })); },
    ui: () => tone(sfxBus, 'sine', 640, 760, 0.07, 0.07),
    back: () => tone(sfxBus, 'sine', 520, 400, 0.07, 0.06),
    toggle: () => tone(sfxBus, 'triangle', 880, 1100, 0.06, 0.06),
  };

  const api = {
    /** call from a user gesture: browsers start audio suspended until then */
    resume: safe(() => { const c = ensure(); if (!c) return; if (c.state !== 'running') c.resume(); if (!S.timer) S.timer = setInterval(safe(tick), 90); }),
    setMusic: safe((on) => { S.music = !!on; applyMusicGain(); }),
    setSfx: safe((on) => { S.sfx = !!on; if (sfxBus) sfxBus.gain.setTargetAtTime(on ? 0.9 : 0, ctx.currentTime, 0.05); }),
    setScene: safe((name) => { S.scene = name; applyMusicGain(); }),
    setDepth: safe((n) => { S.depth = n; }),
    setDanger: safe((v, low = 0) => { S.danger += (v - S.danger) * 0.2; S.lowGlow = low; }),
    setStill: safe((on) => { if (S.still !== on) { S.still = on; applyMusicGain(); } }),
    setCharge: safe((f) => { if (!chargeGain || !ctx) return; chargeGain.gain.setTargetAtTime(S.sfx && f > 0.03 ? 0.05 * f : 0, ctx.currentTime, 0.06); chargeOsc.frequency.setTargetAtTime(220 * (1 + f), ctx.currentTime, 0.08); }),
    event: safe((ev) => { if (!ctx || ctx.state !== 'running' || !S.sfx) return; const f = SFX[ev.type]; if (f) f(ev); }),
    cue: safe((name) => { if (!ctx || ctx.state !== 'running' || !S.sfx) return; const f = SFX[name]; if (f) f({}); }),
    get ready() { return S.ready; },
    get state() { return ctx ? ctx.state : 'none'; },
  };
  return api;
}
