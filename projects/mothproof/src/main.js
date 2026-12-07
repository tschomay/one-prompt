import { GameScene } from './render/scene.js';
import { LEVELS, CHAPTERS, levelById } from './content/levels.js';
import { NIGHTS, CAST, ENDING, CREDITS, TITLE } from './content/story.js';
import { DEFENDERS, TOOL_ORDER, MAX_LVL, upgradeCost, valueOf, ENEMIES } from './content/units.js';
import { createState, canPlace, place, sell, upgrade, startNight, tick, snapshot, stars, defenderAt, DT } from './logic/sim.js';
import { planWave, applyLayout, diffLayout } from './logic/planner.js';
import { audio } from './audio/audio.js';
import { load, save, reset, reducedPref } from './save.js';
import { PORTRAITS, ICONS } from './ui/portraits.js';

const q = new URLSearchParams(location.search);
const $ = (s, r = document) => r.querySelector(s);
const h = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstChild; };
const store = load();
if (!localStorage.getItem('mothproof.v1') && reducedPref()) store.settings.reduced = true;
const persist = () => save(store);

class App {
  constructor() {
    this.ui = $('#ui'); this.canvas = $('#gl');
    this.mode = 'title'; this.speed = store.settings.speed || 2; this.armed = null; this.sel = null; this.undoStack = []; this.paused = false; this.hintTier = 0; this.dialog = null; this.finaleOn = false;
    this.settings = store.settings;
    const quality = q.get('q') || (this.settings.quality === 'auto' ? 'high' : this.settings.quality);
    this.scene = new GameScene(this.canvas, { dpr: q.get('dpr') ? +q.get('dpr') : undefined, quality, reducedMotion: this.settings.reduced });
    this.frames = 0; this.frameT = 0; this.last = performance.now(); this.acc = 0; this.t0 = performance.now();
    this.build(); this.applySettings();
    addEventListener('resize', () => { this.scene.resize(); this.layout(); });
    this.canvas.addEventListener('pointerdown', (e) => { this.pd = { x: e.clientX, y: e.clientY, t: performance.now() }; audio.ensure(); });
    this.canvas.addEventListener('pointerup', (e) => { if (!this.pd) return; const d = Math.hypot(e.clientX - this.pd.x, e.clientY - this.pd.y); if (d < 14 && performance.now() - this.pd.t < 700) this.onTap(e.clientX, e.clientY); this.pd = null; });
    document.addEventListener('pointerdown', () => audio.ensure(), { once: false });
    document.addEventListener('visibilitychange', () => { if (document.hidden) { audio.ctx?.suspend(); } else audio.ctx?.resume(); });
    this.showTitle();
    requestAnimationFrame((n) => this.loop(n));
    document.fonts?.ready; window.__game = this;
    // first playable frame marker for the perf budget test
    requestAnimationFrame(() => requestAnimationFrame(() => { window.__firstFrame = performance.now(); }));
  }

  // ---------- DOM ----------
  build() {
    const ui = this.ui;
    ui.append(h('<div class="vignette"></div>'), (this.flash = h('<div class="flash"></div>')));
    this.hud = h(`<div id="hud" class="hidden"><button class="iconbtn" id="menuBtn" aria-label="Menu">${ICONS.menu}</button><div class="hudmid"><small id="hNight"></small><b id="hName"></b><div class="pips" id="hPips"></div></div><div class="stats"><div class="chip" id="cThread" title="Thread">${ICONS.thread}<span>0</span></div><div class="chip" id="cHoles" title="Quilt health">${ICONS.quilt}<span>0</span></div></div></div>`);
    this.tray = h('<div id="tray" class="hidden"><div class="tools" id="tools"></div><div class="acts" id="acts"></div></div>');
    this.info = h('<div id="info" class="hidden"></div>');
    this.toastEl = h('<div id="toast"></div>');
    ui.append(this.hud, this.tray, this.info, this.toastEl);
    $('#menuBtn').onclick = () => { this.tapSfx(); this.pauseMenu(); };
  }
  layout() {
    const title = this.mode === 'title' || this.mode === 'map';
    const top = title ? 235 : this.hud.classList.contains('hidden') ? 0 : this.hud.offsetHeight + 2;
    const bottom = title ? 270 : this.tray.classList.contains('hidden') ? 0 : this.tray.offsetHeight + 66;
    this.scene.setInsets(top, bottom);
  }
  tapSfx() { audio.ensure(); audio.play('tap'); }
  applySettings() {
    const s = this.settings;
    document.body.classList.toggle('left', s.left); document.body.classList.toggle('reduced', s.reduced);
    document.body.classList.remove('cap-s', 'cap-m', 'cap-l'); document.body.classList.add('cap-' + s.captions);
    audio.setEnabled(s.sound); audio.setVolumes(s.music, s.sfx);
    this.scene.reduced = s.reduced;
    if (s.quality !== 'auto' && s.quality !== this.scene.quality) this.scene.applyQuality(s.quality);
  }
  clearScreens() { this.ui.querySelectorAll('.screen,.modal,#offer').forEach((e) => e.remove()); }
  setGameChrome(on) { this.hud.classList.toggle('hidden', !on); this.tray.classList.toggle('hidden', !on); if (!on) { this.info.classList.add('hidden'); this.toastEl.innerHTML = ''; } requestAnimationFrame(() => this.layout()); }

