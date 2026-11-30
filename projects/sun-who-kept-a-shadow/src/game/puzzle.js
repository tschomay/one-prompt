// One puzzle in play: owns the logic state, undo stack, the feel of the sun drag, walking, and
// translating rule events into juice (sfx, barks, particles, camera).
import * as THREE from 'three';
import { sunStep, dotTargets, ambroseTargets, apply, canLean, isWin, shadeMap, sunRange, stateKey } from '../logic/rules.js';
import { sunDirAt, stopCount } from '../logic/sun.js';
import { solve } from '../logic/solver.js';
import { xz } from '../logic/level.js';
import { dotEmote } from '../render/characters.js';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const dotIsSafeWith = (L, s, amb) => shadeMap(L, { ...s, amb })[s.dot] === 1;

export class Puzzle {
  constructor({ level, stage, world, ui, audio, story, settings, onEvent, onWin }) {
    Object.assign(this, { L: level, stage, world, ui, audio, story, settings, onEvent, onWin });
    this.state = { ...level.start };
    this.undoStack = [];
    this.sVis = this.state.sun;
    this.sTarget = this.state.sun;
    this.dragging = false;
    this.busy = false;
    this.selected = 'dot';
    this.n = stopCount(level);
    this.flash = 0;
    this.angry = 0;
    this.firsts = settings.firsts || {};
    this.lastProgress = performance.now();
    this.lastInput = performance.now();
    this.pulse = 0;
    this.hintTier = 0;
    this.ghost = null;
    this.hintTile = undefined;
    this.won = false;
    this.locked = false; // during dialogue
    this.range = sunRange(level, this.state);
    this.refresh();
  }

  get reduced() { return !!this.settings.reducedMotion; }

  // ---------------------------------------------------------------- display

  refresh() {
    const s = this.state;
    const shade = shadeMap(this.L, s);
    const reach = this.selected === 'amb' ? ambroseTargets(this.L, s) : dotTargets(this.L, s);
    this.world.setOverlay({ shade, reachable: this.locked ? new Set() : new Set(reach.keys()), hint: this.hintTile, path: null });
    this.world.ovU.uAmb.value = this.selected === 'amb' ? 1 : 0;
    this.range = sunRange(this.L, s);
    this.ui.hudButtons({ undo: this.undoStack.length > 0 && !this.won, hintBreathe: performance.now() - this.lastProgress > 120000 && !this.won, interactive: !this.locked });
  }

  sunOpts() {
    return { chapter: this.L.chapter, angry: this.angry, moon: this.moon || null, eclipse: this.eclipse || 0, night: this.night || 0 };
  }

  update(dt, t) {
    if (!this.dragging) this.sVis += (this.sTarget - this.sVis) * (1 - Math.exp(-dt * 12));
    this.flash = Math.max(0, this.flash - dt * 2.5);
    this.pulse = Math.max(0, this.pulse - dt * 3);
    // left alone for a while, Dot dozes off; any touch wakes it
    this.world.dot.sleepy = !this.locked && !this.won && performance.now() - this.lastInput > 25000;
    this.angry = Math.max(0, this.angry - dt * 1.8);
    this.stage.sky.u.uShake.value = this.angry;
    const dir = sunDirAt(this.L, Math.max(0, Math.min(this.n - 1, this.sVis)));
    if (!this.scripted) this.stage.setSun(this.sVis, dir, this.sunOpts());
    this.ui.drawDial({ s: this.sVis, n: this.n, lo: this.range[0], hi: this.range[1], ghost: this.ghost, moonStop: this.L.eclipseStop, flash: this.flash, pulse: this.pulse });
    this.audio.setBrightness(Math.sin(Math.PI * Math.max(0, Math.min(1, this.sVis / (this.n - 1)))));
    // Dot watches the sun while it moves; otherwise glances around
    const d = this.world.dot;
    if (this.dragging) {
      const sp = this.stage.sunUv;
      const dp = this.stage.worldToScreen(d.root.position.clone().add(new THREE.Vector3(0, 0.3, 0)));
      const vx = sp.x * this.stage.size.w - dp.x;
      const vy = (1 - sp.y) * this.stage.size.h - dp.y;
      const len = Math.hypot(vx, vy) || 1;
      d.lookTarget.set(vx / len, -vy / len);
      // anticipation: shiver as the sun nears the edge of where it may go
      const edge = Math.min(this.sVis - this.range[0], this.range[1] - this.sVis);
      if (edge < 0.35 && (this.sVis > this.range[1] - 0.35 && this.range[1] < this.n - 1 || this.sVis < this.range[0] + 0.35 && this.range[0] > 0)) d.shiver = Math.max(d.shiver, 0.15);
    } else if (!d.emote && Math.random() < dt * 0.3) d.lookTarget.set((Math.random() - 0.5) * 1.4, (Math.random() - 0.3) * 0.8);
    this.world.update(dt, t, dir, this.reduced);
  }

