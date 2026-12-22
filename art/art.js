// Генератор обоев TenseiM. Рисует сцены слоями; браузер использует уже готовые картинки.
const W = 2560, H = 1440;
let c, R;
const rnd = (a = 1, b) => b === undefined ? R() * a : a + R() * (b - a);
const seed = s => { R = () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const mix = (a, b, k) => '#' + rgb(a).map((v, i) => Math.round(v + (rgb(b)[i] - v) * k).toString(16).padStart(2, '0')).join('');
const al = (h, a) => `rgba(${rgb(h)},${a})`;
const lin = (y0, y1, ...s) => { const g = c.createLinearGradient(0, y0, 0, y1); s.forEach((v, i) => Array.isArray(v) ? g.addColorStop(v[0], v[1]) : g.addColorStop(i / (s.length - 1), v)); return g; };
const fill = (f, p) => { c.fillStyle = f; c.fill(p); };
const poly = pts => { const p = new Path2D(); pts.forEach(([x, y], i) => i ? p.lineTo(x, y) : p.moveTo(x, y)); p.closePath(); return p; };
function smooth(pts, close = true) {
  const p = new Path2D(), n = pts.length, m = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const s = m(pts[n - 1], pts[0]); p.moveTo(...(close ? s : pts[0]));
  for (let i = 0; i < n - (close ? 0 : 1); i++) p.quadraticCurveTo(...pts[i], ...m(pts[i], pts[(i + 1) % n]));
  if (close) p.closePath(); return p;
}
const sky = (...s) => { c.fillStyle = lin(0, H, ...s); c.fillRect(0, 0, W, H); };
function glow(x, y, r, col, a = 1) { const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, al(col, a)); g.addColorStop(.4, al(col, a * .42)); g.addColorStop(1, al(col, 0)); c.fillStyle = g; c.fillRect(x - r, y - r, 2 * r, 2 * r); }
const disc = (x, y, r, f) => { c.fillStyle = f; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); };
function fog(y, h, col, a) { c.fillStyle = lin(y - h, y + h, al(col, 0), al(col, a), al(col, 0)); c.fillRect(0, y - h, W, 2 * h); }
function stars(n, maxY, col = '#ffffff') { for (let i = 0; i < n; i++) { const y = rnd() ** 1.4 * maxY, r = rnd(.8, 2.6); disc(rnd(W), y, r, al(col, rnd(.3, .95))); if (rnd() < .05) { c.strokeStyle = al(col, .5); c.lineWidth = 1.4; const x = rnd(W), l = rnd(8, 16); c.beginPath(); c.moveTo(x - l, y); c.lineTo(x + l, y); c.moveTo(x, y - l); c.lineTo(x, y + l); c.stroke(); } } }
function moon(x, y, r, col, shade) { for (let i = 4; i; i--) disc(x, y, r * (1 + i * .28), al(col, .055)); glow(x, y, r * 3, col, .35); disc(x, y, r, col); c.save(); c.beginPath(); c.arc(x, y, r, 0, 7); c.clip(); for (let i = 0; i < 9; i++) disc(x + rnd(-r, r), y + rnd(-r, r), rnd(.07, .24) * r, al(shade, .32)); disc(x - r * .35, y + r * .2, r * 1.15, al('#ffffff', .1)); c.restore(); }
// облако с плоским низом
function cloud(x, y, w, col, a = 1, hi) {
  const h = w * .2, n = 7, puffs = []; for (let i = 0; i < n; i++) { const t = i / (n - 1); puffs.push([x - w / 2 + w * t, y - Math.sin(t * Math.PI) * h * rnd(.55, 1.15), h * rnd(.5, .85) * (.45 + Math.sin(t * Math.PI) * .75)]); }
  const shape = (dx, dy, k) => { const p = new Path2D(); for (const [px, py, r] of puffs) { p.moveTo(px + dx + r, py + dy); p.arc(px + dx, py + dy, r * k, 0, 7); } p.roundRect(x - w * .62 + dx, y - h * .34 + dy, w * 1.24, h * .5, h * .25); return p; };
  c.save(); c.beginPath(); c.rect(0, 0, W, y + h * .18); c.clip(); fill(al(col, a), shape(0, 0, 1)); if (hi) { c.clip(shape(0, 0, 1)); fill(al(hi, a * .75), shape(-w * .03, -h * .28, .92)); } c.restore();
}
function streak(x, y, w, h, col, a) { const p = new Path2D(); p.moveTo(x - w / 2, y); p.quadraticCurveTo(x - w * .1, y - h, x + w / 2, y); p.quadraticCurveTo(x + w * .1, y + h * .5, x - w / 2, y); fill(al(col, a), p); }
function noise(n, rough = .5) { let a = [rnd(), rnd()]; while (a.length < n) { const b = []; const k = rough ** Math.log2(a.length); for (let i = 0; i < a.length - 1; i++) b.push(a[i], (a[i] + a[i + 1]) / 2 + rnd(-.5, .5) * k); b.push(a.at(-1)); a = b; } const lo = Math.min(...a), hi = Math.max(...a); return a.map(v => (v - lo) / (hi - lo)); }
// горы со светлой гранью и снегом
function ridge(y, amp, col, low, o = {}) {
  const a = noise(o.n || 60, o.rough || .62), st = W / (a.length - 1), pts = a.map((v, i) => [i * st, y - (o.shape ? o.shape(i / (a.length - 1)) * .75 + v * .35 : v) * amp]);
  const body = poly([[0, H], ...pts, [W, H]]); fill(lin(y - amp, y + amp * .55, col, low), body);
  if (o.lit) { c.save(); c.clip(body); let last = -999; pts.forEach(([x, py], i) => { if (x - last < amp * .42) return; if (i < 2 || i > pts.length - 3 || pts[i - 1][1] < py || pts[i + 1][1] < py || y - py < amp * .3) return; last = x; const h = (y - py) * (o.snow || .6), s = o.side || 1, z = [[x, py - 4]]; let k = 0; while (k < 1) { k += rnd(.1, .22); z.push([x + s * (k * h * .1 + rnd(-.1, .16) * h * k), py + h * k]); } z.push([x + s * h * 1.5, py + h * 1.05], [x + s * h * 1.1, py]); fill(lin(py, py + h * 1.02, al(o.lit, Math.min(1, (o.la || .3) * 1.25)), al(o.lit, (o.la || .3) * .7), al(o.lit, 0)), poly(z)); }); c.restore(); }
  return pts;
}
function hills(y, amp, col, low, f = 1) { const p1 = rnd(7), p2 = rnd(7), g = x => y - amp * (.55 * Math.sin(x / W * 5 * f + p1) + .3 * Math.sin(x / W * 11 * f + p2)); const pts = []; for (let x = 0; x <= W; x += 20) pts.push([x, g(x)]); fill(lin(y - amp, y + amp + 200, col, low), poly([[0, H], ...pts, [W, H]])); return g; }
function pine(x, y, h, col, w = .19) {
  const n = 9, l = [[x, y - h]], r = [];
  for (let i = 0; i < n; i++) { const t = (i + 1) / n, hw = h * w * t ** .85, ty = y - h + h * .94 * t; l.push([x - hw * rnd(.85, 1.15), ty + rnd(h * .02)], [x - hw * .42, ty - h * .012]); r.unshift([x + hw * .42, ty - h * .012], [x + hw * rnd(.85, 1.15), ty + rnd(h * .02)]); }
  fill(col, poly([...l, ...r])); c.fillStyle = col; c.fillRect(x - h * .014, y - h * .1, h * .028, h * .14);
}
function pines(yf, n, h0, h1, col, gap) { const xs = Array.from({ length: n }, (_, i) => (i + rnd(-.4, .4)) / n * W * 1.02).filter(x => !gap || x < W * gap[0] || x > W * gap[1]); xs.forEach(x => pine(x, (typeof yf === 'function' ? yf(x) : yf) + 12, rnd(h0, h1), col)); }
function limb(x, y, a, len, w, col, d = 0, tips) {
  const s = 5; let px = x, py = y; c.strokeStyle = col; c.lineCap = 'round'; const bend = rnd(-.12, .12);
  for (let i = 0; i < s; i++) { const nx = px + Math.cos(a) * len / s, ny = py + Math.sin(a) * len / s; c.lineWidth = Math.max(1.5, w * (1 - i / s * .45)); c.beginPath(); c.moveTo(px, py); c.lineTo(nx, ny); c.stroke(); px = nx; py = ny; a += bend + rnd(-.09, .09); if (d < 4 && i > 0 && rnd() < .55) limb(px, py, a + rnd(.4, .95) * (rnd() < .5 ? -1 : 1), len * rnd(.45, .7), w * .5, col, d + 1, tips); }
  if (d < 4) limb(px, py, a, len * .6, w * .55, col, d + 1, tips); else tips && tips.push([px, py]);
}
function trunk(x, w, col, o = {}) {
  const lean = rnd(-70, 70), top = -60, L = [], Q = []; for (let i = 0; i <= 10; i++) { const t = i / 10, y = H - (H - top) * t, cx = x + lean * t + Math.sin(t * 5 + x) * 14, hw = w * (.5 - t * .22) + w * .55 * Math.exp(-t * 16); L.push([cx - hw, y]); Q.unshift([cx + hw, y]); }
  const p = poly([[x - w * 1.3, H + 5], ...L, ...Q, [x + w * 1.3, H + 5]]); fill(col, p);
  for (let i = 0; i < (o.b ?? 4); i++) { const y = rnd(H * .2, H * .62), t = (H - y) / (H - top), s = rnd() < .5 ? -1 : 1; limb(x + lean * t, y, -Math.PI / 2 + s * rnd(.5, 1.05), rnd(210, 380), w * rnd(.24, .4), col, o.bare ? 0 : 2, o.tips); }
}
function leaves(x, y, r, n, col) { c.fillStyle = col; for (let i = 0; i < n; i++) { const a = rnd(6.28), d = r * (.7 + rnd(.75)), s = rnd(9, 21); c.beginPath(); c.ellipse(x + Math.cos(a) * d, y + Math.sin(a) * d * .8, s, s * .42, rnd(3.1), 0, 7); c.fill(); } }
function canopy(depth, n, col) { const top = noise(40, .6); for (let i = 0; i < n; i++) { const x = rnd(-60, W + 60), side = Math.abs(x / W - .5) * 2, m = depth * (.35 + .5 * top[Math.max(0, Math.min(39, x / W * 39 | 0))] + .35 * side ** 2), y = rnd(-60, m), r = rnd(45, 110); disc(x, y, r * .62, col); leaves(x, y, r * .62, 46, col); leaves(x, y, r * .95, 26, col); } }
function grass(y, h, col, n = 900) { c.fillStyle = col; const u = noise(33, .5), g = x => y - u[Math.max(0, Math.min(u.length - 1, Math.round(x / W * (u.length - 1))))] * 26; const pts = []; for (let x = 0; x <= W; x += W / 32) pts.push([x, g(x)]); fill(col, poly([[0, H], ...pts, [W, H]])); for (let i = 0; i < n; i++) { const x = rnd(W), b = g(x) + 14, hh = h * rnd(.35, 1) * (.6 + .4 * Math.sin(x / 90)), k = rnd(-.6, .6) * hh; c.beginPath(); c.moveTo(x - 5, b); c.quadraticCurveTo(x, b - hh * .6, x + k, b - hh); c.quadraticCurveTo(x + 5, b - hh * .5, x + 6, b); c.fill(); } }
function water(y, top, bot, a = .45) {
  const s = document.createElement('canvas'); s.width = W; s.height = y; s.getContext('2d').drawImage(c.canvas, 0, 0, W, y, 0, 0, W, y);
  c.fillStyle = lin(y, H, top, bot); c.fillRect(0, y, W, H - y); c.save(); c.globalAlpha = a; for (let i = 0; i < H - y; i += 4) { const k = i / (H - y), sy = y - i * 1.15 - 4; if (sy < 0) break; c.drawImage(s, 0, sy, W, 4, Math.sin(i * .11) * 9 * k + Math.sin(i * .031) * 12 * k, y + i, W, 4.6); } c.restore();
  c.fillStyle = lin(y, H, al(bot, 0), al(bot, .75)); c.fillRect(0, y, W, H - y);
}
function ripples(y, n, col, a, cx = W / 2, sp = W) { for (let i = 0; i < n; i++) { const t = rnd(), yy = y + 6 + t * t * (H - y), w = (40 + 260 * t) * rnd(.5, 1.3); streak(cx + rnd(-.5, .5) * sp * (.4 + t), yy, w, 2 + 5 * t, col, a * rnd(.4, 1)); } }
function birds(x, y, n, s, col) { c.strokeStyle = col; c.lineCap = 'round'; for (let i = 0; i < n; i++) { const bx = x + rnd(-1, 1) * s * 11, by = y + rnd(-1, 1) * s * 4, k = s * rnd(.6, 1.1); c.lineWidth = k * .16; c.beginPath(); c.moveTo(bx - k, by - k * .3); c.quadraticCurveTo(bx - k * .4, by - k * .55, bx, by); c.quadraticCurveTo(bx + k * .4, by - k * .55, bx + k, by - k * .3); c.stroke(); } }
function deer(x, y, h, col, flip = 1) {
  c.save(); c.translate(x, y); c.scale(h / 120 * flip, h / 120); c.translate(-45, -119); c.fillStyle = col;
  c.fill(smooth([[5, 40], [6, 36], [12, 32], [18, 26], [23, 21], [29, 23], [32, 30], [35, 40], [41, 48], [50, 51], [62, 52], [76, 50], [87, 54], [91, 62], [90, 72], [83, 78], [70, 77], [58, 78], [48, 80], [40, 77], [33, 67], [28, 54], [24, 42], [17, 42], [9, 43]]));
  for (const p of [[[38, 70], [49, 74], [46, 92], [47, 105], [48, 119], [43.5, 119], [43, 105], [41, 91]], [[46, 72], [55, 75], [53, 93], [55, 106], [57, 119], [52.5, 119], [51, 106], [49, 92]], [[78, 66], [91, 66], [90, 79], [86, 88], [89, 104], [91, 119], [86.5, 119], [85, 104], [81, 89]], [[71, 68], [84, 74], [82, 82], [77, 90], [79, 105], [80, 119], [75.5, 119], [75, 105], [72, 89]]]) c.fill(poly(p));
  c.beginPath(); c.ellipse(33, 21, 6.5, 2.6, -.5, 0, 7); c.fill(); c.beginPath(); c.ellipse(92, 58, 5, 2.6, 1.1, 0, 7); c.fill();
  c.strokeStyle = col; c.lineCap = 'round'; const b = (w, ...p) => { c.lineWidth = w; c.beginPath(); c.moveTo(p[0], p[1]); c.bezierCurveTo(...p.slice(2)); c.stroke(); };
  b(2.3, 25, 23, 28, 12, 40, 6, 36, -14); b(1.8, 28, 14, 22, 9, 19, 5, 20, -2); b(1.8, 34, 6, 30, 0, 27, -4, 28, -11); b(1.7, 37, -2, 43, -4, 46, -9, 46, -15); b(2.1, 23, 23, 20, 13, 10, 9, 9, -10); b(1.7, 18, 13, 13, 12, 6, 9, 3, 2); b(1.6, 11, 3, 14, -2, 17, -6, 16, -13);
  c.restore();
}
function flower(x, y, s, col, core) { c.save(); c.translate(x, y); c.rotate(rnd(6)); c.fillStyle = col; for (let i = 0; i < 5; i++) { c.rotate(1.2566); c.beginPath(); c.ellipse(0, -s * .56, s * .36, s * .52, 0, 0, 7); c.fill(); } disc(0, 0, s * .2, core); c.restore(); }
function bloom(tips, cols, core, k = 1) { for (const [x, y] of tips) for (let i = 0; i < 3; i++) if (rnd() < .8) flower(x + rnd(-34, 34), y + rnd(-30, 30), rnd(13, 27) * k, cols[rnd(cols.length) | 0], core); }
function grain() { const g = document.createElement('canvas'); g.width = g.height = 256; const x = g.getContext('2d'), d = x.createImageData(256, 256); for (let i = 0; i < d.data.length; i += 4) { d.data[i] = d.data[i + 1] = d.data[i + 2] = rnd(255); d.data[i + 3] = 7; } x.putImageData(d, 0, 0); c.fillStyle = c.createPattern(g, 'repeat'); c.fillRect(0, 0, W, H); }

