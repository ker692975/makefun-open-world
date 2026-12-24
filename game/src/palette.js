// Dusk palette, fonts and small drawing helpers shared by the world renderer and the HUD.

export const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif';
export const FONT_SERIF = 'Georgia, "Times New Roman", "Noto Serif", serif';
export const TAU = Math.PI * 2;

export const PALETTE = {
 grass: '#7ba05a',
 grassDark: '#5f8a48',
 grassLight: '#93b565',
 townFloor: '#c9b78f',
 townFloorEdge: '#b3a07a',
 water: '#3f7f96',
 waterDeep: '#2f6680',
 waterLight: '#79b7c6',
 road: '#d9c9a3',
 roadEdge: '#a89270',
 roadLine: '#efe4c8',
 ink: '#2b2118',
 cream: '#fdf3dc',
 gold: '#ffc857',
 goldDeep: '#e89b2f',
 orange: '#f08a3c',
 rose: '#e0705a',
 text: '#fdf6e6',
 muted: '#cfc3ad',
 window: '#ffd98a',
 windowOff: '#4a4a58',
};

export function clamp(v, a, b) {
 return v < a ? a : v > b ? b : v;
}
export function lerp(a, b, t) {
 return a + (b - a) * t;
}
export function ease(t) {
 const c = t < 0 ? 0 : t > 1 ? 1 : t;
 return c * c * (3 - 2 * c);
}

/** Lighten (+) or darken (-) a #rrggbb colour by an amount in 0..255. */
export function shadeHex(hex, amt) {
 const h = hex.replace('#', '');
 const full = h.length === 3 ? h.split('').map((c) => c + c).join('') : h;
 const n = parseInt(full, 16);
 let r = (n >> 16) & 255;
 let g = (n >> 8) & 255; let b = n & 255;
 r = clamp(Math.round(r + amt), 0, 255);
 g = clamp(Math.round(g + amt), 0, 255);
 b = clamp(Math.round(b + amt), 0, 255);
 return '#' + ((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1);
}

/** The lantern glow colour as an 'rgba(r, g, b, ' fragment; append alpha and ')'. */
export function glowColor(strength) {
 const s = clamp(strength, 0, 1); const r = 255;
 const g = Math.round(lerp(206, 188, s));
 const b = Math.round(lerp(120, 88, s)); return 'rgba(' + r + ', ' + g + ', ' + b + ', ';
}

/**
* The sky wash and lamp strength for a day phase. 0 = clear golden afternoon, 1 = deep dusk with
* the lanterns at full burn and the fireflies out.
*/
export function dayState(phase) {
 const t = clamp(phase, 0, 1);
 const stops = [
  [0.0, 12, 20, 36, 0.0],
  [0.45, 128, 80, 50, 0.08],
  [0.7, 176, 88, 58, 0.16],
  [0.88, 108, 58, 92, 0.26],
  [1.0, 38, 32, 84, 0.36],
 ]; let a = stops[0];
 let b = stops[stops.length - 1]; let k = 0;
 for (let i = 0; i < stops.length - 1; i += 1) {
  if (t >= stops[i][0] && t <= stops[i + 1][0]) {
   a = stops[i]; b = stops[i + 1];
   k = (t - a[0]) / Math.max(1e-6, b[0] - a[0]); break;
  }
 }
 const r = Math.round(lerp(a[1], b[1], k));
 const g = Math.round(lerp(a[2], b[2], k));
 const bl = Math.round(lerp(a[3], b[3], k));
 const alpha = lerp(a[4], b[4], k);
 const glow = lerp(0.34, 1, clamp((t - 0.3) / 0.6, 0, 1));
 const fireflies = clamp((t - 0.62) / 0.3, 0, 1);
 return {
  t,
  wash: 'rgba(' + r + ', ' + g + ', ' + bl + ', ' + alpha.toFixed(3) + ')',
  glow,
  fireflies,
  night: clamp((t - 0.55) / 0.45, 0, 1),
 };
}