  // ---------------------------------------------------------------- sun drag

  deselectAmbrose() {
    if (this.selected !== 'amb') return;
    this.selected = 'dot';
    this.world.ambrose.selected = false;
    this.world.ambrose.sleepy = 0.55;
    this.refresh();
  }

  dragStart() {
    this.lastInput = performance.now();
    if (this.busy || this.locked || this.won) return false;
    this.deselectAmbrose();
    this.dragging = true;
    this.dragFrom = this.state;
    this.blockedThisDrag = false;
    this.clearHint();
    return true;
  }

  drag({ dx, x, dial }) {
    if (!this.dragging) return;
    let want;
    if (dial) want = this.ui.dialToS(x, this.n);
    else want = this.sVis + (dx / (this.stage.size.w * 0.85)) * (this.n - 1);
    want = Math.max(0, Math.min(this.n - 1, want));
    // walk the logic forward stop by stop as the visual sun crosses midpoints
    for (let guard = 0; guard < 12; guard++) {
      const cur = this.state.sun;
      const dir = Math.sign(want - cur);
      if (dir === 0 || Math.abs(want - cur) < 0.5) break;
      const next = cur + dir;
      const r = sunStep(this.L, this.state, next);
      if (!r.ok) {
        want = cur + dir * 0.38; // rubber band short of the blocked stop
        this.blocked(r.reason, next);
        break;
      }
      this.state = r.state;
      this.audio.sfx('tick', { stop: next });
      this.pulse = 1;
      this.handleEvents(r.events);
      if (this.state.done) { want = next; break; }
      this.refresh();
    }
    this.sVis = want;
    this.sTarget = this.state.sun;
  }

  dragEnd() {
    if (!this.dragging) return;
    this.dragging = false;
    this.sTarget = this.state.sun;
    if (stateKey(this.state) !== stateKey(this.dragFrom)) {
      this.undoStack.push(this.dragFrom);
      this.progress();
    }
    this.refresh();
    this.checkWin();
  }

  blocked(reason, stop) {
    if (this.blockedThisDrag) return;
    this.blockedThisDrag = true;
    this.flash = 1;
    this.angry = 1;
    this.audio.sfx('block');
    try { navigator.vibrate?.(25); } catch { /* not available */ }
    const d = this.world.dot;
    if (reason === 'moon') {
      this.bark('eclipseNotYet');
      return;
    }
    dotEmote(d, 'shiver');
    d.shiver = 0.8;
    if (!this.firsts.block) { this.firsts.block = true; this.bark('blockFirst', 3800); this.onEvent?.('firstBlock'); }
    else this.bark('block');
    this.stage.cameraShake = 0.6;
  }