  // ---------- title ----------
  showTitle() {
    this.clearScreens(); this.setGameChrome(false); this.mode = 'title'; this.closeDialog(true);
    this.loadDemo();
    const cont = store.progress.cleared[1] ? 'Continue' : 'Play';
    const el = h(`<div class="screen" id="title"><div class="logo"><h1>${[...TITLE.name].map((c) => `<span>${c}</span>`).join('')}</h1><div class="stitch"></div><p>${TITLE.tagline}</p></div>
      <div class="menu"><button class="btn" id="bPlay">${cont}</button><div class="row"><button class="btn teal" id="bMap">The Quilt</button><button class="btn plum" id="bSet">Settings</button></div><button class="btn ghost" id="bCred">Credits</button></div></div>`);
    this.ui.append(el);
    $('#bPlay').onclick = () => { this.tapSfx(); const last = Math.min(12, store.progress.last || 1); this.startNight(levelById(store.progress.cleared[last - 1] || last === 1 ? last : 1)); };
    $('#bMap').onclick = () => { this.tapSfx(); this.showMap(); };
    $('#bSet').onclick = () => { this.tapSfx(); this.settingsModal(); };
    $('#bCred').onclick = () => { this.tapSfx(); this.credits(); };
    audio.setMode('title', 0, 0);
    this.layout();
  }
  loadDemo() {
    const lv = LEVELS[0]; this.level = lv; this.s = createState(lv); this.s.thread = 40;
    [['pin', 1, 3], ['pin', 4, 3], ['pin', 2, 5], ['pin', 3, 4]].forEach(([t, c, r]) => place(this.s, lv, t, c, r));
    this.s.events.length = 0;
    this.scene.mode = 'title'; this.scene.loadLevel(lv, this.s); this.scene.selRing.visible = false;
    this.demoT = 3; this.scene.setNight(false);
  }

  // ---------- map ----------
  showMap() {
    this.clearScreens(); this.setGameChrome(false); this.mode = 'map'; this.closeDialog(true);
    const cl = store.progress.cleared; const total = Object.values(cl).reduce((a, b) => a + b, 0);
    const el = h('<div class="screen" id="map"><h2>The Good Quilt</h2><p class="sub"></p></div>'); $('.sub', el).textContent = `${Object.keys(cl).length} of ${LEVELS.length} nights cleared · ${total} stars`;
    for (const ch of CHAPTERS) {
      const nights = LEVELS.filter((l) => l.chapter === ch.id);
      const sec = h(`<div class="chap"><h3><span>${ch.name}</span><span>${ch.sub}</span></h3><div class="patches"></div></div>`);
      nights.forEach((lv) => {
        const unlocked = lv.id === 1 || cl[lv.id - 1]; const done = cl[lv.id]; const next = unlocked && !done;
        const p = h(`<button class="patch ${unlocked ? '' : 'locked'} ${next ? 'next' : ''}" data-n="${lv.id}" style="background:${ch.palette[(lv.id) % 3]}" aria-label="Night ${lv.id}: ${lv.name}"><span class="n">${lv.id}</span><span class="t">${lv.name}</span><span class="stars">${[1, 2, 3].map((i) => `<span style="color:${i <= (done || 0) ? '#ffe27a' : 'rgba(255,255,255,.3)'}">${ICONS.star}</span>`).join('')}</span></button>`);
        p.onclick = () => { if (!unlocked) { audio.play('no'); return; } this.tapSfx(); this.startNight(lv); };
        $('.patches', sec).append(p);
      });
      el.append(sec);
    }
    el.append(h('<div class="mapfoot"><button class="btn plum" id="mBack">Back</button></div>'));
    this.ui.append(el); $('#mBack').onclick = () => { this.tapSfx(); this.showTitle(); };
    audio.setMode('map', Math.min(4, (store.progress.last ? levelById(Math.min(12, store.progress.last)).chapter : 1) - 1), 0);
  }

