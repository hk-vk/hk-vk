#!/usr/bin/env node
// Draws the README from live GitHub data. Everything is animated SVG; there is no artwork to edit by hand.
import { readFile, writeFile, rm, readdir } from 'node:fs/promises';
import { execSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CSS as HALFTONE_CSS, GREY, LOOKS, dots } from './halftone.mjs';
import { appIcon, bythetime } from './bythetime.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'assets');
const LOGIN = 'hk-vk';
const NAME = 'Harikrishnan V K';
const INTRO = ["I'm a software developer from India.", 'I build apps I wish existed.'];
// The main project. Its repo is private, so the card only links to the website.
const MAIN = { title: 'ByTheTime', text: 'Write a letter to your future self or someone you love, and choose the day it opens.', url: 'https://bythetime.app' };
const PROJECTS = [
  { repo: 'unabridged', title: 'Unabridged', text: 'A native Audible player for Mac, Windows and Linux, with offline downloads and text that follows along.', url: 'https://unabridged.hari.works', art: unabridged },
  { repo: 'badgebar', title: 'BadgeBar', text: 'Puts unread counts in your Mac menu bar, one icon per app. Right-click an icon to read new messages.', url: 'https://badgebar.hari.works', art: badgebar },
  { repo: 'txtskills', title: 'txtskills', text: 'Turns any docs with an llms.txt into a skill you install with one command in Claude Code, Cursor or Copilot.', url: 'https://txtskills.hari.works', art: txtskills },
  { repo: 'pi-connect', title: 'pi-connect', text: 'One /connect command to sign in to 15+ AI providers in the Pi coding agent, by browser or API key.', url: 'https://www.npmjs.com/package/pi-connect', site: 'View on npm', art: piConnect },
];

// FIRST leads the list, then every other repo with a description here or on GitHub, newest push first, up to MORE.
const MORE = 6;
const FIRST = ['gittalks'];
const SHORT = {
  gittalks: 'Turns any GitHub repo into a podcast that explains how its code works',
  'pi-packages': 'Pi coding agent extensions for packages, skills and themes',
  codexpilot: 'A Codex CLI fork that runs on your GitHub Copilot subscription',
  'cricket-score-widget': 'Live cricket scores in an always-on-top window for Windows',
  yeah: 'Checks Malayalam news for fakes using its text, images and links',
  pdfX: 'Merge, split and compress PDFs in your browser, with nothing uploaded',
};
const HIDE = ['hk-vk', 'homebrew-tap', 'unabridged-site', 'portfolio', 'skills'];

const THEMES = {
  light: { ink: '#10121a', soft: '#4b5060',
    blue: '#2447ff', coral: '#ff6242', yellow: '#ffc629', green: '#0b7a55', star: '#e59a00', card: '#f3f5f9', rule: '#ffffff' },
  dark: { ink: '#f3f5fc', soft: '#a9afc0',
    blue: '#2038c4', coral: '#d8452a', yellow: '#eeb013', green: '#0a6447', star: '#ffcb3d', card: '#171b24', rule: '#0d1117' },
};

const ICONS = JSON.parse(await readFile(join(OUT, 'icons.json'), 'utf8')); // language logos, from Simple Icons
const token = process.env.GITHUB_TOKEN || execSync('gh auth token').toString().trim();
const GLYPHS = JSON.parse(await readFile(join(OUT, 'glyphs.json'), 'utf8')); // Bricolage Grotesque outlines and kerning, 1000 units per em