  handleEvents(events) {
    let sprouted = false, melted = false;
    for (const e of events) {
      if (e.type === 'sprout') sprouted = true;
      if (e.type === 'melt') melted = true;
    }
    this.world.sync(this.state, { animate: !this.reduced || true });
    if (!this.reduced) {
      for (const e of events) {
        if (e.type === 'sprout') this.world.burst(this.world.tileCenter(e.tile, 0.4), '#ffe27a', 14);
        if (e.type === 'melt') this.world.burst(this.world.tileCenter(e.tile, 0.7), '#bfe6ff', 12);
      }
    }
    if (sprouted) {
      this.audio.sfx('sprout');
      const e = events.find((x) => x.type === 'sprout');
      this.barkAt('sprout', this.world.tileCenter(e.tile, 1.6));
      if (!this.firsts.sprout) { this.firsts.sprout = true; this.onEvent?.('firstSprout'); }
    }
    if (melted) {
      this.audio.sfx('melt');
      if (!this.firsts.melt) { this.firsts.melt = true; this.bark('meltFirst', 3000); this.onEvent?.('firstMelt'); }
      else if (Math.random() < 0.5) this.bark('melt');
    }
    if (events.some((e) => e.type === 'eclipse')) this.onEvent?.('eclipse');
  }

  // ---------------------------------------------------------------- taps

  async tap({ x, y }) {
    this.lastInput = performance.now();
    if (this.busy || this.locked || this.won) return;
    const ray = this.stage.pickGround(x, y);
    // characters first
    if (this.world.ambrose) {
      const hit = ray.intersectObject(this.world.ambrose.pick, false);
      if (hit.length) { this.toggleAmbrose(); return; }
    }
    if (this.world.gloria) {
      const hit = ray.intersectObject(this.world.gloria.pick, false);
      if (hit.length) { await this.tapGloria(); return; }
    }
    const p = new THREE.Vector3();
    if (!ray.ray.intersectPlane(this.world.pickPlane, p)) return;
    const tx = Math.floor(p.x - this.world.ox);
    const tz = Math.floor(p.z - this.world.oz);
    if (tx < 0 || tz < 0 || tx >= this.L.W || tz >= this.L.H) return;
    const ti = tz * this.L.W + tx;
    if (this.world.ambrose && ti === this.state.amb) { this.toggleAmbrose(); return; }
    if (this.world.gloria && ti === this.L.gloria) { await this.tapGloria(); return; }
    if (this.selected === 'amb') {
      // Forgiving: a tile only Dot can reach means the player meant Dot.
      if (!ambroseTargets(this.L, this.state).has(ti) && dotTargets(this.L, this.state).has(ti)) { this.deselectAmbrose(); await this.moveDot(ti); }
      else await this.moveAmbrose(ti);
    } else await this.moveDot(ti);
  }

  toggleAmbrose() {
    this.selected = this.selected === 'amb' ? 'dot' : 'amb';
    this.world.ambrose.selected = this.selected === 'amb';
    this.world.ambrose.sleepy = this.selected === 'amb' ? 0.15 : 0.55;
    this.audio.sfx('select');
    if (this.selected === 'amb') {
      const head = this.world.ambrose.root.position.clone().add(new THREE.Vector3(0, 1.1, 0));
      if (ambroseTargets(this.L, this.state).size) this.barkAt('ambroseSelect', head);
      else {
        // Nowhere to go: say why (Dot needs his shade, or every neighbour is cold).
        const free = [1, -1, this.L.W, -this.L.W].map((d) => this.state.amb + d).some((n) => n >= 0 && n < this.L.tiles.length && shadeMap(this.L, this.state, { withoutAmbrose: true })[n] === 0 && dotIsSafeWith(this.L, this.state, n) === false);
        this.barkAt(free || !dotIsSafeWith(this.L, this.state, -1) ? 'ambroseBlocked' : 'ambroseUnreachable', head);
      }
    }
    else this.barkAt(null);
    this.refresh();
  }

  async tapGloria() {
    if (!this.L.lean) {
      this.world.gloria.swoonT = 1.2;
      this.barkAt('gloriaIdle', this.world.gloria.root.position.clone().add(new THREE.Vector3(0, 2.3, 0)));
      return;
    }
    if (!canLean(this.L, this.state)) {
      this.world.gloria.huffT = 1.0;
      this.ui.bark(this.state.lean ? 'I am ALREADY leaning, darling.' : 'Come closer, smudge. I don’t lean for strangers.', this.stage.worldToScreen(this.world.gloria.root.position.clone().add(new THREE.Vector3(0, 2.3, 0))));
      this.audio.sfx('nope');
      return;
    }
    this.undoStack.push(this.state);
    this.state = apply(this.L, this.state, { type: 'lean' }).state;
    this.audio.sfx('lean');
    this.world.sync(this.state);
    this.progress();
    this.refresh();
    if (!this.firsts.lean) { this.firsts.lean = true; await this.onEvent?.('gloriaLean'); }
  }

