import { readFileSync } from 'node:fs';

const HAND = JSON.parse(readFileSync(new URL('./handwriting.json', import.meta.url), 'utf8')); // the letter, as outlines
const AMBER = '#e5a100', INK = '#10121a';
const SUN = 'M7 20a9 9 0 0 1 18 0Q16 18.4 7 20Z', HORIZON = 'M1 23Q16 17.2 31 23Q16 20.2 1 23Z';

// The bare sun mark, with its horizon in the card's text colour.
export const appIcon = (ink, x, y, w) => `<g transform="translate(${x} ${y}) scale(${(w / 30).toFixed(3)}) translate(-1 -11)"><path d="${SUN}" fill="${AMBER}"/><path d="${HORIZON}" fill="${ink}"/></g>`;

const T = 12;
const TYPED = [[3, 15], [17, 31], [33, 45]]; // when each line is written, in % of the loop

// The app's writing screen: a letter is written, a delivery date picked, and the page is sealed.
// Without animation it rests on the last moment: written, picked and sealed.
const css = (p, widths) => `${widths.map((w, i) => `.w${i}{animation:w${i} ${T}s linear infinite}@keyframes w${i}{0%,${TYPED[i][0]}%,99%,100%{transform:translateX(${-w - 8}px)}${TYPED[i][1]}%,98.9%{transform:none}}`).join('')}
.caret{opacity:0;animation:caret ${T}s linear infinite}@keyframes caret{0%{opacity:1;transform:none}${widths.map((w, i) => `${TYPED[i][0]}%{opacity:1;transform:translate(0,${i * p.gap}px)}${TYPED[i][1]}%{opacity:1;transform:translate(${w + 5}px,${i * p.gap}px)}`).join('')}47%{opacity:1;transform:translate(${widths.at(-1) + 5}px,${(widths.length - 1) * p.gap}px)}47.5%,100%{opacity:0;transform:translate(${widths.at(-1) + 5}px,${(widths.length - 1) * p.gap}px)}}
.t{animation:${T}s cubic-bezier(.65,0,.35,1) infinite}
.pick{animation-name:pick}@keyframes pick{0%,48%,98%,100%{transform:translate(${p.from[0]}px,${p.from[1]}px)}52%,95%{transform:none}}
.send{transform-box:fill-box;transform-origin:center;animation-name:send}@keyframes send{0%,57%,62%,100%{transform:none}59.5%{transform:scale(.95)}}
.seal{transform-box:fill-box;transform-origin:center;animation:seal ${T}s cubic-bezier(.22,1,.36,1) infinite}@keyframes seal{0%,61.5%{opacity:0;transform:scale(1.7)}66%,94%{opacity:1;transform:none}97%,100%{opacity:0;transform:none}}
.ink{animation-name:ink}@keyframes ink{0%,94%{opacity:1}98%,100%{opacity:0}}`;

// Same shape as the other project art, plus the panel size: wide on desktop, the usual card size on phones.
export const bythetime = (m, mode) => {
  const p = m
    ? { w: 424, h: 280, sheet: [24, 28, 376], text: [44, 68], size: 24, gap: 36, rule: 336, lines: 3, opt: [[44, 168], [160, 168], [276, 168]], names: ['1 year', '3 years', '5 years'], ow: 104, oh: 38, from: [-232, 0], send: [44, 218, 336, 42], seal: [356, 128, 24] }
    : { w: 860, h: 300, sheet: [56, 36, 748], text: [90, 92], size: 32, gap: 48, rule: 408, lines: 5, opt: [[556, 92], [668, 92], [556, 144], [668, 144]], names: ['6 months', '1 year', '3 years', '5 years'], ow: 104, oh: 44, from: [0, -52], send: [556, 208, 216, 50], seal: [458, 236, 34] };
  const k = p.size / HAND.em, widths = HAND.lines.map((l) => Math.round(l.w * k)), [sx, sy, sw] = p.sheet, [x, y] = p.text, f = m ? 16 : 17, last = p.opt.at(-1);
  const box = ([bx, by], attrs) => `<rect x="${bx}" y="${by}" width="${p.ow}" height="${p.oh}" rx="10" ${attrs}/>`;
  const [bx, by, bw, bh] = p.send, [cx, cy, r] = p.seal;
  return { w: p.w, h: p.h, bg: mode === 'dark' ? '#4577bd' : '#a9ccff', css: css(p, widths), body: `<rect x="${sx}" y="${sy}" width="${sw}" height="${p.h}" rx="14" fill="#fff" fill-opacity=".45" transform="rotate(${m ? -2.4 : -1.4} ${p.w / 2} ${p.h})"/><rect x="${sx}" y="${sy}" width="${sw}" height="${p.h}" rx="14" fill="#fff"/>
<g fill="#e3e6ee">${Array.from({ length: p.lines }, (_, i) => `<rect x="${x}" y="${y + 9 + i * p.gap}" width="${p.rule}" height="1.500"/>`).join('')}${m ? '' : `<rect x="526" y="${sy}" width="1.500" height="${p.h}"/>`}</g>
<g class="t ink">${HAND.lines.map((l, i) => `<clipPath id="l${i}"><rect class="w${i}" x="${x - 4}" y="${y - p.size + i * p.gap}" width="${widths[i] + 8}" height="${p.size * 1.4}"/></clipPath><g clip-path="url(#l${i})"><path transform="translate(${x} ${y + i * p.gap}) scale(${k.toFixed(5)})" d="${l.d}" fill="${INK}"/></g>`).join('')}</g>
<rect class="caret" x="${x}" y="${y - p.size * 0.72}" width="2.500" height="${p.size * 0.95}" rx="1.200" fill="${AMBER}"/>
${m ? '' : `<text x="556" y="74" class="text" font-size="18" fill="#4b5060">Deliver in</text>`}${p.opt.map((o) => box(o, 'fill="#f3f5f9"')).join('')}<g class="t pick">${box(last, 'fill="#ffe3a8"')}</g>
${p.opt.map(([ox, oy], i) => `<text x="${ox + p.ow / 2}" y="${oy + p.oh / 2 + 6}" text-anchor="middle" class="bold" font-size="${f}" fill="${INK}">${p.names[i]}</text>`).join('')}
<g class="t send"><rect x="${bx}" y="${by}" width="${bw}" height="${bh}" rx="12" fill="${INK}"/><text x="${bx + bw / 2}" y="${by + bh / 2 + 6.5}" text-anchor="middle" class="bold" font-size="${f + 2}" fill="#fff">Send to future</text></g>
<g class="seal"><circle cx="${cx}" cy="${cy}" r="${r}" fill="${AMBER}"/><g transform="translate(${cx} ${cy}) scale(${r / 24}) translate(-16 -17.500)" fill="#fff"><path d="${SUN}"/><path d="${HORIZON}"/></g></g>` };
};