async function api(path) {
  const res = await fetch('https://api.github.com' + path, {
    headers: { Authorization: `Bearer ${token}`, 'User-Agent': 'readme-art', Accept: 'application/vnd.github+json' },
  });
  if (!res.ok) throw new Error(`${path} -> ${res.status}`);
  return res.json();
}

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const kern = (font, a, b) => GLYPHS[font].kern[a + b] ?? 0;
const width = (font, s, size) => [...s].reduce((w, c, i, all) => w + (GLYPHS[font][c] ?? GLYPHS[font].n).w + kern(font, c, all[i + 1]), 0) / 1000 * size;
const cut = (font, s, size, max) => {
  if (width(font, s, size) <= max) return s;
  const words = s.split(' ');
  while (words.length > 1 && width(font, words.join(' ') + '...', size) > max) words.pop();
  return words.join(' ').replace(/[\s,.:;]+$/, '') + '...';
};
const STAR = Array.from({ length: 10 }, (_, i) => {
  const a = (i * Math.PI) / 5 - Math.PI / 2, r = i % 2 ? 4.7 : 9.6;
  return (r * Math.cos(a)).toFixed(2) + ' ' + (r * Math.sin(a)).toFixed(2);
}).join('L');
const star = (t, x, y) => `<path d="M${STAR}Z" transform="translate(${x.toFixed(1)} ${y})" fill="${t.star}" stroke="${t.star}" stroke-width="2.4" stroke-linejoin="round"/>`;
const starCount = (t, n, x, y) => n ? `<text x="${x}" y="${y + 7.5}" text-anchor="end" class="bold" font-size="22" fill="${t.ink}">${n}</text>${star(t, x - width('bold', String(n), 22) - 18, y)}` : '';
const logo = (t, lang, x, y, size) => ICONS[lang] ? `<path d="${ICONS[lang]}" transform="translate(${x.toFixed(1)} ${y - size / 2}) scale(${size / 24})" fill="${t.soft}"/>` : '';
// App logos live in assets/logos as <repo>-light, <repo>-dark or <repo>. Icons in the macOS style carry a clear margin, so they are drawn larger.
const LOGOS = Object.fromEntries(await Promise.all((await readdir(join(OUT, 'logos'))).filter((f) => /\.(png|svg)$/.test(f)).map(async (f) => [
  f.replace(/\.\w+$/, ''),
  `data:image/${f.endsWith('svg') ? 'svg+xml' : 'png'};base64,${(await readFile(join(OUT, 'logos', f))).toString('base64')}`,
])));
const MARGIN = /^(app-|unabridged|hari\.works)/;
const image = (name, x, y, size, attrs = '') => {
  const s = MARGIN.test(name) ? size * 1.23 : size, o = (s - size) / 2;
  return `<image x="${(x - o).toFixed(1)}" y="${(y - o).toFixed(1)}" width="${s.toFixed(1)}" height="${s.toFixed(1)}" href="${LOGOS[name]}" ${attrs}/>`;
};
const appLogo = (repo, mode) => [`${repo}-${mode}`, repo].find((k) => LOGOS[k]);
// Text is drawn as shapes, so no image has to carry a font.
const outline = (body) => body.replace(/<text ([^>]*)>([^<]*)<\/text>/g, (_, attrs, content) => {
  const take = (name) => { const m = attrs.match(new RegExp('(?:^|\\s)' + name + '="([^"]*)"')); attrs = attrs.replace(m?.[0] ?? '', ''); return m?.[1]; };
  const s = content.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&');
  const classes = take('class').split(' '), font = classes.find((c) => GLYPHS[c]), rest = classes.filter((c) => c !== font).join(' ');
  const size = +take('font-size'), k = size / 1000, gap = +(take('letter-spacing') ?? 0) / k;
  const total = width(font, s, 1000) + gap * ([...s].length - 1);
  let x = { middle: -total / 2, end: -total }[take('text-anchor')] ?? 0, d = '';
  for (const [i, c] of [...s].entries()) {
    const g = GLYPHS[font][c] ?? GLYPHS[font].n;
    for (const [mx, my, path] of g.p) d += `M${Math.round(mx + x)} ${my}${path}`;
    x += g.w + gap + kern(font, c, s[i + 1]);
  }
  return `<path${rest ? ` class="${rest}"` : ''} transform="translate(${+(take('x') ?? 0)} ${+(take('y') ?? 0)}) scale(${k})" d="${d}"${attrs.trim() ? ' ' + attrs.trim() : ''}/>`;
});
const range = (n) => Array.from({ length: n }, (_, i) => i);
const svg = (w, h, label, css, body, x0 = 0) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="${x0} 0 ${w} ${h}" role="img" aria-label="${esc(label)}"><style>.still{display:none}${css}@media (prefers-reduced-motion:reduce){*{animation:none!important}.moving,.s,.dock{display:none}.still{display:inline}.mini{opacity:1}.hop{transform:translate(var(--x),var(--y)) scale(.74)}}</style>${outline(body)}</svg>\n`;

function hero(t, m, mode) {
  const W = m ? 480 : 880, H = m ? 510 : 300, x = m ? 34 : 44, y = m ? 78 : 128;
  return svg(W, H, `${NAME}. ${INTRO.join(' ')}`, HALFTONE_CSS, `<clipPath id="c"><rect width="${W}" height="${H}" rx="20"/></clipPath>
