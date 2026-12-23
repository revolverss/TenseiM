'use strict';
// Верхняя панель: у каждой темы свой узор. Это одна неподвижная картинка-плитка, на скорость она не влияет.
// Плитка 240x96: верхняя половина попадает на строку адреса, нижняя на вкладки сверху. A и B - цвета темы.
const rows = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join('');
const line = (d, w = 2, c = 'A') => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`, area = (d, c = 'A') => `<path d="${d}" fill="${c}"/>`;
const ringAt = (x, y, r, w = 2, c = 'A') => `<circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="${c}" stroke-width="${w}"/>`, dot = (x, y, r, c = 'A') => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`;
const at = (x, y, r, s, body) => `<g transform="translate(${x} ${y}) rotate(${r}) scale(${s})">${body}</g>`;
const petals = (n, d) => rows(n, i => `<g transform="rotate(${i * 360 / n})">${d}</g>`);
const ART = {
  pine: () => rows(6, i => area(`M${i * 40 + 20} ${8 + i % 2 * 14}l13 26h-7l11 24h-34l11 -24h-7z`, i % 2 ? 'B' : 'A') + area(`M${i * 40} ${58 + i % 2 * 8}l11 20h-6l10 18h-30l10 -18h-6z`, i % 2 ? 'A' : 'B')),
  wave: () => rows(5, y => rows(7, x => { const X = x * 40 + y % 2 * 20, Y = y * 20 + 20; return ringAt(X, Y, 19, 1.6, y % 2 ? 'B' : 'A') + ringAt(X, Y, 12, 1.4, y % 2 ? 'B' : 'A') + ringAt(X, Y, 5, 1.4, y % 2 ? 'B' : 'A'); })),
  sun: () => rows(9, i => area(`M0 ${i * 11 + 3}h${90 + i * 17 % 130}v${1.5 + i * .5}h-${90 + i * 17 % 130}z`, i % 2 ? 'B' : 'A') + area(`M${130 + i * 23 % 80} ${i * 11 + 8}h${60 + i * 7 % 30}v2h-${60 + i * 7 % 30}z`)),
  petal: () => rows(11, i => at(i * 47 % 240, i * 31 % 96, i * 67, .8 + i % 3 * .25, area('M0 -11C8 -6 8 6 0 11C-8 6 -8 -6 0 -11z', i % 3 ? 'A' : 'B'))),
  star: () => rows(16, i => { const x = i * 53 % 240, y = i * 37 % 96, s = 2 + i % 4 * 1.7; return area(`M${x} ${y - s * 2}l${s * .5} ${s * 1.5}l${s * 1.5} ${s * .5}l-${s * 1.5} ${s * .5}l-${s * .5} ${s * 1.5}l-${s * .5} -${s * 1.5}l-${s * 1.5} -${s * .5}l${s * 1.5} -${s * .5}z`, i % 3 ? 'A' : 'B'); }),
  leaf: () => rows(10, i => at(i * 53 % 240, i * 29 % 96, i * 53, .9, area('M0 -13C9 -5 7 7 0 13C-7 7 -9 -5 0 -13z', i % 2 ? 'A' : 'B') + line('M0 -8V17', 1.4, i % 2 ? 'B' : 'A'))),
  snow: () => rows(9, i => at(i * 59 % 240, i * 41 % 96, i * 13, .7 + i % 3 * .25, petals(6, line('M0 0V-13M0 -8l-4 -4M0 -8l4 -4', 1.8, i % 2 ? 'A' : 'B')))),
  stalk: () => rows(8, i => rows(3, k => `<rect x="${i * 30 + 6}" y="${k * 40 - (i % 3) * 14}" width="${7 + i % 2 * 4}" height="37" rx="2" fill="${i % 2 ? 'A' : 'B'}"/>`)),
  skyline: () => rows(12, i => { const h1 = 24 + i * 29 % 60; return `<rect x="${i * 20}" y="${96 - h1}" width="17" height="${h1}" fill="${i % 2 ? 'A' : 'B'}"/>` + line(`M${i * 20 + 8} ${96 - h1}v-10`, 1.5, i % 2 ? 'A' : 'B'); }),
  spark: () => rows(15, i => at(i * 43 % 240, i * 29 % 96, 28, 1, area(`M0 -${6 + i % 4 * 4}L2.4 0L0 ${6 + i % 4 * 4}L-2.4 0z`, i % 3 ? 'A' : 'B'))),
  grid: () => rows(13, i => line(`M${i * 20} 0V96`, 1.3, 'B')) + rows(7, i => line(`M0 ${i * 16}H240`, 1.3)),
  drip: () => rows(10, i => { const l = 18 + i * 31 % 58; return line(`M${i * 24 + 10} 0V${l}`, 5, i % 2 ? 'A' : 'B') + dot(i * 24 + 10, l + 3, 5, i % 2 ? 'A' : 'B'); }),
  bolt: () => rows(5, i => line(`M${i * 48 + 30} -2l-16 34h14l-20 36h13l-14 32`, 2.4, i % 2 ? 'A' : 'B')),
  orbit: () => rows(3, i => `<g transform="translate(${i * 80 + 40} ${30 + i % 2 * 34}) rotate(-20)">` + `<ellipse rx="38" ry="10" fill="none" stroke="A" stroke-width="1.8"/>` + dot(0, 0, 9, 'B') + dot(34, -5, 3) + '</g>'),
  // аниме
  claw: () => rows(4, i => at(i * 60 + 20, 100, i % 2 ? 8 : -6, 1, area('M-9 6C-26 -30 -4 -52 -22 -96C2 -70 12 -40 7 6z', i % 2 ? 'B' : 'A') + area('M12 6C8 -26 28 -40 20 -74C38 -48 34 -20 26 6z', i % 2 ? 'A' : 'B'))),
  rune: () => rows(3, i => { const x = i * 80 + 40, y = i % 2 ? 66 : 30; return ringAt(x, y, 30, 1.8) + ringAt(x, y, 25, 1.2, 'B') + at(x, y, 0, 1, line('M0 -25L21.6 12.5H-21.6z', 1.5) + line('M0 25L21.6 -12.500H-21.6z', 1.5, 'B') + ringAt(0, 0, 7, 1.5)); }),
  hud: () => rows(4, y => rows(6, x => line(`M${x * 42 + y % 2 * 21} ${y * 26 - 4}l12 7v14l-12 7l-12 -7v-14z`, 1.6, (x + y) % 3 ? 'B' : 'A'))) + area('M34 42h52v3h-52zM140 68h70v3h-70z'),
  shield: () => rows(5, i => at(i * 48 + 24, i % 2 ? 64 : 28, 0, 1, line('M0 -20C6 -16 12 -15 18 -15C18 4 12 14 0 22C-12 14 -18 4 -18 -15C-12 -15 -6 -16 0 -20z', 2.2, i % 2 ? 'B' : 'A') + area('M0 -8l7 8l-7 9l-7 -9z', i % 2 ? 'A' : 'B'))),
  bubble: () => rows(13, i => { const x = i * 41 % 240, y = i * 31 % 96, r = 5 + i % 4 * 4; return ringAt(x, y, r, 2, i % 3 ? 'A' : 'B') + dot(x - r * .35, y - r * .35, r * .22); }),
  clock: () => rows(2, i => at(i * 120 + 60, i ? 72 : 26, 0, 1, ringAt(0, 0, 38, 2) + petals(12, area('M-1.3 -35h2.6v8h-2.6z')) + line(i ? 'M0 0L-14 -12M0 0L4 -24' : 'M0 0L12 -10M0 0L-8 -23', 2.6, 'B'))) + rows(4, i => area(`M${i * 60} ${70 - i % 2 * 50}l5 12l-5 14l-5 -14z`, 'B')),
  brick: () => rows(6, y => rows(7, x => `<rect x="${x * 40 - y % 2 * 20 + 1}" y="${y * 16 + 1}" width="37" height="13" rx="1.5" fill="none" stroke="${(x + y) % 3 ? 'B' : 'A'}" stroke-width="1.8"/>`)),
  check: () => rows(4, y => rows(10, x => (x + y) % 2 ? '' : `<rect x="${x * 24}" y="${y * 24}" width="24" height="24" fill="${y % 2 ? 'B' : 'A'}"/>`)),
  swirl: () => rows(4, i => at(i * 60 + 30, i % 2 ? 66 : 30, i * 80, 1, line('M0 0C6 -6 14 2 8 10C0 20 -18 12 -16 -4C-14 -24 14 -28 24 -10', 2.6, i % 2 ? 'B' : 'A'))),
  shade: () => rows(12, i => area(`M${i * 20 - 4} 98C${i * 20 - 2} ${70 - i * 13 % 30} ${i * 20 + 14} ${60 - i * 7 % 20} ${i * 20 + 6} ${16 + i * 23 % 44}C${i * 20 + 24} ${46 + i * 11 % 20} ${i * 20 + 20} 78 ${i * 20 + 18} 98z`, i % 2 ? 'A' : 'B')),
  bloom: () => rows(7, i => at(i * 67 % 240, i * 41 % 96, i * 21, .8 + i % 2 * .35, petals(5, '<ellipse cy="-9" rx="5" ry="8" fill="' + (i % 2 ? 'B' : 'A') + '"/>') + dot(0, 0, 3, i % 2 ? 'A' : 'B'))),
  spiral: () => rows(3, i => at(i * 80 + 40, i % 2 ? 68 : 30, 0, 1, line('M0 0C4 -5 10 0 7 6C2 14 -12 9 -11 -3C-10 -17 11 -20 18 -5C25 14 4 28 -12 21', 3, i % 2 ? 'B' : 'A') + line('M-12 21C-24 16 -28 2 -22 -9', 3, i % 2 ? 'B' : 'A')))
};
const ART_OF = { forest: 'pine', lake: 'wave', sunset: 'sun', fuji: 'petal', moon: 'star', autumn: 'leaf', winter: 'snow', dunes: 'sun', bamboo: 'stalk', lighthouse: 'wave', neon: 'skyline', inferno: 'spark', synth: 'grid', toxic: 'drip', storm: 'bolt', orbit: 'orbit', custom: 'star',
  ghoul: 'claw', mage: 'rune', blades: 'hud', aegis: 'shield', slime: 'bubble', frost: 'clock', titan: 'brick', demon: 'check', curse: 'swirl', solo: 'shade', elf: 'bloom', ninja: 'spiral', unravel: 'claw', gojo: 'swirl', sukuna: 'shade', skylove: 'bubble', himeno: 'bloom', denji: 'claw', kira: 'clock', dabi: 'brick', arima: 'hud', clover: 'rune', genos: 'check', sekiro: 'bloom', kaiju: 'shade', rasengan: 'spiral' };