  // ---------- starting a night ----------
  startNight(level) {
    audio.ensure(); this.clearScreens(); this.closeDialog(true);
    this.level = level; this.s = createState(level); this.mode = 'game'; this.armed = null; this.sel = null; this.undoStack = []; this.hintTier = 0; this.finaleOn = false; this.waveSnap = null; this.result = false;
    this.scene.mode = 'game'; this.scene.focus = null; this.scene.loadLevel(level, this.s);
    store.progress.last = level.id; persist();
    this.setGameChrome(true); this.renderHud(); this.renderTray(); this.hideInfo();
    audio.setMode('plan', level.chapter - 1, 0);
    const story = NIGHTS[level.id];
    const begin = () => { this.coach(); };
    if (!store.progress.seen[level.id]) { this.say(story.intro, () => { store.progress.seen[level.id] = 1; persist(); begin(); }); } else begin();
  }
  restartNight() { this.startNight(this.level); }

  // ---------- HUD / tray ----------
  renderHud() {
    const s = this.s, lv = this.level;
    $('#hNight').textContent = `${CHAPTERS[lv.chapter - 1].name} · Night ${lv.id}`; $('#hName').textContent = lv.name;
    $('#hPips').innerHTML = lv.waves.map((_, i) => `<i class="${i < s.wave ? 'on' : i === s.wave ? 'cur' : ''}"></i>`).join('');
    const th = $('#cThread span'), ho = $('#cHoles span');
    if (th.textContent !== String(s.thread)) { th.textContent = s.thread; $('#cThread').classList.remove('bump'); void $('#cThread').offsetWidth; $('#cThread').classList.add('bump'); }
    ho.textContent = `${s.holes}`; $('#cHoles').classList.toggle('warn', s.holes <= s.maxHoles * 0.3);
    $('#cHoles').title = `Quilt health: ${s.holes} of ${s.maxHoles}`;
  }
  renderTray() {
    const s = this.s, lv = this.level, tools = $('#tools'), acts = $('#acts');
    tools.innerHTML = ''; acts.innerHTML = '';
    if (s.phase === 'plan') {
      TOOL_ORDER.filter((t) => lv.tools.includes(t)).forEach((t) => {
        const d = DEFENDERS[t], poor = s.thread < d.cost, isNew = !store.progress.tools?.[t];
        const b = h(`<button class="tool ${this.armed === t ? 'armed' : ''} ${poor ? 'poor' : ''}" data-tool="${t}" aria-label="${d.name}, ${d.cost} thread">${ICONS[t]}<b>${d.cost}</b></button>`);
        b.onclick = () => this.armTool(t); tools.append(b);
      });
      const undo = h(`<button class="iconbtn" id="bUndo" aria-label="Undo">${ICONS.undo}</button>`); undo.onclick = () => this.undo();
      const hint = h(`<button class="iconbtn ${this.hintTier ? 'on' : ''}" id="bHint" aria-label="Hint">${ICONS.hint}</button>`); hint.onclick = () => this.hint();
      const go = h(`<button class="btn go" id="bGo">${ICONS.night}<span>Night falls</span></button>`); go.onclick = () => this.fall();
      acts.append(undo, hint, go);
    } else if (s.phase === 'night') {
      tools.innerHTML = '<div class="bubble" style="flex:1;justify-content:center;box-shadow:none;background:rgba(246,236,210,.2);color:#f6ecd2;font-size:15px"><span id="nightStat"></span></div>';
      const sp = h('<div class="speeds"></div>');
      [1, 2, 4, 8].forEach((v) => { const b = h(`<button class="btn ${this.speed === v ? 'sel' : ''}" data-speed="${v}">${v}×</button>`); b.onclick = () => { this.speed = v; this.settings.speed = v; persist(); this.renderTray(); }; sp.append(b); });
      acts.append(sp);
    }
    this.updateNightStat();
  }
  updateNightStat() { const el = $('#nightStat'); if (!el) return; const s = this.s; const left = s.enemies.length + s.queue.length; el.textContent = `Night ${s.wave + 1 > this.level.waves.length ? '' : ''}wave ${s.wave + 1}: ${left} moth-folk still out there`; }
  armTool(t) {
    audio.ensure(); audio.play('tap');
    store.progress.tools = store.progress.tools || {}; store.progress.tools[t] = 1;
    this.armed = this.armed === t ? null : t; this.sel = null; this.scene.select(null); this.scene.clearGhosts();
    this.renderTray(); this.coach();
    if (this.armed) this.showInfoTool(t); else this.hideInfo();
  }
  showInfoTool(t) {
    const d = DEFENDERS[t];
    this.info.innerHTML = `<div class="nm">${d.name} · ${d.cost} thread<small>${d.blurb} Tap a patch to build.</small></div>`; this.placeInfo();
  }
  placeInfo() { this.info.style.bottom = (this.tray.offsetHeight + 4) + 'px'; this.info.classList.remove('hidden'); }
  hideInfo() { this.info.classList.add('hidden'); }
  showInfoDef(d) {
    const s = this.s, def = DEFENDERS[d.type]; const plan = s.phase === 'plan';
    const up = d.type !== 'button' && d.lvl < MAX_LVL ? upgradeCost(d.type, d.lvl) : null;
    const seam = Math.min(3, [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([a, b]) => defenderAt(s, d.c + a, d.r + b)).length);
    this.info.innerHTML = `<div class="nm">${def.name}${d.type === 'button' ? '' : ' · level ' + d.lvl}<small>${def.blurb}${seam ? ` Seams: +${seam * 15}% power.` : ''}${d.off > 0 ? ' (Dusted. Switched off for a moment.)' : ''}</small></div>` +
      (plan ? `${up ? `<button class="btn teal" id="iUp" ${s.thread < up ? 'disabled' : ''}>Upgrade ${up}</button>` : ''}<button class="btn mustard" id="iSell">Sell +${valueOf(d)}</button>` : '') + `<button class="btn ghost" id="iX" style="color:#2a2230;background:rgba(42,34,48,.12)">✕</button>`;
    this.placeInfo();
    const bind = (id, fn) => { const e = $(id, this.info); if (e) e.onclick = fn; };
    bind('#iUp', () => this.doAction('upgrade', d)); bind('#iSell', () => this.doAction('sell', d)); bind('#iX', () => { this.sel = null; this.scene.select(null); this.hideInfo(); });
  }

