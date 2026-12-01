// The whole flow: title → chapter cards → story beats → puzzles → the weighing → credits.
import * as THREE from 'three';
import { Stage, pickTier } from '../render/stage.js';
import { Audio } from '../audio/audio.js';
import { UI } from '../ui/ui.js';
import { Input } from './input.js';
import { Puzzle } from './puzzle.js';
import { StoryRunner, beatFor, nameOf, story } from './story.js';
import { load, save } from './save.js';
import { LEVELS, LEVEL_BY_ID, ORDER } from '../content/levels.js';
import { buildEntity, animateIdle } from '../render/characters.js';
import { cellX, floorY, Z_WALL } from '../render/layout.js';
import { glowMaterial, shared } from '../render/materials.js';
import { glowTexture } from '../render/textures.js';
import { cloneState, destinations } from '../logic/rules.js';
import * as LAYOUT from '../render/layout.js';

export class Game {
  constructor() {
    this.params = Object.fromEntries(new URLSearchParams(location.search));
    this.progress = load();
    this.settings = this.progress.settings;
    if (this.params.reduced === '1') this.settings.reducedMotion = true;
    this.stage = new Stage(document.getElementById('scene'));
    this.audio = new Audio();
    this.audio.set({ music: this.settings.music, sfx: this.settings.sfx, muted: this.settings.muted });
    this.ui = new UI(this, document.getElementById('ui'));
    this.ui.applySettings(this.settings);
    this.story = new StoryRunner(this);
    this.input = new Input(this, document.getElementById('scene'));
    this.puzzle = null;
    this.mode = 'boot';
    this.hintTier = 0;
    this.extras = [];
    this.clock = new THREE.Timer();
    this.t = 0;
    this.nameOf = nameOf;
    const tier = this.params.tier || (this.settings.quality === 'auto' ? pickTier(this.stage.renderer) : this.settings.quality);
    this.stage.onTierChange = (name) => { if (this.puzzle) this.puzzle.world.setShadows(this.stage.tier.shadows); };
    this.stage.setTier(tier, { auto: !this.params.tier && this.settings.quality === 'auto' });
    document.getElementById('scene').addEventListener('pointerdown', (e) => { this.audio.unlock(); if (this.stageTap) this.stageTap(e); });
    window.__mw = this; // test hooks
    window.__mwRules = { destinations };
    window.__mwThree = THREE;
    window.__mwLayout = LAYOUT;
    this.loop = this.loop.bind(this);
    requestAnimationFrame(this.loop);
  }

  // ---------------------------------------------------------------- loop
  loop() {
    this.clock.update();
    const dt = Math.min(0.05, this.clock.getDelta());
    this.t += dt;
    this.stage.update(dt, this.settings.reducedMotion);
    if (this.puzzle) {
      this.puzzle.update(this.t, dt);
      for (const x of this.extras) animateIdle(x.fig, this.t, dt, { talking: this.story.speaking === x.id });
      const showTags = this.mode === 'play' || this.mode === 'story';
      this.ui.updateTags(this.puzzle.labels(), { selected: this.puzzle.drag ? this.puzzle.drag.e : this.puzzle.selected, visible: showTags });
      const gp = this.goalScreen();
      this.ui.setGoalTag(this.mode === 'play' ? this.meta?.goalName : null, gp);
      this.ui.markSpeaker(this.story.speaking ? this.speakerScreen(this.story.speaking) : null);
      if (this.mode === 'play') {
        this.ui.setHud({ moves: this.puzzle.moves });
        const idle = performance.now() - this.puzzle.lastProgress;
        this.ui.breatheHint(idle > 120000);
      }
    }
    if (this.params.debug === '1') {
      const d = this.stage.debugInfo();
      this.ui.debug(`${d.tier} dpr ${d.dpr.toFixed(2)} ${(dt * 1000).toFixed(1)}ms\n${d.calls} calls ${d.tris} tris\n${d.gpu}`);
    }
    this.stage.render();
    requestAnimationFrame(this.loop);
  }