  async moveDot(ti) {
    const d = this.world.dot;
    if (ti === this.state.dot) { dotEmote(d, 'hop'); this.audio.sfx('step'); return; }
    const path = dotTargets(this.L, this.state).get(ti);
    if (!path) {
      this.audio.sfx('nope');
      dotEmote(d, 'shiver');
      const t = this.L.tiles[ti];
      if (t.kind === 'ground' || t.kind === 'seed') this.bark('unreachable');
      this.world.setOverlay({ hint: ti });
      setTimeout(() => this.world.setOverlay({ hint: this.hintTile }), 350);
      return;
    }
    this.busy = true;
    this.clearHint();
    const before = this.state;
    this.world.setOverlay({ path });
    await this.walk(d.root, path, 0.2, (i) => {
      this.audio.sfx('step');
      dotEmote(d, 'hop');
      const a = this.world.tileCenter(path[i - 1]);
      const b = this.world.tileCenter(path[i]);
      const v = this.stage.worldToScreen(b).x - this.stage.worldToScreen(a).x;
      d.lookTarget.set(Math.sign(v) * 0.9, -0.2);
    }, true);
    this.world.setOverlay({ path: null });
    this.undoStack.push(before);
    this.state = apply(this.L, this.state, { type: 'dot', to: ti }).state;
    this.busy = false;
    this.progress();
    this.refresh();
    this.checkWin();
  }

  async moveAmbrose(ti) {
    const a = this.world.ambrose;
    if (ti === this.state.amb) return;
    const path = ambroseTargets(this.L, this.state).get(ti);
    if (!path) {
      this.audio.sfx('nope');
      // Say the real reason: cold (shaded) tile, a path through cold tiles, or Dot needs his shade.
      const head = a.root.position.clone().add(new THREE.Vector3(0, 1.1, 0));
      const t = this.L.tiles[ti];
      const shadeNoAmb = shadeMap(this.L, this.state, { withoutAmbrose: true });
      if (ti === this.state.dot || !(t.kind === 'ground' || t.kind === 'seed' || t.kind === 'ice')) this.barkAt('ambroseUnreachable', head);
      else if (shadeNoAmb[ti]) this.barkAt('ambroseUnreachable', head);
      else if (!dotIsSafeWith(this.L, this.state, ti)) this.barkAt('ambroseBlocked', head);
      else this.barkAt('ambroseUnreachable', head);
      return;
    }
    this.busy = true;
    this.clearHint();
    const before = this.state;
    a.walking = true;
    await this.walk(a.root, path, 0.5, () => {}, false, true);
    a.walking = false;
    this.undoStack.push(before);
    this.state = apply(this.L, this.state, { type: 'amb', to: ti }).state;
    this.busy = false;
    this.selected = 'dot';
    a.selected = false;
    a.sleepy = 0.55;
    this.progress();
    this.refresh();
    this.checkWin();
  }

  walk(obj, path, per, onStep, hop = false, turn = false) {
    const speed = this.reduced ? per * 0.7 : per;
    return new Promise((res) => {
      let i = 1;
      const nextLeg = () => {
        if (i >= path.length) { res(); return; }
        const a = this.world.tileCenter(path[i - 1]);
        const b = this.world.tileCenter(path[i]);
        if (turn) obj.rotation.y = Math.atan2(b.x - a.x, b.z - a.z);
        onStep(i);
        this.world.tween(speed, (k) => {
          obj.position.lerpVectors(a, b, k);
          if (hop) obj.position.y = Math.sin(k * Math.PI) * 0.12;
        }, () => { i++; nextLeg(); });
      };
      nextLeg();
    });
  }