<g clip-path="url(#c)"><rect width="${W}" height="${H}" fill="${t.card}"/><g fill="none" stroke="${GREY[mode]}" stroke-linecap="round">${dots(m, mode, LOOKS['halftone-grid'])}</g></g>
<text x="${x}" y="${y}" class="bold" font-size="${m ? 56 : 78}" letter-spacing="${m ? -1.1 : -1.6}" fill="${t.ink}">${esc(NAME)}</text>
${INTRO.map((l, i) => `<text x="${x + 1}" y="${y + (m ? 47 : 54) + i * (m ? 34 : 37)}" class="text" font-size="${m ? 24 : 28}" fill="${t.ink}">${esc(l)}</text>`).join('')}`);
}

function unabridged(t) {
  const T = 10, words = [['She', 'had', 'promised'], ['to', 'be', 'back', 'by', 'dark.']], size = 38;
  let k = 0;
  const lines = words.map((line, row) => {
    let x = 34;
    return line.map((w) => {
      const out = `<text class="w bold" x="${x.toFixed(1)}" y="${68 + row * 48}" font-size="${size}" letter-spacing="-.8" style="animation-delay:${(k++ * 0.97).toFixed(2)}s">${w}</text>`;
      x += width('bold', w, size) - 0.8 * w.length + 10;
      return out;
    }).join('');
  }).join('');
  const bars = range(47).map((i) => {
    const h = 16 + 74 * Math.abs(Math.sin(i * 0.41) * Math.cos(i * 0.17 + 0.6));
    return `<rect class="b" x="${(34 + i * 7.64).toFixed(1)}" y="${(198 - h / 2).toFixed(1)}" width="4.5" height="${h.toFixed(1)}" rx="2.2" style="animation-duration:${(1.6 + (i * 37 % 11) / 7).toFixed(2)}s;animation-delay:-${(i * 0.41 % 3).toFixed(2)}s"/>`;
  }).join('');
  return { bg: t.blue, css: `.w{animation:w ${T}s linear infinite both}@keyframes w{0%{opacity:.62}2%,10%{opacity:1}20%,100%{opacity:.62}}.b{transform-box:fill-box;transform-origin:center;animation:b 1s cubic-bezier(.45,0,.55,1) infinite alternate}@keyframes b{from{transform:scaleY(.3)}to{transform:scaleY(1)}}`,
    body: `<g fill="#fff">${lines}</g><g fill="#ffcb3d">${bars}</g>` };
}

// BadgeBar's own look, from its website: the hero's wallpaper, menu bar and message menu, with the same sample messages.
const BADGEBAR = {
  light: { wall: '#e6eef8', glow: ['#c7dcff', '#cdeee4'], bar: '#fff', barOpacity: 0.55, ink: '#17191d', muted: '#636a75', line: '#e1e4ea', raised: '#fff', shadow: 0.24 },
  dark: { wall: '#141a24', glow: ['#1d3a66', '#123d36'], bar: '#1c1f25', barOpacity: 0.6, ink: '#eceef2', muted: '#9aa1ad', line: '#30333b', raised: '#23262c', shadow: 0.5 },
};

// The badges hop from the Dock to the menu bar, the Dock hides, and one app's messages open.
function badgebar(_, mode) {
  const c = BADGEBAR[mode], badgeRed = '#ff3b30';
  const apps = [['app-slack', 3], ['app-whatsapp', 12], ['app-messages', 2], ['app-mail', 0]], open = 1;
  const messages = [['Mom', "Call me when you're free"], ['Weekend trip', 'Sam: I booked the cabin!']];
  const dockX = (i) => 80 + i * 80, barX = (i) => 184 + i * 40, menu = { x: 158, y: 54, w: 256, h: 206 };
  const badge = (n) => {
    const w = Math.max(26, width('bold', String(n), 17) + 13);
    return `<rect x="${(-w / 2).toFixed(1)}" y="-13" width="${w.toFixed(1)}" height="26" rx="13" fill="${badgeRed}"/><text y="6" text-anchor="middle" class="bold" font-size="17" fill="#fff">${n}</text>`;
  };
  const glow = (id, color, x, y, rx, ry) => `<radialGradient id="${id}" gradientUnits="userSpaceOnUse" cx="0" cy="0" r="1" gradientTransform="translate(${x} ${y}) scale(${rx} ${ry})"><stop stop-color="${color}"/><stop offset=".6" stop-color="${color}" stop-opacity="0"/></radialGradient>`;
  const line = (x, y, w, h, o) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${h / 2}" fill="${c.ink}" fill-opacity="${o}"/>`;
  const rows = messages.map(([from, text], i) => {
    const y = menu.y + 40 + i * 45;
    return `<use href="#app-whatsapp" transform="translate(${menu.x + 14} ${y + 2}) scale(.635)"/><text x="${menu.x + 57}" y="${y + 15}" class="bold" font-size="15.5" fill="${c.ink}">${esc(from)}</text><text x="${menu.x + 57}" y="${y + 34}" class="text" font-size="15" fill="${c.muted}">${esc(cut('text', text, 15, menu.w - 71))}</text>`;
  }).join('');
  return { bg: c.wall, css: `.dock{animation:dock 13s cubic-bezier(.65,0,.35,1) infinite}@keyframes dock{0%,30%,92%,100%{transform:none}39%,84%{transform:translateY(120px)}}
.hop{animation:hop 13s cubic-bezier(.22,1,.36,1) infinite}@keyframes hop{0%,12%,98%,100%{transform:none}24%,91%{transform:translate(var(--x),var(--y)) scale(.74)}}
.mini{animation:mini 13s ease infinite}@keyframes mini{0%,14%,96%,100%{opacity:.4}24%,91%{opacity:1}}
.menu{transform-origin:${barX(open) + 13}px ${menu.y}px;animation:menu 13s cubic-bezier(.19,1,.22,1) infinite}@keyframes menu{0%,42%,85%,100%{opacity:0;transform:translateY(-4px) scale(.96)}45%,83%{opacity:1;transform:none}}
.pick{animation:pick 13s ease infinite}@keyframes pick{0%,41%,85%,100%{opacity:0}42%,83%{opacity:1}}`,
    body: `<defs>${apps.map(([a]) => `<g id="${a}">${image(a, 0, 0, 52)}</g>`).join('')}${glow('g1', c.glow[0], 42, 0, 466, 252)}${glow('g2', c.glow[1], 424, 280, 382, 224)}
<filter id="lift" x="-20%" y="-20%" width="140%" height="150%"><feDropShadow dx="0" dy="10" stdDeviation="11" flood-color="${mode === 'dark' ? '#000' : '#142850'}" flood-opacity="${c.shadow}"/></filter></defs>
<rect width="424" height="280" fill="url(#g1)"/><rect width="424" height="280" fill="url(#g2)"/>
<rect x="26" y="68" width="280" height="240" rx="14" fill="${c.raised}" filter="url(#lift)"/><g><circle cx="44" cy="86" r="5.500" fill="#ff5f57"/><circle cx="61" cy="86" r="5.500" fill="#febc2e"/><circle cx="78" cy="86" r="5.500" fill="#28c840"/></g>
${line(44, 110, 104, 13, 0.12)}${line(44, 135, 236, 8, 0.07)}${line(44, 153, 204, 8, 0.07)}${line(44, 171, 220, 8, 0.07)}${line(44, 189, 150, 8, 0.07)}
<rect width="424" height="46" fill="${c.bar}" fill-opacity="${c.barOpacity}"/><text x="18" y="29" class="bold" font-size="17" fill="${c.ink}">Notes</text><g opacity=".8"><text x="78" y="29" class="text" font-size="16.500" fill="${c.ink}">File</text><text x="118" y="29" class="text" font-size="16.500" fill="${c.ink}">Edit</text></g><text x="410" y="29" text-anchor="end" class="text" font-size="16.500" fill="${c.ink}">9:41</text>
<rect class="pick" x="${barX(open) - 7}" y="5" width="40" height="36" rx="9" fill="${c.ink}" fill-opacity=".14"/>
${apps.map(([a, n], i) => `<g ${n ? `class="mini" style="animation-delay:${i * 0.14}s"` : 'opacity=".4"'}><use href="#${a}" transform="translate(${barX(i)} 10) scale(.5)"/></g>`).join('')}
<g class="dock"><rect x="24" y="180" width="376" height="76" rx="20" fill="${c.raised}" stroke="${c.ink}" stroke-opacity=".12" filter="url(#lift)"/>${apps.map(([a], i) => `<use href="#${a}" x="${dockX(i) - 12}" y="192"/>`).join('')}</g>
${apps.map(([, n], i) => n ? `<g transform="translate(${dockX(i) + 38} 194)"><g class="hop" style="--x:${barX(i) + 25 - dockX(i) - 38}px;--y:-181px;animation-delay:${i * 0.14}s">${badge(n)}</g></g>` : '').join('')}
<g class="menu"><rect x="${menu.x}" y="${menu.y}" width="${menu.w}" height="${menu.h}" rx="14" fill="${c.raised}" stroke="${c.ink}" stroke-opacity=".18" stroke-width=".8" filter="url(#lift)"/>
<text x="${menu.x + 16}" y="${menu.y + 26}" class="bold" font-size="17" fill="${c.ink}">WhatsApp</text><text x="${menu.x + menu.w - 16}" y="${menu.y + 26}" text-anchor="end" class="text" font-size="14.500" fill="${c.muted}">${apps[open][1]} unread</text>
${rows}<rect x="${menu.x}" y="${menu.y + 135}" width="${menu.w}" height="1" fill="${c.line}"/>
<text x="${menu.x + 16}" y="${menu.y + 161}" class="text" font-size="16" fill="${c.ink}">Open WhatsApp</text><text x="${menu.x + 16}" y="${menu.y + 189}" class="text" font-size="16" fill="${c.ink}">Mark as Read</text></g>` };
}