  // Test hook (lessons § Rendering): render the scene into a float target and scan every pixel for
  // NaN/Inf or values above the glaze clamp. Returns { nan, inf, max, over }.
  hdrCheck(w = 256, h = 512) {
    const r = this.stage.renderer;
    const rt = new THREE.WebGLRenderTarget(w, h, { type: THREE.FloatType, format: THREE.RGBAFormat, depthBuffer: true });
    const prev = r.getRenderTarget();
    r.setRenderTarget(rt);
    r.render(this.stage.scene, this.stage.camera);
    const buf = new Float32Array(w * h * 4);
    r.readRenderTargetPixels(rt, 0, 0, w, h, buf);
    r.setRenderTarget(prev);
    rt.dispose();
    let nan = 0, inf = 0, max = 0, over = 0;
    for (let i = 0; i < buf.length; i++) {
      if ((i & 3) === 3) continue;
      const v = buf[i];
      if (Number.isNaN(v)) nan++;
      else if (!Number.isFinite(v)) inf++;
      else { if (v > max) max = v; if (v > 16) over++; }
    }
    return { nan, inf, max, over };
  }

  blockInput() { return this.mode !== 'play' || !!this.story.active || !!this.ui.hintEl && false; }

  goalScreen() {
    if (!this.puzzle) return null;
    const lv = this.puzzle.lv;
    for (const g of lv.goal.at) for (const n of g.nodes) {
      const nd = lv.board.nodes[n];
      if (nd.kind === 'spot') return this.stage.project(new THREE.Vector3(cellX(nd.x), floorY(nd.y) + 1.65, 0));
      if (nd.kind === 'pan') {
        const py = nd.side < 0 ? this.puzzle.panY[nd.scale].L : this.puzzle.panY[nd.scale].R;
        return this.stage.project(new THREE.Vector3(cellX(nd.x), py + 1.5, 0));
      }
    }
    const sc = lv.goal.pos[0] ?? lv.goal.apart[0];
    if (sc) { const rig = this.puzzle.world.rigs[sc.s]; return this.stage.project(rig.pivot.clone().add(new THREE.Vector3(0, 0.55, 0))); }
    return null;
  }

  speakerScreen(id) {
    const P = this.puzzle;
    const e = P.lv.ents.findIndex((E) => E.id === id);
    if (e >= 0) return P.figScreen(e);
    const x = this.extras.find((q) => q.id === id);
    if (x) return this.stage.project(x.fig.group.position.clone().add(new THREE.Vector3(0, x.fig.height + 0.15, 0)));
    return null;
  }

  speakerWorld(id) {
    const P = this.puzzle;
    if (!P) return null;
    const e = P.lv.ents.findIndex((E) => E.id === id);
    if (e >= 0) return P.figs[e].group.position;
    const x = this.extras.find((q) => q.id === id);
    return x ? x.fig.group.position : null;
  }

  // ---------------------------------------------------------------- title
  async boot() {
    document.getElementById('boot')?.classList.add('gone');
    if (this.params.lineup) { this.lineup(); return; }
    if (this.params.level && LEVEL_BY_ID[this.params.level]) {
      this.audio.unlock();
      await this.startPuzzle(this.params.level, { intro: this.params.story !== '0' });
      return;
    }
    this.showTitle();
  }

  // ?lineup=1 — the whole cast on one shelf (for art review and the README).
  lineup() {
    this.loadBoard('1-1', { attract: true });
    this.puzzle.group.visible = false;
    const ids = ['whit', 'gran', 'tare', 'hearsay', 'rumour', 'brioche', 'bartolo', 'nanette'];
    const g = new THREE.Group();
    let x = 0;
    ids.forEach((id) => {
      const fig = buildEntity({ id, kind: 'creature', w: 0 });
      fig.group.position.set(x + fig.width / 2, 0, 0);
      fig.group.rotation.y = 0.45;
      x += fig.width + 0.15;
      g.add(fig.group);
      this.extras.push({ id, fig });
    });
    const shelf = new THREE.Mesh(new THREE.BoxGeometry(x + 0.4, 0.2, 1.2), new THREE.MeshLambertMaterial({ color: '#efe6d6' }));
    shelf.position.set(x / 2, -0.1, 0);
    shelf.receiveShadow = true;
    g.add(shelf);
    const back = new THREE.Mesh(new THREE.PlaneGeometry(x + 6, 6), new THREE.MeshLambertMaterial({ color: '#d4b98e' }));
    back.position.set(x / 2, 1.5, -0.8);
    back.receiveShadow = true;
    g.add(back);
    this.stage.scene.add(g);
    this.stage.frame({ x0: -0.1, x1: x + 0.1, y0: -0.3, y1: 1.4 }, { snap: true, top: 0.3, bottom: 0.3, pitch: 0.12 });
    this.mode = 'lineup';
  }

