// One puzzle on screen: state + history, entity figures, scale rigs, input, animation, previews.
// Every rule question is answered by src/logic (the same code the solver and the bot use).
import * as THREE from 'three';
import { compileLevel, tryMove, destinations, panContents, weightOf, isGoal, cloneState, components } from '../logic/rules.js';
import { nextStep } from '../logic/solver.js';
import { buildWorld, poseRig } from '../render/world.js';
import { buildEntity, animateIdle } from '../render/characters.js';
import { blobTexture, glowTexture, pillarTexture } from '../render/textures.js';
import { glowMaterial } from '../render/materials.js';
import { COL, LEV, cellX, floorY, panFloorY, Z_FRONT } from '../render/layout.js';

const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const easeOutBack = (t) => 1 + 2.2 * Math.pow(t - 1, 3) + 1.2 * Math.pow(t - 1, 2);

export class Puzzle {
  constructor(game, def, meta) {
    this.game = game;
    this.stage = game.stage;
    this.def = def;
    this.meta = meta;
    this.lv = compileLevel(def);
    this.state = cloneState(this.lv.start);
    this.history = [];
    this.moves = 0;
    this.solved = false;
    this.busy = 0; // running animations that block input
    this.world = buildWorld(this.lv, meta);
    this.group = new THREE.Group();
    this.group.add(this.world.group);
    this.figs = this.lv.ents.map((E) => {
      const fig = buildEntity(E);
      this.group.add(fig.group);
      fig.shadow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: blobTexture(), transparent: true, depthWrite: false, toneMapped: false }));
      fig.shadow.rotation.x = -Math.PI / 2;
      fig.shadow.scale.set(fig.width * 1.1, fig.width * 0.6, 1);
      fig.shadow.renderOrder = 1;
      this.group.add(fig.shadow);
      fig.pos = new THREE.Vector3();
      fig.anim = null; // {from, to, t, dur, arc}
      fig.facing = 1;
      return fig;
    });
    // pans: continuous heights that chase their target
    this.panY = this.lv.board.scales.map((sc, i) => ({ L: panFloorY(sc, -1, this.state.pos[i]), R: panFloorY(sc, 1, this.state.pos[i]), vL: 0, vR: 0 }));
    this.slotsFor = new Map();
    this.placeAll(true);
    this.selected = -1;
    this.drag = null;
    this.highlight = this.makeHighlights();
    this.hintMark = null;
    this.ghosts = [];
    this.stage.scene.add(this.group);
    this.world.setShadows(this.stage.tier.shadows);
    const b = this.world.bounds;
    this.stage.frame(b, { snap: true });
    this.lastProgress = performance.now();
  }

  dispose() {
    this.stage.scene.remove(this.group);
    this.group.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
  }

  // ---------------------------------------------------------------- placement & slots
  nodeAnchor(n, st = this.state) {
    const nd = this.lv.board.nodes[n];
    if (nd.kind === 'pan') {
      const sc = this.lv.board.scales[nd.scale];
      return { x: cellX(nd.x), y: panFloorY(sc, nd.side, st.pos[nd.scale]), pan: nd };
    }
    if (nd.kind === 'spot') return { x: cellX(nd.x), y: floorY(nd.y) };
    return { x: (cellX(nd.x0) + cellX(nd.x1)) / 2, y: floorY(nd.y), seg: nd };
  }

  // Assign every entity a visual slot inside its node (cells along a terrace, or spots in a pan).
  layout(st = this.state) {
    const out = new Array(this.lv.ents.length);
    const byNode = new Map();
    st.at.forEach((n, e) => { if (!byNode.has(n)) byNode.set(n, []); byNode.get(n).push(e); });
    for (const [n, list] of byNode) {
      const nd = this.lv.board.nodes[n];
      if (nd.kind === 'pan') {
        const offs = list.length === 1 ? [0] : list.length === 2 ? [-0.2, 0.2] : list.length === 3 ? [-0.27, 0, 0.27] : [-0.3, -0.1, 0.1, 0.3];
        list.sort((a, b) => this.lv.ents[b].size - this.lv.ents[a].size);
        list.forEach((e, k) => { out[e] = { n, dx: offs[k] || 0, dz: (k % 2 ? -0.12 : 0.08) }; });
      } else if (nd.kind === 'spot') {
        list.forEach((e, k) => { out[e] = { n, dx: (k - (list.length - 1) / 2) * 0.3, dz: 0.1 }; });
      } else {
        // spread along the segment's cells, keeping each entity's previous cell if it was here
        const cells = [];
        for (let x = nd.x0; x <= nd.x1; x++) cells.push(x);
        const taken = new Map();
        const prefer = (e) => {
          const prev = this.cellOf?.[e];
          return prev !== undefined && prev >= nd.x0 && prev <= nd.x1 ? prev : null;
        };
        const pending = [];
        for (const e of list) {
          const p = prefer(e);
          if (p !== null && (taken.get(p) || 0) < 3) { taken.set(p, (taken.get(p) || 0) + 1); out[e] = { n, cell: p, k: taken.get(p) - 1 }; }
          else pending.push(e);
        }
        for (const e of pending) {
          const free = cells.slice().sort((a, b) => (taken.get(a) || 0) - (taken.get(b) || 0) || Math.abs(a - this.dropCell(e, nd)) - Math.abs(b - this.dropCell(e, nd)));
          const c = free[0];
          taken.set(c, (taken.get(c) || 0) + 1);
          out[e] = { n, cell: c, k: taken.get(c) - 1 };
        }
        for (const e of list) {
          const s = out[e];
          const mates = list.filter((o) => out[o].cell === s.cell);
          const count = mates.length;
          const idx = mates.indexOf(e);
          const offs = count === 2 ? [-0.2, 0.2] : count === 3 ? [-0.27, 0, 0.27] : count >= 4 ? [-0.3, -0.1, 0.1, 0.3] : [0];
          s.dx = offs[idx % offs.length];
          s.dz = count > 1 ? (idx % 2 ? -0.15 : 0.08) : 0;
        }
      }
    }
    return out;
  }

  dropCell(e, nd) {
    if (this.dropHint && this.dropHint.e === e && this.dropHint.n !== undefined) return this.dropHint.cell;
    return (nd.x0 + nd.x1) / 2;
  }

  slotPos(slot, st = this.state, panY = null) {
    const nd = this.lv.board.nodes[slot.n];
    if (nd.kind === 'pan') {
      const i = nd.scale;
      const y = panY ? (nd.side < 0 ? panY[i].L : panY[i].R) : panFloorY(this.lv.board.scales[i], nd.side, st.pos[i]);
      return new THREE.Vector3(cellX(nd.x) + slot.dx, y, slot.dz);
    }
    if (nd.kind === 'spot') return new THREE.Vector3(cellX(nd.x) + slot.dx, floorY(nd.y), slot.dz + 0.05);
    return new THREE.Vector3(cellX(slot.cell) + slot.dx, floorY(nd.y), slot.dz + 0.05);
  }

  placeAll(snap) {
    const L = this.layout();
    this.slots = L;
    this.cellOf = L.map((s) => s.cell);
    this.figs.forEach((fig, e) => {
      const p = this.slotPos(L[e]);
      if (snap) { fig.pos.copy(p); fig.group.position.copy(p); }
    });
    this.updateJugs();
  }

  // ---------------------------------------------------------------- moving
  attempt(e, to, { fromBot = false } = {}) {
    if (this.busy || this.solved) return { ok: false, reason: 'busy' };
    const r = tryMove(this.lv, this.state, e, to);
    if (!r.ok) { this.refuse(e, r, to); return r; }
    this.history.push(cloneState(this.state));
    const prevSlots = this.slots;
    const prevAt = this.state.at.slice();
    this.state = r.next;
    this.moves++;
    this.lastProgress = performance.now();
    const newSlots = this.layout();
    this.cellOf = newSlots.map((s) => s.cell);
    this.slots = newSlots;
    // the mover hops to its new slot; others in a node whose layout changed shuffle along
    const dur = 0.42;
    this.figs.forEach((fig, k) => {
      const target = newSlots[k];
      if (k === e) {
        fig.anim = { from: fig.pos.clone(), toSlot: target, t: 0, dur: this.game.settings.reducedMotion ? 0.2 : dur + Math.min(0.4, fig.pos.distanceTo(this.slotPos(target)) * 0.06), arc: 0.55 + 0.1 * Math.abs(fig.pos.y - this.slotPos(target).y) };
        fig.facing = Math.sign(this.slotPos(target).x - fig.pos.x) || fig.facing;
      } else if (prevAt[k] === this.state.at[k] && (prevSlots[k].cell !== target.cell || prevSlots[k].dx !== target.dx)) {
        fig.anim = { from: fig.pos.clone(), toSlot: target, t: 0, dur: 0.3, arc: 0.12 };
      } else {
        fig.anim = fig.anim || null;
      }
    });
    this.busy++;
    const E = this.lv.ents[e];
    this.game.audio.sfx(E.kind === 'creature' ? 'hop' : 'shove', { who: E.id, w: weightOf(this.lv, this.state, e) });
    setTimeout(() => {
      this.busy--;
      if (r.poured === 'fill') this.game.audio.sfx('fill');
      if (r.poured === 'empty') this.game.audio.sfx('pour');
      this.updateJugs();
      if (r.swings.length) {
        for (const sw of r.swings) {
          this.game.audio.sfx(sw.to === 0 ? 'level' : 'swing', { delta: sw.delta, riders: sw.riders.length, cargoOnly: !sw.riders.length });
          if (sw.to === 0) this.game.ui.flash('level', this.rigScreen(sw.scale));
        }
        this.busy++;
        setTimeout(() => { this.busy--; this.afterMove(); }, 650);
      } else this.afterMove();
    }, (this.figs[e].anim?.dur || 0.4) * 1000 * 0.92);
    this.game.onMove?.(e, to, r);
    return r;
  }

  burst(at) {
    if (this.game.settings.reducedMotion) return;
    const cols = ['#1f4fa0', '#ffffff', '#f3cd4e', '#c9694b', '#6d8fc9'];
    const geo = new THREE.BoxGeometry(0.09, 0.09, 0.02);
    const bits = [];
    for (let k = 0; k < 46; k++) {
      const m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color: cols[k % cols.length] }));
      m.position.copy(at);
      const a = Math.random() * Math.PI * 2;
      const sp = 2.2 + Math.random() * 2.4;
      m.userData.v = new THREE.Vector3(Math.cos(a) * sp * 0.6, 3 + Math.random() * 3, Math.sin(a) * 0.8 + 1);
      m.userData.r = new THREE.Vector3(Math.random() * 9, Math.random() * 9, 0);
      this.group.add(m);
      bits.push(m);
    }
    this.bits = { list: bits, t: 0 };
  }

  afterMove() {
    this.game.ui.updateLabels?.();
    if (isGoal(this.lv, this.state)) {
      this.solved = true;
      this.world.celebrate();
      const g = this.lv.goal.at[0];
      const gn = g ? this.lv.board.nodes[g.nodes[0]] : null;
      const at = gn && gn.kind === 'spot' ? new THREE.Vector3(cellX(gn.x), floorY(gn.y) + 0.8, 0.3) : this.world.rigs[0] ? this.world.rigs[0].pivot.clone() : new THREE.Vector3();
      this.burst(at);
      this.game.audio.sfx('solve');
      this.game.onSolved(this);
    }
  }

  undo() {
    if (this.busy || !this.history.length || this.solved) return false;
    this.state = this.history.pop();
    this.moves = Math.max(0, this.moves - 1);
    const L = this.layout();
    this.slots = L;
    this.cellOf = L.map((s) => s.cell);
    this.figs.forEach((fig, k) => { fig.anim = { from: fig.pos.clone(), toSlot: L[k], t: 0, dur: 0.35, arc: 0.2 }; });
    this.updateJugs();
    this.game.audio.sfx('undo');
    return true;
  }

  restart() {
    if (this.busy || this.solved) return false;
    if (!this.history.length) return false;
    this.history.push(cloneState(this.state));
    this.state = cloneState(this.lv.start);
    this.history = [];
    this.moves = 0;
    const L = this.layout();
    this.slots = L;
    this.cellOf = L.map((s) => s.cell);
    this.figs.forEach((fig, k) => { fig.anim = { from: fig.pos.clone(), toSlot: L[k], t: 0, dur: 0.5, arc: 0.35 }; });
    this.updateJugs();
    this.game.audio.sfx('restart');
    return true;
  }

  refuse(e, r, to) {
    const fig = this.figs[e];
    fig.flinch = 0.45;
    let text;
    const E = this.lv.ents[e];
    const name = this.game.nameOf(E.id);
    if (r.reason === 'rough') {
      const sc = this.lv.board.scales[r.rough.scale];
      const riders = r.rough.riders.map((x) => this.game.nameOf(this.lv.ents[x].id));
      text = `Too rough! The pans would differ by ${r.rough.delta}. Porcelain only rides a difference of ${sc.gentle} or less.`;
      if (riders.length) for (const x of r.rough.riders) this.figs[x].flinch = 0.45;
      this.game.ui.crack(this.rigScreen(r.rough.scale));
      this.game.audio.sfx('crack');
    } else if (r.reason === 'too_heavy') {
      text = `${name} weighs ${r.weight}. Everyone here together only weighs ${r.team} — too heavy to lift.`;
      this.game.audio.sfx('strain');
    } else if (r.reason === 'nobody') {
      text = `Nobody's here to lift ${name}. Cargo needs a creature beside it.`;
      this.game.audio.sfx('bonk');
    } else if (r.reason === 'pan_full') {
      text = 'That pan is full.';
      this.game.audio.sfx('bonk');
    } else if (r.reason === 'feud') {
      const other = this.game.nameOf(this.lv.ents[r.with].id);
      text = `${name} won't share a pan with ${other}. Uppers and Lowers don't ride together.`;
      this.game.audio.sfx('huff');
    } else if (r.reason === 'no_ladders') {
      text = `${name} doesn't do ladders.`;
      this.game.audio.sfx('bonk');
    } else if (r.reason === 'unreachable') {
      text = `${name} can't get there from here.`;
      this.game.audio.sfx('bonk');
    }
    if (text) this.game.ui.toast(text, this.figScreen(e));
  }

  // ---------------------------------------------------------------- input helpers
  figScreen(e) {
    const f = this.figs[e];
    return this.stage.project(f.group.position.clone().add(new THREE.Vector3(0, f.height * 0.6, 0)));
  }

  rigScreen(i) {
    const rig = this.world.rigs[i];
    return this.stage.project(rig.pivot.clone());
  }

  // Screen rectangles for every node (drop targets). Pans and spots win over terraces.
  nodeRects() {
    const b = this.lv.board;
    const rects = [];
    for (let n = 0; n < b.nodes.length; n++) {
      const nd = b.nodes[n];
      let x0, x1, y0, y1;
      if (nd.kind === 'pan') {
        const a = this.nodeAnchor(n);
        const py = nd.side < 0 ? this.panY[nd.scale].L : this.panY[nd.scale].R;
        x0 = a.x - COL * 0.5; x1 = a.x + COL * 0.5; y0 = py - 0.15; y1 = py + 1.2;
      } else if (nd.kind === 'spot') {
        x0 = cellX(nd.x) - COL * 0.45; x1 = cellX(nd.x) + COL * 0.45; y0 = floorY(nd.y) - 0.3; y1 = floorY(nd.y) + 1.3;
      } else {
        x0 = nd.x0 * COL; x1 = (nd.x1 + 1) * COL; y0 = floorY(nd.y) - 0.3; y1 = floorY(nd.y) + 1.35;
      }
      const p0 = this.stage.project(new THREE.Vector3(x0, y0, Z_FRONT * 0.5));
      const p1 = this.stage.project(new THREE.Vector3(x1, y1, Z_FRONT * 0.5));
      rects.push({ n, kind: nd.kind, x0: Math.min(p0.x, p1.x), x1: Math.max(p0.x, p1.x), y0: Math.min(p0.y, p1.y), y1: Math.max(p0.y, p1.y) });
    }
    return rects;
  }

  // Which node is under a screen point? Pans/spots first, then terraces; snap to the nearest
  // legal target within ~0.4 cells when the point is between targets (fat-finger tolerance).
  nodeAt(sx, sy, legal = null) {
    const rects = this.nodeRects();
    const inside = (r, pad = 0) => sx >= r.x0 - pad && sx <= r.x1 + pad && sy >= r.y0 - pad && sy <= r.y1 + pad;
    const order = (r) => (r.kind === 'pan' ? 0 : r.kind === 'spot' ? 1 : 2);
    let hits = rects.filter((r) => inside(r)).sort((a, b) => order(a) - order(b));
    if (legal) {
      const lh = hits.filter((r) => legal.has(r.n));
      if (lh.length) return lh[0].n;
      const colPx = Math.abs(this.stage.project(new THREE.Vector3(1, 0, 0)).x - this.stage.project(new THREE.Vector3(0, 0, 0)).x);
      const near = rects.filter((r) => legal.has(r.n) && inside(r, colPx * 0.4)).sort((a, b) => order(a) - order(b));
      if (near.length) return near[0].n;
      return hits.length ? hits[0].n : -1;
    }
    return hits.length ? hits[0].n : -1;
  }

  // Which entity is under a screen point? Distance to each figure's projected centre, scaled by size.
  entitiesAt(sx, sy) {
    const out = [];
    this.figs.forEach((f, e) => {
      const c = this.stage.project(f.group.position.clone().add(new THREE.Vector3(0, f.height * 0.5, 0)));
      const top = this.stage.project(f.group.position.clone().add(new THREE.Vector3(0, f.height, 0)));
      const rad = Math.max(26, Math.abs(c.y - top.y) * 1.3);
      const d = Math.hypot(sx - c.x, sy - c.y);
      if (d < rad) out.push({ e, r: d });
    });
    return out.sort((a, b) => a.r - b.r).map((o) => o.e);
  }

  entityAt(sx, sy) {
    let best = -1, bestD = Infinity;
    this.figs.forEach((f, e) => {
      const c = this.stage.project(f.group.position.clone().add(new THREE.Vector3(0, f.height * 0.5, 0)));
      const top = this.stage.project(f.group.position.clone().add(new THREE.Vector3(0, f.height, 0)));
      const rad = Math.max(26, Math.abs(c.y - top.y) * 1.3);
      const d = Math.hypot(sx - c.x, sy - c.y);
      // nearest centre wins (in pixels), so a small jug beside a big seal can still be picked
      if (d < rad && d < bestD) { bestD = d; best = e; }
    });
    return best;
  }

  cellFromScreen(sx, sy, n) {
    const nd = this.lv.board.nodes[n];
    if (!nd || nd.kind !== 'seg') return undefined;
    const p = this.stage.unproject(sx, sy, 0);
    return Math.max(nd.x0, Math.min(nd.x1, Math.floor(p.x / COL)));
  }

  // ---------------------------------------------------------------- highlights & previews
  makeHighlights() {
    const pool = [];
    return {
      show: (dests, hover = -1) => {
        let i = 0;
        for (const d of dests) {
          if (!d.ok && d.to !== hover) continue;
          const nd = this.lv.board.nodes[d.to];
          let m = pool[i];
          if (!m) {
            m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: pillarTexture(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
            m.renderOrder = 3;
            this.group.add(m);
            pool.push(m);
          }
          i++;
          let x, w, y;
          if (nd.kind === 'pan') { x = cellX(nd.x); w = 1.0; y = nd.side < 0 ? this.panY[nd.scale].L : this.panY[nd.scale].R; }
          else if (nd.kind === 'spot') { x = cellX(nd.x); w = 0.9; y = floorY(nd.y); }
          else { x = (cellX(nd.x0) + cellX(nd.x1)) / 2; w = (nd.x1 - nd.x0 + 1) * COL * 0.98; y = floorY(nd.y); }
          const h = 1.35;
          m.scale.set(w, h, 1);
          m.position.set(x, y + h / 2 - 0.05, nd.kind === 'pan' ? -0.12 : -0.35);
          const hot = d.to === hover;
          m.material.color.set(d.ok ? (hot ? '#ffe9a0' : '#ffd36a') : '#ff7a6a');
          m.material.opacity = d.ok ? (hot ? 0.95 : 0.5) : 0.7;
          m.visible = true;
        }
        for (; i < pool.length; i++) pool[i].visible = false;
      },
      hide: () => { for (const m of pool) m.visible = false; },
    };
  }

  // While dragging over a pan, show where the scales would go (ghost beam tilt via pan targets).
  setPreview(e, to) {
    this.preview = null;
    if (e < 0 || to < 0) return;
    const r = tryMove(this.lv, this.state, e, to);
    this.preview = { e, to, r };
  }

  // ---------------------------------------------------------------- per-frame
  update(t, dt) {
    const rm = this.game.settings.reducedMotion;
    // pans chase their targets with a little spring (overshoot = juice)
    this.lv.board.scales.forEach((sc, i) => {
      let pos = this.state.pos[i];
      const P = this.panY[i];
      for (const side of ['L', 'R']) {
        const target = panFloorY(sc, side === 'L' ? -1 : 1, pos);
        if (rm) { P[side] = target; continue; }
        const v = 'v' + side;
        const k = 40, damp = 9;
        P[v] += (target - P[side]) * k * dt - P[v] * damp * dt;
        P[side] += P[v] * dt;
      }
      poseRig(this.world.rigs[i], P.L, P.R);
    });
    // figures
    this.figs.forEach((fig, e) => {
      const slot = this.slots[e];
      let p;
      const nd = this.lv.board.nodes[slot.n];
      if (this.drag && this.drag.e === e && this.drag.live) {
        p = this.drag.world.clone();
        fig.group.rotation.z = Math.sin(t * 10) * 0.05;
      } else if (fig.anim) {
        const a = fig.anim;
        a.t += dt / a.dur;
        const k = Math.min(1, a.t);
        const to = this.slotPos(a.toSlot, this.state, this.panY);
        p = a.from.clone().lerp(to, ease(k));
        p.y += Math.sin(Math.PI * k) * a.arc;
        // squash on landing
        const sq = k > 0.85 ? Math.sin((k - 0.85) / 0.15 * Math.PI) * 0.12 : 0;
        fig.group.scale.set(1 + sq, 1 - sq, 1 + sq);
        if (k >= 1) { fig.anim = null; fig.group.scale.set(1, 1, 1); fig.land = 0.25; }
        fig.group.rotation.z = 0;
      } else {
        p = this.slotPos(slot, this.state, this.panY);
        fig.group.rotation.z = 0;
      }
      if (fig.flinch > 0) {
        fig.flinch -= dt;
        p = p.clone();
        p.x += Math.sin(fig.flinch * 60) * 0.04 * (fig.flinch / 0.45);
      }
      fig.pos.copy(p);
      fig.group.position.copy(p);
      // face the direction of travel; idle figures face the camera-right three-quarters
      const targetRotY = fig.facing < 0 ? Math.PI - 0.5 : 0.5;
      fig.group.rotation.y += (targetRotY - fig.group.rotation.y) * Math.min(1, dt * 8);
      animateIdle(fig, t, dt, { talking: this.game.story?.speaking === this.lv.ents[e].id });
      // blob shadow on whatever's below (pan floor or terrace)
      const floor = nd.kind === 'pan' ? (nd.side < 0 ? this.panY[nd.scale].L : this.panY[nd.scale].R) : floorY(nd.y);
      const lift = Math.max(0, p.y - floor);
      fig.shadow.position.set(p.x, (fig.anim || (this.drag && this.drag.e === e) ? Math.min(p.y, floor) : floor) + 0.015, p.z);
      const s = 1 / (1 + lift * 0.8);
      fig.shadow.scale.set(fig.width * 1.1 * s, fig.width * 0.6 * s, 1);
      fig.shadow.material.opacity = 0.9 * s;
    });
    this.world.update(t, dt);
    if (this.hintMark) this.hintMark.update(t);
    if (this.bits) {
      this.bits.t += dt;
      for (const m of this.bits.list) {
        m.userData.v.y -= 9 * dt;
        m.position.addScaledVector(m.userData.v, dt);
        m.rotation.x += m.userData.r.x * dt;
        m.rotation.y += m.userData.r.y * dt;
      }
      if (this.bits.t > 2.5) { for (const m of this.bits.list) this.group.remove(m); this.bits = null; }
    }
  }

  updateJugs() {
    this.lv.ents.forEach((E, e) => {
      if (E.kind === 'jug' && this.figs[e].parts.water) this.figs[e].parts.water.visible = !!this.state.water[e];
    });
  }

  // Labels the UI draws: entity weights and pan totals (screen positions).
  labels() {
    const out = [];
    this.lv.ents.forEach((E, e) => {
      const f = this.figs[e];
      const p = this.stage.project(f.group.position.clone().add(new THREE.Vector3(0, f.height + 0.16, 0.1)));
      out.push({ key: 'e' + e, x: p.x, y: p.y, text: String(weightOf(this.lv, this.state, e)), kind: E.kind, side: E.side });
    });
    // spread entity tags that would overlap (figures sharing a cell or a pan)
    const ent = out.slice();
    for (let pass = 0; pass < 3; pass++) {
      for (let a = 0; a < ent.length; a++) for (let b = a + 1; b < ent.length; b++) {
        const A = ent[a], B = ent[b];
        const dx = B.x - A.x, dy = B.y - A.y;
        if (Math.abs(dx) < 24 && Math.abs(dy) < 20) {
          const push = (24 - Math.abs(dx)) / 2 + 1;
          const s = dx >= 0 ? 1 : -1;
          A.x -= push * s; B.x += push * s;
        }
      }
    }
    this.lv.board.scales.forEach((sc, i) => {
      const c = panContents(this.lv, this.state, i);
      for (const side of ['L', 'R']) {
        const x = cellX(side === 'L' ? sc.l : sc.r);
        const y = side === 'L' ? this.panY[i].L : this.panY[i].R;
        const p = this.stage.project(new THREE.Vector3(x, y - 0.25, 0.35));
        const w = side === 'L' ? c.wL : c.wR;
        out.push({ key: `p${i}${side}`, x: p.x, y: p.y, text: String(w), kind: w ? 'pan' : 'pan empty' });
      }
    });
    return out;
  }

  hint() { return nextStep(this.lv, this.state); }

  entityNode(e) { return this.state.at[e]; }
}
