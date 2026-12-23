// The moving halftone in the hero, after the one on hari.works.
export const GREY = { light: '#3a3f4d', dark: '#b4b9c4' }, BLUE = { light: '#2447ff', dark: '#5b78ff' };
// base: dot size left behind the text (0 leaves it empty). ripple: how much those dots swell with the wave.
export const LOOKS = {
  'halftone-clean': { base: 0, ripple: 0.9 },
  'halftone-grid': { base: 0.19, ripple: 0, faint: { light: 0.26, dark: 0.2 }, reach: 70 },
  'halftone-waves': { base: 0.26, ripple: 0.9 },
};
const PHASES = 24, SIZES = 16, SECONDS = 9;
const clamp = (v) => Math.min(1, Math.max(0, v));
const smooth = (v) => { const c = clamp(v); return c * c * (3 - 2 * c); };

// Dots sit on an even, tilted grid and shrink smoothly towards the text. Dots with the same size and place in the
// wave share one path, and only its line width moves.
export function dots(m, mode, { base, ripple, faint, reach = 0 }) {
  const W = m ? 480 : 880, H = m ? 510 : 300, gap = m ? 10.5 : 9.5, a = 0.42, groups = new Map();
  for (let i = -90; i < 90; i++) for (let j = -90; j < 90; j++) {
    const x = W / 2 + (i * Math.cos(a) - j * Math.sin(a)) * gap, y = H / 2 + (i * Math.sin(a) + j * Math.cos(a)) * gap;
    if (x < -8 || x > W + 8 || y < -8 || y > H + 8) continue;
    const ramp = m ? smooth((y - 165 + (x - 240) * 0.18) / 300) : smooth((x - 525 + reach + (y - H / 2) * 0.2) / (360 + reach));
    const size = Math.round((base + (1 - base) * ramp) * SIZES);
    if (!size) continue;
    const wave = (y + x * 0.34 + Math.sin(x / 88) * 20 + Math.sin(x / 47 + y / 95) * 9) / 142;
    const key = size + ' ' + Math.floor((((wave % 1) + 1) % 1) * PHASES);
    groups.set(key, (groups.get(key) ?? '') + 'M' + x.toFixed(1) + ' ' + y.toFixed(1) + 'h0');
  }
  return [...groups].map(([key, d]) => {
    const [size, phase] = key.split(' ').map(Number), s = size / SIZES, max = gap * 1.12 * s;
    const min = max * (1 - ripple - (0.9 - ripple) * smooth((s - base) * 3)), now = 0.5 + 0.5 * Math.cos(2 * Math.PI * phase / PHASES);
    const low = faint?.[mode] ?? 0.32, opacity = low + (1 - low) * smooth((s - (faint ? base : 0)) * 1.5);
    return '<path class="h" d="' + d + '" stroke-width="' + (min + (max - min) * now).toFixed(2) + '" opacity="' + opacity.toFixed(2) + '" style="--a:' + max.toFixed(2) + 'px;--b:' + min.toFixed(2) + 'px;animation-delay:-' + (SECONDS * (1 - phase / PHASES)).toFixed(2) + 's"/>';
  }).join('');
}

export const CSS = '.h{animation:h ' + SECONDS / 2 + 's cubic-bezier(.37,0,.63,1) infinite alternate}@keyframes h{from{stroke-width:var(--a)}to{stroke-width:var(--b)}}';
