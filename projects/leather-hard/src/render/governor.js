// The resolution governor. While a phone runs slow it steps the render scale down, and while there is headroom it
// steps back up. Pure: feed it frame times and it says which scale to render at, so it is tested without a GPU.

export function createGovernor({
  max = 2, // the top scale, in device pixels per CSS pixel
  min = 1, // the lowest scale the governor reaches
  step = 0.25, // one notch
  slow = 1 / 50, // frame times averaging longer than this are slow
  fast = 1 / 58, // frame times averaging shorter than this have headroom
  settle = 2, // seconds a condition holds before the scale moves; stepping back up waits twice as long
  grace = 2, // seconds after a room builds whose first frames compile shaders; they are not judged
} = {}) {
  let top = max;
  let scale = max;
  let avg = 1 / 60;
  let graceLeft = grace;
  let slowFor = 0;
  let fastFor = 0;

  return {
    get scale() {
      return scale;
    },
    // A new room: its first frames are not judged.
    restart() {
      graceLeft = grace;
      slowFor = 0;
      fastFor = 0;
    },
    // A new ceiling, when the graphics setting or the device changes: start there.
    reset(next) {
      top = next;
      scale = next;
      avg = 1 / 60;
      this.restart();
    },
    // One frame of dt seconds. Returns the scale to render the next frame at.
    tick(dt) {
      if (graceLeft > 0) {
        graceLeft -= dt;
        return scale;
      }
      avg += (dt - avg) * Math.min(1, dt * 3);
      if (avg > slow) {
        slowFor += dt;
        fastFor = 0;
      } else if (avg < fast) {
        fastFor += dt;
        slowFor = 0;
      } else {
        slowFor = 0;
        fastFor = 0;
      }
      if (slowFor >= settle && scale > min) {
        scale = Math.max(min, scale - step);
        slowFor = 0;
      } else if (fastFor >= settle * 2 && scale < top) {
        scale = Math.min(top, scale + step);
        fastFor = 0;
      }
      return scale;
    },
  };
}