function forest(p, o = {}) {
  sky(p[5], p[6], p[5]); glow(W * .5, H * .55, 1100, p[6], .9);
  for (let i = 0; i < 9; i++) trunk((i + rnd(.1, .9)) / 9 * W, rnd(34, 58), p[4], { b: 3 }); canopy(250, 80, p[4]); fog(H * .8, 260, p[6], .75);
  grass(H * .88, 80, p[4], 700);
  for (let i = 0; i < 7; i++) trunk((i + rnd(.1, .9)) / 7 * W, rnd(60, 95), p[3], { b: 4 }); canopy(320, 85, p[3]); fog(H * .9, 200, p[5], .5); grass(H * .92, 100, p[3], 800);
  for (const x of [.07, .2, .37, .7, .83, .95]) trunk(W * x + rnd(-40, 40), rnd(85, 125), p[2], { b: 4 }); canopy(280, 80, p[2]); grass(H * .955, 110, p[2], 800);
  if (o.deer) deer(W * .29, H * .975, 560, p[1]);
  for (const x of [.015, .13, .885, .985]) trunk(W * x, rnd(140, 190), p[1], { b: 5 }); canopy(200, 75, p[1]); grass(H * .99, 120, p[1], 900);
}
const SCENES = {
  forest() { seed(11); forest(['', '#0f2a40', '#1a4468', '#2a66a0', '#5d9bd6', '#a9cff0', '#d9ecfb'], { deer: 1 }); },
  autumn() { seed(27); forest(['', '#35130f', '#6d2418', '#b0431c', '#e27b30', '#fbc06a', '#ffe9b8']); c.globalAlpha = .9; for (let i = 0; i < 90; i++) { c.fillStyle = ['#e2622a', '#ffb648', '#c23d1c'][rnd(3) | 0]; c.beginPath(); c.ellipse(rnd(W), rnd(H * .2, H), rnd(7, 15), rnd(4, 7), rnd(3), 0, 7); c.fill(); } c.globalAlpha = 1; },
  lake() {
    seed(5); sky([0, '#06363f'], [.35, '#0c7a72'], [.62, '#7fe0b0'], [1, '#d9fbd8']); stars(170, H * .4);
    c.save(); c.globalCompositeOperation = 'screen'; for (let k = 0; k < 3; k++) { const a = rnd(6), b = 230 + k * 120; for (let x = 0; x < W; x += 7) { const y = b + Math.sin(x / 340 + a) * 90 + Math.sin(x / 130 + a * 2) * 26, h = 300 + 110 * Math.sin(x / 200 + a) + rnd(40); c.fillStyle = lin(y - h, y + 30, al('#19e6a0', 0), al(k % 2 ? '#7dffd0' : '#3df2b0', .26), al('#c8ffe4', 0)); c.fillRect(x, y - h, 7.5, h + 30); } } c.restore();
    ridge(H * .66, 480, '#3f9f93', '#a8ecc6', { lit: '#e9fff2', la: .55, snow: .55 }); fog(H * .62, 120, '#d2fbe0', .6); ridge(H * .69, 270, '#1f7a72', '#5fc3a2', { lit: '#8fe8c8', la: .35 });
    pines(H * .69, 95, 50, 120, '#14625c'); water(H * .69, '#7fdcb4', '#0b5a58', .62); ripples(H * .69, 60, '#eafff4', .4);
    const a = hills(H * .93, 50, '#0c4a48', '#07302f'); pines(a, 30, 150, 330, '#0b4341', [.3, .72]); const b = hills(H * 1.02, 60, '#062a2b', '#041c1e', .8); pines(b, 20, 330, 700, '#052628', [.2, .8]);
  },
  sunset() {
    seed(8); sky([0, '#231c4a'], [.28, '#4d3b80'], [.48, '#a9659f'], [.64, '#ffb09c'], [1, '#ffd2b0']); stars(110, H * .25); const x = W * .63; glow(x, H * .57, 820, '#ffd0b8', .95); disc(x, H * .57, 92, '#fff0e2');
    for (let i = 0; i < 26; i++) { const y = rnd(H * .1, H * .56), t = y / (H * .56); streak(rnd(W), y, rnd(500, 1500), rnd(10, 34), mix('#5a4590', '#ff9c98', t), .55); }
    cloud(W * .16, H * .3, 620, '#8f5796', .9, '#d98aa8'); cloud(W * .87, H * .22, 540, '#6a4a8c', .88, '#a86aa4'); cloud(W * .42, H * .16, 380, '#4a3a7c', .85, '#6f569c');
    ridge(H * .66, 190, '#80508c', '#d98ba0', { rough: .5 }); ridge(H * .67, 100, '#51396f', '#94608e', { rough: .5 }); water(H * .67, '#eba0a0', '#2a2152', .6); ripples(H * .67, 70, '#ffe9dc', .75, x, 420); ripples(H * .67, 60, '#ffc4c0', .3);
    const a = hills(H * .96, 70, '#241c46', '#150f2c', .8); pines(a, 34, 90, 260, '#1e173d', [.3, .74]); grass(H * .99, 110, '#130d29', 1000); birds(W * .47, H * .33, 9, 22, '#3d2f63');
  },
  fuji() {
    seed(14); sky([0, '#fbd3df'], [.35, '#ffe4ea'], [.62, '#fff3f1'], [1, '#fffaf6']); disc(W * .5, H * .36, 285, '#ffbccb'); disc(W * .5, H * .36, 285, al('#fff', .06));
    for (let i = 0; i < 12; i++) streak(rnd(W), rnd(H * .15, H * .5), rnd(500, 1300), rnd(10, 24), '#ffffff', .4);
    const y = H * .7, m = [[W * .12, y], [W * .3, y - 170], [W * .4, y - 390], [W * .455, y - 530], [W * .48, y - 545], [W * .52, y - 538], [W * .545, y - 528], [W * .6, y - 390], [W * .7, y - 170], [W * .88, y]]; const f = poly(m); fill(lin(y - 540, y, '#bcb2dc', '#f3d6e4'), f);
    c.save(); c.clip(f); const z = [[W * .38, y - 600], [W * .62, y - 600], [W * .62, y - 330]]; for (let i = 0; i <= 14; i++) z.push([W * (.62 - i * .24 / 14), y - 330 + (i % 2 ? 75 : -30) * rnd(.6, 1.3)]); fill('#fff7f8', poly(z)); fill(al('#a99bd2', .2), poly([[W * .5, y - 560], [W * .9, y], [W * .56, y], [W * .53, y - 250]])); c.restore();
    fog(y - 10, 130, '#fff0ee', .95); cloud(W * .2, y - 30, 700, '#ffffff', .85); cloud(W * .82, y - 60, 640, '#ffffff', .8);
    const g = hills(y + 40, 34, '#e6bfd3', '#f6d9e3'); pines(g, 100, 34, 84, '#d3a6c2'); water(H * .77, '#ffe6ea', '#f3c1d1', .55); ripples(H * .77, 60, '#ffffff', .6);
    c.fillStyle = '#e08b9f'; const tx = W * .2, ty = H * .92; c.fillRect(tx - 150, ty - 330, 30, 345); c.fillRect(tx + 120, ty - 330, 30, 345); c.fillRect(tx - 185, ty - 268, 370, 24); fill('#c56f87', smooth([[tx - 235, ty - 385], [tx, ty - 352], [tx + 235, ty - 385], [tx + 222, ty - 338], [tx, ty - 318], [tx - 222, ty - 338]])); c.fillRect(tx - 12, ty - 330, 24, 66); ripples(ty, 14, '#e08b9f', .45, tx, 260);
    const t = []; limb(W + 30, H * .1, Math.PI * .93, 560, 46, '#a07a8b', 0, t); limb(W + 30, H * .3, Math.PI * 1.02, 330, 30, '#a07a8b', 1, t); limb(-30, -10, .33, 480, 38, '#a07a8b', 0, t); bloom(t, ['#ffc6d5', '#ffe2ea', '#fff8fa', '#ffb3c8'], '#e890aa', 1.15); for (let i = 0; i < 70; i++) { c.fillStyle = al('#ffc0d0', .9); c.beginPath(); c.ellipse(rnd(W), rnd(H), rnd(6, 13), rnd(4, 7), rnd(3), 0, 7); c.fill(); }
  },
  moon() {
    seed(33); sky([0, '#050a24'], [.4, '#10286a'], [.72, '#2f66c4'], [1, '#9fcbf7']); stars(420, H * .65); moon(W * .7, H * .27, 175, '#f0f6ff', '#9db8e4'); cloud(W * .8, H * .4, 560, '#2a55a8', .92, '#5a8ad8'); cloud(W * .22, H * .28, 460, '#1a3a80', .9, '#2f5cae');
    ridge(H * .72, 470, '#2c58ae', '#86b4ec', { lit: '#cfe4ff', la: .32, side: 1 }); fog(H * .72, 150, '#a9d0fa', .55); ridge(H * .8, 260, '#183c86', '#4279c8', { lit: '#7fb0f0', la: .22 }); const a = hills(H * .86, 50, '#112a66', '#23509c'); pines(a, 70, 70, 170, '#10275f'); fog(H * .88, 80, '#6da4ea', .4);
    const b = hills(H * .99, 60, '#081434', '#050c22'); pines(b, 28, 230, 560, '#08132f', [.27, .72]);
  },
  winter() {
    seed(41); sky([0, '#8fbbe0'], [.5, '#cfe5f6'], [1, '#f3faff']); disc(W * .32, H * .3, 105, '#ffffff'); glow(W * .32, H * .3, 700, '#ffffff', .9); ridge(H * .7, 560, '#8db3d8', '#dcecf8', { lit: '#ffffff', la: .85, snow: .75 }); fog(H * .67, 140, '#ffffff', .8); ridge(H * .77, 280, '#6c98c4', '#c6def0', { lit: '#ffffff', la: .7 });
    const a = hills(H * .82, 40, '#e2f0fa', '#c4dcef'); pines(a, 80, 60, 150, '#5b87b3'); const b = hills(H * .92, 60, '#f2f9ff', '#cfe3f3'); const snowy = (f, n, h0, h1, col, gap) => { for (let i = 0; i < n; i++) { const x = (i + rnd(-.4, .4)) / n * W; if (x > W * gap[0] && x < W * gap[1]) continue; const h = rnd(h0, h1), s = rnd(1e6) | 0, k = R; pine(x, f(x) + 14, h, col); c.save(); c.globalAlpha = .9; for (let j = 1; j < 8; j++) { const t = j / 9, hw = h * .19 * t ** .85, ty = f(x) + 14 - h + h * .94 * t; streak(x - hw * .35, ty - h * .004, hw * 1.1, h * .03, '#ffffff', .95); } c.restore(); } };
    snowy(b, 34, 150, 300, '#36648f', [.33, .68]); const d = hills(H * 1.03, 50, '#ffffff', '#dcebf7', .8); snowy(d, 18, 380, 720, '#1f4469', [.22, .8]); for (let i = 0; i < 260; i++) disc(rnd(W), rnd(H), rnd(2, 6), al('#ffffff', rnd(.5, .95)));
  },
  dunes() {
    seed(52); sky([0, '#5b2a5e'], [.3, '#c4506a'], [.55, '#ff9a5c'], [1, '#ffd98a']); stars(80, H * .2); glow(W * .38, H * .47, 900, '#ffe9a8', .9); disc(W * .38, H * .47, 150, '#fff2c4'); for (let i = 0; i < 14; i++) streak(rnd(W), rnd(H * .1, H * .45), rnd(500, 1400), rnd(8, 24), '#ffb489', .35);
    c.fillStyle = '#a8465e'; for (const [x, w, h] of [[.08, 300, 270], [.17, 150, 180], [.8, 340, 300], [.93, 240, 210]]) { const X = W * x, Y = H * .62; fill(lin(Y - h, Y, '#a8465e', '#e88a66'), poly([[X - w * .62, Y + 20], [X - w * .5, Y - h * .55], [X - w * .4, Y - h * .6], [X - w * .36, Y - h], [X + w * .3, Y - h * .97], [X + w * .36, Y - h * .6], [X + w * .5, Y - h * .5], [X + w * .64, Y + 20]])); for (let k = .2; k < .9; k += .17) { c.fillStyle = al('#7c2f52', .16); c.fillRect(X - w * .4, Y - h * k, w * .78, 9); } }
    const dune = (y, a, l, d, f) => { const p = rnd(6), g = x => y - a * Math.abs(Math.sin(x / W * f + p)) ** 1.5; const pt = []; for (let x = 0; x <= W; x += 10) pt.push([x, g(x)]); const b = poly([[0, H], ...pt, [W, H]]); fill(lin(y - a, y + a, l, mix(l, d, .5)), b); c.save(); c.clip(b); for (let k = -1; k < f / Math.PI + 1; k++) { const px = ((k + .5) * Math.PI - p) / f * W, w = Math.PI / f * W; const s = new Path2D(); s.moveTo(px, y - a - 4); s.bezierCurveTo(px - w * .1, y - a * .4, px + w * .16, y, px - w * .1, y + a * 1.6); s.lineTo(px + w * .5, y + a * 1.6); s.lineTo(px + w * .5, y - 2); s.quadraticCurveTo(px + w * .2, y - a * .5, px, y - a - 4); fill(al(d, .75), s); } c.restore(); return g; };
    dune(H * .68, 100, '#ffb873', '#d3644f', 13); dune(H * .8, 170, '#ff9f5e', '#b8434c', 9); dune(H * .97, 230, '#f27d4c', '#8c2c48', 6.5); dune(H * 1.1, 200, '#a8344c', '#5a1a3c', 5); birds(W * .6, H * .28, 7, 24, '#6b2750');
  },
  bamboo() {
    seed(63); sky([0, '#e6f3b4'], [.5, '#f6fbd8'], [1, '#cfe59a']); glow(W * .5, H * .4, 1000, '#ffffff', .9);
    const stalk = (x, w, col, dk) => { const lean = rnd(-60, 60); let y = H + 20, i = 0; while (y > -60) { const h = rnd(130, 210), k = 1 - y / H, X = x + lean * k; c.fillStyle = (() => { const g = c.createLinearGradient(X - w / 2, 0, X + w / 2, 0); g.addColorStop(0, col); g.addColorStop(.65, col); g.addColorStop(1, dk); return g; })(); c.beginPath(); c.roundRect(X - w / 2, y - h, w, h - 5, w * .16); c.fill(); if (i++ > 1 && rnd() < .6) { const s = rnd() < .5 ? -1 : 1; c.save(); c.translate(X, y - h); c.strokeStyle = dk; c.lineWidth = w * .1; const L = rnd(130, 260); c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(s * L * .5, -L * .35, s * L, -L * .1); c.stroke(); for (let q = 0; q < 9; q++) { const t = .3 + q / 12, lx = s * L * t, ly = -L * .42 * Math.sin(t * 2.6); c.save(); c.translate(lx, ly); c.rotate(s * rnd(.2, 1.4) + (s < 0 ? Math.PI : 0)); c.fillStyle = q % 2 ? col : dk; c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(w * .9 + 30, -13, w * 1.3 + 70, 0); c.quadraticCurveTo(w * .9 + 30, 11, 0, 0); c.fill(); c.restore(); } c.restore(); } y -= h; } };
    const row = (n, w0, w1, col, dk, gap) => { for (let i = 0; i < n; i++) { const x = (i + rnd(.1, .9)) / n * W; if (gap && x > W * gap[0] && x < W * gap[1]) continue; stalk(x, rnd(w0, w1), col, dk); } };
    row(26, 16, 26, '#c3dc8a', '#aacb72'); fog(H * .8, 420, '#f6fbd8', .7); row(18, 28, 40, '#8dbb5a', '#6fa047'); fog(H * .95, 300, '#e6f3b4', .55); row(13, 46, 62, '#4f8f45', '#357038', [.36, .64]); grass(H * .95, 120, '#2f6b38', 900); row(10, 76, 104, '#235a36', '#143f28', [.2, .8]); grass(H * .995, 130, '#123a26', 900);
  },
  lighthouse() {
    seed(71); sky([0, '#07283f'], [.4, '#12607a'], [.66, '#5cc0b8'], [1, '#d5f2d0']); stars(220, H * .35); moon(W * .2, H * .2, 78, '#f3fff4', '#9fd0c8'); cloud(W * .42, H * .24, 520, '#1b6d85', .85, '#3d96a3'); cloud(W * .1, H * .42, 480, '#2d8a97', .75, '#69bfbc'); cloud(W * .93, H * .36, 560, '#1f7488', .8, '#4aa6ab');
    ridge(H * .67, 90, '#3a94a0', '#8fd6c8', { rough: .5 }); c.fillStyle = lin(H * .67, H, '#58bcb6', '#06283e'); c.fillRect(0, H * .67, W, H); ripples(H * .67, 90, '#eafff0', .45);
    const lx = W * .82, ly = H * .72; c.save(); c.globalCompositeOperation = 'screen'; for (const [a, b, s] of [[-.16, -.02, -1], [-.1, .02, 1]]) { const g = c.createLinearGradient(lx, 0, lx + s * 1900, 0); g.addColorStop(0, al('#fff6c0', .75)); g.addColorStop(1, al('#fff6c0', 0)); c.fillStyle = g; c.beginPath(); c.moveTo(lx, ly - 452); c.lineTo(lx + s * 1900, ly - 452 + 1900 * a); c.lineTo(lx + s * 1900, ly - 452 + 1900 * b); c.fill(); } c.restore();
    fill(lin(ly - 80, H, '#12465a', '#04182a'), poly([[W * .64, H * .9], [W * .69, H * .8], [W * .73, H * .77], [W * .765, H * .71], [W * .86, H * .7], [W * .91, H * .75], [W * .96, H * .77], [W, H * .84], [W, H], [W * .6, H]]));
    fill('#f1f7ee', poly([[lx - 52, ly], [lx - 32, ly - 400], [lx + 32, ly - 400], [lx + 52, ly]])); c.save(); c.clip(poly([[lx - 52, ly], [lx - 32, ly - 400], [lx + 32, ly - 400], [lx + 52, ly]])); c.fillStyle = '#e2574c'; c.fillRect(lx - 60, ly - 330, 120, 70); c.fillRect(lx - 60, ly - 180, 120, 70); c.fillRect(lx - 60, ly - 40, 120, 60); c.fillStyle = al('#07283f', .28); c.fillRect(lx + 6, ly - 400, 60, 400); c.restore(); c.fillStyle = '#0a2b40'; c.fillRect(lx - 46, ly - 412, 92, 14); c.fillRect(lx - 26, ly - 476, 52, 64); disc(lx, ly - 446, 19, '#fff8cc'); glow(lx, ly - 446, 210, '#fff3b0', .9); fill('#e2574c', poly([[lx - 36, ly - 476], [lx, ly - 520], [lx + 36, ly - 476]]));
    for (const [y, col, a] of [[.86, '#1c7a8a', 34], [.92, '#0f546c', 42], [.98, '#082f49', 50]]) { const p = new Path2D(); p.moveTo(0, H); p.lineTo(0, H * y); let x = 0; while (x < W) { const w = rnd(170, 290); p.quadraticCurveTo(x + w * .55, H * y - a * 1.7, x + w * .8, H * y - a * .3); p.quadraticCurveTo(x + w * .72, H * y + 8, x + w, H * y); x += w; } p.lineTo(W, H); fill(col, p); c.strokeStyle = al('#dffaf0', .35); c.lineWidth = 3; c.stroke(p); } birds(W * .56, H * .4, 8, 20, '#0b3a50');
  },
  // ---------- Game ----------
  city() {
    seed(82); sky([0, '#07040f'], [.4, '#220a3a'], [.66, '#8a1360'], [1, '#ff3d7f']); stars(120, H * .3); glow(W * .5, H * .62, 1100, '#ff2f86', .7); disc(W * .5, H * .45, 230, lin(H * .29, H * .61, '#ffc79a', '#ff5c9d'));
    const row = (y, n, w0, w1, h0, h1, col, low, win, p, gap) => { for (let i = 0; i < n; i++) { const w = rnd(w0, w1), x = i / n * W + rnd(-30, 30), side = Math.abs(x / W - .5) * 2, h = rnd(h0, h1) * (.45 + .75 * side); if (gap && side < gap) continue; c.fillStyle = lin(y - h, y, col, low); const cut = rnd() < .5 ? rnd(20, 60) : 0; c.fill(poly([[x, y], [x, y - h + cut], [x + cut, y - h], [x + w, y - h], [x + w, y]])); if (rnd() < .6) { c.fillRect(x + w * .5, y - h - rnd(40, 130), 5, 140); disc(x + w * .5 + 2, y - h - 40, 4, '#ff3860'); } if (rnd() < .4) c.fillRect(x + w * .2, y - h - 30, w * .45, 32); for (let a = x + 14; a < x + w - 16; a += 24) for (let b = y - h + 70; b < y - 20; b += 32) if (rnd() < p) { c.fillStyle = al(win[rnd(win.length) | 0], rnd(.35, .95)); c.fillRect(a, b, 11, 15); } } };
    row(H * .74, 34, 60, 120, 200, 420, '#5a1158', '#c42672', ['#ffb3d0'], .1); fog(H * .7, 130, '#ff4f96', .4); row(H * .825, 24, 90, 170, 300, 640, '#2b0b40', '#6b1458', ['#ff7ab8', '#a58bff', '#ffd9a0'], .22); row(H * .82, 14, 170, 270, 520, 980, '#0f0620', '#260a3a', ['#9d86ff', '#ff6fb0', '#ffd08a'], .16, .32);
    const sign = (x, y, w, h, col) => { glow(x + w / 2, y + h / 2, h * .95, col, .55); c.strokeStyle = col; c.lineWidth = 6; c.strokeRect(x, y, w, h); c.fillStyle = al(col, .85); for (let k = 0; k < 4; k++) { const t = y + 22 + k * (h - 30) / 4; c.fillRect(x + 14, t, w - 28, 8); c.fillRect(rnd() < .5 ? x + 14 : x + w - 24, t, 10, h / 7); c.fillRect(x + 14, t + h / 9, (w - 28) * rnd(.4, 1), 6); } }; sign(W * .1, H * .3, 74, 270, '#8f7bff'); sign(W * .9, H * .36, 70, 240, '#ff2f8f'); sign(W * .225, H * .5, 52, 170, '#ffb52e'); sign(W * .775, H * .47, 56, 190, '#a24bff');
    water(H * .82, '#4a0f4a', '#06030c', .75); ripples(H * .82, 90, '#ff5fa8', .5); ripples(H * .82, 50, '#a08bff', .4);
  },
  volcano() {
    seed(95); sky([0, '#0a0304'], [.4, '#3a0709'], [.7, '#b3200f'], [1, '#ff7a1f']); const X = W * .5, y = H * .8, t = y - 600; glow(X, t, 900, '#ff4a12', .95); for (let i = 0; i < 26; i++) { const k = i / 26; disc(X + 90 * k + Math.sin(i) * 60 + rnd(-30, 30) + 420 * k * k, t - 30 - 560 * k, 60 + 190 * k, al(mix('#7a160c', '#160506', k), .5)); }
    ridge(H * .78, 330, '#5a0d0b', '#b32a12', { lit: '#ff7a2a', la: .2 }); const m = poly([[X - 1000, y + 40], [X - 560, y - 190], [X - 300, y - 420], [X - 130, t], [X - 60, t + 26], [X + 50, t + 20], [X + 140, t - 8], [X + 330, y - 390], [X + 600, y - 170], [X + 1050, y + 40]]); fill(lin(t, y, '#2a0808', '#5e100c'), m); c.save(); c.clip(m); c.lineCap = 'round'; for (let i = 0; i < 9; i++) { let x = X + rnd(-90, 90), yy = t + 8; const dr = (x - X) / 34 + rnd(-1, 1); for (const [w, col] of [[26, al('#ff3b0a', .35)], [11, '#ff5a14'], [4, '#ffd66a']]) { const s = i * 77; let a = x, b = yy; c.strokeStyle = col; c.beginPath(); c.moveTo(a, b); for (let k = 0; k < 16; k++) { a += dr * 9 + Math.sin(k * 1.7 + s) * 22; b += 42; c.lineTo(a, b); } c.lineWidth = w * (i % 3 ? .6 : 1); c.stroke(); } } c.restore(); disc(X, t + 14, 60, '#ffb347'); glow(X, t, 300, '#ffd27a', .9);
    fog(H * .82, 130, '#ff5a1c', .4); ridge(H * .93, 230, '#1d0606', '#3a0a09', { lit: '#ff5a1c', la: .16 }); ridge(H * 1.04, 330, '#0c0304', '#070203', { rough: .7, shape: x => Math.abs(x - .5) * 2 }); for (let i = 0; i < 230; i++) { const x = rnd(W), yy = rnd(H); disc(x, yy, rnd(1.5, 5), al(rnd() < .5 ? '#ffb04a' : '#ff5a1c', rnd(.4, 1))); }
  },
  synth() {
    seed(101); sky([0, '#07031a'], [.35, '#2a0b5e'], [.6, '#b3218f'], [.66, '#ff7a5c'], [1, '#07031a']); stars(260, H * .45); const X = W * .5, hy = H * .66; glow(X, hy - 230, 900, '#ff4fa0', .6); c.save(); c.beginPath(); c.arc(X, hy - 230, 310, 0, 7); c.clip(); c.fillStyle = lin(hy - 540, hy + 80, '#ffe45c', '#ff6a5a', '#ff1f8f'); c.fillRect(X - 320, hy - 560, 640, 640); c.fillStyle = '#7a1a80'; for (let i = 0; i < 8; i++) c.fillRect(X - 320, hy - 240 + i * 36, 640, 5 + i * 2.6); c.restore();
    ridge(hy, 330, '#1c0a4a', '#5a1680', { shape: x => Math.abs(x - .5) * 1.9, lit: '#ff5fc0', la: .3, rough: .6 }); ridge(hy, 170, '#0e0530', '#33105e', { shape: x => Math.abs(x - .5) * 1.8, lit: '#8a7bff', la: .22 });
    c.fillStyle = lin(hy, H, '#3a0c62', '#060214'); c.fillRect(0, hy, W, H); c.lineCap = 'butt'; for (const [w, a] of [[9, .16], [2.6, .95]]) { c.lineWidth = w; c.strokeStyle = al('#ff3fc4', a); for (let i = -40; i <= 40; i++) { c.beginPath(); c.moveTo(X + i * 42, hy); c.lineTo(X + i * 330, H); c.stroke(); } for (let i = 0; i < 17; i++) { const y = hy + (H - hy) * (i / 16) ** 2.3; c.beginPath(); c.moveTo(0, y); c.lineTo(W, y); c.stroke(); } } glow(X, hy, 900, '#ff6fb8', .35);
  },
  toxic() {
    seed(117); sky([0, '#020a0c'], [.4, '#072a2c'], [.72, '#14756a'], [1, '#7fe8c0']); stars(90, H * .35, '#c8fff0'); moon(W * .5, H * .36, 240, '#d6fff0', '#7cc9b4'); for (let i = 0; i < 14; i++) streak(rnd(W), rnd(H * .2, H * .55), rnd(600, 1500), rnd(10, 26), '#0b3b3a', .55); ridge(H * .74, 260, '#0f4a48', '#3fa890', { lit: '#b6ffe4', la: .16 }); fog(H * .76, 170, '#7df0cc', .45);
    for (const x of [.27, .4, .63, .74]) trunk(W * x, 44, '#0e4442', { b: 3, bare: 1 }); fog(H * .86, 160, '#5fdcb8', .38); for (const x of [.15, .32, .7, .86]) trunk(W * x + rnd(-30, 30), 78, '#082b2c', { b: 4, bare: 1 }); fog(H * .95, 130, '#3fbf9e', .32); for (const x of [.02, .97]) trunk(W * x, 160, '#031214', { b: 6, bare: 1 }); grass(H * .97, 120, '#031214', 1000); birds(W * .56, H * .3, 10, 26, '#07292a'); for (let i = 0; i < 70; i++) { const x = rnd(W), y = rnd(H * .5, H); glow(x, y, 22, '#ffe9a0', .8); disc(x, y, 3, '#fffbe6'); }
  },
  storm() {
    seed(129); sky([0, '#040811'], [.45, '#0f2547'], [.75, '#2c67a8'], [1, '#9bdcff']); glow(W * .3, H * .3, 900, '#5fb8ff', .55); for (let i = 0; i < 16; i++) cloud(rnd(W), rnd(30, H * .26), rnd(600, 1100), mix('#0a1528', '#1d3a63', rnd()), .8, i % 3 ? null : '#36649c');
    const bolt = (x, y, a, n, w) => { const p = [[x, y]]; for (let i = 0; i < n; i++) { a += rnd(-.55, .55); a = Math.PI / 2 + (a - Math.PI / 2) * .7; x += Math.cos(a) * 52; y += Math.sin(a) * 52; p.push([x, y]); if (w > 5 && rnd() < .3) bolt(x, y, a + rnd(.5, .9) * (rnd() < .5 ? -1 : 1), n >> 1, w * .45); } for (const [k, col] of [[7, al('#4aa8ff', .16)], [3, al('#8fd0ff', .5)], [1, '#f4fbff']]) { c.lineWidth = w * k; c.strokeStyle = col; c.lineJoin = 'miter'; c.beginPath(); p.forEach(([a, b], i) => i ? c.lineTo(a, b) : c.moveTo(a, b)); c.stroke(); } }; bolt(W * .29, H * .15, 1.6, 15, 8); bolt(W * .79, H * .13, 1.4, 12, 6);
    ridge(H * .76, 540, '#17335c', '#4d86bd', { lit: '#a8e0ff', la: .38, rough: .66 }); fog(H * .76, 130, '#8fcaf5', .5); ridge(H * .87, 330, '#0c1d38', '#24507f', { lit: '#6fbcf0', la: .25, rough: .66 }); fog(H * .9, 100, '#5a9fd6', .4); const a = hills(H * .99, 60, '#060d1a', '#03070e'); pines(a, 34, 150, 440, '#060d1a', [.27, .74]); c.strokeStyle = al('#bfe6ff', .16); c.lineWidth = 2; for (let i = 0; i < 420; i++) { const x = rnd(W), y = rnd(H), l = rnd(30, 80); c.beginPath(); c.moveTo(x, y); c.lineTo(x - l * .28, y + l); c.stroke(); }
  },
  orbit() {
    seed(140); sky([0, '#050507'], [.6, '#17120c'], [1, '#3a2408']); stars(650, H); for (let i = 0; i < 26; i++) glow(W * (.1 + i / 32), H * (.75 - i / 45) + rnd(-90, 90), rnd(180, 420), i % 3 ? '#a8631a' : '#5c2f6a', .13);
    const X = W * .7, Y = H * .4, r = 330; const ring = f => { c.save(); c.translate(X, Y); c.rotate(-.32); c.beginPath(); c.rect(-1200, f ? 0 : -900, 2400, 900); c.clip(); for (const [k, w, a] of [[1.55, 34, .85], [1.78, 60, .6], [2.05, 22, .9], [2.2, 8, .5]]) { c.strokeStyle = al('#ffc25a', a); c.lineWidth = w * .5; c.beginPath(); c.ellipse(0, 0, r * k, r * k * .22, 0, 0, 7); c.stroke(); } c.restore(); }; glow(X, Y, 800, '#ff9a2a', .35); ring(0); c.save(); c.beginPath(); c.arc(X, Y, r, 0, 7); c.clip(); c.translate(X, Y); c.rotate(-.32); for (let i = 0; i < 16; i++) { c.fillStyle = ['#ffb84a', '#e8912c', '#ffd27a', '#c46f1f', '#f3a63a'][i % 5]; c.fillRect(-r, -r + i * r / 8, 2 * r, r / 8 + 2); } c.rotate(.32); const g = c.createRadialGradient(-r * .5, -r * .5, r * .2, -r * .3, -r * .3, r * 1.45); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(.55, 'rgba(10,5,2,.35)'); g.addColorStop(1, 'rgba(5,4,6,.96)'); c.fillStyle = g; c.fillRect(-r, -r, 2 * r, 2 * r); c.restore(); ring(1); moon(W * .2, H * .24, 62, '#d8c9b0', '#7a6a55');
    ridge(H * .9, 260, '#3a2712', '#8a5a1e', { lit: '#ffcf7a', la: .3, rough: .66 }); ridge(H * .99, 230, '#140d07', '#2a1a0a', { lit: '#ff9f3a', la: .16, rough: .7, shape: x => Math.abs(x - .5) * 2 });
  }
};
function render(name) {
  const v = document.createElement('canvas'); v.width = W; v.height = H; c = v.getContext('2d'); SCENES[name](); c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; grain();
  const small = (w, h, blur, q) => { const s = document.createElement('canvas'); s.width = w; s.height = h; const x = s.getContext('2d'); x.imageSmoothingQuality = 'high'; if (blur) x.filter = `blur(${blur}px)`; const m = blur * 2; x.drawImage(v, -m, -m, w + 2 * m, h + 2 * m); return s.toDataURL('image/webp', q); };
  return { full: v.toDataURL('image/webp', .86), thumb: small(480, 270, 0, .82), blur: small(320, 180, 5, .9) };
}