  // ---------- plan actions ----------
  pushUndo() { this.undoStack.push(snapshot(this.s)); if (this.undoStack.length > 40) this.undoStack.shift(); }
  restore(snap) { this.s = structuredClone(snap); this.scene.clearEnemies(); this.scene.syncAll(this.s); this.scene.setHoles(this.s.maxHoles - this.s.holes); }
  undo() {
    if (this.s.phase !== 'plan') return; this.tapSfx();
    const snap = this.undoStack.pop(); if (!snap) { this.toast('tuppence', 'Nothing to undo yet.', 1800); return; }
    this.restore(snap); this.sel = null; this.scene.select(null); this.hideInfo(); this.scene.clearGhosts(); this.after();
  }
  doAction(kind, d) {
    this.pushUndo();
    if (kind === 'sell') { sell(this.s, this.level, d.c, d.r); this.sel = null; this.scene.select(null); this.hideInfo(); }
    else if (kind === 'upgrade') { upgrade(this.s, d.c, d.r); const nd = defenderAt(this.s, d.c, d.r); if (nd) this.showInfoDef(nd); }
    this.after();
  }
  after() {
    const ev = this.s.events.splice(0); this.scene.handleEvents(ev, this.s); audio.handleEvents(ev);
    this.scene.syncAll(this.s); this.scene.clearGhosts(); this.ghostPlan = null; this.renderHud(); this.renderTray(); this.coach();
  }
  tryBuild(c, r) {
    const why = canPlace(this.s, this.level, this.armed, c, r);
    if (why) {
      audio.play('no'); this.scene.flashBad(c, r);
      const m = { poor: `That needs ${DEFENDERS[this.armed].cost} thread. You have ${this.s.thread}.`, blocks: 'The grubs need a road! Leave them a way through to the Quilt.', occupied: null, stone: null, special: null };
      if (m[why]) this.toast('tuppence', m[why], 2600);
      if (why === 'poor') { $('#cThread').classList.remove('warn'); void $('#cThread').offsetWidth; $('#cThread').classList.add('bump'); }
      return;
    }
    this.pushUndo(); place(this.s, this.level, this.armed, c, r); this.after();
    if (this.s.thread < DEFENDERS[this.armed].cost) { /* stays armed; tray greys out */ }
  }
  fall() {
    const s = this.s; if (s.phase !== 'plan') return; audio.ensure();
    if (!s.defenders.some((d) => d.type !== 'button') && s.wave === 0) { this.toast('tuppence', 'Build a defender first. Not even I would meet them with just a button.', 2800); audio.play('no'); return; }
    this.waveSnap = snapshot(s); this.armed = null; this.sel = null; this.scene.select(null); this.scene.clearGhosts(); this.hideInfo(); this.hintTier = 0;
    startNight(s, this.level); this.scene.setNight(true); this.scene.clearEnemies();
    audio.setMode('night', this.level.chapter - 1, s.wave / this.level.waves.length);
    const ev = s.events.splice(0); audio.handleEvents(ev);
    this.renderTray(); this.renderHud();
    const line = NIGHTS[this.level.id].waves[s.wave]; if (line) this.toast(line.who, line.text, 4200 + line.text.length * 25);
  }