  showTitle() {
    this.mode = 'title';
    this.ui.showHud(false);
    this.ui.closeHint();
    const attractId = this.progress.current && LEVEL_BY_ID[this.progress.current] ? this.progress.current : '1-1';
    // the menu is interactive first; the board behind it is built on the next frame
    requestAnimationFrame(() => { if (this.mode === 'title') this.loadBoard(attractId, { attract: true }); });
    this.audio.music(0);
    this.ui.title({
      hasSave: this.progress.solved.length > 0 || !!this.progress.current,
      onContinue: () => this.continueGame(),
      onNew: () => this.newGame(),
      onChapters: () => this.showChapters(() => this.showTitle()),
      onSettings: () => this.showSettings(() => this.showTitle()),
    });
  }

  showChapters(back) {
    this.ui.chapters(story.chapters, this.progress, (c) => { this.ui.clearScreen(); this.startChapter(c.id); }, back);
  }

  showSettings(back) {
    this.ui.settings(this.settings, (ch) => this.changeSettings(ch), back);
  }

  changeSettings(ch) {
    Object.assign(this.settings, ch);
    this.audio.set({ music: this.settings.music, sfx: this.settings.sfx, muted: this.settings.muted });
    this.ui.applySettings(this.settings);
    if (ch.quality) this.stage.setTier(ch.quality === 'auto' ? pickTier(this.stage.renderer) : ch.quality, { auto: ch.quality === 'auto' });
    save(this.progress);
  }

  newGame() {
    this.ui.clearScreen();
    this.progress.current = '1-1';
    save(this.progress);
    this.startChapter(1, { prologue: true });
  }

  continueGame() {
    this.ui.clearScreen();
    const id = this.progress.current && LEVEL_BY_ID[this.progress.current] ? this.progress.current : ORDER.find((p) => !this.progress.solved.includes(p)) || '1-1';
    this.startPuzzle(id, { intro: true, card: true });
  }

  async startChapter(n, { prologue = false } = {}) {
    const ch = story.chapters.find((c) => c.id === n);
    await this.startPuzzle(ch.puzzles[0], { intro: true, card: true, prologue });
  }

  // ---------------------------------------------------------------- puzzles
  loadBoard(id, { attract = false, startState = null } = {}) {
    if (this.puzzle) this.puzzle.dispose();
    for (const x of this.extras) this.stage.scene.remove(x.fig.group);
    this.extras = [];
    const L = LEVEL_BY_ID[id];
    this.meta = L.meta;
    this.puzzle = new Puzzle(this, L.def, L.meta);
    if (startState) { this.puzzle.state = cloneState(startState); this.puzzle.placeAll(true); }
    this.placeExtras(id);
    this.applyBand();
    if (attract) { this.puzzle.solved = true; }
    this.ui.clearTags();
    return this.puzzle;
  }

  // Characters who speak in this puzzle's beats but aren't pieces: they watch from sills on the wall.
  placeExtras(id) {
    const P = this.puzzle;
    const ents = new Set(P.lv.ents.map((E) => E.id));
    const who = new Set();
    for (const at of ['start', 'solved']) for (const c of beatFor(at, id)?.characters_present || []) if (!ents.has(c) && c !== 'narrator') who.add(c);
    if (id === '1-1' || P.meta.chapter === 1) who.add('gran');
    const b = P.lv.board;
    const spots = [];
    // sills: wall positions above terrace ends, away from pans
    for (const n of b.nodes) if (n.kind === 'seg') for (const x of [n.x0, n.x1]) spots.push({ x, y: n.y, d: Math.abs(x - b.W / 2) });
    spots.sort((a, c) => c.y - a.y || c.d - a.d);
    let k = 0;
    for (const c of who) {
      const s = spots[k++ % Math.max(1, spots.length)];
      if (!s) break;
      const fig = buildEntity({ id: c, kind: 'creature', w: 0 });
      const scale = ['bartolo', 'nanette', 'brioche'].includes(c) ? 0.8 : 1;
      fig.group.scale.setScalar(scale);
      fig.group.position.set(cellX(s.x) + (s.x === 0 ? 0.05 : -0.05), floorY(s.y) + 0.95, Z_WALL + 0.32);
      fig.group.rotation.y = s.x < b.W / 2 ? 0.6 : Math.PI - 0.6;
      // a little sill/balcony to stand on
      const sill = new THREE.Mesh(new THREE.BoxGeometry(fig.width * scale + 0.25, 0.08, 0.5), new THREE.MeshLambertMaterial({ color: '#e9e2d4' }));
      sill.position.set(0, -0.04, 0);
      sill.scale.setScalar(1 / scale);
      fig.group.add(sill);
      this.puzzle.group.add(fig.group);
      this.extras.push({ id: c, fig });
    }
  }

