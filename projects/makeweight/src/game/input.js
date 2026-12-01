// One-finger input. Press on a figure and drag it to a pan or terrace; or tap a figure, then tap
// where it should go. Tap priority (game-factory lesson § Input): with something selected, a tap on
// a legal destination moves it, even if another figure is standing there — dragging always picks
// up what's under the finger.
import { destinations } from '../logic/rules.js';

export class Input {
  constructor(game, el) {
    this.game = game;
    this.el = el;
    this.down = null;
    el.addEventListener('pointerdown', (e) => this.onDown(e), { passive: false });
    window.addEventListener('pointermove', (e) => this.onMove(e), { passive: false });
    window.addEventListener('pointerup', (e) => this.onUp(e));
    window.addEventListener('pointercancel', () => this.cancel());
  }

  get puzzle() { return this.game.puzzle; }

  enabled() { return this.puzzle && !this.puzzle.solved && !this.game.blockInput(); }

  onDown(ev) {
    if (!this.enabled()) { this.game.onBackgroundTap?.(ev); return; }
    ev.preventDefault();
    const P = this.puzzle;
    const e = P.entityAt(ev.clientX, ev.clientY);
    this.down = { x: ev.clientX, y: ev.clientY, t: performance.now(), e, moved: false, id: ev.pointerId };
  }

  onMove(ev) {
    const d = this.down;
    if (!d || ev.pointerId !== d.id || !this.enabled()) return;
    const P = this.puzzle;
    const dist = Math.hypot(ev.clientX - d.x, ev.clientY - d.y);
    if (!d.moved && dist > 9 && d.e >= 0 && !P.busy) {
      d.moved = true;
      this.startDrag(d.e);
    }
    if (P.drag) {
      ev.preventDefault();
      const w = this.game.stage.unproject(ev.clientX, ev.clientY - 18, 0.15);
      P.drag.world.copy(w);
      P.drag.world.y -= P.figs[P.drag.e].height * 0.4;
      const legal = new Set(P.drag.dests.filter((x) => x.ok).map((x) => x.to));
      const n = P.nodeAt(ev.clientX, ev.clientY, legal);
      if (n !== P.drag.hover) {
        P.drag.hover = n;
        if (n >= 0 && P.drag.dests.some((x) => x.to === n)) this.game.audio.sfx('tick');
        P.setPreview(P.drag.e, n);
        this.game.ui.preview(P.preview, ev.clientX, ev.clientY);
      }
      P.highlight.show(P.drag.dests, n);
    }
  }

  onUp(ev) {
    const d = this.down;
    this.down = null;
    if (!d || ev.pointerId !== d.id) return;
    const P = this.puzzle;
    if (!P || !this.enabled()) { this.cancelDrag(); return; }
    if (P.drag) {
      const drag = P.drag;
      const n = drag.hover;
      this.cancelDrag();
      if (n >= 0 && n !== P.state.at[drag.e]) {
        P.dropHint = { e: drag.e, n, cell: P.cellFromScreen(ev.clientX, ev.clientY, n) };
        P.attempt(drag.e, n);
        P.dropHint = null;
      }
      return;
    }
    // a tap
    if (P.busy) return;
    const tapE = d.e;
    if (P.selected >= 0) {
      const dests = destinations(P.lv, P.state, P.selected);
      const legal = new Set(dests.filter((x) => x.ok).map((x) => x.to));
      const n = P.nodeAt(ev.clientX, ev.clientY, legal);
      // ground first: a legal destination under the finger wins, even over the selected piece's own body
      const onSelf = tapE === P.selected && !legal.has(n);
      if (!onSelf && n >= 0 && n !== P.state.at[P.selected] && dests.some((x) => x.to === n)) {
        const sel = P.selected;
        this.select(-1);
        P.dropHint = { e: sel, n, cell: P.cellFromScreen(ev.clientX, ev.clientY, n) };
        P.attempt(sel, n);
        P.dropHint = null;
        return;
      }
      if (onSelf) {
        // several pieces stacked under the finger: a second tap picks the next one
        const stack = P.entitiesAt(ev.clientX, ev.clientY);
        if (stack.length > 1) { this.select(stack[(stack.indexOf(P.selected) + 1) % stack.length]); return; }
        this.select(-1);
        return;
      }
    }
    if (tapE >= 0) this.select(tapE);
    else this.select(-1);
  }

  select(e) {
    const P = this.puzzle;
    P.selected = e;
    if (e >= 0) {
      const dests = destinations(P.lv, P.state, e);
      P.highlight.show(dests.filter((x) => x.ok));
      this.game.ui.selected(e);
      this.game.audio.sfx('pick', { who: P.lv.ents[e].id });
      if (!dests.some((x) => x.ok)) this.game.ui.toast(`${this.game.nameOf(P.lv.ents[e].id)} has nowhere to go from here.`, P.figScreen(e));
    } else {
      P.highlight.hide();
      this.game.ui.selected(-1);
    }
  }

  startDrag(e) {
    const P = this.puzzle;
    if (P.selected >= 0) this.select(-1);
    const dests = destinations(P.lv, P.state, e);
    P.drag = { e, dests, hover: -1, live: true, world: P.figs[e].pos.clone() };
    P.highlight.show(dests);
    this.game.ui.selected(e);
    this.game.audio.sfx('pick', { who: P.lv.ents[e].id });
  }

  cancelDrag() {
    const P = this.puzzle;
    if (!P || !P.drag) return;
    const e = P.drag.e;
    P.drag = null;
    P.preview = null;
    P.highlight.hide();
    this.game.ui.preview(null);
    this.game.ui.selected(-1);
    // spring back to the slot
    const f = P.figs[e];
    f.anim = { from: f.pos.clone(), toSlot: P.slots[e], t: 0, dur: 0.25, arc: 0.15 };
  }

  cancel() { this.down = null; this.cancelDrag(); }
}