  // ---------------------------------------------------------------- undo / reset / win

  undo() {
    if (this.busy || this.dragging || !this.undoStack.length || this.won || this.locked) return;
    this.state = this.undoStack.pop();
    this.audio.sfx('undo');
    this.lastInput = performance.now();
    dotEmote(this.world.dot, 'hop');
    this.world.sync(this.state, { animate: false });
    this.sTarget = this.state.sun;
    this.selected = 'dot';
    this.clearHint();
    this.refresh();
  }

  reset() {
    if (this.busy || this.dragging || this.won || this.locked) return;
    if (stateKey(this.state) === stateKey(this.L.start)) return;
    this.undoStack.push(this.state);
    this.state = { ...this.L.start };
    this.audio.sfx('undo');
    this.world.sync(this.state, { animate: false });
    this.sTarget = this.state.sun;
    this.selected = 'dot';
    this.clearHint();
    this.refresh();
    this.ui.toast('Back to the start. (Undo brings it back.)', 1800);
  }

  progress() {
    this.lastProgress = performance.now();
  }

  checkWin() {
    if (this.won || !isWin(this.L, this.state)) return;
    this.won = true;
    this.refresh();
    this.onWin?.();
  }

  // ---------------------------------------------------------------- barks & hints

  bark(key, ms) {
    const pool = this.story.barks[key];
    if (!pool) return;
    const line = pool[Math.floor(Math.random() * pool.length)];
    const who = line.who;
    const pos = who === 'dot' ? this.world.dot.root.position.clone().add(new THREE.Vector3(0, 0.75, 0)) : this.speakerPos(who);
    this.ui.bark(line.text, this.stage.worldToScreen(pos), ms);
  }

  barkAt(key, worldPos) {
    if (!key) return;
    const pool = this.story.barks[key];
    const line = pool[Math.floor(Math.random() * pool.length)];
    this.ui.bark(line.text, this.stage.worldToScreen(worldPos));
  }

  speakerPos(who) {
    const w = this.world;
    if (who === 'horace' && w.horace) return w.horace.root.position.clone().add(new THREE.Vector3(0, 1.5, 0));
    if (who === 'gloria' && w.gloria) return w.gloria.root.position.clone().add(new THREE.Vector3(0, 2.4, 0));
    if (who === 'ambrose' && w.ambrose) return w.ambrose.root.position.clone().add(new THREE.Vector3(0, 1.1, 0));
    return w.dot.root.position.clone().add(new THREE.Vector3(0, 0.75, 0));
  }

  /** Next step from the current state (tier-3 hint). null = no solution from here (suggest undo). */
  nextStep() {
    const sol = solve(this.L, this.state, { maxStates: 60000 });
    if (!sol) return null;
    return sol.actions[0] || { type: 'none' };
  }

  showNextStep() {
    const a = this.nextStep();
    this.clearHint();
    if (!a) { this.ui.toast('This way is a dead end now — try Undo or Restart.', 3200); return; }
    if (a.type === 'sun') { this.ghost = a.to; this.ui.toast(a.to > this.state.sun ? 'Drag the sun to the right, to the glowing ring.' : 'Drag the sun to the left, to the glowing ring.', 3200); }
    else if (a.type === 'dot') { this.hintTile = a.to; this.ui.toast('Tap the glowing tile.', 2600); }
    else if (a.type === 'amb') { this.hintTile = a.to; this.ui.toast('Tap Ambrose, then the glowing tile.', 3000); }
    else if (a.type === 'lean') { this.hintTile = this.L.gloria; this.ui.toast('Tap Gloria.', 2600); }
    this.refresh();
  }

  clearHint() {
    if (this.ghost === null && this.hintTile === undefined) return;
    this.ghost = null;
    this.hintTile = undefined;
    this.world.setOverlay({ hint: undefined });
  }

  hintText(tier) {
    const h = this.L.hints || [];
    return h[tier - 1] || 'Try moving the sun slowly and watch where the violet shade lands.';
  }
}

export { sleep, xz };