  async startPuzzle(id, { intro = true, card = false, prologue = false } = {}) {
    const L = LEVEL_BY_ID[id];
    this.mode = 'story';
    this.ui.closeHint();
    this.ui.showHud(false);
    this.progress.current = id;
    save(this.progress);
    const prevChapter = this.chapterShown;
    if (this.puzzle) await this.ui.wipe(async () => this.loadBoard(id));
    else this.loadBoard(id);
    this.hintTier = 0;
    this.audio.music(L.meta.chapter);
    const ch = story.chapters.find((c) => c.id === L.meta.chapter);
    if (card || prevChapter !== L.meta.chapter) {
      this.chapterShown = L.meta.chapter;
      this.audio.sfx('chapter');
      await new Promise((r) => this.ui.chapterCard(ch, r));
    }
    this.ui.setHud({ title: `${ch.id}-${id.split('-')[1]} · ${L.meta.title}`, goal: L.meta.goalHtml, moves: 0 });
    if (prologue) await this.playBeat(beatFor('prologue'));
    if (intro) await this.playBeat(beatFor('start', id));
    this.mode = 'play';
    this.stage.focus(null);
    this.ui.showHud(true);
    this.puzzle.lastProgress = performance.now();
  }

  async playBeat(beat) {
    if (!beat) return;
    this.mode = 'story';
    this.ui.showHud(false);
    await this.story.play(beat, {
      onLine: (line) => {
        const p = line.who !== 'narrator' ? this.speakerWorld(line.who) : null;
        this.stage.focus(p ? { x: p.x, y: p.y + 0.5 } : null, 0.2);
        if (line.anim === 'band') this.giveBand();
        if (line.anim === 'puff') this.puff(line.who);
      },
    });
    this.stage.focus(null);
  }

  giveBand() {
    this.bandGiven = true;
    this.applyBand();
  }

  applyBand() {
    if (!this.puzzle) return;
    const e = this.puzzle.lv.ents.findIndex((E) => E.id === 'whit');
    const gotIt = this.bandGiven || this.progress.solved.includes('1-3');
    if (e >= 0 && this.puzzle.figs[e].parts.band) this.puzzle.figs[e].parts.band.visible = gotIt;
  }

  puff(who) {
    const P = this.puzzle;
    const e = P?.lv.ents.findIndex((E) => E.id === who);
    if (e >= 0) P.figs[e].anim = { from: P.figs[e].pos.clone(), toSlot: P.slots[e], t: 0, dur: 0.5, arc: 0.35 };
  }

  async onSolved(P) {
    const id = P.lv.id;
    if (!this.progress.solved.includes(id)) this.progress.solved.push(id);
    const idx = ORDER.indexOf(id);
    const nextId = ORDER[idx + 1];
    this.progress.current = nextId || id;
    save(this.progress);
    this.mode = 'story';
    this.ui.showHud(false);
    this.ui.closeHint();
    this.ui.banner('Solved!', `${P.moves} moves`);
    await wait(this.settings.reducedMotion ? 400 : 1300);
    if (id === '5-2') {
      // the weighing happens on the Great Scale: move to its board with the Keepers in the pans
      this.loadBoard('5-3');
      this.chapterShown = 5;
      await this.playBeat(beatFor('solved', id));
      await this.startPuzzleNoCard('5-3');
      return;
    }
    await this.playBeat(beatFor('solved', id));
    if (id === '5-3') { await this.finale(); return; }
    if (nextId) await this.startPuzzle(nextId, { intro: true });
  }

  async startPuzzleNoCard(id) {
    const L = LEVEL_BY_ID[id];
    this.ui.setHud({ title: `5-3 · ${L.meta.title}`, goal: L.meta.goalHtml, moves: 0 });
    this.hintTier = 0;
    await this.playBeat(beatFor('start', id));
    this.mode = 'play';
    this.ui.showHud(true);
    this.puzzle.lastProgress = performance.now();
  }

