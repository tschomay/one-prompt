// One finger, anywhere: a floating stick whose origin is wherever the thumb lands. Release = hold still.
// Keyboard (arrows / WASD) works on desktop. Output is a vector in screen space; screen-down is +y, which is the sim's +y.
const MAX_R = 54;   // px of drag for full speed
const FOLLOW = 1.0; // the origin trails the thumb once it is dragged past MAX_R, so a long swipe never "runs out"

export function createInput(target, hooks = {}) {
  const st = { x: 0, y: 0, active: false, ox: 0, oy: 0, tx: 0, ty: 0, id: null };
  const keys = new Set();
  const isUi = (el) => el && el.closest && el.closest('[data-ui]');

  function down(e) {
    if (st.active || isUi(e.target)) return;
    st.active = true; st.id = e.pointerId; st.ox = st.tx = e.clientX; st.oy = st.ty = e.clientY; st.x = st.y = 0;
    try { target.setPointerCapture(e.pointerId); } catch { /* synthetic events may not be capturable */ }
    hooks.onDown && hooks.onDown(st);
  }
  function move(e) {
    if (!st.active || e.pointerId !== st.id) return;
    st.tx = e.clientX; st.ty = e.clientY;
    let dx = st.tx - st.ox, dy = st.ty - st.oy; const m = Math.hypot(dx, dy);
    if (m > MAX_R) { const k = (m - MAX_R) * FOLLOW / m; st.ox += dx * k; st.oy += dy * k; dx = st.tx - st.ox; dy = st.ty - st.oy; }
    const mm = Math.hypot(dx, dy) || 1, f = Math.min(1, mm / MAX_R);
    st.x = (dx / mm) * f; st.y = (dy / mm) * f;
    hooks.onMove && hooks.onMove(st);
  }
  function up(e) {
    if (!st.active || (e && e.pointerId !== st.id)) return;
    st.active = false; st.id = null; st.x = st.y = 0; hooks.onUp && hooks.onUp(st);
  }
  target.addEventListener('pointerdown', down);
  target.addEventListener('pointermove', move);
  target.addEventListener('pointerup', up);
  target.addEventListener('pointercancel', up);
  target.addEventListener('lostpointercapture', up);
  target.addEventListener('contextmenu', (e) => e.preventDefault());
  const kd = (e) => { const k = e.key.toLowerCase(); if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'w', 'a', 's', 'd'].includes(k)) { keys.add(k); if (k.startsWith('arrow')) e.preventDefault(); } if (k === 'escape' || k === 'p') hooks.onPause && hooks.onPause(); };
  const ku = (e) => keys.delete(e.key.toLowerCase());
  addEventListener('keydown', kd); addEventListener('keyup', ku);
  addEventListener('blur', () => { keys.clear(); up(); });

  return {
    state: st,
    /** current steering vector, merging touch and keyboard */
    vec() {
      if (st.active) return { x: st.x, y: st.y };
      let x = 0, y = 0;
      if (keys.has('arrowleft') || keys.has('a')) x -= 1; if (keys.has('arrowright') || keys.has('d')) x += 1;
      if (keys.has('arrowup') || keys.has('w')) y -= 1; if (keys.has('arrowdown') || keys.has('s')) y += 1;
      const m = Math.hypot(x, y) || 1; return { x: x / m * (x || y ? 1 : 0), y: y / m * (x || y ? 1 : 0) };
    },
    release: up,
  };
}