// The site's own look: black, a faint grid and pixel letters. Pressing Convert rearranges DOCS into SKILL.
const PIXELS = {
  D: '####.#...##...##...##...##...#####.', O: '.###.#...##...##...##...##...#.###.', C: '.#####....#....#....#....#.....####', S: '.#####....#.....###.....#....#####.',
  K: '#...##..#.#.#..##...#.#..#..#.#...#', I: '#####..#....#....#....#....#..#####', L: '#....#....#....#....#....#....#####',
};
const pixels = (word, pitch) => [...word].flatMap((c, n) => [...PIXELS[c]].flatMap((on, i) => (on === '#' ? [[212 + (n * 6 + i % 5 - (word.length * 6 - 1) / 2) * pitch, 54 + Math.floor(i / 5) * pitch]] : [])));

function txtskills() {
  const pitch = 12.5, from = pixels('DOCS', pitch), to = pixels('SKILL', pitch), n = Math.max(from.length, to.length);
  const pick = (list, i) => list[Math.floor(i * list.length / n)];
  const cells = range(n).map((i) => {
    const [x, y] = pick(to, i), [a, b] = pick(from, i);
    return `<rect class="px" x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="10.500" height="10.500" rx="1.500" style="--x:${(a - x).toFixed(1)}px;--y:${(b - y).toFixed(1)}px;animation-delay:${(i * 0.008).toFixed(3)}s"/>`;
  }).join('');
  const lines = range(17).map((i) => `M${20 + i * 24} 0V280`).join('') + range(11).map((i) => `M0 ${20 + i * 24}H424`).join('');
  return { bg: '#000', css: `.px{animation:px 10s cubic-bezier(.65,0,.35,1) infinite both}@keyframes px{0%,28%,96%,100%{transform:translate(var(--x),var(--y))}40%,86%{transform:none}}
.go{transform-box:fill-box;transform-origin:center;animation:go 10s cubic-bezier(.65,0,.35,1) infinite}@keyframes go{0%,22%,29%,100%{transform:none}25%{transform:scale(.93)}}`,
    body: `<path d="${lines}" stroke="#fff" stroke-opacity=".07" fill="none"/><g fill="#fafafa">${cells}</g>
<rect x="31" y="186" width="362" height="54" rx="12" fill="#0b0b0b" stroke="#fff" stroke-opacity=".26" stroke-width="1.500"/><text x="51" y="219" class="text" font-size="19" fill="#a3a3a3">docs.example.com</text>
<g class="go"><rect x="289" y="194" width="96" height="38" rx="8" fill="#fafafa"/><text x="337" y="219.500" text-anchor="middle" class="bold" font-size="18" fill="#0a0a0a">Convert</text></g>` };
}