  async finale() {
    this.audio.music(9);
    await this.playBeat(beatFor('epilogue'));
    this.mode = 'credits';
    this.ui.showHud(false);
    this.ui.clearTags();
    const roll = `<h1>Makeweight</h1>
      <p>a one-prompt game</p>
      <h3>Starring</h3><p>Whit, exactly one</p><p>Gran, who was also one</p><p>Nanette, eight · Bartolo, seven</p><p>Hearsay &amp; Rumour, two and two</p><p>Brioche, five (and a crumb)</p><p>Tare, three, a condition</p>
      <h3>Made of</h3><p>glaze, cobalt, brass and a sea cliff — every model, texture, tune and clink generated in code</p>
      <h3>Music</h3><p>a seaside waltz for plucked strings, reeds and brushes</p>
      <h3>Puzzles</h3><p>found by a solver, polished by hand, checked by a greedy fool who never solved one</p>
      <h3>Written and built</h3><p>by Claude, from one prompt</p>
      <p class="fin">The Great Scale of Poise<br>comes level twice a day.</p><p style="margin-top:30px;opacity:.7">tap to return</p>`;
    this.ui.credits(roll, () => { this.chapterShown = null; this.showTitle(); });
  }

  // ---------------------------------------------------------------- HUD actions
  hudAction(a) {
    const P = this.puzzle;
    if (!P || this.mode !== 'play') return;
    if (a === 'undo') { this.input.select(-1); if (!P.undo()) this.ui.toast('Nothing to undo.', null, 'info'); this.clearHintMark(); }
    else if (a === 'restart') { this.input.select(-1); if (!P.restart()) this.ui.toast('Already at the start.', null, 'info'); this.clearHintMark(); }
    else if (a === 'hint') this.showHint();
    else if (a === 'menu') this.pause();
  }

  pause() {
    this.mode = 'paused';
    this.ui.closeHint();
    const back = () => { this.ui.clearScreen(); this.mode = 'play'; };
    this.ui.pause({
      onResume: back,
      onRestart: () => { back(); this.puzzle.restart(); },
      onChapters: () => this.showChapters(() => this.pause()),
      onSettings: () => this.showSettings(() => this.pause()),
      onTitle: () => { this.ui.clearScreen(); this.chapterShown = null; this.showTitle(); },
    });
  }

  showHint(tier = null) {
    const P = this.puzzle;
    const hints = this.meta.hints || [];
    this.hintTier = tier ?? Math.min(3, this.hintTier + 1);
    if (this.hintTier >= 3) { this.showNextMove(); return; }
    this.ui.hint({
      tier: this.hintTier,
      text: hints[this.hintTier - 1] || 'Look at which pans are up and which are down.',
      onMore: () => this.showHint(this.hintTier + 1),
      onShow: () => { this.hintTier = 3; this.showNextMove(); },
      onClose: () => this.ui.closeHint(),
    });
  }

  showNextMove() {
    const P = this.puzzle;
    const h = P.hint();
    let text;
    this.clearHintMark();
    if (h.deadEnd) text = "This can't be finished from here — something's stranded. Tap Undo (or Restart) and try another order.";
    else if (h.done || !h.move) text = "You're already there!";
    else {
      const E = P.lv.ents[h.move.e];
      const nd = P.lv.board.nodes[h.move.to];
      const where = nd.kind === 'pan' ? `the ${nd.side < 0 ? 'left' : 'right'} pan` : nd.kind === 'spot' ? (this.meta.propNames?.[nd.spot] || 'the marked spot') : 'the glowing terrace';
      text = `Next: move ${nameOf(E.id)} to ${where}. (${h.remaining} moves left from here.)`;
      this.markHint(h.move);
    }
    this.ui.hint({ tier: 3, text, onClose: () => { this.ui.closeHint(); }, onMore: () => {}, onShow: () => {} });
  }

  markHint(move) {
    const P = this.puzzle;
    P.highlight.show([{ to: move.to, ok: true }], move.to);
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.35, 0.5, 32), glowMaterial('#ffe27a', null, 0.9));
    ring.rotation.x = -Math.PI / 2;
    P.group.add(ring);
    const fig = P.figs[move.e];
    P.hintMark = { ring, update: (t) => { ring.position.set(fig.pos.x, fig.pos.y + 0.03, fig.pos.z); ring.scale.setScalar(1 + 0.15 * Math.sin(t * 6)); } };
    this.hintMove = move;
  }

  clearHintMark() {
    const P = this.puzzle;
    if (P?.hintMark) { P.group.remove(P.hintMark.ring); P.hintMark = null; P.highlight.hide(); }
  }

  onMove() { this.clearHintMark(); this.ui.closeHint(); }
}

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