  // ---------- taps ----------
  onTap(x, y) {
    if (this.dialog || this.mode !== 'game' || this.result || this.paused) return;
    const p = this.scene.pick(x, y); audio.ensure();
    if (p?.sweaters) { if (this.offerReady) this.offerSweaters(); else { this.toast('tuppence', 'Those? Don’t look at those.', 2400); } return; }
    if (!p) { this.sel = null; this.scene.select(null); if (!this.armed) this.hideInfo(); return; }
    const d = defenderAt(this.s, p.c, p.r);
    if (d) { audio.play('select'); this.sel = { c: d.c, r: d.r }; this.armed = null; this.renderTray(); const def = DEFENDERS[d.type]; this.scene.select(d.c, d.r, def.range ? def.range + 0.15 * (d.lvl - 1) : 0); this.showInfoDef(d); return; }
    if (this.s.phase !== 'plan') return;
    if (this.armed) { this.tryBuild(p.c, p.r); return; }
    this.sel = null; this.scene.select(null); this.hideInfo();
  }

  // ---------- coach / toasts ----------
  toast(who, text, ms = 3500, cls = '') {
    const el = h(`<div class="bubble ${cls}"><div class="pt">${PORTRAITS[who] || ''}</div><div><span class="who">${CAST[who]?.name || ''}</span>${text.replace(/</g, '&lt;')}</div></div>`);
    this.toastEl.innerHTML = ''; this.toastEl.append(el); clearTimeout(this.toastT); this.toastT = setTimeout(() => el.remove(), ms);
    if (who !== 'tuppence' || cls) audio.babble(who);
  }
  coach() {
    if (this.level?.id !== 1 || this.s.phase !== 'plan' || this.s.wave > 0) return;
    const none = !this.s.defenders.length;
    if (none && !this.armed) this.toast('tuppence', 'Tap the Pincushion below…', 9000, 'coach');
    else if (none && this.armed) this.toast('tuppence', '…then tap a patch beside the pale road.', 9000, 'coach');
    else if (this.s.defenders.length < 3 && this.s.thread >= 3) this.toast('tuppence', 'Good. Build all three, then press Night falls.', 9000, 'coach');
    else if (this.s.thread < 3) this.toast('tuppence', 'Ready? Press Night falls. Pins that touch are sewn together: stronger!', 9000, 'coach');
  }

  // ---------- hints (3 tiers; tier 3 is the real planner) ----------
  hint() {
    const s = this.s; this.tapSfx(); if (s.phase !== 'plan') { this.toast('tuppence', 'Hints are for planning. Wait for dawn.', 2000); return; }
    const story = NIGHTS[this.level.id]; this.hintTier = Math.min(3, this.hintTier + 1); this.renderTray();
    if (this.hintTier === 1) this.toast('tuppence', story.hints[0], 7000, 'coach');
    else if (this.hintTier === 2) { this.toast('tuppence', story.hints[1] + ' (Tap ? again for a drawn plan.)', 8000, 'coach'); this.computePlan(); if (this.ghostPlan) this.scene.showGhosts(this.ghostPlan.build.map((d) => ({ ...d, type: 'button' })).slice(0, 4)); }
    else {
      this.computePlan();
      const gp = this.ghostPlan; this.scene.clearGhosts();
      if (!gp) return;
      this.scene.showGhosts(gp.build);
      const nb = gp.build.length, ns = gp.sell.length;
      const wins = gp.wins;
      this.info.innerHTML = `<div class="nm">${wins ? 'Here’s a plan that holds' : 'Rough wave: this is my best'}<small>${ns ? `Sell ${ns}, ` : ''}${nb ? `build ${nb}` : 'nothing to change'}. Ghosts show what goes where.${wins ? '' : ' If it still leaks, try Undo or Restart the night.'}</small></div><button class="btn teal" id="iPlan">Sew the plan</button><button class="btn ghost" id="iX" style="color:#2a2230;background:rgba(42,34,48,.12)">✕</button>`;
      this.placeInfo();
      $('#iPlan', this.info).onclick = () => this.applyPlan(); $('#iX', this.info).onclick = () => { this.scene.clearGhosts(); this.hideInfo(); };
    }
  }
  computePlan(bump = 0) {
    const p = planWave(this.s, this.level, { iters: 420, seed: 7 + this.s.wave + bump * 101 });
    this.plan = p; const d = diffLayout(this.s, p.layout); this.ghostPlan = { ...d, wins: p.wins, layout: p.layout };
  }
  applyPlan() {
    const gp = this.ghostPlan; if (!gp) return; this.pushUndo();
    const ns = applyLayout(this.s, this.level, gp.layout); if (!ns) return;
    this.s = ns; this.scene.syncAll(this.s); this.scene.handleEvents(gp.build.map((d) => ({ e: 'build', c: d.c, r: d.r })), this.s); audio.play('build');
    this.scene.clearGhosts(); this.hideInfo(); this.ghostPlan = null; this.renderHud(); this.renderTray();
  }

