import { W, H } from '../logic/config.js';

// One finger, relative: wherever the thumb lands, the Kettle copies its motion from there, so the thumb never
// covers the Kettle. Lifting the thumb leaves the Kettle where it is. No other gesture exists during play.
export class DragInput {
  constructor(el, getShip, getScale) {
    this.el = el; this.getShip = getShip; this.getScale = getScale;
    this.active = false; this.id = null; this.target = null; this.speed = 1.25; this.moved = 0;
    el.addEventListener('pointerdown', (e) => this.down(e));
    window.addEventListener('pointermove', (e) => this.move(e), { passive: true });
    window.addEventListener('pointerup', (e) => this.up(e));
    window.addEventListener('pointercancel', (e) => this.up(e));
  }
  down(e) {
    if (this.active) return;   // one finger only
    this.active = true; this.id = e.pointerId; this.moved = 0;
    const k = this.getShip();
    this.fx = e.clientX; this.fy = e.clientY; this.kx = k.x; this.ky = k.y;
    this.target = { x: k.x, y: k.y };
    try { this.el.setPointerCapture(e.pointerId); } catch { /* fine */ }
    e.preventDefault();
  }
  move(e) {
    if (!this.active || e.pointerId !== this.id) return;
    const s = this.getScale() * this.speed;
    let tx = this.kx + (e.clientX - this.fx) * s, ty = this.ky - (e.clientY - this.fy) * s;
    // past an edge, slide the anchor so that turning back moves the Kettle at once
    const cx = Math.min(W - 10, Math.max(10, tx)), cy = Math.min(H - 10, Math.max(10, ty));
    this.kx += cx - tx; this.ky += cy - ty;
    this.target = { x: cx, y: cy };
    this.moved += Math.abs(e.movementX || 0) + Math.abs(e.movementY || 0);
  }
  up(e) {
    if (e.pointerId !== this.id) return;
    this.active = false; this.id = null; this.target = null;
  }
  // re-anchor (after a pause or a sky change) so the Kettle does not jump
  reset() { this.active = false; this.id = null; this.target = null; }
}