function piConnect(t) {
  const n = 15, colors = ['#ffc629', '#ff8a66', '#ffffff', '#9db4ff', '#ff9ec2'];
  const nodes = range(n).map((i) => {
    const a = (i / n) * 2 * Math.PI - Math.PI / 2, r = i % 2 ? 1 : 0.8;
    return [212 + 172 * r * Math.cos(a), 140 + 112 * r * Math.sin(a)];
  });
  return { bg: t.green, css: `.s{stroke-dasharray:.28 1.4;animation:s 10s cubic-bezier(.45,0,.55,1) infinite both}@keyframes s{0%{stroke-dashoffset:.29}20%,100%{stroke-dashoffset:-1.02}}
.n{transform-box:fill-box;transform-origin:center;animation:n 10s cubic-bezier(.22,1,.36,1) infinite both}@keyframes n{0%,14%{transform:scale(.55)}24%{transform:scale(1.15)}60%{transform:scale(1)}100%{transform:scale(.55)}}`,
    body: nodes.map(([x, y], i) => `<path d="M212 140L${x.toFixed(0)} ${y.toFixed(0)}" stroke="#fff" stroke-opacity=".28" stroke-width="2"/><path class="s" pathLength="1" d="M212 140L${x.toFixed(0)} ${y.toFixed(0)}" stroke="${colors[i % 5]}" stroke-width="5" stroke-linecap="round" style="animation-delay:${(i * 0.4).toFixed(1)}s"/><circle class="n" cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" r="13" fill="${colors[i % 5]}" style="animation-delay:${(i * 0.4).toFixed(1)}s"/>`).join('') +
      `<rect x="137" y="112" width="150" height="56" rx="28" fill="#fff"/><text x="212" y="148" text-anchor="middle" class="bold" font-size="25" fill="#10121a">/connect</text>` };
}