  // ---------- dialogue ----------
  say(lines, done) {
    this.closeDialog(true); this.dialogQ = lines.slice(); this.dialogDone = done;
    this.dialog = h('<div id="dialog"></div>'); this.ui.append(this.dialog); this.tray.classList.add('hidden'); this.hud.classList.add('hidden'); this.hideInfo();
    this.nextLine();
  }
  nextLine() {
    const line = this.dialogQ.shift(); if (!line) { const d = this.dialogDone; this.closeDialog(); d && d(); return; }
    const c = CAST[line.who] || CAST.note; this.typing = { text: line.text, i: 0 };
    this.dialog.innerHTML = `<div class="sheet ${line.who === 'note' ? 'note' : ''}"><div class="head"><div class="pt">${PORTRAITS[line.who] || PORTRAITS.note}</div><div class="nm">${c.name || 'Written on the label'}<small>${c.blurb || ''}</small></div></div><div class="txt"></div><div class="foot"><button class="skip" id="dSkip">Skip</button><span class="next">tap to continue ▸</span></div></div>`;
    this.dialog.onclick = (e) => { if (e.target.id === 'dSkip') return; audio.ensure(); if (this.typing && this.typing.i < this.typing.text.length) { this.typing.i = this.typing.text.length; this.renderTyping(); } else { audio.play('tap'); this.nextLine(); } };
    $('#dSkip', this.dialog).onclick = (e) => { e.stopPropagation(); this.dialogQ = []; this.nextLine(); };
    this.dialogWho = line.who; this.typeT = 0;
    if (this.settings.reduced) { this.typing.i = line.text.length; this.renderTyping(); }
  }
  renderTyping() { const t = $('.txt', this.dialog); if (t) t.textContent = this.typing.text.slice(0, Math.floor(this.typing.i)); }
  closeDialog(silent) { if (this.dialog) { this.dialog.remove(); this.dialog = null; this.typing = null; } if (!silent && this.mode === 'game') { this.setGameChrome(true); this.renderHud(); this.renderTray(); } }

  // ---------- results ----------
  onDawn(ev) {
    this.scene.setNight(false); audio.setMode('plan', this.level.chapter - 1, 0);
    this.undoStack = []; this.hintTier = 0; this.renderHud(); this.renderTray();
    if (this.s.phase === 'plan') { this.toast('tuppence', `Dawn. +${ev.income} thread. ${this.s.holes < this.s.maxHoles ? '' : 'Not a single hole!'}`, 3200); audio.play('dawn'); this.coach(); }
  }
  onWin() {
    const lv = this.level, st = stars(this.s); store.progress.cleared[lv.id] = Math.max(store.progress.cleared[lv.id] || 0, st); store.progress.last = Math.min(12, lv.id + 1); persist();
    if (lv.finale) { this.finale(); return; }
    audio.play('won'); audio.setMode('win', lv.chapter - 1, 0);
    const lines = st >= 3 ? NIGHTS[lv.id].clear : [{ who: 'tuppence', text: st === 2 ? 'A few nibbles in the folds. Mend them tomorrow.' : 'Holes. Lots of holes. But it is still a quilt, and we are still here.' }, NIGHTS[lv.id].clear[NIGHTS[lv.id].clear.length - 1]];
    this.say(lines, () => this.resultCard(true, st));
  }
  onLost() {
    this.scene.setNight(false); audio.play('lost'); audio.setMode('plan', this.level.chapter - 1, 0);
    this.say(NIGHTS[this.level.id].fail, () => this.resultCard(false, 0));
  }
  resultCard(win, st) {
    this.result = true; this.hud.classList.add('hidden'); this.tray.classList.add('hidden'); this.hideInfo();
    const lv = this.level, next = LEVELS.find((l) => l.id === lv.id + 1);
    const el = h(`<div class="screen" id="result"><div class="card"><h2>${win ? 'Night ' + lv.id + ' held' : 'The Quilt took a beating'}</h2><div class="sub">${win ? (st === 3 ? 'Barely a hole in it.' : st === 2 ? 'A few moth holes. Nothing a patch won’t fix.' : 'Rough, but the Quilt is still a quilt.') : 'The moths got too many bites in.'}</div>
      ${win ? `<div class="stars">${[1, 2, 3].map((i) => `<span class="${i <= st ? 'on' : ''}" style="animation-delay:${i * 0.25}s">${ICONS.star}</span>`).join('')}</div>` : ''}
      ${win ? (next ? '<button class="btn" id="rNext">Next night</button>' : '') : '<button class="btn" id="rRe">Re-plan this wave</button><button class="btn teal" id="rRes">Restart the night</button>'}
      <button class="btn ghost" style="color:#2a2230;background:rgba(42,34,48,.1)" id="rMap">The Quilt</button></div></div>`);
    this.ui.append(el);
    if (win) [1, 2, 3].forEach((i) => { if (i <= st) setTimeout(() => audio.play('star', i), i * 250); });
    const on = (id, fn) => { const e = $(id, el); if (e) e.onclick = () => { this.tapSfx(); fn(); }; };
    on('#rNext', () => this.startNight(next)); on('#rMap', () => this.showMap()); on('#rRes', () => this.restartNight());
    on('#rRe', () => { this.result = false; el.remove(); this.restore(this.waveSnap); this.s.phase = 'plan'; this.setGameChrome(true); this.renderHud(); this.renderTray(); this.scene.setNight(false); this.undoStack = []; });
  }

