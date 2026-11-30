// One-finger input: a short, still touch is a tap; a horizontal drag anywhere moves the sun.
// Multi-touch is ignored on purpose (one-handed play). Dragging on the dial scrubs absolutely.
export class Input {
  constructor(el, handlers) {
    this.el = el;
    this.h = handlers;
    this.active = null;
    this.enabled = true;
    el.addEventListener('pointerdown', (e) => this.down(e));
    window.addEventListener('pointermove', (e) => this.move(e));
    window.addEventListener('pointerup', (e) => this.up(e));
    window.addEventListener('pointercancel', (e) => this.up(e, true));
    el.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  down(e) {
    if (!this.enabled || this.active) return;
    if (e.button !== undefined && e.button > 0) return;
    const onDial = !!e.target.closest?.('.dial');
    if (e.target !== this.el && !onDial && e.target.closest?.('button, .caption, .modal, .chapter-card-overlay, .screen')) return;
    this.active = { id: e.pointerId, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, t0: performance.now(), drag: false, onDial };
    if (onDial) { this.active.drag = true; this.h.dragStart?.({ dial: true, x: e.clientX }); }
    e.preventDefault?.();
  }

  move(e) {
    const a = this.active;
    if (!a || e.pointerId !== a.id) return;
    const dx = e.clientX - a.x;
    a.x = e.clientX;
    a.y = e.clientY;
    if (!a.drag) {
      const tx = e.clientX - a.x0;
      const ty = e.clientY - a.y0;
      if (Math.hypot(tx, ty) > 12 && Math.abs(tx) >= Math.abs(ty) * 0.6) {
        a.drag = true;
        this.h.dragStart?.({ dial: false, x: e.clientX });
        this.h.drag?.({ dx: tx, x: e.clientX, dial: false });
      }
      return;
    }
    this.h.drag?.({ dx, x: e.clientX, dial: a.onDial });
  }

  up(e, cancelled = false) {
    const a = this.active;
    if (!a || e.pointerId !== a.id) return;
    this.active = null;
    if (a.drag) { this.h.dragEnd?.({ cancelled }); return; }
    const dist = Math.hypot(e.clientX - a.x0, e.clientY - a.y0);
    if (!cancelled && dist < 14 && performance.now() - a.t0 < 700) this.h.tap?.({ x: e.clientX, y: e.clientY });
  }
}
