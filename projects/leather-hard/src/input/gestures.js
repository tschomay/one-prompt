// One-thumb gestures (docs/design.md § Controls). classifyGesture is pure, so the rules are unit-tested.
// createGestureController reads pointer events, one finger at a time, and calls the handlers with screen
// points. The game turns them into world directions, so the gestures themselves are symmetric.

export const GESTURE = Object.freeze({
  tapPx: 18, tapMs: 350,
  swipePx: 36, swipeMs: 300, swipeMsAssist: 450,
  pullPx: 40, pullMs: 300, pullMaxPx: 150,
});

// The kind of a finished gesture, from how far the finger went (px) and how long it took (ms).
// Order matters: a tap is first, then a swipe (the dodge), then a pull (the sling).
export function classifyGesture({ px, ms, assist = false }) {
  if (px <= GESTURE.tapPx && ms <= GESTURE.tapMs) return 'tap';
  if (px >= GESTURE.swipePx && ms <= (assist ? GESTURE.swipeMsAssist : GESTURE.swipeMs)) return 'swipe';
  if (px >= GESTURE.pullPx && ms > GESTURE.pullMs) return 'pull';
  return 'none';
}

// The sling's power, from how far the thumb was pulled back: 0 at the start, 1 at pullMaxPx.
export function pullPower(px) {
  return Math.min(1, Math.max(0, px / GESTURE.pullMaxPx));
}

// Reads one finger at a time. Handlers receive screen points:
//   onTap(x, y)                          a tap
//   onSwipe(x0, y0, x1, y1)              a quick swipe: a dodge in its direction
//   onPull(x0, y0, x, y, power)          the thumb is pulled back and held: the aim preview
//   onRelease(x0, y0, x, y, power)       the pull is let go: sling opposite the pull
//   onPullEnd()                          the preview ends (released, or cancelled)
// `assist()` says whether the Damp cloth is on (it lengthens the swipe window). `accept(ev)` filters
// the pointer-down events (for example, not when a sheet is open).
export function createGestureController(el, handlers, { assist = () => false, accept = () => true } = {}) {
  let a = null; // { id, x0, y0, x, y, t0, pulling }
  const now = () => performance.now();

  function onDown(ev) {
    if (a || (ev.button !== undefined && ev.button > 0)) return;
    if (!accept(ev)) return;
    a = { id: ev.pointerId, x0: ev.clientX, y0: ev.clientY, x: ev.clientX, y: ev.clientY, t0: now(), pulling: false };
    try {
      el.setPointerCapture(ev.pointerId);
    } catch (_) {
      // some browsers refuse capture for synthetic events; the window listeners still see the moves
    }
  }

  function onMove(ev) {
    if (!a || ev.pointerId !== a.id) return;
    a.x = ev.clientX;
    a.y = ev.clientY;
    const px = Math.hypot(a.x - a.x0, a.y - a.y0);
    const ms = now() - a.t0;
    const pulling = classifyGesture({ px, ms, assist: assist() }) === 'pull';
    if (pulling) handlers.onPull?.(a.x0, a.y0, a.x, a.y, pullPower(px));
    else if (a.pulling) handlers.onPullEnd?.();
    a.pulling = pulling;
  }

  function onUp(ev) {
    if (!a || ev.pointerId !== a.id) return;
    const cur = a;
    a = null;
    cur.x = ev.clientX;
    cur.y = ev.clientY;
    const px = Math.hypot(cur.x - cur.x0, cur.y - cur.y0);
    const ms = now() - cur.t0;
    if (cur.pulling) handlers.onPullEnd?.();
    const kind = classifyGesture({ px, ms, assist: assist() });
    if (kind === 'tap') handlers.onTap?.(cur.x, cur.y);
    else if (kind === 'swipe') handlers.onSwipe?.(cur.x0, cur.y0, cur.x, cur.y);
    else if (kind === 'pull') handlers.onRelease?.(cur.x0, cur.y0, cur.x, cur.y, pullPower(px));
  }

  function onCancel(ev) {
    if (!a || ev.pointerId !== a.id) return;
    const wasPulling = a.pulling;
    a = null;
    if (wasPulling) handlers.onPullEnd?.();
  }

  el.addEventListener('pointerdown', onDown);
  window.addEventListener('pointermove', onMove);
  window.addEventListener('pointerup', onUp);
  window.addEventListener('pointercancel', onCancel);

  return {
    destroy() {
      el.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onCancel);
    },
  };
}
