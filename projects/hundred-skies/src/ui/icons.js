// Inline SVG icons, 40×40, drawn with currentColor so the fitting cards can tint them. No image files.
const svg = (body) => `<svg viewBox="0 0 40 40" width="100%" height="100%" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
const cog = (cx, cy, r) => {
  let d = '';
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; d += `M${(cx + Math.cos(a) * r).toFixed(1)} ${(cy + Math.sin(a) * r).toFixed(1)}L${(cx + Math.cos(a) * (r + 3.5)).toFixed(1)} ${(cy + Math.sin(a) * (r + 3.5)).toFixed(1)}`; }
  return `<circle cx="${cx}" cy="${cy}" r="${r}"/><circle cx="${cx}" cy="${cy}" r="${(r * 0.35).toFixed(1)}" fill="currentColor"/><path d="${d}" stroke-width="3.2"/>`;
};
export const ICONS = {
  barrels: svg('<rect x="9" y="12" width="7" height="22" rx="2"/><rect x="24" y="12" width="7" height="22" rx="2"/><path d="M12.5 9V4M27.5 9V4" stroke-width="3.4"/><path d="M6 30h28" />'),
  gears: svg(cog(14, 24, 7) + cog(28, 13, 5)),
  shot: svg('<path d="M20 4c5 5 6 12 6 18v8H14v-8c0-6 1-13 6-18z" fill="currentColor" fill-opacity=".25"/><path d="M14 30h12M16 35h8"/>'),
  drill: svg('<path d="M20 3l7 12-7 22-7-22z" fill="currentColor" fill-opacity=".2"/><path d="M14.5 13l11 4M14 20l10 4M16 27l7 3"/>'),
  cogs: svg('<circle cx="20" cy="20" r="4" fill="currentColor"/><circle cx="20" cy="20" r="13" stroke-dasharray="3 4"/>' + cog(31, 11, 3.2) + cog(9, 29, 3.2)),
  boiler: svg('<rect x="10" y="14" width="20" height="20" rx="6"/><path d="M14 10c0-3 3-3 3-6M20 10c0-3 3-3 3-6M26 10c0-3 3-3 3-6"/><circle cx="20" cy="24" r="4"/><path d="M20 24l2-2"/>'),
  lode: svg('<path d="M9 6v14a11 11 0 0022 0V6"/><path d="M9 12h7M24 12h7" stroke-width="4.5"/>'),
  plate: svg('<path d="M20 4l13 5v10c0 9-6 14-13 17C13 33 7 28 7 19V9z" fill="currentColor" fill-opacity=".2"/><circle cx="14" cy="13" r="1.4" fill="currentColor"/><circle cx="26" cy="13" r="1.4" fill="currentColor"/><path d="M20 12v14M14 19h12"/>'),
  surprise: svg('<path d="M20 6l3.2 8.8 9.3.4-7.3 5.8 2.5 9-7.7-5.2-7.7 5.2 2.5-9-7.3-5.8 9.3-.4z" fill="currentColor" fill-opacity=".25"/>'),
};
export const icon = (id) => ICONS[id] || '';
// Pim's carrier pigeon for the act notes
export const PIGEON = `<svg class="pigeon" viewBox="0 0 96 72" aria-hidden="true"><g stroke="#24160c" stroke-width="3" stroke-linejoin="round" stroke-linecap="round">
<path d="M14 40c10-14 30-18 48-12l18-8-6 14c4 10-4 22-22 24-18 2-32-6-38-18z" fill="#c9cbd6"/>
<path d="M36 34c8-16 22-26 40-28-4 14-14 26-32 32z" fill="#9ea2b4"/>
<circle cx="74" cy="30" r="9" fill="#c9cbd6"/><circle cx="76" cy="28" r="2" fill="#24160c" stroke="none"/>
<path d="M83 30l9 3-9 3z" fill="#e8b23a"/><path d="M30 58l-4 10M40 59l0 10"/>
<rect x="40" y="46" width="14" height="10" rx="2" fill="#f8efd9" transform="rotate(-8 47 51)"/></g></svg>`;