  // ---------- finale ----------
  finale() {
    this.finaleOn = true; audio.play('tuckered'); audio.setMode('ending', 4, 0);
    this.scene.endingScene(); this.scene.focus = { target: this.scene.quilt.position.clone().setY(0.3), k: 0, goal: 1 };
    this.say(ENDING.land, () => {
      this.offerReady = true; this.scene.sweaters.userData.glow = true; this.setGameChrome(false);
      const o = h(`<div id="offer"><button class="btn mustard" id="bOffer">${ENDING.offer}</button></div>`); this.ui.append(o); $('#bOffer').onclick = () => this.offerSweaters();
    });
  }
  offerSweaters() {
    if (!this.offerReady) return; this.offerReady = false; $('#offer')?.remove(); this.scene.sweaters.userData.glow = false; audio.ensure(); audio.play('warm');
    this.scene.offerSweaters(); this.scene.focus.goal = 1;
    setTimeout(() => this.say(ENDING.after, () => this.endCard()), 3200);
  }
  endCard() {
    store.progress.ended = true; persist();
    const el = h(`<div class="screen" id="result" style="justify-content:center"><div class="endcard">${ENDING.last}</div><div class="menu"><button class="btn" id="eCred">Credits</button><button class="btn teal" id="eMap">The Quilt</button></div></div>`);
    this.ui.append(el); $('#eCred').onclick = () => { this.tapSfx(); this.credits(); }; $('#eMap').onclick = () => { this.tapSfx(); this.scene.focus = null; this.showMap(); };
  }
  credits() {
    const el = h(`<div class="modal" id="credits" style="overflow:hidden"><div class="credits">${CREDITS.map(([a, b]) => `<div><b>${a}</b>${b ? `<span>${b}</span>` : ''}</div>`).join('')}<div><span>Thanks for playing.</span></div></div><button class="btn plum" id="cBack" style="position:absolute;bottom:calc(24px + env(safe-area-inset-bottom));">Back</button></div>`);
    this.ui.append(el); audio.setMode('ending', 4, 0); $('#cBack').onclick = () => { this.tapSfx(); el.remove(); audio.setMode(this.mode === 'title' ? 'title' : 'map', 0, 0); };
  }

  // ---------- menus ----------
  pauseMenu() {
    if (this.mode !== 'game') return; this.paused = true;
    const el = h('<div class="modal"><div class="card"><h2>Paused</h2><button class="btn" id="pR">Resume</button><button class="btn teal" id="pS">Settings</button><button class="btn mustard" id="pRe">Restart night</button><button class="btn plum" id="pM">The Quilt</button><button class="btn ghost" style="color:#2a2230;background:rgba(42,34,48,.1)" id="pT">Title</button></div></div>');
    this.ui.append(el); const close = () => { el.remove(); this.paused = false; };
    $('#pR').onclick = () => { this.tapSfx(); close(); }; $('#pS').onclick = () => { this.tapSfx(); close(); this.settingsModal(); };
    $('#pRe').onclick = () => { this.tapSfx(); close(); this.restartNight(); }; $('#pM').onclick = () => { this.tapSfx(); close(); this.showMap(); }; $('#pT').onclick = () => { this.tapSfx(); close(); this.showTitle(); };
  }
  settingsModal() {
    const s = this.settings; const was = this.paused; this.paused = true;
    const seg = (key, opts) => `<div class="seg" data-key="${key}">${opts.map(([v, l]) => `<button data-v="${v}" class="${String(s[key]) === String(v) ? 'sel' : ''}">${l}</button>`).join('')}</div>`;
    const el = h(`<div class="modal"><div class="card"><h2>Settings</h2>
      <div class="setting">Sound ${seg('sound', [[true, 'On'], [false, 'Off']])}</div>
      <div class="setting">Music <input type="range" id="sMus" min="0" max="1" step="0.05" value="${s.music}" aria-label="Music volume"></div>
      <div class="setting">Effects <input type="range" id="sSfx" min="0" max="1" step="0.05" value="${s.sfx}" aria-label="Effects volume"></div>
      <div class="setting">Captions ${seg('captions', [['s', 'S'], ['m', 'M'], ['l', 'L']])}</div>
      <div class="setting">Reduced motion ${seg('reduced', [[true, 'On'], [false, 'Off']])}</div>
      <div class="setting">Handedness ${seg('left', [[false, 'Right'], [true, 'Left']])}</div>
      <div class="setting">Graphics ${seg('quality', [['auto', 'Auto'], ['high', 'High'], ['medium', 'Med'], ['low', 'Low']])}</div>
      <button class="btn" id="sDone">Done</button><button class="btn ghost" style="color:#2a2230;background:rgba(42,34,48,.1)" id="sReset">Reset progress</button></div></div>`);
    this.ui.append(el);
    el.querySelectorAll('.seg').forEach((g) => g.querySelectorAll('button').forEach((b) => b.onclick = () => {
      const k = g.dataset.key; let v = b.dataset.v; if (v === 'true') v = true; else if (v === 'false') v = false; s[k] = v; persist(); this.applySettings();
      g.querySelectorAll('button').forEach((x) => x.classList.toggle('sel', x === b)); audio.ensure(); audio.play('tap'); this.layout();
    }));
    $('#sMus', el).oninput = (e) => { s.music = +e.target.value; persist(); this.applySettings(); }; $('#sSfx', el).oninput = (e) => { s.sfx = +e.target.value; persist(); this.applySettings(); audio.play('ding'); };
    $('#sDone', el).onclick = () => { this.tapSfx(); el.remove(); this.paused = was; };
    let armed = false; $('#sReset', el).onclick = (e) => { if (!armed) { armed = true; e.target.textContent = 'Really? Tap again'; return; } reset(); location.reload(); };
  }