// A project card is three images so its parts can link to different places: the body opens the website,
// and the footer is split into a website half and a repo half. The dividers sit exactly on the joins.
// Cards are 432 wide in 440 columns, which leaves a 16 gutter; phones drop the gutter.
const gutter = (column, m) => (m ? 0 : column * 8);

function cardBody(t, p, column, mode, m) {
  const x = gutter(column, m), art = p.art(t, mode), icon = appLogo(p.repo, mode), lines = wrap(p.text, 21, 388), H = 434;
  if (lines.length > 3) throw new Error('Description too long for its card: ' + p.repo);
  return svg(m ? 432 : 440, H, p.title + '. ' + p.text, art.css, `<clipPath id="c"><rect width="424" height="280" rx="12.500"/></clipPath>
<path d="M${x} ${H + 1}V20a20 20 0 0 1 20-20H${x + 412}a20 20 0 0 1 20 20V${H + 1}Z" fill="${t.card}"/>
<g transform="translate(${x + 10} 10) scale(${412 / 424})"><g clip-path="url(#c)"><rect width="424" height="280" fill="${art.bg}"/>${art.body}</g></g>
${icon ? image(icon, x + 22, 301, 38) : ''}<text x="${x + (icon ? 72 : 22)}" y="330" class="bold" font-size="30" letter-spacing="-.3" fill="${t.ink}">${p.title}</text>
${lines.map((l, i) => `<text x="${x + 22}" y="${363 + i * 26}" class="text" font-size="21" fill="${t.soft}">${esc(l)}</text>`).join('')}`);
}

const globe = (t) => `<g stroke="${t.ink}" fill="none" stroke-width="2.4"><circle cx="12" cy="12" r="9.5"/><path d="M2.5 12H21.5M12 2.5C6.6 8 6.6 16 12 21.5C17.4 16 17.4 8 12 2.5Z"/></g>`;

function cardFooter(t, p, stars, column, half, m) {
  const W = m ? 216 : 220, x = gutter(column, m), left = -half * W, mid = 29;
  const label = p.site ?? 'Visit website', labelX = x + 108 - (width('bold', label, 20) + 28) / 2;
  const mark = p.site ? `<path d="${ICONS.npm}" fill="${t.ink}"/>` : globe(t);
  const count = width('bold', String(stars), 21), repoX = x + 324 - (23 + 14 + 20 + 8 + count) / 2;
  return svg(W, 72, half ? `${p.title} on GitHub, ${stars} stars` : `${p.title}: ${label}`, '', `<g transform="translate(${left} 0)"><path d="M${x}-1H${x + 432}V36a20 20 0 0 1-20 20H${x + 20}a20 20 0 0 1-20-20Z" fill="${t.card}"/>
<path d="M${x} 0H${x + 432}V2H${x + 217}V56H${x + 215}V2H${x}Z" fill="${t.rule}"/>${half
    ? `${logo(t, 'github', repoX, mid, 23)}${star(t, repoX + 47, mid)}<text x="${(repoX + 65).toFixed(1)}" y="${mid + 7.5}" class="bold" font-size="21" fill="${t.ink}">${stars}</text>`
    : `<g transform="translate(${labelX.toFixed(1)} ${mid - 9.6}) scale(.8)">${mark}</g><text x="${(labelX + 28).toFixed(1)}" y="${mid + 7}" class="bold" font-size="20" fill="${t.ink}">${label}</text>`}</g>`);
}

