// Every tunable number of the simulation lives here. Units: playfield units (360 × 640), seconds.
export const W = 360;
export const H = 640;
export const DT = 1 / 60;

export const KITE = {
  hitR: 3.6,        // the knot at the kite's centre: the only part that can be hit
  grazeR: 20,       // bullets passing this close (and missing) are grazes
  speed: 640,       // max kite speed toward the finger's target, units/s
  startX: W / 2,
  startY: 130,
  margin: 10,       // how close to the field edge the kite may go
};

export const TAIL = {
  base: 460,        // tail length with no ribbons and no grazes
  perRibbon: 12,    // each boss beaten adds a ribbon to the tail
  grazeGain: 6,     // tail length per graze
  grazeMax: 180,    // most extra length grazes can add
  decay: 9,         // graze length lost per second
  minArea: 1400,    // a loop must enclose at least this much sky (≈ a circle of r 21)
  step: 3,          // tail sample spacing
};

export const LIFE = {
  hearts: 4,        // ribbons the kite can lose before the sky is lost
  invuln: 2.0,      // seconds of grace after a hit
  mercyR: 95,       // bullets this close are blown away when the kite is hit
  breath: 1.2,      // grace after a resume or the start of a sky
};

// Assist ("Kind Wind"). It changes the player's side and the pattern density; it never slows the enemy world.
export const ASSIST = {
  off:  { id: 'off',  density: 1.0,  hearts: 0, nudge: 0,   hitR: 1.0 },
  kind: { id: 'kind', density: 0.62, hearts: 2, nudge: 1.0, hitR: 0.8 },
};

export const MAX_BULLETS = 2400;
export const BULLET_ARM = 0.2;   // a freshly thrown bullet is harmless (and drawn faint) for this long
export const BOOST = { hearts: 2, tail: 60 };   // help tier 3: "Pim's tailwind" for one sky
