// Inline SVG icons, 40×40, drawn with currentColor so the upgrade cards can tint them. No image files.
const svg = (body, extra = '') => `<svg viewBox="0 0 40 40" width="100%" height="100%" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" ${extra}>${body}</svg>`;
export const ICONS = {
  fan: svg('<circle cx="20" cy="32" r="3" fill="currentColor"/><path d="M20 28 L8 9M20 28 L20 6M20 28 L32 9"/><circle cx="8" cy="9" r="2" fill="currentColor"/><circle cx="20" cy="6" r="2" fill="currentColor"/><circle cx="32" cy="9" r="2" fill="currentColor"/>'),
  rate: svg('<path d="M7 9l9 11-9 11M19 9l9 11-9 11M31 9l4 5-4 6" />'),
  power: svg('<path d="M20 4l4 11 11 5-11 5-4 11-4-11-11-5 11-5z" fill="currentColor" fill-opacity=".25"/>'),
  pierce: svg('<circle cx="11" cy="20" r="6"/><circle cx="29" cy="20" r="6"/><path d="M2 20h36M32 14l6 6-6 6"/>'),
  orbit: svg('<circle cx="20" cy="20" r="4.5" fill="currentColor"/><ellipse cx="20" cy="20" rx="15" ry="8" transform="rotate(-25 20 20)"/><circle cx="31.5" cy="14" r="3" fill="currentColor"/>'),
  swim: svg('<path d="M4 20c6-8 12-8 16 0s10 8 16 0"/><path d="M4 30c6-8 12-8 16 0s10 8 16 0" opacity=".55"/><path d="M30 8l6 4-6 4" />'),
  magnet: svg('<path d="M9 6v14a11 11 0 0022 0V6"/><path d="M9 12h7M24 12h7" stroke-width="4.5"/>'),
  glow: svg('<circle cx="20" cy="20" r="8" fill="currentColor" fill-opacity=".3"/><path d="M20 4v5M20 31v5M4 20h5M31 20h5M9 9l3.5 3.5M27.5 27.5L31 31M31 9l-3.5 3.5M12.5 27.5L9 31"/>'),
  pulse: svg('<circle cx="20" cy="20" r="4" fill="currentColor"/><circle cx="20" cy="20" r="10"/><circle cx="20" cy="20" r="17" opacity=".55"/>'),
  surprise: svg('<path d="M20 6l3.2 8.8 9.3.4-7.3 5.8 2.5 9-7.7-5.2-7.7 5.2 2.5-9-7.3-5.8 9.3-.4z" fill="currentColor" fill-opacity=".25"/>'),
  pause: svg('<path d="M14 9v22M26 9v22" stroke-width="4.5"/>'),
  play: svg('<path d="M12 8l20 12-20 12z" fill="currentColor"/>'),
  gear: svg('<circle cx="20" cy="20" r="5.5"/><path d="M20 3v5M20 32v5M3 20h5M32 20h5M8 8l3.5 3.5M28.5 28.5L32 32M32 8l-3.5 3.5M11.5 28.5L8 32"/>'),
  lock: svg('<rect x="9" y="18" width="22" height="16" rx="4"/><path d="M13 18v-5a7 7 0 0114 0v5"/>'),
  star: svg('<path d="M20 5l4.2 9.6 10.3 1-7.8 6.9 2.3 10.2-9-5.4-9 5.4 2.3-10.2-7.8-6.9 10.3-1z" fill="currentColor"/>'),
  sound: svg('<path d="M6 15h6l8-7v24l-8-7H6z" fill="currentColor" fill-opacity=".25"/><path d="M26 14c3 3.5 3 8.5 0 12M30 10c5.5 5.5 5.5 14.5 0 20"/>'),
  mute: svg('<path d="M6 15h6l8-7v24l-8-7H6z" fill="currentColor" fill-opacity=".25"/><path d="M27 15l8 10M35 15l-8 10"/>'),
  back: svg('<path d="M25 8L13 20l12 12"/>'),
  depth: svg('<path d="M20 5v26M12 23l8 9 8-9"/>'),
};
export const icon = (id) => ICONS[id] || '';
