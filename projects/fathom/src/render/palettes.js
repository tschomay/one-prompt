// One palette per zone. Colours are sRGB hex; the shaders convert. `amb` is how much of the world is visible
// without Plink's own light (the Shallows are lit by the sun; the Trench by nothing).
export const PALETTES = {
  shallows: { bg: '#0f7f92', a: '#f4e2a6', b: '#58c9b9', amb: 0.66, caustic: 0.9, snow: '#e4fcff', propA: '#2ecb7a', propB: '#f0ff86', glowTint: '#ffffff', pool: 1.0 },
  kelp:     { bg: '#0b6368', a: '#c3d28f', b: '#2c9179', amb: 0.52, caustic: 0.65, snow: '#d2f6e6', propA: '#22a866', propB: '#c6f56e', glowTint: '#d8ffe8', pool: 1.0 },
  twilight: { bg: '#143560', a: '#7d8cc0', b: '#26437f', amb: 0.34, caustic: 0.3, snow: '#a7ccff', propA: '#ff6fa8', propB: '#ffc26b', glowTint: '#ffd9ee', pool: 1.05 },
  coral:    { bg: '#1c2b62', a: '#9a7cc2', b: '#3d2c80', amb: 0.34, caustic: 0.2, snow: '#c8b6ff', propA: '#ff6a9a', propB: '#ffd96b', glowTint: '#ffd0ea', pool: 1.05 },
  glass:    { bg: '#0b3250', a: '#63b4d1', b: '#18557f', amb: 0.3, caustic: 0.35, snow: '#bff2ff', propA: '#7fe3ff', propB: '#f2ffff', glowTint: '#d6f7ff', pool: 1.05 },
  shoals:   { bg: '#0a2a4c', a: '#52a0cf', b: '#134a80', amb: 0.3, caustic: 0.3, snow: '#a8e4ff', propA: '#70dcff', propB: '#ff9ce0', glowTint: '#d9f0ff', pool: 1.05 },
  undertow: { bg: '#0b2342', a: '#3f78a5', b: '#10406a', amb: 0.26, caustic: 0.15, snow: '#8fd0ff', propA: '#35f0cb', propB: '#2f74ff', glowTint: '#c8fff0', pool: 1.1 },
  chorus:   { bg: '#1a1244', a: '#6454ab', b: '#271c68', amb: 0.26, caustic: 0.15, snow: '#d6c4ff', propA: '#ffd45a', propB: '#ff9ce0', glowTint: '#ffeab8', pool: 1.1 },
  vents:    { bg: '#1c0e32', a: '#65406f', b: '#28123e', amb: 0.22, caustic: 0.0, snow: '#ffb987', propA: '#ff6a3d', propB: '#ffb35a', glowTint: '#ffd0a8', pool: 1.15 },
  midnight: { bg: '#070b26', a: '#233365', b: '#0b1234', amb: 0.15, caustic: 0.0, snow: '#7fa8ff', propA: '#5aa6ff', propB: '#c8e4ff', glowTint: '#cfe2ff', pool: 1.2 },
  trench:   { bg: '#050714', a: '#262648', b: '#0b0b1f', amb: 0.1, caustic: 0.0, snow: '#8b86d8', propA: '#b7a6e8', propB: '#6f60c0', glowTint: '#d9d0ff', pool: 1.25 },
  hearth:   { bg: '#04050e', a: '#221c36', b: '#09070f', amb: 0.1, caustic: 0.0, snow: '#ffb27a', propA: '#c4b2e6', propB: '#7a6ac4', glowTint: '#ffe6c8', pool: 1.25 },
};

export const ENEMY_COLORS = {
  drifter: '#ff4fd0', darter: '#ff7a3a', spitter: '#b9ff3a', glasshell: '#8ee8ff', swarmlet: '#ff9fcb',
  bloomer: '#a86bff', urchin: '#ff3b5c', singer: '#ffd45a', mama: '#ff6fd8',
};
export const PLINK_COLORS = { body: '#ff9a86', belly: '#ffe7c8', fin: '#ffc7b0', lure: '#fff0a0', eye: '#ffffff', pupil: '#1a1030' };

export const hex = (h) => [parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255];