function heading(t, text, m) {
  return svg(m ? 424 : 880, 66, text, '', `<text x="0" y="42" class="bold" font-size="34" letter-spacing="-.4" fill="${t.ink}">${text}</text>`);
}

function wrap(s, size, max) {
  return s.split(' ').reduce((lines, word) => {
    const next = lines.at(-1) ? lines.at(-1) + ' ' + word : word;
    if (!lines.at(-1) || width('text', next, size) <= max) lines[lines.length - 1] = next;
    else lines.push(word);
    return lines;
  }, ['']);
}

// Rows join into one card: the first and last carry its rounded corners, and a divider covers each join.
function moreRow(t, r, mode, m, first, last) {
  const icon = appLogo(r.name, mode), stars = r.stargazers_count, about = SHORT[r.name] ?? r.description.trim();
  const W = m ? 424 : 880, pad = 22, lines = m ? wrap(about, 20, W - pad * 2).slice(0, 3) : [cut('text', about, 20, 700)];
  const H = 68 + lines.length * 26, side = m ? 34 : H / 2, a = first ? 20 : 0, b = last ? 20 : 0;
  return svg(W, H, `${r.name}. ${about}. ${r.language ?? ''}, ${stars} stars.`, '', `<path d="M0 ${a}${first ? 'a20 20 0 0 1 20-20' : 'V-1'}H${W - a}${first ? 'a20 20 0 0 1 20 20' : ''}V${last ? H - b : H + 1}${last ? 'a20 20 0 0 1-20 20' : ''}H${b}${last ? 'a20 20 0 0 1-20-20' : ''}Z" fill="${t.card}"/>${first ? '' : `<rect width="${W}" height="2" fill="${t.rule}"/>`}
${icon ? image(icon, pad, 19, 27) : ''}<text x="${pad + (icon ? 37 : 0)}" y="42" class="bold" font-size="25" fill="${t.ink}">${esc(r.name)}</text>
${lines.map((l, i) => `<text x="${pad}" y="${72 + i * 26}" class="text" font-size="20" fill="${t.soft}">${esc(l)}</text>`).join('')}
${logo(t, r.language, W - pad - 82, side, 21)}${starCount(t, stars, W - pad, side)}`);
}

function portfolio(t, m) {
  const W = m ? 424 : 880, r = W - 22;
  return svg(W, 126, 'Check out my portfolio, hari.works', '', `<rect y="18" width="${W}" height="90" rx="20" fill="${t.card}"/>${image('hari.works', 22, 41, 44)}
<text x="80" y="59" class="bold" font-size="25" fill="${t.ink}">hari.works</text><text x="80" y="87" class="text" font-size="20" fill="${t.soft}">Check out my portfolio</text>
<path d="M${r - 16} 71L${r - 2} 57M${r - 14} 56H${r - 1}V69" fill="none" stroke="${t.ink}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>`);
}

// The main project leads the list at full width. Phones give it the same shape as every other card.
function mainCard(t, m, mode) {
  const W = m ? 432 : 880, art = bythetime(m, mode), k = m ? 412 / art.w : 1, base = 10 + art.h * k, x = 22;
  const lines = wrap(MAIN.text, 21, m ? 388 : 836), H = Math.round(base + 66 + lines.length * 26 + (m ? 73 : 11)), label = 'Visit website', w = width('bold', label, 20) + 28;
  const lx = m ? (W - w) / 2 : W - x - w, ly = m ? H - 27 : base + 32;
  return svg(W, H + 16, `${MAIN.title}. ${MAIN.text}`, art.css, `<clipPath id="c"><rect width="${art.w}" height="${art.h}" rx="12.500"/></clipPath><rect width="${W}" height="${H}" rx="20" fill="${t.card}"/>
<g transform="translate(10 10) scale(${k.toFixed(4)})"><g clip-path="url(#c)"><rect width="${art.w}" height="${art.h}" fill="${art.bg}"/>${art.body}</g></g>
${appIcon(t.ink, x, base + 23, 42)}<text x="76" y="${base + 42}" class="bold" font-size="30" letter-spacing="-.3" fill="${t.ink}">${MAIN.title}</text>
${lines.map((l, i) => `<text x="${x}" y="${base + 75 + i * 26}" class="text" font-size="21" fill="${t.soft}">${esc(l)}</text>`).join('')}
${m ? `<rect y="${H - 56}" width="${W}" height="2" fill="${t.rule}"/>` : ''}<g transform="translate(${lx.toFixed(1)} ${(ly - 9.6).toFixed(1)}) scale(.8)">${globe(t)}</g><text x="${(lx + 28).toFixed(1)}" y="${(ly + 7).toFixed(1)}" class="bold" font-size="20" fill="${t.ink}">${label}</text>`);
}

