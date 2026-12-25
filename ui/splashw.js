'use strict';
// Приветствие рисуется в отдельном потоке на своём холсте. Пока браузер собирается и открывает сайты, кадры не пропадают.
let o, cv, c, W, H, D, wall = null, t0 = 0, skip = 0, stage = 0, cutAt = 0, snap = null;
const TAU = Math.PI * 2, clamp = v => v < 0 ? 0 : v > 1 ? 1 : v, seg = (t, a, b) => clamp((t - a) / (b - a));
const out = k => 1 - (1 - k) ** 3, io = k => k < .5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2, back = k => 1 + 2.4 * (k - 1) ** 3 + 1.4 * (k - 1) ** 2;
const sheet = (w, h) => { const s = new OffscreenCanvas(Math.max(1, Math.ceil(w)), Math.max(1, Math.ceil(h))); return [s, s.getContext('2d')]; };
const tint = (hex, a) => `rgba(${[1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16))},${a})`;

onmessage = async e => {
  if (e.data.skip) { skip = 1; return; }
  o = e.data; cv = o.canvas; W = cv.width; H = cv.height; D = o.dpr; c = cv.getContext('2d');
  o.game ? prepGame() : prepInk();
  if (!o.game && o.wall) fetch(o.wall).then(r => r.blob()).then(b => createImageBitmap(b)).then(b => { wall = b; }).catch(() => { });
  requestAnimationFrame(frame);
};
function say(m) { postMessage(m); }
let last = 0, worst = 0, slow = 0, frames = 0;
let T = 0, warm = 0;
function frame(now) {
  if (!t0) { // разогрев: картинки один раз рисуются под фоном, чтобы видеокарта приняла их до начала движения
    warm ||= now; if (o.game) scene(c, 9); else { cx = W / 2; world(W, 1); c.drawImage(ring, 0, 0); c.drawImage(soul, 0, 0); c.drawImage(logoS, 0, 0); }
    c.fillStyle = o.bg; c.fillRect(0, 0, W, H); if (now - warm < (o.game || wall ? 60 : 260)) return requestAnimationFrame(frame);
    t0 = last = now; say({ m: 'first' });
  }
  const d = now - last; last = now; frames++; if (d > worst) worst = d; if (d > 25) slow++;
  T += Math.min(d, 34); // после заминки рисунок продолжается с того же места, а не прыгает вперёд
  const t = T / 1000 * o.speed, more = o.game ? game(t, T) : ink(t, T);
  if (more) requestAnimationFrame(frame); else say({ m: 'end', worst: Math.round(worst), slow, frames, ms: Math.round(now - t0) });
}
// ---------- общие части ----------
let logoS, wordS;
function makeLogo(w, line) {
  const k = w / o.logoW, [s, x] = sheet(w + 20 * D, 44 * k + 20 * D); x.translate(10 * D, 10 * D); x.scale(k, k); x.lineCap = x.lineJoin = 'round'; x.lineWidth = line;
  const g = x.createLinearGradient(0, 0, o.logoW, 0); g.addColorStop(0, o.c1); g.addColorStop(1, o.c2);
  for (const [d, a, px] of o.glyphs) { x.save(); x.translate(px, 0); x.strokeStyle = o.game ? g : '#fff'; if (o.game) { x.translate(-px, 0); x.setTransform(k, 0, 0, k, 10 * D + px * k, 10 * D); const g2 = x.createLinearGradient(-px, 0, o.logoW - px, 0); g2.addColorStop(0, o.c1); g2.addColorStop(1, o.c2); x.strokeStyle = g2; } x.stroke(new Path2D(d)); if (a) { if (!o.game) x.strokeStyle = o.accent; x.stroke(new Path2D(a)); } x.restore(); }
  return s;
}
function makeWord(text, px, weight, alpha) {
  let [s, x] = sheet(10, 10); const f = `${weight} ${px * D}px ${o.font}`; x.font = f; const w = x.measureText(text).width; [s, x] = sheet(w + 24 * D, px * 1.7 * D); x.font = f; x.fillStyle = `rgba(255,255,255,${alpha})`; x.textBaseline = 'middle'; x.textAlign = 'center'; x.fillText(text, s.width / 2, s.height / 2); return s;
}
// ---------- Новый год: по верху загораются огоньки и идёт снег ----------
let flakes = null;
function year(x, t, a) {
  if (!o.year || a <= 0) return; const n = Math.max(4, Math.round(W / (190 * D))), m = 6, q = W / n;
  if (o.year.snow) { let s = 23; const rnd = () => (s = s * 16807 % 2147483647) / 2147483647; flakes ||= Array.from({ length: 80 }, () => ({ x: rnd(), y: rnd(), z: .4 + rnd() * .9, p: rnd() * TAU })); x.fillStyle = '#fff'; for (const f of flakes) { x.globalAlpha = a * (.3 + .5 * Math.min(1, f.z)) * seg(t, 0, .5); x.beginPath(); x.arc(f.x * W + Math.sin(t * 1.3 + f.p) * 16 * D, (f.y + t * .09 * f.z) % 1 * (H + 12 * D) - 6 * D, 2.5 * D * f.z, 0, TAU); x.fill(); } }
  if (o.year.gar) {
    x.lineWidth = 2 * D; x.strokeStyle = '#2c4a39'; x.globalAlpha = a; x.beginPath(); for (let i = 0; i < n; i++) { x.moveTo(i * q, 0); x.quadraticCurveTo((i + .5) * q, 46 * D, (i + 1) * q, 0); } x.stroke();
    for (let i = 0; i < n * m; i++) { const w = (i % m + .5) / m, bx = (Math.floor(i / m) + w) * q, by = 92 * D * w * (1 - w) + 9 * D, on = seg(t, .15 + i / (n * m) * .8, .3 + i / (n * m) * .8), col = o.year.cols[i % o.year.cols.length]; x.globalAlpha = a * .3; x.fillStyle = col; x.beginPath(); x.ellipse(bx, by, 4.5 * D, 7 * D, 0, 0, TAU); x.fill(); if (on > 0) { const lit = on * (.72 + .28 * Math.sin(t * 5 + i * 2.1)); x.globalAlpha = a * lit; x.fill(); x.globalAlpha = a * lit * .22; x.beginPath(); x.arc(bx, by, 17 * D, 0, TAU); x.fill(); } }
  }
  x.globalAlpha = 1;
}
function reveal(s, cx, y, k, a = 1) { if (k <= 0 || a <= 0) return; const w = s.width * k; c.globalAlpha = a; if (w >= 1) c.drawImage(s, 0, 0, w, s.height, cx - s.width / 2, y, w, s.height); c.globalAlpha = 1; }

