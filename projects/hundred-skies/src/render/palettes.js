// Colours are authored in sRGB hex and used as-is by the custom shaders (no linear workflow, no float targets).

// Enemy bullets: every one has a dark outline, a coloured body and a white core. Indices match logic/kinds.js C.
export const BULLET_COLS = [
  '#ff4f8b', // rose
  '#ffb21f', // saffron
  '#27d3ff', // cyan
  '#8fc8ff', // rain
  '#9be22e', // lime
  '#b072ff', // violet
  '#ff3b2f', // scarlet
  '#c9f2ff', // ice
  '#ffd84a', // gold
  '#4dffb5', // aurora
];
export const OUTLINE = '#141026';

// One palette per act. sky* = the band of air around the play layer; ground = what we look down on.
// kiteA / kiteB / patch colour the Kettle: its spine stripe, its canvas envelope and its glowing core.
export const ACT_PAL = [
  { name: 'dawn', hazeAmt: 0.7, dark: 0, skyTop: '#ffd7a8', skyBot: '#f59a7d', haze: '#ffcfa6', cloud: '#fff3e6', cloudShade: '#f0b9a4', ground: 'roofs', light: '#fff1d6', kiteA: '#1f8a84', kiteB: '#f3e7c8', patch: '#ff5a3d' },
  { name: 'market', hazeAmt: 0.66, dark: 0, skyTop: '#ffe6b0', skyBot: '#f0c27a', haze: '#ffe3b5', cloud: '#fffaf0', cloudShade: '#ecc79a', ground: 'awnings', light: '#fff6dc', kiteA: '#1f8a84', kiteB: '#f3e7c8', patch: '#ff5a3d' },
  { name: 'cumulus', hazeAmt: 0.45, dark: 0, skyTop: '#bfe4ff', skyBot: '#7fbdf2', haze: '#d6efff', cloud: '#ffffff', cloudShade: '#b9d2ec', ground: 'cloudsea', light: '#ffffff', kiteA: '#1f8a84', kiteB: '#f3e7c8', patch: '#ff5a3d' },
  { name: 'hail', hazeAmt: 0.5, dark: 0, skyTop: '#b5b8d6', skyBot: '#7d7fa8', haze: '#c4c6e0', cloud: '#e8e9f5', cloudShade: '#9a9cc0', ground: 'hailclouds', light: '#eef0ff', kiteA: '#1f8a84', kiteB: '#f3e7c8', patch: '#ff5a3d' },
  { name: 'thunder', hazeAmt: 0.45, dark: 1, skyTop: '#4b4a86', skyBot: '#2a2752', haze: '#5b5a96', cloud: '#8c8ac2', cloudShade: '#3d3a6e', ground: 'thunder', light: '#d9d6ff', kiteA: '#2fb3a8', kiteB: '#f3e7c8', patch: '#ff5a3d' },
  { name: 'festival', hazeAmt: 0.35, dark: 1, skyTop: '#2a1a4a', skyBot: '#120c26', haze: '#3a2460', cloud: '#5a3e80', cloudShade: '#24163e', ground: 'festival', light: '#ffd9a8', kiteA: '#2fb3a8', kiteB: '#f3e7c8', patch: '#ff5a3d' },
  { name: 'river', hazeAmt: 0.6, dark: 0, skyTop: '#bdf0e4', skyBot: '#5cc1b4', haze: '#d4f6ee', cloud: '#ffffff', cloudShade: '#a9dcd2', ground: 'river', light: '#ffffff', kiteA: '#1f8a84', kiteB: '#f3e7c8', patch: '#ff5a3d' },
  { name: 'jet', hazeAmt: 0.45, dark: 0, skyTop: '#7fb0ff', skyBot: '#2f5fd6', haze: '#a8c8ff', cloud: '#f4f8ff', cloudShade: '#8fb0e8', ground: 'jetstream', light: '#ffffff', kiteA: '#2fb3a8', kiteB: '#f3e7c8', patch: '#ff5a3d' },
  { name: 'aurora', hazeAmt: 0.35, dark: 1, skyTop: '#16284a', skyBot: '#0a1226', haze: '#203a5e', cloud: '#38507a', cloudShade: '#142140', ground: 'aurora', light: '#cfffe9', kiteA: '#2fb3a8', kiteB: '#f3e7c8', patch: '#ff5a3d' },
  { name: 'monsoon', hazeAmt: 0.5, dark: 0, skyTop: '#7c8a96', skyBot: '#3f4c58', haze: '#95a2ac', cloud: '#c9d2d8', cloudShade: '#5d6a76', ground: 'monsoon', light: '#f2f6f8', kiteA: '#1f8a84', kiteB: '#f3e7c8', patch: '#ff5a3d' },
];

// The last sky clears to gold: the festival hill at home.
export const HOME_PAL = { name: 'home', hazeAmt: 0.6, dark: 0, skyTop: '#ffe0a0', skyBot: '#f7a46a', haze: '#ffe7b8', cloud: '#fff7e8', cloudShade: '#f2c08e', ground: 'home', light: '#fff4d8', kiteA: '#1f8a84', kiteB: '#f3e7c8', patch: '#ff5a3d' };

export function hex(c) {
  const n = parseInt(c.slice(1), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}