let artKey = '';
function barArt(p) {
  const id = themeId(), b = document.body, g = game(); b.classList.toggle('barart', !!S.barArt); if (!S.barArt) return;
  const [c1, c2] = p.dark ? [p.c[0], p.c[1]] : [p.c[1], mix(p.c[1], p.c[2], .5)], key = [id, c1, c2, g].join(); if (key === artKey) return; artKey = key;
  const body = (ART[ART_OF[id]] || ART.star)().replace(/"A"/g, `"${c1}"`).replace(/"B"/g, `"${c2}"`), s = (o, a, c = '#fff') => `<stop offset="${o}" stop-color="${c}" stop-opacity="${a}"/>`;
  // прозрачность и затухание к середине уже внутри картинки: наложения в CSS видеокарта пересчитывала бы в каждом кадре
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="100%" height="96"><defs><pattern id="p" width="240" height="96" patternUnits="userSpaceOnUse">${body}</pattern><linearGradient id="f">${s(0, 1)}${s(.18, .55)}${s(.36, 0)}${s(.64, 0)}${s(.82, .55)}${s(1, 1)}</linearGradient><linearGradient id="t">${s(0, .55, c1)}${s(.3, 0, c1)}${s(.7, 0, c2)}${s(1, .7, c2)}</linearGradient><mask id="m"><rect width="100%" height="96" fill="url(#f)"/></mask></defs><g opacity="${g ? .36 : .3}" mask="url(#m)"><rect width="100%" height="96" fill="url(#p)"/><rect width="100%" height="96" fill="url(#t)"/></g></svg>`;
  v('art', `url("data:image/svg+xml,${encodeURIComponent(svg)}")`); v('bar1', c1);
}