  // ---------- loop ----------
  loop(now) {
    const dt = Math.min(0.05, (now - this.last) / 1000); this.last = now;
    const s = this.s, lv = this.level;
    // quality governor: step down if the average frame is slow (ignore the first seconds)
    if (now - this.t0 > 4000 && this.settings.quality === 'auto') { this.frames++; this.frameT += dt; if (this.frames >= 90) { const avg = this.frameT / this.frames; if (avg > 0.028 && this.scene.quality !== 'low') this.scene.applyQuality(this.scene.quality === 'high' ? 'medium' : 'low'); this.frames = 0; this.frameT = 0; } }
    if (this.mode === 'title' && s) {
      this.scene.mode = 'title';
      if (s.phase === 'plan') { this.demoT -= dt; if (this.demoT <= 0) { startNight(s, lv); this.scene.setNight(true); } }
      this.stepSim(dt, 1, true);
    } else if (this.mode === 'game' && s && s.phase === 'night' && !this.paused && !this.dialog) this.stepSim(dt, this.speed, false);
    this.scene.frame(dt, this.acc / DT, s);
    if (this.dialog && this.typing && this.typing.i < this.typing.text.length) { this.typing.i += dt * 55; this.typeT += dt; if (this.typeT > 0.09) { this.typeT = 0; audio.babble(this.dialogWho); } this.renderTyping(); }
    requestAnimationFrame((n) => this.loop(n));
  }
  stepSim(dt, speed, demo) {
    const s = this.s, lv = this.level; this.acc += dt * speed; let n = 0;
    while (this.acc >= DT && n++ < 60) {
      this.acc -= DT; tick(s, lv); this.scene.onTick(s);
      const ev = s.events.splice(0); this.scene.handleEvents(ev, s); if (!demo || this.demoAudio) audio.handleEvents(ev);
      for (const e of ev) {
        if (demo) { if (e.e === 'dawn' || e.e === 'lost' || e.e === 'won') { this.demoT = 2.5; this.scene.setNight(false); if (s.phase !== 'plan') { Object.assign(s, createState(lv), { thread: 40 }); [['pin', 1, 3], ['pin', 4, 3], ['pin', 2, 5], ['pin', 3, 4]].forEach(([t, c, r]) => place(s, lv, t, c, r)); s.events.length = 0; this.scene.clearEnemies(); this.scene.setHoles(0); this.scene.syncAll(s); } } continue; }
        if (e.e === 'bite') { this.flash.classList.add('on'); setTimeout(() => this.flash.classList.remove('on'), 120); this.renderHud(); }
        else if (e.e === 'dawn') this.onDawn(e);
        else if (e.e === 'won') this.onWin();
        else if (e.e === 'lost') this.onLost();
        else if (e.e === 'tuckered') { this.toast('duchess', 'Oh. Oh, I’m so tired.', 3000); }
      }
      if (!demo) { this.updateNightStat(); }
      if (s.phase !== 'night') { this.acc = 0; break; }
    }
  }
}
new App();
