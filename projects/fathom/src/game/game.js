// The game: owns the sim, the renderer, audio and UI, and the little state machine between them.
//   title (attract bot behind it) → map → play ⇄ pause / offer → clear | dead → … → ending → credits → title
import { createSim, step, choose, grace, drainEvents, kitOf, emptyKit, cloneKit, setAssist } from '../logic/sim.js';
import { DT } from '../logic/config.js';
import { DEPTHS } from '../logic/depths.js';
import { createBot, kiterVector, pickBest } from '../logic/bots.js';
import { byWhen, DEATH_TIPS, HELP } from '../content/story.js';
import { createRenderer } from '../render/renderer.js';
import { ENEMY_COLORS } from '../render/palettes.js';
import { createAudio } from '../audio/audio.js';
import { createUI } from '../ui/ui.js';
import { createInput } from './input.js';
import * as store from './save.js';

const params = new URLSearchParams(location.search);
const TSCALE = Math.max(0.1, Math.min(8, parseFloat(params.get('tscale')) || 1));
const FORCE_GFX = params.get('gfx');
const DEBUG = params.has('debug');
const ATTRACT = [[2, 'build'], [3, 'build'], [5, 'build'], [6, 'build']];
const TIER_ORDER = ['low', 'medium', 'high'];

export function startGame(canvas) {
  const save = store.load();
  const S = save.settings;
  if (!save.seen.motionChecked) { save.seen.motionChecked = true; if (matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) S.reduced = true; store.save(); }
  const mobile = /Android|iPhone|iPad|Mobi/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && innerWidth < 900);
  let tier = FORCE_GFX && ['low', 'medium', 'high'].includes(FORCE_GFX) ? FORCE_GFX : S.gfx !== 'auto' ? S.gfx : mobile ? 'medium' : 'high';

  const audio = createAudio();
  const renderer = createRenderer(canvas, { tier, reduced: S.reduced, dprCap: params.get('dpr') ? parseFloat(params.get('dpr')) : 0 });
  const input = createInput(canvas, { onPause: () => G.mode === 'play' && (G.paused ? api.resume() : api.pause()) });
  const G = {
    mode: 'boot', sim: null, depth: 1, attempt: {}, paused: false, acc: 0, time: 0, beats: [], capUntil: 0,
    bot: null, attractI: 0, afterT: 0, deadHandled: false, clearHandled: false, god: false, ending: 0, endStep: 0, hushTimer: 0, introShown: {}, gov: { n: 0, sum: 0, slow: 0, fast: 0, last: 0 },
  };
  const ui = createUI({
    cue: (n) => audio.cue(n),
    play: () => api.play(), openMap: () => api.openMap(), closeMap: () => api.closeMap(), dive: (n) => api.dive(n),
    openSettings: (from) => api.openSettings(from), closeSettings: () => api.closeSettings(), resetSave: () => api.resetSave(),
    pause: () => api.pause(), resume: () => api.resume(), restart: () => api.restart(), leave: () => api.leave(),
    retry: () => api.retry(), calmOn: () => api.calmOn(), takeBoost: () => api.takeBoost(), next: () => api.next(),
    pickCard: (i) => api.pickCard(i), surprise: () => api.surprise(),
    toggleSound: () => api.toggleSound(), endNext: () => api.endNext(), diveAgain: () => api.openMap(), toTitle: () => api.toTitle(), setting: (k, v) => api.setting(k, v),
  });
  ui.applySettings(S); audio.setMusic(S.music); audio.setSfx(S.sfx); ui.soundIcon(S.music || S.sfx);
  let settingsFrom = 'title', mapFrom = 'title';

  // ───────── helpers ─────────
  const frontier = () => Math.min(12, Math.max(1, save.unlocked));
  const kitFor = (n) => (save.kits[n] ? cloneKit(save.kits[n]) : emptyKit());
  const hasProgress = () => save.unlocked > 1 || Object.keys(save.cleared).length > 0;
  function say(beat, secs) { if (beat) ui.caption(beat.line, beat.who === 'tip' ? 'tip' : 'dennis', secs); }
  function say2(depth, on, secs) { say(byWhen(depth, on), secs); }
  function refreshTitle() {
    const f = frontier(); const done = Object.keys(save.cleared).length;
    ui.title({ playLabel: hasProgress() ? `Continue · depth ${f}` : 'Play', meta: hasProgress() ? `${done} of 12 depths cleared${save.ending ? ' · the Hearth is lit' : ''}` : 'One thumb. Sound optional.', line: byWhen(null, 'title').line });
    ui.setSaveInfo(hasProgress() ? `Depth ${f} of 12 · ${done} cleared` : 'Nothing saved yet');
  }
  function setScene(sc) { audio.setScene(sc); }
  const buzz = (ms) => { if (!S.reduced && navigator.vibrate) { try { navigator.vibrate(ms); } catch { /* not supported */ } } };

  // coach: a quiet reminder if the player has not found the verb yet
  function coach(sim) {
    if (input.state.active) G.moved = true;
    if (sim.t < G.coachT || sim.result) return;
    const d = G.depth;
    if (d === 1 && !G.moved && sim.t > 4) { ui.hint('Drag anywhere', 'to swim', 3); G.coachT = sim.t + 9; }
    else if (d === 1 && !save.seen.motes && sim.counters.motes === 0 && sim.motes.length && sim.t > 9) { ui.hint('Swim into the sparkles', 'a full bar means an upgrade', 3.4); G.coachT = sim.t + 12; }
    else if (d === 3 && sim.counters.pulses === 0 && sim.t > 16) { ui.hint('Lift your thumb', 'hold still to soothe', 3); G.coachT = sim.t + 14; }
    else if (d === 12 && sim.embers.every((e) => !e.lit && e.p === 0) && sim.t > 20) { ui.hint('Hold still', 'beside a cold ember', 3); G.coachT = sim.t + 14; }
  }

  // ───────── attract mode (title screen plays itself) ─────────
  function startAttract() {
    const [d] = ATTRACT[G.attractI++ % ATTRACT.length];
    const kit = { build: { spread: 2, rate: 2, power: 1, swim: 1, orbit: d >= 3 ? 1 : 0, pulse: d >= 3 ? 1 : 0 }, level: 7, xp: 0 };
    G.sim = createSim({ depth: d, seed: 500 + G.attractI, kit, assist: 'chill', help: 0, record: true });
    G.bot = createBot('kiter', G.attractI); G.acc = 0;
    // join the swarm already in progress, so the title is never an empty sea
    for (let i = 0, n = Math.floor((18 + (G.attractI * 7) % 22) / DT); i < n && !G.sim.result; i++) { if (G.sim.offer) choose(G.sim, G.bot.pick(G.sim)); step(G.sim, G.bot.input(G.sim)); }
    drainEvents(G.sim);
    renderer.loadDepth(DEPTHS[d - 1]); audio.setDepth(d);
  }

  // ───────── depth lifecycle ─────────
  function startDepth(n, { retry = false } = {}) {
    n = Math.max(1, Math.min(12, n)); G.depth = n; G.attempt[n] = (G.attempt[n] || 0) + (retry ? 1 : 0);
    const def = DEPTHS[n - 1];
    G.sim = createSim({ depth: n, seed: 1000 + n * 31 + (G.attempt[n] || 0) * 7, kit: kitFor(n), assist: S.assist, help: save.boost[n] ? 3 : 0, record: true });
    G.moved = false; G.coachT = 0; ui.edges([]); G.mode = 'play'; G.paused = false; G.acc = 0; G.deadHandled = G.clearHandled = false; G.bot = null; G.ending = 0; G.afterT = 0; G.beats = [];
    renderer.loadDepth(def); audio.setDepth(n); setScene('play'); input.release();
    ui.show(null); ui.hud(true); ui.hudStart(def, G.sim); ui.caption('');
    ui.hint(`${n} · ${def.name}`, `${def.meters} metres down`, 3.0);
    const first = !retry && !G.introShown[n];
    if (first) {
      G.introShown[n] = true;
      const intro = byWhen(n, 'intro'), tip = byWhen(n, 'tip'), howto = byWhen(n, 'howto');
      if (intro) G.beats.push({ t: 1.2, beat: intro });
      if (howto) G.beats.push({ t: 5.2, beat: howto });
      if (tip) G.beats.push({ t: n === 1 ? 14 : 6, beat: tip });
    } else {
      const tip = byWhen(n, 'tip'); if (tip && (G.attempt[n] || 0) > 0) G.beats.push({ t: 3, beat: tip });
    }
    if (n === 12 && first === false) { /* the finale re-states its one instruction on every try */ const t = byWhen(12, 'tip'); if (t) G.beats.push({ t: 3, beat: t }); }
    refreshTitle();
  }

  function onClearDepth() {
    const n = G.depth, sim = G.sim;
    save.cleared[n] = true; save.deaths[n] = 0; delete save.boost[n];
    if (n < 12) { save.unlocked = Math.max(save.unlocked, n + 1); save.kits[n + 1] = kitOf(sim); }
    store.save(); refreshTitle(); input.release(); ui.edges([]);
    ui.hud(false); ui.caption('');
    if (n === 12) { startEnding(); return; }
    const next = DEPTHS[n];
    const c = byWhen(n, 'clear');
    ui.clear({ title: `${DEPTHS[n - 1].name} cleared`, line: c ? c.line : '', stats: `<span>Level <b>${sim.level + 1}</b></span><span>Motes <b>${sim.counters.motes}</b></span><span>Hits taken <b>${sim.counters.hurts}</b></span>`, nextLabel: `Dive to ${next.name}` });
    G.mode = 'clear'; setScene('menu');
  }

  function deathTip(sim) {
    let best = null, mx = 0; for (const [k, v] of Object.entries(sim.counters.by)) if (v > mx) { mx = v; best = k; }
    return DEATH_TIPS[best] || DEATH_TIPS.default;
  }
  function onDead() {
    const n = G.depth; save.deaths[n] = (save.deaths[n] || 0) + 1; store.save();
    const d = save.deaths[n], tier = d >= 4 ? 3 : d >= 2 ? 2 : 1;
    ui.hud(false); input.release(); ui.edges([]);
    ui.dead({ tip: deathTip(G.sim), tier, assist: S.assist, boosted: !!save.boost[n], help: tier >= 3 ? HELP.tier3 : tier === 2 ? HELP.tier2 : null, calm: HELP.tier2, boost: HELP.tier3 });
    G.mode = 'dead'; setScene('menu');
  }

  // ───────── ending ─────────
  const END_LINES = ['ending', 'ending2', 'ending3'];
  function startEnding() {
    G.mode = 'ending'; G.ending = 0.0001; G.endStep = 0; save.ending = true; save.plays++; store.save();
    setScene('ending'); ui.show('ending'); ui.overlay('ending', true); ui.endMode('line'); refreshTitle();
    document.getElementById('ending').classList.add('on');
    clearTimeout(G.endAuto);
    G.endAuto = setTimeout(() => api.endNext(), 4800); ui.endLine(byWhen(null, END_LINES[0]).line);
    document.getElementById('e-next').textContent = 'Continue';
  }

  // ───────── per-frame ─────────
  function handleEvents(sim, live) {
    const evs = drainEvents(sim); if (!evs.length) return;
    for (const ev of evs) {
      renderer.fxEvent(ev, sim); audio.event(ev);
      if (!live) continue;
      switch (ev.type) {
        case 'still': audio.setStill(ev.on); break;
        case 'hurt': buzz(45); break;
        case 'pulse': buzz(18); break;
        case 'ember': { const lit = sim.embers.filter((e) => e.lit).length; say2(12, 'ember' + lit, 5.5); break; }
        case 'boss': ui.hint(ev.what === 'mama' ? 'Mama Bloom' : 'The Choir', 'boss', 2.4); break;
        case 'bossPhase': ui.hint('She’s angry', '', 1.8); break;
        case 'sweepWarn': ui.hint('Dark band', 'step out of it', 1.6); break;
        case 'flowWarn': ui.hint('Current', 'it pushes everything', 1.8); break;
        case 'levelup': audio.cue('levelup'); buzz(25); break;
        case 'mote': if (!save.seen.motes) { save.seen.motes = true; store.save(); } break;
        default: break;
      }
    }
  }

  function stepMany(sim, dt, inputFn, maxSteps) {
    G.acc += dt * TSCALE; if (G.acc > DT * maxSteps) G.acc = DT * maxSteps;
    let n = 0;
    while (G.acc >= DT && n < maxSteps && !sim.result && !sim.offer) { step(sim, inputFn(sim)); G.acc -= DT; n++; }
    if (sim.result || sim.offer) G.acc = 0;
    return n;
  }

  function governor(rdt) {
    const g = G.gov; if (S.gfx !== 'auto' || FORCE_GFX || G.paused || document.hidden || rdt > 0.5) { g.n = 0; g.sum = 0; return; }
    g.n++; g.sum += rdt; if (g.n < 70) return;
    const avg = g.sum / g.n; g.n = 0; g.sum = 0; const i = TIER_ORDER.indexOf(tier);
    if (avg > 1 / 40) { g.slow++; g.fast = 0; } else if (avg < 1 / 56) { g.fast++; g.slow = 0; } else { g.slow = Math.max(0, g.slow - 1); g.fast = 0; }
    if (g.slow >= 2 && i > 0) { setTier(TIER_ORDER[i - 1]); g.slow = 0; g.last = performance.now(); }
    else if (g.fast >= 8 && i < TIER_ORDER.indexOf(mobile ? 'medium' : 'high') && performance.now() - g.last > 30000) { setTier(TIER_ORDER[i + 1]); g.fast = 0; g.last = performance.now(); }
  }
  function setTier(t) { tier = t; renderer.setTier(t); }

  // Arrows at the screen edge for dangerous things that are close but off-screen (the view is a narrow portrait strip).
  const PRIO = { darter: 0, singer: 1, spitter: 1, mama: 1, bloomer: 2, glasshell: 3, drifter: 4, urchin: 5 };
  function edgeMarkers(sim) {
    const W = innerWidth, H = innerHeight, m = 24, top = 112, list = [];
    for (const e of sim.enemies) {
      if (e.dead || e.type === 'swarmlet' || e.calm > 0) continue;
      const d = Math.hypot(e.x - sim.p.x, e.y - sim.p.y); if (d > (e.type === 'darter' ? 12 : 9)) continue;
      const q = renderer.project(e.x, e.y); if (q.behind) continue;
      if (q.x >= m && q.x <= W - m && q.y >= top && q.y <= H - m) continue;
      list.push({ q, d, pr: PRIO[e.type] ?? 4, type: e.type });
    }
    list.sort((a, b) => a.pr - b.pr || a.d - b.d);
    const out = list.slice(0, 8).map(({ q, d, type }) => {
      const x = Math.min(W - m, Math.max(m, q.x)), y = Math.min(H - m, Math.max(top, q.y));
      return { x, y, a: Math.atan2(q.y - H * 0.5, q.x - W * 0.5), o: Math.max(0.3, Math.min(1, 1.15 - d / 10)), c: ENEMY_COLORS[type] || '#ff4fd0' };
    });
    ui.edges(out);
  }

  let lastNow = 0, fpsAcc = 0, fpsN = 0, fps = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    const rdt = Math.min(0.1, Math.max(0.0005, (now - (lastNow || now)) / 1000)); const rraw = (now - (lastNow || now)) / 1000; lastNow = now;
    fpsAcc += rdt; fpsN++; if (fpsAcc > 0.5) { fps = fpsN / fpsAcc; fpsAcc = 0; fpsN = 0; }
    governor(rraw);
    const sim = G.sim; if (!sim) return;
    G.time += rdt;
    const maxSteps = Math.ceil(6 * TSCALE);
    const view = { reduced: S.reduced };

    if (G.mode === 'title') {
      stepMany(sim, rdt, (s) => G.bot.input(s), maxSteps);
      if (sim.offer) choose(sim, G.bot.pick(sim));
      handleEvents(sim, false);
      if (sim.result) { G.afterT += rdt; if (G.afterT > 1.2) { G.afterT = 0; startAttract(); } }
      view.titleDim = true;
    } else if (G.mode === 'play') {
      if (!G.paused) {
        if (sim.offer) { if (ui.current !== 'offer') { input.release(); ui.edges([]); ui.showOffer(sim); } }
        else {
          if (ui.current === 'offer') ui.show(null);
          const v = input.vec();
          const n = stepMany(sim, rdt, () => v, maxSteps);
          if (G.god) sim.p.iframes = Math.max(sim.p.iframes, 0.5);
          for (let i = G.beats.length - 1; i >= 0; i--) if (sim.t >= G.beats[i].t) { say(G.beats[i].beat); G.beats.splice(i, 1); }
          if (n) { ui.hudUpdate(sim); }
          audio.setCharge(sim.stats.pulseOn ? sim.p.charge : 0);
          edgeMarkers(sim); coach(sim);
          let near = 0; for (const e of sim.enemies) { const d = Math.hypot(e.x - sim.p.x, e.y - sim.p.y); if (d < 5) near += (5 - d) / 5; }
          audio.setDanger(Math.min(1, near / 6), sim.p.pips <= 1 && sim.stats.maxPips > 1 ? 0.9 : 0);
        }
        handleEvents(sim, true);
        if (sim.offer && ui.current !== 'offer') { input.release(); ui.edges([]); ui.showOffer(sim); }
        if (sim.result === 'clear' && !G.clearHandled) { G.afterT += rdt; if (G.afterT > (G.depth === 12 ? 0.4 : 1.7)) { G.clearHandled = true; G.afterT = 0; onClearDepth(); } }
        if (sim.result === 'dead' && !G.deadHandled) { G.afterT += rdt; if (G.afterT > 1.3) { G.deadHandled = true; G.afterT = 0; onDead(); } }
      }
      ui.stick(input.state);
      if (G.paused) view.frozen = true;
    } else if (G.mode === 'ending') {
      G.ending = Math.min(1, G.ending + rdt * 0.22); view.ending = G.ending; handleEvents(sim, false);
    } else if (G.mode === 'dead' || G.mode === 'clear') { handleEvents(sim, false); }

    // cosmetic simulation of the world (particles, glow, camera) always runs, even while the sim is frozen
    const alpha = (G.mode === 'play' && G.paused) || sim.offer ? 1 : Math.min(1, G.acc / DT);
    renderer.sync(sim, alpha, G.paused ? 0 : rdt, view);
    renderer.render();
    if (DEBUG) ui.debug(`${renderer.gpu}\n${tier} fps ${fps.toFixed(0)} calls ${renderer.stats.calls} tris ${renderer.stats.tris}\nmode ${G.mode} t ${sim.t.toFixed(1)} en ${sim.enemies.length} pips ${sim.p.pips}`);
  }

  // ───────── public actions (UI → game) ─────────
  const api = {
    play() { audio.resume(); const f = hasProgress() ? frontier() : 1; startDepth(save.cleared[12] ? 1 : f); },
    openMap() {
      audio.resume(); mapFrom = G.mode === 'title' ? 'title' : G.mode; const sel = Math.min(frontier(), 12);
      if (G.mode === 'play' || G.mode === 'dead' || G.mode === 'clear') { G.mode = 'map'; }
      else if (G.mode !== 'map') { G.mode = 'map'; }
      ui.hud(false); ui.openMapScreen({ save, selected: sel }); ui.show('map'); setScene('menu');
    },
    closeMap() { api.toTitle(); },
    dive(n) { audio.resume(); startDepth(n, { retry: false }); },
    openSettings(from) { settingsFrom = from; ui.show('settings'); if (from === 'pause') ui.overlay('pause', false); },
    closeSettings() { if (settingsFrom === 'pause') { ui.show('pause'); } else { ui.show('title'); } },
    resetSave() { store.reset(); Object.assign(S, store.settings()); ui.applySettings(S); G.attempt = {}; G.introShown = {}; refreshTitle(); audio.cue('back'); },
    pause() { if (G.mode !== 'play' || G.paused || G.sim.result) return; G.paused = true; input.release(); ui.edges([]); ui.pauseInfo(`${DEPTHS[G.depth - 1].name} · ${DEPTHS[G.depth - 1].meters} m`); ui.show('pause'); setScene('pause'); },
    resume() { if (G.mode !== 'play') return; G.paused = false; grace(G.sim, 1.0); ui.show(null); setScene('play'); audio.resume(); },
    restart() { G.paused = false; startDepth(G.depth, { retry: true }); },
    leave() { G.paused = false; api.toTitle(); },
    retry() { startDepth(G.depth, { retry: true }); },
    calmOn() { S.assist = 'relaxed'; ui.applySettings(S); store.save(); startDepth(G.depth, { retry: true }); ui.hint('Calm Seas is on', 'the sea moves slower, Plink does not', 3); },
    takeBoost() { save.boost[G.depth] = true; store.save(); startDepth(G.depth, { retry: true }); ui.hint('Head start', 'one more bolt, two more Glow', 3); },
    next() { startDepth(Math.min(12, G.depth + 1)); },
    pickCard(i) { if (!G.sim.offer) return; choose(G.sim, i); ui.hideOffer(); ui.show(null); audio.cue('pick'); G.acc = 0; handleEvents(G.sim, true); ui.hudUpdate(G.sim); },
    surprise() { if (!G.sim.offer) return; api.pickCard(pickBest(G.sim)); },
    setting(k, v) {
      S[k] = v; store.save(); ui.applySettings(S); audio.cue('toggle');
      if (k === 'music') audio.setMusic(v); else if (k === 'sfx') audio.setSfx(v);
      if (k === 'music' || k === 'sfx') ui.soundIcon(S.music || S.sfx);
      else if (k === 'reduced') renderer.setReduced(v);
      else if (k === 'gfx') { if (v !== 'auto') setTier(v); else setTier(mobile ? 'medium' : 'high'); }
      else if (k === 'assist' && G.sim && G.mode === 'play') setAssist(G.sim, v);
    },
    endNext() {
      clearTimeout(G.endAuto); G.endStep++;
      if (G.endStep < END_LINES.length) { ui.endLine(byWhen(null, END_LINES[G.endStep]).line); G.endAuto = setTimeout(() => api.endNext(), 5200); document.getElementById('e-next').textContent = G.endStep === END_LINES.length - 1 ? 'Credits' : 'Continue'; }
      else { ui.endMode('credits'); ui.endMode('final'); document.getElementById('credits').classList.remove('hide'); }
    },
    toggleSound() { const on = !(S.music || S.sfx); S.music = S.sfx = on; store.save(); ui.applySettings(S); audio.setMusic(on); audio.setSfx(on); ui.soundIcon(on); audio.resume(); audio.cue('toggle'); },
    toTitle() { clearTimeout(G.endAuto); G.mode = 'title'; G.paused = false; G.ending = 0; ui.hud(false); ui.caption(''); document.getElementById('ending').classList.remove('on'); startAttract(); refreshTitle(); ui.show('title'); setScene('title'); input.release(); },
  };

  // auto-pause when the player leaves
  const autoPause = () => { if (G.mode === 'play' && !G.paused && !G.sim.result) api.pause(); };
  document.addEventListener('visibilitychange', () => { if (document.hidden) autoPause(); });
  addEventListener('pagehide', autoPause); addEventListener('blur', autoPause);
  // the first touch anywhere unlocks audio on iOS
  addEventListener('pointerdown', () => audio.resume(), { passive: true });
  const ro = new ResizeObserver(() => renderer.resize(canvas.clientWidth, canvas.clientHeight)); ro.observe(canvas);
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); });
  canvas.addEventListener('webglcontextrestored', () => location.reload());

  // test and debug hooks: harmless in production, used by the e2e bot and the screenshot scripts
  window.__fathom = {
    G, save, renderer, audio, ui, api,
    get sim() { return G.sim; }, get mode() { return G.mode; }, get tier() { return tier; }, get fps() { return fps; },
    botVec: () => (G.sim && G.mode === 'play' ? kiterVector(G.sim) : { x: 0, y: 0 }),
    botPick: () => (G.sim && G.sim.offer ? pickBest(G.sim) : -1),
    dive: (n, kit) => { if (kit) save.kits[n] = kit; save.unlocked = Math.max(save.unlocked, n); startDepth(n); },
    unlockAll: () => { save.unlocked = 12; store.save(); },
    god: (on) => { G.god = !!on; },
    /** run the real sim forward with the skilled bot driving: to sim time `t`, optionally stopping at an upgrade offer */
    skipTo: (t, autopick = true) => { const s = G.sim; let g = 0; const b = G.bot || (G.bot = createBot('kiter', 3)); while (s.t < t && !s.result && g++ < 200000) { if (s.offer) { if (!autopick) break; choose(s, pickBest(s)); } step(s, b.input(s)); } drainEvents(s); G.acc = 0; ui.hudUpdate(s); },
    force: (r) => { if (G.sim && !G.sim.result) { G.sim.result = r; G.sim.events.push({ type: r === 'dead' ? 'dead' : 'clear' }); } },
    advance: (secs) => { window.__fathom.skipTo(G.sim.t + secs, false); },
    state: () => ({ mode: G.mode, ui: ui.current, depth: G.depth, t: G.sim ? +G.sim.t.toFixed(2) : 0, pips: G.sim ? G.sim.p.pips : 0, maxPips: G.sim ? G.sim.stats.maxPips : 0, enemies: G.sim ? G.sim.enemies.length : 0, level: G.sim ? G.sim.level : 0, offer: G.sim && G.sim.offer ? G.sim.offer.slice() : null, result: G.sim ? G.sim.result : null, paused: G.paused, tier, calls: renderer.stats.calls, tris: renderer.stats.tris, gpu: renderer.gpu, assist: S.assist, x: G.sim ? +G.sim.p.x.toFixed(2) : 0, y: G.sim ? +G.sim.p.y.toFixed(2) : 0 }),
  };

  // ───────── boot ─────────
  renderer.resize(canvas.clientWidth || innerWidth, canvas.clientHeight || innerHeight);
  startAttract(); refreshTitle(); ui.show('title'); G.mode = 'title'; setScene('title');
  const boot = document.getElementById('boot'); if (boot) { requestAnimationFrame(() => requestAnimationFrame(() => { boot.classList.add('gone'); setTimeout(() => boot.remove(), 700); })); }
  requestAnimationFrame(frame);
  return api;
}
