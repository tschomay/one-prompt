// The game: screens, the fixed-step loop, HUD, captions, help tiers and saving.
import { createSim, step, starsFor, choose, kitOf, STAR_SHARE, shotShare } from '../logic/sim.js';
import { getStage, stageMeta, ACTS } from '../logic/stages.js';
import { KINDS } from '../logic/kinds.js';
import { DT, UPGRADES, UPGRADE_BY_ID, xpNeed } from '../logic/config.js';
import { Renderer } from '../render/renderer.js';
import { Audio } from '../audio/audio.js';
import { DragInput } from './input.js';
import * as SV from './save.js';
import * as STORY from '../content/story.js';
import { makeBot, bestPick } from '../logic/bots.js';
import { icon, PIGEON } from '../ui/icons.js';

const $ = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const ENDING_ID = 101;

export function skyTitle(id) {
  const m = stageMeta(id);
  if (m.type !== 'stage') return KINDS[getStage(id).boss].title;
  return STORY.SKY_NAMES[id] || `Sky ${id}`;
}

export class Game {
  constructor(canvas, root) {
    this.canvas = canvas;
    this.root = root;
    this.params = new URLSearchParams(location.search);
    this.save = SV.load();
    if (this.params.get('unlock') === '1') for (let i = 1; i < 100; i++) this.save.stars[i] = this.save.stars[i] || 1;
    this.st = this.save.settings;
    this.tier = this.pickTier();
    this.renderer = new Renderer(canvas, this.tier);
    this.renderer.reducedMotion = this.st.reducedMotion;
    this.renderer.onBolt = () => this.audio.sfx('beam');
    this.renderer.setAct(Math.max(0, stageMeta(SV.frontier(this.save)).act));
    this.audio = new Audio();
    this.audio.enabled = this.st.sound; this.audio.musicOn = this.st.music; this.audio.sfxOn = this.st.sfx;
    this.input = new DragInput(canvas, () => (this.sim ? this.sim.ship : { x: 180, y: 130 }), () => this.renderer.unitsPerPx);
    this.input.speed = this.st.dragSpeed;
    this.state = 'title';
    this.sim = null;
    this.acc = 0;
    this.capQ = [];
    this.capT = 0;
    this.frames = 0;
    this.perf = { t: 0, n: 0, sum: 0, warm: 0, good: 0 };
    this.layers = {};
    for (const k of ['screen', 'hud', 'captions', 'debug']) { this.layers[k] = $(`<div class="layer"></div>`); root.appendChild(this.layers[k]); }
    root.addEventListener('click', (e) => this.onClick(e));
    window.addEventListener('resize', () => this.renderer.resize());
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.pause(); });
    window.addEventListener('blur', () => this.pause());
    this.applySettings();
    this.debug = this.params.get('debug') === '1';
    // test hook: ?bot=skilled lets a bot fly (screenshots only; the e2e suite drives real touches)
    if (this.params.get('bot')) this.bot = makeBot(this.params.get('bot'), 1);
    this.tscale = Math.max(1, +this.params.get('tscale') || 1);   // test hook: slow the world for touch-driven bots
    window.__hs = this;
    const jump = +this.params.get('sky');
    if (jump >= 1 && jump <= 100) this.startSky(jump);
    else this.showTitle();
    this.last = performance.now();
    requestAnimationFrame((t) => this.frame(t));
  }

  pickTier() {
    if (this.st.graphics !== 'auto') return this.st.graphics;
    const dpr = window.devicePixelRatio || 1;
    const mem = navigator.deviceMemory || 4;
    if (mem <= 2) return 'low';
    return dpr >= 3 && mem >= 6 ? 'high' : 'medium';
  }

  applySettings() {
    const st = this.st;
    document.documentElement.style.setProperty('--cap', { s: '14px', m: '16px', l: '20px' }[st.captions] || '16px');
    document.body.classList.toggle('rm', !!st.reducedMotion);
    this.renderer.reducedMotion = st.reducedMotion;
    this.input.speed = st.dragSpeed;
    this.audio.setMusic(st.music); this.audio.setSfx(st.sfx);
    if (st.graphics !== 'auto') this.renderer.setTier(st.graphics);
    SV.save(this.save);
  }

  // ---------- the loop ----------
  frame(now) {
    const dt = Math.min(0.1, (now - this.last) / 1000) / this.tscale;
    this.last = now;
    this.frames++;
    if (this.state === 'play' && this.sim) {
      this.acc += dt;
      let n = 0;
      while (this.acc >= DT && n < 5) {
        if (this.sim.offer) { this.showOffer(); break; }
        step(this.sim, this.bot ? this.bot(this.sim) : this.input.target);
        this.handleEvents(this.sim.events);
        this.acc -= DT; n++;
        if (this.state !== 'play') break;
      }
      if (n === 5) this.acc = 0;
      if (this.frames % 4 === 0) this.updateHud();
    }
    this.governor(dt * this.tscale);   // before drawing: a tier change resizes (and so clears) the canvas
    if (this.state === 'title' || this.state === 'map' || this.state === 'settings' && !this.sim || this.state === 'credits' && !this.sim) this.renderer.drawTitle(dt);
    else this.renderer.render(this.sim, this.state === 'offer' ? 0 : dt, {});
    this.tickCaptions(dt * this.tscale);   // captions are read in real time, even when a test slows the world
    if (this.debug && this.frames % 15 === 0) this.drawDebug(dt);
    requestAnimationFrame((t) => this.frame(t));
  }

  governor(dt) {
    if (this.st.graphics !== 'auto' || this.state !== 'play') { this.perf.warm = 0; return; }
    const p = this.perf;
    p.warm += dt;
    if (p.warm < 4) return;
    p.t += dt; p.n++; p.sum += dt;
    if (p.t < 3) return;
    const avg = p.sum / p.n;
    const order = ['low', 'medium', 'high'];
    const i = order.indexOf(this.tier);
    if (avg > 1 / 42 && i > 0) { this.tier = order[i - 1]; this.renderer.setTier(this.tier); p.good = 0; }
    else if (avg < 1 / 57) { p.good += p.t; if (p.good > 12 && i < 2 && this.tierDropped) { this.tier = order[i + 1]; this.renderer.setTier(this.tier); p.good = 0; } }
    if (avg > 1 / 42) this.tierDropped = true;
    p.t = 0; p.n = 0; p.sum = 0;
  }

  drawDebug(dt) {
    const gl = this.renderer.gl.getContext();
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const gpu = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : 'n/a';
    const info = this.renderer.gl.info.render;
    this.layers.debug.innerHTML = `<div class="debug">tier ${this.tier} · dpr ${devicePixelRatio} · ${(1 / dt).toFixed(0)} fps\ncalls ${info.calls} · tris ${info.triangles}\nbullets ${this.sim ? this.sim.bullets.n : 0}\n${esc(gpu)}</div>`;
  }

  // ---------- input on the DOM ----------
  onClick(e) {
    const el = e.target.closest('[data-a]');
    if (!el) return;
    if (this.st.sound) this.audio.ensure();
    this.audio.sfx('tap');
    const a = el.dataset.a, v = el.dataset.v;
    const go = {
      play: () => this.startSky(SV.frontier(this.save)),
      map: () => this.showMap(v ? +v : undefined),
      sky: () => this.startSky(+v),
      settings: () => this.showSettings(),
      credits: () => this.showCredits(),
      title: () => { this.sim = null; this.renderer.clearEffects(); this.showTitle(); },
      back: () => (this.prev === 'paused' ? this.showPause() : this.prev === 'map' ? this.showMap() : this.showTitle()),
      pause: () => this.pause(),
      resume: () => this.resume(),
      restart: () => this.startSky(this.skyId, { boost: this.boost }),
      next: () => this.startSky(Math.min(100, this.skyId + 1)),
      retry: () => this.startSky(this.skyId, { boost: this.boost }),
      assist: () => { this.st.assist = 'kind'; this.applySettings(); this.startSky(this.skyId, { boost: this.boost }); },
      boost: () => this.startSky(this.skyId, { boost: true }),
      note: () => this.beginSky(),
      fit: () => this.pickFitting(+v),
      surprise: () => this.pickFitting(bestPick(this.sim)),
      set: () => this.setSetting(el.dataset.k, v),
      skipcap: () => { this.capT = 0; },
    }[a];
    if (go) go();
  }

  setSetting(k, v) {
    const st = this.st;
    if (k === 'sound') { st.sound = v === '1'; this.audio.setEnabled(st.sound); }
    else if (k === 'music') st.music = v === '1';
    else if (k === 'sfx') st.sfx = v === '1';
    else if (k === 'reducedMotion') st.reducedMotion = v === '1';
    else if (k === 'dragSpeed') st.dragSpeed = +v;
    else if (k === 'graphics') { st.graphics = v; this.tier = this.pickTier(); this.renderer.setTier(this.tier); }
    else st[k] = v;
    this.applySettings();
    this.showSettings(true);
  }

  // ---------- screens ----------
  setScreen(html) {
    const s = this.layers.screen;
    s.innerHTML = '';
    if (html) s.appendChild(typeof html === 'string' ? $(html) : html);
  }
  clearHud() { this.layers.hud.innerHTML = ''; }

  showTitle() {
    this.state = 'title';
    this.clearHud();
    this.audio.setIntensity(0);
    const f = SV.frontier(this.save);
    this.renderer.setAct(stageMeta(f).act);
    const stars = SV.totalStars(this.save);
    const started = Object.keys(this.save.stars).length > 0;
    this.setScreen(`
      <div class="screen title">
        <div class="logo"><h1>A Hundred<br>Skies</h1><div class="sub">${esc(STORY.SUBTITLE)}</div></div>
        <div class="stack">
          <button class="btn primary" data-a="play">${started ? `Continue · Sky ${f}` : 'Fly'}</button>
          <button class="btn" data-a="map">Skies</button>
          <div style="display:flex;gap:12px"><button class="btn" style="flex:1" data-a="settings">Settings</button><button class="btn" style="flex:1" data-a="credits">Credits</button></div>
          <div class="meta">${stars} / 300 stars · one thumb · sound optional</div>
        </div>
      </div>`);
  }

  showMap(act) {
    this.state = 'map';
    this.prev = 'title';
    this.clearHud();
    const f = SV.frontier(this.save);
    const a = act ?? stageMeta(f).act;
    this.renderer.setAct(a);
    const tabs = ACTS.map((A, i) => `<button class="btn ${i === a ? 'sel' : ''} ${i * 10 + 1 > f ? 'locked' : ''}" data-a="map" data-v="${i}" aria-label="Act ${i + 1}">${i + 1}</button>`).join('');
    let cells = '';
    for (let i = 1; i <= 10; i++) {
      const id = a * 10 + i, m = stageMeta(id), s = this.save.stars[id] || 0, open = id <= f || s > 0;
      const mini = [0, 1, 2].map((k) => `<i class="${k < s ? 'on' : ''}"></i>`).join('');
      cells += `<button class="btn sky ${m.type} ${open ? '' : 'locked'} ${id === f ? 'next' : ''}" ${open ? `data-a="sky" data-v="${id}"` : 'disabled'}>
        <span>${id}. ${esc(skyTitle(id))}</span><small>${m.type === 'boss' ? 'boss' : m.type === 'mid' ? 'mid-boss' : ''}</small><span class="mini">${mini}</span></button>`;
    }
    this.setScreen(`
      <div class="screen map">
        <h2>Act ${a + 1} · ${esc(ACTS[a].name)}</h2>
        <div class="acts">${tabs}</div>
        <div class="grid">${cells}</div>
        <button class="btn" data-a="title">Back</button>
      </div>`);
  }

  showSettings(keepPrev) {
    if (!keepPrev) this.prev = this.state === 'paused' ? 'paused' : this.state === 'map' ? 'map' : 'title';
    this.state = 'settings';
    const st = this.st;
    const seg = (k, opts) => `<div class="seg">${opts.map(([v, l]) => `<button class="${String(st[k]) === String(v) || (typeof st[k] === 'boolean' && (st[k] ? '1' : '0') === v) ? 'on' : ''}" data-a="set" data-k="${k}" data-v="${v}">${l}</button>`).join('')}</div>`;
    const row = (lab, sub, ctl) => `<div class="setrow"><div class="lab">${lab}${sub ? `<small>${sub}</small>` : ''}</div>${ctl}</div>`;
    this.setScreen(`
      <div class="screen settings">
        <h2>Settings</h2>
        <div class="setlist">
        ${row('Sound', 'Nothing in the game needs it', seg('sound', [['1', 'On'], ['0', 'Off']]))}
        ${row('Music', '', seg('music', [['1', 'On'], ['0', 'Off']]))}
        ${row('Effects', '', seg('sfx', [['1', 'On'], ['0', 'Off']]))}
        ${row('Kind Wind', 'Assist: steers you off bullets, fewer bullets, +2 plates', seg('assist', [['off', 'Off'], ['kind', 'On']]))}
        ${row('Drag speed', 'How far the Kettle moves for your thumb', seg('dragSpeed', [['1', '1×'], ['1.25', '1¼×'], ['1.5', '1½×']]))}
        ${row('Hand', 'Puts Pause under your thumb', seg('hand', [['left', 'Left'], ['right', 'Right']]))}
        ${row('Captions', '', seg('captions', [['s', 'S'], ['m', 'M'], ['l', 'L']]))}
        ${row('Reduced motion', 'No shake or flashes', seg('reducedMotion', [['0', 'Off'], ['1', 'On']]))}
        ${row('Graphics', `Now: ${this.tier}`, seg('graphics', [['auto', 'Auto'], ['low', 'Low'], ['medium', 'Med'], ['high', 'High']]))}
        </div>
        <button class="btn primary" data-a="back">Done</button>
      </div>`);
  }

  showCredits() {
    this.state = 'credits';
    this.clearHud();
    this.setScreen(`
      <div class="screen credits">
        <h2>${esc(STORY.CREDITS[0])}</h2>
        ${STORY.CREDITS.slice(1).map((l) => `<div>${esc(l)}</div>`).join('')}
        <button class="btn" style="margin-top:20px;min-width:200px" data-a="title">Back</button>
      </div>`);
  }

  // ---------- a sky ----------
  startSky(id, opts = {}) {
    this.skyId = id;
    this.boost = !!opts.boost;
    const m = stageMeta(id);
    this.renderer.setAct(m.act);
    this.audio.setAct(m.act);
    this.renderer.clearEffects();
    this.sim = null;
    this.input.reset();
    this.capQ = []; this.capT = 0; this.layers.captions.innerHTML = '';
    if (m.slot === 1 && !this.save.seenNotes[m.act + 1] && !this.params.get('sky')) {
      this.state = 'note';
      this.clearHud();
      this.audio.sfx('note');
      this.setScreen(`
        <div class="screen center dim" data-a="note">
          <div class="note-wrap">${PIGEON}
            <div class="paper-note">${esc(STORY.NOTES[m.act + 1])}</div></div>
          <div style="margin-top:28px;width:100%;max-width:340px"><button class="btn primary" style="width:100%" data-a="note">Cast off</button></div>
        </div>`);
      return;
    }
    this.beginSky();
  }

  beginSky() {
    const id = this.skyId, m = stageMeta(id);
    if (m.slot === 1) { this.save.seenNotes[m.act + 1] = true; SV.save(this.save); }
    const kit = SV.kitFor(this.save, id);
    this.sim = createSim({ stageId: id, seed: (Date.now() % 100000) + 1, assist: this.st.assist, kit, boost: this.boost });
    this.state = 'play';
    this.acc = 0;
    this.audio.setIntensity(m.type === 'stage' ? 0.55 : 0.8);
    this.buildHud();
    this.setScreen(`<div class="screen center fadecard" style="pointer-events:none"><div class="card skycard"><div class="num">Sky ${id} of 100</div><div class="name">${esc(skyTitle(id))}</div><div class="act">Act ${m.act + 1} · ${esc(ACTS[m.act].name)}</div></div></div>`);
    setTimeout(() => { if (this.state === 'play' && this.layers.screen.querySelector('.fadecard')) this.setScreen(''); }, 2000);
    if (id === 1 && !this.save.stars[1]) for (const l of STORY.PROLOGUE) this.caption(l.text, l.who);
    else if (m.slot === 1 && STORY.NOTES[m.act + 1]) this.caption(`Pim's pigeon: "${STORY.NOTES[m.act + 1].split(' — ')[0]}"`, 'pim');
    if (this.boost) this.caption(STORY.TIPS.boost, 'tip');
    if (m.slot === 1 && m.act > 0 && !this.save.stars[id]) this.caption(STORY.TIPS.fresh, 'tip');
    if (id === 2 && !this.save.stars[2]) this.caption(STORY.TIPS.learnSteam, 'tip');
    if (id === 3 && !this.save.stars[3]) this.caption(STORY.TIPS.learnCogs, 'tip');
  }

  buildHud() {
    const left = this.st.hand === 'left';
    this.layers.hud.innerHTML = '';
    this.hud = $(`
      <div class="hud ${left ? 'left-hand' : ''}">
        <div class="info">
          <div class="row"><span class="chip"><span class="lbl">Sky</span>${this.skyId}</span><span class="chip plates" aria-label="hull plates"></span><span class="chip"><span class="lbl">Lv</span><b class="lv">1</b><span class="xpbar"><i></i></span></span></div>
          <div class="row"><span class="chip fitrow" style="display:none"><span class="fit"></span></span></div>
          <div class="bosswrap" style="display:none"><div class="bossname"></div><div class="bossbar"><i></i></div></div>
        </div>
        <button class="pausebtn" data-a="pause" aria-label="Pause"></button>
      </div>`);
    this.layers.hud.appendChild(this.hud);
    this.hudEls = {
      plates: this.hud.querySelector('.plates'), lv: this.hud.querySelector('.lv'), xp: this.hud.querySelector('.xpbar i'),
      fitRow: this.hud.querySelector('.fitrow'), fit: this.hud.querySelector('.fit'),
      bossWrap: this.hud.querySelector('.bosswrap'), bossName: this.hud.querySelector('.bossname'), bossBar: this.hud.querySelector('.bossbar i'),
    };
    this.lastHearts = -1; this.lastFit = '';
  }

  updateHud() {
    const s = this.sim, h = this.hudEls;
    if (!s || !h) return;
    const k = s.ship;
    if (k.hearts * 100 + k.maxHearts !== this.lastHearts) {
      this.lastHearts = k.hearts * 100 + k.maxHearts;
      h.plates.innerHTML = Array.from({ length: k.maxHearts }, (_, i) => `<span class="plate ${i < k.hearts ? '' : 'gone'}"></span>`).join('');
    }
    h.lv.textContent = s.level + 1;
    h.xp.style.transform = `scaleX(${Math.min(1, s.xp / xpNeed(s.level))})`;
    const fitKey = JSON.stringify(s.build);
    if (fitKey !== this.lastFit) {
      this.lastFit = fitKey;
      const owned = UPGRADES.filter((u) => s.build[u.id]);
      h.fitRow.style.display = owned.length ? '' : 'none';
      h.fit.innerHTML = owned.map((u) => `<i title="${esc(u.name)}">${icon(u.icon)}<b>${s.build[u.id]}</b></i>`).join('');
    }
    const b = s.boss;
    if (b && b.alive) {
      h.bossWrap.style.display = '';
      h.bossName.textContent = KINDS[b.kind].title;
      h.bossBar.style.transform = `scaleX(${Math.max(0, b.hp / b.maxHp)})`;
    } else h.bossWrap.style.display = 'none';
  }

  // ---------- fittings: a level-up pauses the sky for three cards ----------
  showOffer() {
    const s = this.sim;
    if (!s || !s.offer || this.state === 'offer') return;
    this.state = 'offer';
    this.input.reset();
    this.audio.sfx('levelup');
    this.updateHud();
    const free = s.free > 0;
    const cards = s.offer.map((id, i) => {
      const u = UPGRADE_BY_ID[id], cur = s.build[id] || 0;
      const dots = Array.from({ length: u.max }, (_, k) => `<i class="${k < cur ? 'on' : k === cur ? 'nx' : ''}"></i>`).join('');
      return `<button class="fitcard ${u.offense ? 'off' : ''}" data-a="fit" data-v="${i}"><span class="ic">${icon(u.icon)}</span><span class="tx"><b>${esc(u.name)}</b><span>${esc(u.blurb)}</span></span><span class="lv">${dots}</span></button>`;
    }).join('');
    this.setScreen(`
      <div class="screen offer">
        <h2>${free ? 'Pim packed a spare part' : 'Wren bolts on a fitting'}</h2>
        <div class="lvl">${free ? `${s.free} TO FIT BEFORE CASTING OFF` : `LEVEL ${s.level + 1}`}</div>
        ${cards}
        <button class="btn surprise" data-a="surprise">Surprise me</button>
      </div>`);
    this.offerAt = performance.now();
  }
  pickFitting(i) {
    if (this.state !== 'offer' || !this.sim || performance.now() - this.offerAt < 350) return;   // a stray tap from the drag cannot pick
    const id = choose(this.sim, i);
    this.audio.sfx('pick');
    this.handleEvents(this.sim.events.splice(0));
    this.state = 'play';
    this.acc = 0;
    this.input.reset();
    if (this.sim.offer) { this.showOffer(); return; }
    this.setScreen('');
    this.updateHud();
    void id;
  }

  handleEvents(evs) {
    const au = this.audio, r = this.renderer;
    for (const ev of evs) {
      r.onEvent(ev);
      switch (ev.type) {
        case 'fire': au.sfx('fire'); break;
        case 'burst': au.sfx('burst'); break;
        case 'cog': au.sfx('cog'); break;
        case 'hit': au.sfx('hit'); if (!this.st.reducedMotion && navigator.vibrate) try { navigator.vibrate(25); } catch { /* */ } break;
        case 'kill': if (!ev.boss) au.sfx('kill'); break;
        case 'phase': { au.sfx('phase'); const L = STORY.BOSS_LINES[ev.kind]; if (L && L.phase[ev.phase - 1]) this.caption(L.phase[ev.phase - 1], 'boss'); break; }
        case 'bossdown': au.sfx('bossdown'); { const b = this.sim.stage.boss; const L = STORY.BOSS_LINES[b]; if (L) this.caption(L.down, 'boss'); } break;
        case 'say': this.say(ev.key); break;
        case 'won': au.sfx('won'); this.endSky(true); break;
        case 'lost': au.sfx('lost'); this.endSky(false); break;
        default:
      }
    }
  }

  say(key) {
    if (key.startsWith('boss.')) { const L = STORY.BOSS_LINES[key.slice(5)]; if (L) this.caption(L.intro, 'boss'); }
    else if (STORY.TIPS[key]) this.caption(STORY.TIPS[key], 'tip');
  }

  endSky(won) {
    const sim = this.sim, id = this.skyId;
    this.state = 'ending-sky';
    this.audio.setIntensity(0.2);
    const fails = this.save.fails;
    if (won) {
      const stars = starsFor(sim);
      if (id <= 100) {
        this.save.stars[id] = Math.max(this.save.stars[id] || 0, stars);
        this.save.best[id] = Math.max(this.save.best[id] || 0, sim.score);
        fails[id] = 0;
        SV.storeKit(this.save, id, kitOf(sim));
      }
      SV.save(this.save);
      if (id === ENDING_ID) { setTimeout(() => this.endingTied(), 600); return; }
      if (id === 100) { setTimeout(() => this.startEnding(), 2600); return; }
      setTimeout(() => this.showResult(true, stars), 1300);
    } else {
      fails[id] = (fails[id] || 0) + 1;
      SV.save(this.save);
      setTimeout(() => this.showResult(false), 1000);
    }
  }

  showResult(won, stars = 0) {
    const sim = this.sim, id = this.skyId;
    this.state = 'result';
    if (won) {
      const st = [0, 1, 2].map((i) => `<div class="star ${i < stars ? 'on' : ''}"></div>`).join('');
      const actNote = stageMeta(id).type === 'boss' && id < 100 ? `<div class="tipbox">${esc(STORY.TIPS.actEnd)}</div>` : '';
      this.setScreen(`
        <div class="screen bottom dim">
          <div class="card result">
            <h2>${esc(skyTitle(id))}</h2>
            <div class="stars">${st}</div>
            <div class="why"><span>Cleared</span><span>★</span></div>
            <div class="why"><span>Lost at most one plate (${sim.hits} lost)</span><span>${sim.hits <= 1 ? '★' : '—'}</span></div>
            <div class="why"><span>Shot down ${Math.round(shotShare(sim) * 100)}% of the fleet (${Math.round(STAR_SHARE * 100)}% needed)</span><span>${shotShare(sim) >= STAR_SHARE ? '★' : '—'}</span></div>
            ${actNote}
          </div>
          <div style="display:flex;gap:12px"><button class="btn small" style="flex:1" data-a="retry">Again</button><button class="btn small" style="flex:1" data-a="map">Skies</button></div>
          <button class="btn primary" data-a="next">${id < 100 ? `Next · Sky ${id + 1}` : 'Onward'}</button>
        </div>`);
    } else {
      const fails = this.save.fails[id] || 0;
      const tip = this.tipFor(sim);
      let help = '';
      if (fails >= 2 && this.st.assist === 'off') help += `<button class="btn gold" data-a="assist">Turn on Kind Wind and retry</button>`;
      if (fails >= 4 && !this.boost) help += `<button class="btn gold" data-a="boost">Take Pim's spare parts (this sky only)</button>`;
      this.setScreen(`
        <div class="screen bottom dim">
          <div class="card result">
            <h2>Holed! Almost.</h2>
            <div class="tipbox">${esc(tip)}</div>
          </div>
          ${help}
          <div style="display:flex;gap:12px"><button class="btn small" style="flex:1" data-a="map">Skies</button><button class="btn small" style="flex:1" data-a="title">Title</button></div>
          <button class="btn primary" data-a="retry">Try again</button>
        </div>`);
    }
  }

  tipFor(sim) {
    const top = Object.entries(sim.hurtBy).sort((a, b) => b[1] - a[1])[0];
    if (!top) return STORY.TIPS.general;
    const k = top[0];
    if (k.startsWith('beam:string')) return STORY.TIPS.string;
    if (k.startsWith('beam')) return STORY.TIPS.beam;
    if (k.startsWith('body')) return STORY.TIPS.body;
    if (sim.stage.type !== 'stage' && (this.save.fails[this.skyId] || 0) % 2 === 0) return STORY.TIPS.boss;
    if (sim.bursts === 0) return STORY.TIPS.steam;
    return sim.picks < 2 && stageMeta(this.skyId).slot > 3 ? STORY.TIPS.cogs : STORY.TIPS.bullet;
  }

  pause() {
    if (this.state !== 'play') return;
    this.state = 'paused';
    this.input.reset();
    this.showPause();
  }
  showPause() {
    this.state = 'paused';
    this.setScreen(`
      <div class="screen bottom dim">
        <div class="card skycard"><div class="num">Paused · Sky ${this.skyId}</div><div class="name">${esc(skyTitle(this.skyId))}</div></div>
        <div style="display:flex;gap:12px"><button class="btn small" style="flex:1" data-a="settings">Settings</button><button class="btn small" style="flex:1" data-a="map">Skies</button></div>
        <button class="btn" data-a="restart">Restart sky</button>
        <button class="btn primary" data-a="resume">Resume</button>
      </div>`);
  }
  resume() {
    this.setScreen('');
    if (this.sim) this.sim.ship.inv = Math.max(this.sim.ship.inv, 1.2);   // a breath after a pause
    this.input.reset();
    this.acc = 0;
    this.state = 'play';
    if (this.hudEls) this.buildHud();
  }

  // ---------- the ending ----------
  startEnding() {
    this.skyId = ENDING_ID;
    this.renderer.setAct(9, true);
    this.audio.setAct(0);
    this.audio.setIntensity(0.1);
    this.renderer.clearEffects();
    this.input.reset();
    this.capQ = []; this.capT = 0; this.layers.captions.innerHTML = '';
    const stage = { id: ENDING_ID, act: 9, slot: 10, type: 'ending', pressure: 1, waves: [{ group: [{ kind: 'mooring' }] }] };
    this.sim = createSim({ stage, seed: 1 });
    this.sim.ship.inv = 1e9;
    this.state = 'play';
    this.buildHud();
    this.setScreen('');
    for (const l of STORY.ENDING) this.caption(l.text, l.who);
  }
  endingTied() {
    for (const l of STORY.ENDING_TIED) this.caption(l.text, l.who);
    this.save.ended = true; SV.save(this.save);
    this.state = 'ending-tied';
    const total = STORY.ENDING_TIED.reduce((a, l) => a + this.capDur(l.text), 0);
    setTimeout(() => { this.sim = null; this.showCredits(); }, total * 1000 + 600);
  }

  // ---------- test hooks (the e2e suite reads these; it steers only with real touches) ----------
  testState() {
    const s = this.sim, info = this.renderer.gl.info.render;
    let gpu = '';
    try { const gl = this.renderer.gl.getContext(); const ext = gl.getExtension('WEBGL_debug_renderer_info'); gpu = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER); } catch { /* */ }
    return {
      state: this.state, sky: this.skyId, frames: this.frames, tier: this.tier, calls: info.calls, tris: info.triangles, gpu,
      t: s ? s.t : 0, x: s ? s.ship.x : 0, y: s ? s.ship.y : 0, hearts: s ? s.ship.hearts : 0, maxHearts: s ? s.ship.maxHearts : 0,
      bullets: s ? s.bullets.n : 0, kills: s ? s.kills : 0, level: s ? s.level : 0, build: s ? { ...s.build } : null, offer: s && s.offer ? [...s.offer] : null,
      bursts: s ? s.bursts : 0, won: s ? s.won : false, assist: s ? s.assist.id : null,
      inp: this.input.active ? { fx: this.input.fx, fy: this.input.fy, kx: this.input.kx, ky: this.input.ky, s: this.renderer.unitsPerPx * this.input.speed } : null,
      caption: this.layers.captions.textContent,
    };
  }
  // where the skilled bot would like the Kettle to be (null = stay)
  botWant() {
    if (!this.sim || this.state !== 'play') return null;
    if (!this.tbot || this.tbotSim !== this.sim) { this.tbot = makeBot('skilled', 7); this.tbotSim = this.sim; }
    const w = this.tbot(this.sim);
    return w ? { x: w.x, y: w.y } : null;
  }
  // the card the skilled bot would take (the e2e suite taps it)
  botPick() { return this.sim && this.sim.offer ? bestPick(this.sim) : -1; }
  // run the sim ahead with the bot (no rendering), for screenshots deep into a sky
  skip(seconds, god = true) {
    if (!this.sim) return;
    if (this.state === 'offer') { while (this.sim.offer) choose(this.sim, bestPick(this.sim)); this.sim.events.length = 0; this.setScreen(''); this.state = 'play'; }
    if (god) this.sim.ship.inv = 1e9;
    const bot = makeBot('skilled', 3);
    const end = this.sim.t + seconds;
    while (this.sim.t < end && this.state === 'play') {
      if (this.sim.offer) { choose(this.sim, bestPick(this.sim)); this.sim.events.length = 0; continue; }
      step(this.sim, bot(this.sim)); this.handleEvents(this.sim.events);
    }
    if (god && this.sim) this.sim.ship.inv = 0.5;
  }
  force(won) {
    const s = this.sim;
    if (!s || this.state !== 'play') return;
    if (won) { s.offer = null; for (const e of s.enemies) e.alive = false; s.enemies.length = 0; s.spawnQ.length = 0; s.waveIdx = s.stage.waves.length; s.boss = null; }
    else { s.ship.inv = 0; s.ship.hearts = 1; s.done = true; s.lost = true; s.hurtBy['bullet:0'] = 1; this.handleEvents([{ type: 'lost' }]); }
  }

  // ---------- captions (one at a time, at the top, never under the thumb) ----------
  capDur(text) { return 2.4 + text.length / 28; }
  caption(text, who = 'note') { this.capQ.push({ text, who }); }
  tickCaptions(dt) {
    this.capT -= dt;
    if (this.capT > 0) return;
    const el = this.layers.captions;
    if (!this.capQ.length) { if (el.firstChild) el.innerHTML = ''; return; }
    const c = this.capQ.shift();
    this.capT = this.capDur(c.text);
    el.innerHTML = '';
    el.appendChild($(`<div class="captions"><div class="caption ${c.who === 'tip' ? 'ctip' : c.who === 'pim' ? 'cpim' : ''}">${esc(c.text)}</div></div>`));
  }
}