const repos = await api(`/users/${LOGIN}/repos?per_page=100&sort=pushed`);
const byName = Object.fromEntries(repos.map((r) => [r.name, r]));
const missing = PROJECTS.filter((p) => !byName[p.repo]).map((p) => p.repo);
if (missing.length) throw new Error('Repos not found on GitHub: ' + missing.join(', '));
const taken = new Set([...HIDE, ...PROJECTS.map((p) => p.repo)]);
const more = repos.filter((r) => !r.fork && !r.archived && (SHORT[r.name] ?? r.description) && !taken.has(r.name))
  .sort((a, b) => FIRST.includes(b.name) - FIRST.includes(a.name)).slice(0, MORE);

for (const f of await readdir(OUT)) if (f.endsWith('.svg')) await rm(join(OUT, f));
for (const [mode, t] of Object.entries(THEMES)) for (const m of [false, true]) {
  const save = (name, content) => writeFile(join(OUT, `${name}${m ? '-phone' : ''}-${mode}.svg`), content);
  await save('hero', hero(t, m, mode));
  await save('bythetime', mainCard(t, m, mode));
  await save('projects', heading(t, 'Projects', m));
  for (const [i, p] of PROJECTS.entries()) {
    await save(p.repo, cardBody(t, p, i % 2, mode, m));
    await save(p.repo + '-site', cardFooter(t, p, byName[p.repo].stargazers_count, i % 2, 0, m));
    await save(p.repo + '-github', cardFooter(t, p, byName[p.repo].stargazers_count, i % 2, 1, m));
  }
  await save('more', heading(t, 'More projects', m));
  for (const [i, r] of more.entries()) await save('more-' + (i + 1), moreRow(t, r, mode, m, i === 0, i === more.length - 1));
  await save('site', portfolio(t, m));
}

// Phones get their own drawing and width. A width of 0 hides an image on that screen size.
const PHONE = '(max-width: 600px)', DARK = '(prefers-color-scheme: dark)';
const pic = (name, alt, wide, phone = '100%') => `<picture><source media="${PHONE} and ${DARK}" srcset="./assets/${name}-phone-dark.svg" width="${phone}"><source media="${PHONE}" srcset="./assets/${name}-phone-light.svg" width="${phone}"><source media="${DARK}" srcset="./assets/${name}-dark.svg" width="${wide}"><img src="./assets/${name}-light.svg" width="${wide}" align="top" alt="${esc(alt)}"></picture>`;
const link = (url, content) => `<a href="${esc(url)}">${content}</a>`;
const footer = (p, wide, phone) =>
  link(p.url, pic(p.repo + '-site', p.title + ': ' + (p.site ?? 'Visit website'), wide, phone)) +
  link(byName[p.repo].html_url, pic(p.repo + '-github', p.title + ' on GitHub', wide, phone));
// Wide screens need both bodies, then both footers; phones need each card kept together.
const row = (pair) =>
  pair.map((p) => link(p.url, pic(p.repo, p.title + '. ' + p.text, '50%')) + footer(p, '0', '50%')).join('') +
  pair.map((p) => footer(p, '25%', '0')).join('');

await writeFile(join(ROOT, 'README.md'), '<!-- Generated by scripts/generate.mjs. Edit the constants there, not this file. -->\n<p>' +
  pic('hero', `${NAME}. ${INTRO.join(' ')}`, '100%') +
  link('https://hari.works', pic('site', 'Check out my portfolio at hari.works', '100%')) +
  pic('projects', 'Projects', '100%') + link(MAIN.url, pic('bythetime', `${MAIN.title}. ${MAIN.text}`, '100%')) + row(PROJECTS.slice(0, 2)) + row(PROJECTS.slice(2)) +
  (more.length ? pic('more', 'More projects', '100%') : '') +
  more.map((r, i) => link(r.html_url, pic('more-' + (i + 1), r.name + '. ' + (SHORT[r.name] ?? r.description), '100%'))).join('') + '</p>\n');
console.log('more', more.map((r) => r.name).join(', '));