// ---------- обычный режим: огонёк души рисует кистью круг, в нём рождается мир темы ----------
let R, ring, soul, dots, cx, cy;
function prepInk() {
  R = Math.min(200 * D, H * .235); cx = W / 2; cy = H * .4;
  let s = 7; const rnd = () => (s = s * 16807 % 2147483647) / 2147483647, z = Math.ceil(R * 2.7); let x; [ring, x] = sheet(z, z); x.translate(z / 2, z / 2); x.strokeStyle = '#f6f3ec'; x.lineCap = 'round';
  for (let i = 0; i < 30; i++) { // ворс: каждая нить своей длины, поэтому конец мазка сухой
    const k = i / 29, r = R * (1 + (k - .5) * .17 + (rnd() - .5) * .01), a = (-96 + rnd() * 5) * Math.PI / 180, len = (353 - rnd() * rnd() * 95 - Math.abs(k - .5) * 34) * Math.PI / 180;
    x.globalAlpha = .55 + rnd() * .45; x.lineWidth = R * (.007 + rnd() * .015); x.beginPath(); for (let q = 0; q <= len; q += .05) { const g = r + R * .023 * Math.sin((a + q) * 1.5 + .6); x.lineTo(g * Math.cos(a + q), g * Math.sin(a + q)); } x.stroke();
  }
  [soul, x] = sheet(R * .5, R * .5); const g = x.createRadialGradient(R * .25, R * .25, 0, R * .25, R * .25, R * .25); g.addColorStop(0, '#fff'); g.addColorStop(.22, '#fff'); g.addColorStop(.4, tint(o.c1, .55)); g.addColorStop(1, tint(o.c1, 0)); x.fillStyle = g; x.fillRect(0, 0, R, R);
  dots = Array.from({ length: 16 }, () => ({ a: (244 + rnd() * 42) * Math.PI / 180, r: 1.1 + rnd() * .32, s: R * (.006 + rnd() * .018), d: rnd() * .18 }));
  prepRune(R * 1.46); logoS = makeLogo(210 * D, 5); wordS = [makeWord(o.words[0], 25, 600, 1), makeWord(o.words[1], 14, 400, .8)];
}
function world(rad, zoom) {
  if (rad < 1) return; c.save(); c.beginPath(); c.arc(cx, cy, rad, 0, TAU); c.clip();
  if (wall) { const k = Math.max(W / wall.width, H / wall.height) * zoom, w = wall.width * k, h = wall.height * k; c.drawImage(wall, (W - w) / 2, (H - h) / 2, w, h); if (o.dim) { c.fillStyle = `rgba(0,0,0,${o.dim})`; c.fillRect(0, 0, W, H); } }
  else { const g = c.createLinearGradient(0, 0, W, H); g.addColorStop(0, o.c1); g.addColorStop(1, o.c2); c.fillStyle = g; c.fillRect(0, 0, W, H); }
  c.restore();
}
function ink(t, now) {
  const start = -96 * Math.PI / 180, sweep = io(seg(t, .3, 1)) * 352 * Math.PI / 180, bloom = out(seg(t, .85, 1.35)), ready = 1.45;
  if (!stage && t > .05) { stage = 1; say({ m: 'open' }); } // сайт грузится, пока идёт приветствие
  if (!cutAt && (t > ready + o.hold || skip)) cutAt = now;
  const e = cutAt ? io(clamp((now - cutAt) / 620 * o.speed)) : 0, far = Math.hypot(W / 2, Math.max(cy, H - cy)) + 20;
  c.fillStyle = o.bg; c.fillRect(0, 0, W, H);
  if (e < .5) rune(t, out(seg(t, .55, 1.25)) * (1 - e * 2), 1 + e * 2, cy + R * 1.02, cy + R * 1.3);
  world(R * .985 * bloom + (far - R * .985 * bloom) * e, 1.16 - .1 * out(seg(t, .85, 2.2)) - .06 * e);
  const fade = 1 - clamp(e * 2.2), z = 1 + e * 2.6;
  if (sweep > 0 && fade > 0) { c.save(); c.globalAlpha = fade; c.translate(cx, cy); c.scale(z, z); if (sweep < 6.1) { c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, R * 1.4, start - .12, start + sweep); c.clip(); } c.drawImage(ring, -ring.width / 2, -ring.height / 2); c.restore(); }
  if (fade > 0) { c.fillStyle = `rgba(246,243,236,${fade})`; for (const d of dots) { const k = out(seg(t, .95 + d.d, 1.2 + d.d)); if (k > 0) { const r = R * (1 + (d.r - 1) * k) * z; c.beginPath(); c.arc(cx + r * Math.cos(d.a), cy + r * Math.sin(d.a), d.s * k, 0, TAU); c.fill(); } } }
  const fly = io(seg(t, 0, .34)), gone = seg(t, 1, 1.3); // огонёк прилетает снизу и ведёт за собой кисть
  if (gone < 1) { const a = start + sweep, hx = cx + R * Math.cos(a), hy = cy + R * Math.sin(a), x = cx - W * .34 + (hx - cx + W * .34) * fly, y = H * 1.02 + (hy - H * 1.02) * out(fly), s = soul.width * (.8 + gone * 1.6) * (1 + .12 * Math.sin(t * 22)); c.globalAlpha = (1 - gone) * fade; c.globalCompositeOperation = 'lighter'; c.drawImage(soul, x - s / 2, y - s / 2, s, s); c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1; }
  year(c, t, 1 - clamp(e * 1.4));
  const y = cy + R * 1.17 + 14 * D; reveal(logoS, cx, y, out(seg(t, .85, 1.3)), fade); reveal(wordS[0], cx, y + logoS.height + 2 * D, out(seg(t, 1, 1.4)), fade); reveal(wordS[1], cx, y + logoS.height + 2 * D + wordS[0].height * .9, out(seg(t, 1.1, 1.5)), fade);
  return e < 1;
}

