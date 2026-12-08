// Sound twins (docs/adr/0004-audio-and-sound-twins.md). Every cue is a short WebAudio synthesis with a visual
// twin in the room, and the game is fully playable with sound off: no cue is needed to read a telegraph.

const EIGHTH = 0.28; // seconds per eighth note; a 7/8 bar is 2 + 2 + 3 eighths
const ROOTS = [196, 220, 247, 175]; // a root per shelf: G3, A3, B3, F3
const PENTA = [0, 2, 4, 7, 9]; // major pentatonic steps
const VOL = 0.6;

export function createSound() {
  let ctx = null;
  let master = null;
  let on = true;
  let groove = null;
  let drone = null;

  // The one place a context is made. With sound off, none is made at all: every caller gets null.
  function ensure() {
    if (ctx) return ctx;
    if (!on) return null;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = on ? VOL : 0;
    master.connect(ctx.destination);
    return ctx;
  }

  function tone(freq, dur, { type = 'sine', vol = 0.2, at = 0, slide = 0 } = {}) {
    const c = ensure();
    if (!c || !on) return;
    const t0 = c.currentTime + at;
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slide) osc.frequency.linearRampToValueAtTime(Math.max(30, freq + slide), t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol, t0 + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g);
    g.connect(master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.03);
  }

  function noise(dur, { vol = 0.15, at = 0, filter = 1200, q = 0.8 } = {}) {
    const c = ensure();
    if (!c || !on) return;
    const t0 = c.currentTime + at;
    const len = Math.max(1, Math.floor(c.sampleRate * dur));
    const buf = c.createBuffer(1, len, c.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = c.createBufferSource();
    src.buffer = buf;
    const f = c.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = filter;
    f.Q.value = q;
    const g = c.createGain();
    g.gain.value = vol;
    src.connect(f);
    f.connect(g);
    g.connect(master);
    src.start(t0);
  }

  const CUES = {
    squish: () => {
      tone(560, 0.13, { type: 'triangle', vol: 0.3, slide: -280 });
      noise(0.05, { vol: 0.12, filter: 900 });
    },
    splash: () => {
      noise(0.22, { vol: 0.16, filter: 1600 });
      tone(320, 0.2, { vol: 0.08, slide: 140 });
    },
    sling: () => tone(980, 0.2, { vol: 0.1, slide: -620 }),
    dodge: () => noise(0.16, { vol: 0.1, filter: 620 }),
    hit: () => {
      tone(190, 0.2, { type: 'triangle', vol: 0.34, slide: -90 });
      noise(0.09, { vol: 0.18, filter: 500 });
    },
    dry: () => noise(0.12, { vol: 0.08, filter: 380 }),
    refill: () => {
      tone(660, 0.14, { vol: 0.12 });
      tone(990, 0.2, { vol: 0.09, at: 0.06 });
    },
    checkpoint: () => tone(440, 0.14, { vol: 0.12 }),
    clink: () => tone(1700, 0.05, { vol: 0.05 }),
    telegraph: () => tone(260, 0.1, { type: 'square', vol: 0.04 }),
    volley: () => tone(700, 0.1, { vol: 0.1, slide: -300 }),
    relocate: () => {
      noise(0.2, { vol: 0.1, filter: 800 });
      tone(220, 0.25, { vol: 0.08, slide: 60 });
    },
    thud: () => {
      tone(120, 0.25, { vol: 0.4, slide: -40 });
      noise(0.15, { vol: 0.12, filter: 300 });
    },
    crack: () => {
      noise(0.35, { vol: 0.32, filter: 2400 });
      tone(120, 0.3, { type: 'sawtooth', vol: 0.18, slide: -60 });
    },
    won: () => {
      [523, 659, 784].forEach((f, i) => tone(f, 0.25, { vol: 0.14, at: i * 0.09 }));
    },
    door: () => {
      tone(90, 0.8, { vol: 0.35, slide: -30 });
      noise(0.6, { vol: 0.12, filter: 400 });
    },
    tick: () => tone(1200, 0.03, { vol: 0.05 }),
    talk: () => tone(480 + Math.random() * 120, 0.05, { type: 'triangle', vol: 0.05 }),
  };

  function cue(name) {
    if (!on) return;
    const f = CUES[name];
    if (f) f();
  }

  // The wedging groove: a tonk on each beat of the 7/8 bar, and a pentatonic note on the strong beats.
  function startGroove(shelf = 0) {
    const c = ensure();
    if (!c || !on) return;
    stopGroove();
    const root = ROOTS[shelf % ROOTS.length];
    let n = 0;
    let next = c.currentTime + 0.12;
    groove = setInterval(() => {
      const horizon = c.currentTime + 0.25;
      while (next < horizon) {
        const at = next - c.currentTime;
        const pos = n % 7;
        const accent = pos === 0 ? 1 : pos === 2 || pos === 4 ? 0.55 : 0.28;
        tone(pos === 0 ? 170 : 300, 0.05, { type: 'triangle', vol: 0.1 * accent, at });
        if (pos === 0 || pos === 4) {
          const step = PENTA[(Math.floor(n / 7) * 2 + (pos === 4 ? 1 : 0)) % PENTA.length];
          tone(root * 2 ** (step / 12), 0.5, { vol: 0.045, at });
        }
        next += EIGHTH;
        n += 1;
      }
    }, 60);
  }

  function stopGroove() {
    if (groove !== null) {
      clearInterval(groove);
      groove = null;
    }
  }

  // The wheel's motor: a low drone while Wedge is on the turning wheel.
  function setDrone(wanted) {
    const c = ensure();
    if (!c) return;
    if (wanted && on && !drone) {
      const osc = c.createOscillator();
      const f = c.createBiquadFilter();
      const g = c.createGain();
      osc.type = 'sawtooth';
      osc.frequency.value = 58;
      f.type = 'lowpass';
      f.frequency.value = 180;
      g.gain.value = 0.02;
      osc.connect(f);
      f.connect(g);
      g.connect(master);
      osc.start();
      drone = { osc, g };
    } else if ((!wanted || !on) && drone) {
      drone.g.gain.setTargetAtTime(0, c.currentTime, 0.05);
      drone.osc.stop(c.currentTime + 0.4);
      drone = null;
    }
  }

  function setEnabled(flag) {
    on = !!flag;
    if (master) master.gain.value = on ? VOL : 0;
    if (!on) {
      stopGroove();
      setDrone(false);
    }
  }

  // Browsers only start audio after a tap, so the first tap on Start calls this (a no-op with sound off).
  function unlock() {
    const c = ensure();
    if (c && c.state === 'suspended') c.resume();
  }

  return {
    unlock, setEnabled, cue, startGroove, stopGroove, setDrone,
    get on() {
      return on;
    },
  };
}