// ---------- Game: логотип из осколков под прицелом, экран разрубает по диагонали ----------
let back0, sl;
function prepGame() {
  cx = W / 2; cy = H * .45; let x; [back0, x] = sheet(W, H); x.fillStyle = o.bg; x.fillRect(0, 0, W, H); x.strokeStyle = 'rgba(255,255,255,.03)'; x.lineWidth = 2 * D; x.beginPath(); for (let i = -H; i < W + H; i += 9 * D) { x.moveTo(i, 0); x.lineTo(i - H * .53, H); } x.stroke();
  const g = x.createRadialGradient(cx, cy, 0, cx, cy, W * .45); g.addColorStop(0, tint(o.c1, .2)); g.addColorStop(1, tint(o.c1, 0)); x.fillStyle = g; x.fillRect(0, 0, W, H);
  prepRune(Math.min(H * .4, W * .34)); logoS = makeLogo(Math.min(470 * D, W * .6), 5.6); wordS = [makeWord(o.words[0].toUpperCase(), 24, 700, 1), makeWord(o.words[1], 14, 400, .8)]; sl = [3, 1, 5, 0, 6, 2, 4];
}
function scene(x, t, at = t) {
  x.drawImage(back0, 0, 0); { const w = c; c = x; rune(Math.min(t, 3), .42 * out(seg(t, .2, .9)), 1); c = w; } const lw = logoS.width, lh = logoS.height, lx = cx - lw / 2, ly = cy - lh, n = 7, lean = lh * .55;
  for (let i = 0; i < n; i++) { const k = back(seg(t, .08 + sl[i] * .05, .5 + sl[i] * .05)); if (t < .08 + sl[i] * .05) continue; const up = i % 2 ? 1 : -1, d = (1 - k) * H * .6 * up, a = lx + (lw + lean) * i / n, b = lx + (lw + lean) * (i + 1) / n + .6; x.save(); x.translate(-d * .15, d); x.beginPath(); x.moveTo(a, ly); x.lineTo(b, ly); x.lineTo(b - lean, ly + lh); x.lineTo(a - lean, ly + lh); x.clip(); x.drawImage(logoS, lx, ly); x.restore(); }
  const q = seg(t, .5, .85); if (q > 0) { const p = back(q), m = 46 * D + (1 - p) * W * .3, L = 34 * D, X = [lx - m, lx + lw + m], Y = [ly - m * .7, ly + lh + 150 * D + m * .5]; x.lineWidth = 4 * D; x.globalAlpha = q; for (const [i, j] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { x.strokeStyle = (i ^ j) ? o.c2 : o.c1; x.beginPath(); x.moveTo(X[i] + (i ? -L : L), Y[j]); x.lineTo(X[i], Y[j]); x.lineTo(X[i], Y[j] + (j ? -L : L)); x.stroke(); } x.globalAlpha = 1; }
  const bw = lw / 28, by = ly + lh + 22 * D, on = Math.floor(28 * out(seg(t, .55, 1.15))); for (let i = 0; i < 28; i++) { x.fillStyle = i < on ? (i < 14 ? o.c1 : o.c2) : 'rgba(255,255,255,.09)'; const px = lx + i * bw; x.beginPath(); x.moveTo(px + 6 * D, by); x.lineTo(px + bw + 2 * D, by); x.lineTo(px + bw - 4 * D, by + 12 * D); x.lineTo(px, by + 12 * D); x.fill(); }
  const w = c; c = x; reveal(wordS[0], cx, by + 34 * D, out(seg(t, .8, 1.15))); reveal(wordS[1], cx, by + 34 * D + wordS[0].height * .95, out(seg(t, .95, 1.3))); c = w; year(x, at, 1);
}
function game(t, now) {
  if (!stage && t > .05) { stage = 1; say({ m: 'open' }); } // сайт грузится, пока идёт приветствие
  if (!cutAt && (t > 1.35 + o.hold || skip)) { cutAt = now; let x; [snap, x] = sheet(W, H); scene(x, 9, t); }
  if (!cutAt) { scene(c, t); return true; }
  const k = (now - cutAt) / 1000 * o.speed, line = seg(k, 0, .13), go = io(seg(k, .1, .62)), top = W * .62, bot = W * .38; c.clearRect(0, 0, W, H);
  for (const s of [-1, 1]) { c.save(); c.translate(s * W * .68 * go, -s * H * .13 * go); c.beginPath(); if (s < 0) { c.moveTo(-9, 0); c.lineTo(top, 0); c.lineTo(bot, H); c.lineTo(-9, H); } else { c.moveTo(top, 0); c.lineTo(W + 9, 0); c.lineTo(W + 9, H); c.lineTo(bot, H); } c.clip(); c.drawImage(snap, 0, 0); c.restore(); }
  if (k < .32) { c.globalAlpha = 1 - seg(k, .13, .32); c.strokeStyle = '#fff'; c.lineWidth = 5 * D; c.beginPath(); c.moveTo(top, 0); c.lineTo(top + (bot - top) * line, H * line); c.stroke(); c.globalAlpha = 1; }
  return go < 1;
}

// ---------- магический круг: растёт вместе с рангом ----------
let rune1 = null, rune2 = null, runeR = 0, bits = [];
const RUNES = 'ᚠᚢᚦᚨᚱᚲᚷᚹᚺᚾᛁᛃᛇᛈᛉᛊᛏᛒᛖᛗᛚᛜᛞᛟ';
function prepRune(rad) {
  const r = o.rune || 0; rune1 = null; bits = []; if (!r) return; runeR = rad; const z = rad * 2 + 12 * D, n = [3, 4, 6, 8, 8, 10, 12][r]; let x;
  const mid = () => { x.translate(z / 2, z / 2); x.lineCap = x.lineJoin = 'round'; }, circle = (q, w, col) => { x.lineWidth = w * D; x.strokeStyle = col; x.beginPath(); x.arc(0, 0, rad * q, 0, TAU); x.stroke(); };
  const star = (cnt, q, step, turn, w, col) => { x.lineWidth = w * D; x.strokeStyle = col; for (let s = 0; s < (cnt % step ? 1 : step); s++) { x.beginPath(); const m = cnt % step ? cnt : cnt / step; for (let i = 0; i <= m; i++) { const a = ((s + i * step) / cnt + turn) * TAU; x.lineTo(rad * q * Math.cos(a), rad * q * Math.sin(a)); } x.stroke(); } };
  [rune1, x] = sheet(z, z); mid(); circle(1, 2, tint(o.c1, .9)); circle(.955, 1, tint(o.c1, .5));
  if (r > 1) { circle(.8, 1.2, tint(o.c1, .7)); x.fillStyle = tint(o.c1, .85); x.font = `${rad * .1}px "Segoe UI Historic", "Segoe UI Symbol", sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; for (let i = 0; i < 24; i++) { x.save(); x.rotate(i / 24 * TAU); x.fillText(RUNES[i], 0, -rad * .877); x.restore(); } }
  [rune2, x] = sheet(z, z); mid(); const q = r > 1 ? .79 : .94; star(n, q, r > 2 ? 3 : r > 1 ? 2 : 1, 0, 1.6, tint(o.c2, .95)); star(n, q, 1, .5 / n, 1, tint(o.c1, .5)); if (r > 3) circle(.68, 1.4, tint(o.c2, .8)); if (r > 4) star(12, .68, 5, 0, 1, tint(o.c1, .45));
  x.fillStyle = o.c1; for (let i = 0; i < n; i++) { x.beginPath(); x.arc(rad * q * Math.cos(i / n * TAU), rad * q * Math.sin(i / n * TAU), 3.4 * D, 0, TAU); x.fill(); }
  if (r > 2) { let s = 11; const rnd = () => (s = s * 16807 % 2147483647) / 2147483647; bits = Array.from({ length: r === 6 ? 90 : 60 }, () => ({ x: (rnd() - .5) * 3.4, y: rnd(), v: .6 + rnd() * .8, s: .5 + rnd(), p: rnd() * TAU })); }
}
function rune(t, a, zoom, fadeA, fadeB) {
  if (!rune1 || a <= 0) return; const r = o.rune, s = rune1.width; c.save(); c.translate(cx, cy); c.scale(zoom, zoom); c.globalAlpha = a; c.save(); c.rotate(t * .22); c.drawImage(rune1, -s / 2, -s / 2); c.restore(); c.save(); c.rotate(-t * .34); c.drawImage(rune2, -s / 2, -s / 2); c.restore();
  const k = Math.max(0, t - .7), H1 = runeR * 2.5; // вода падает, снег кружится, искры летят вверх, звёзды мерцают
  for (const b of bits) {
    const p = (b.y + (r === 6 ? 0 : k * b.v * [.9, .28, .42][r - 3])) % 1, vis = Math.sin(Math.min(1, p) * Math.PI), y = (r === 5 ? .5 - p : p - .5) * H1; let x = b.x * runeR * .62;
    if (r === 3) { c.strokeStyle = tint('#a8dcff', .75); c.globalAlpha = a * vis; c.lineWidth = 1.5 * D * b.s; c.beginPath(); c.moveTo(x, y); c.lineTo(x - 2 * D, y + 20 * D * b.s); c.stroke(); continue; }
    if (r === 4) x += Math.sin(k * 1.6 + b.p) * 18 * D; if (r === 5) x += Math.sin(k * 4 + b.p) * 9 * D;
    c.globalAlpha = a * (r === 6 ? .25 + .75 * Math.abs(Math.sin(k * 1.8 * b.v + b.p)) : vis); c.fillStyle = r === 4 ? '#e6f6ff' : r === 5 ? (b.s > 1 ? '#ffd27a' : '#ff8a4a') : '#ffffff'; const w = (r === 6 ? 1.7 : 2.3) * D * b.s; c.beginPath();
    if (r === 6) { const yy = (b.y - .5) * H1; c.moveTo(x, yy - w * 3); c.quadraticCurveTo(x, yy, x + w * 3, yy); c.quadraticCurveTo(x, yy, x, yy + w * 3); c.quadraticCurveTo(x, yy, x - w * 3, yy); c.quadraticCurveTo(x, yy, x, yy - w * 3); } else c.arc(x, y, w, 0, TAU); c.fill();
  }
  c.restore(); c.globalAlpha = 1;
  if (fadeA) { const g = c.createLinearGradient(0, fadeA, 0, fadeB); g.addColorStop(0, tint(o.bg, 0)); g.addColorStop(1, o.bg); c.fillStyle = g; c.fillRect(0, fadeA, W, H - fadeA); } // под надписью круг растворяется, чтобы её было легко читать
}
