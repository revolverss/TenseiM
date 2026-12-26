'use strict';
// Живые обои. Отдельный поток, пауза, когда окно не активно. Быстрое движение рисуем 60 раз в секунду, медленные огоньки 30: на глаз то же самое, а работы вдвое меньше.
let cv, g, S, img = null, W, H, box, ps = [], run = false, timer = 0, nap = 0, fps = 60, due = 0, t = 0, last = 0, flash = 0, nextBolt = 4;
const R = Math.random, TAU = Math.PI * 2;
onmessage = async ({ data }) => {
  if (data.canvas) {
    cv = data.canvas; g = cv.getContext('2d'); S = data; fps = ['fly', 'star'].includes(S.scene.p) && !S.scene.grid && !S.scene.bolt ? 30 : 60; W = cv.width; H = cv.height; box = { x: 0, y: 0, w: W, h: H };
    ps = Array.from({ length: S.scene.n }, () => born({}, true));
    try { const b = await createImageBitmap(await (await fetch(data.wall)).blob()), k = Math.max(W / b.width, H / b.height); box = { x: (W - b.width * k) / 2, y: (H - b.height * k) / 2, w: b.width * k, h: b.height * k, k }; if (S.scene.w || S.scene.sway) img = b; else b.close(); } catch { }
  }
  if ('run' in data && data.run !== run) { run = data.run; cancelAnimationFrame(timer); clearTimeout(nap); if (run) { last = due = performance.now(); timer = requestAnimationFrame(step); } }
};
const X = f => box.x + box.w * f, Y = f => box.y + box.h * f;
function born(p, first) {
  const s = S.scene, k = s.p; p.s = .5 + R(); p.a = R() * TAU; p.v = .6 + R() * .8; p.x = R() * W; p.y = first ? R() * H : -20;
  if (k === 'star') { p.x = R() * W; p.y = R() * H * s.sky; } else if (k === 'fly') { p.y = H * (.35 + R() * .6); }
  else if (k === 'ember') { p.y = first ? R() * H : H + 10; if (s.from) { p.x = X(s.from[0]) + (R() - .5) * 26; p.y = Y(s.from[1]); p.dx = (R() - .5) * 90; p.life = first ? R() * 5 : 0; } }
  else if (k === 'dust') { p.y = R() * H; if (!first) p.x = -10; }
  return p;
}
// Общий такт с другим потоком: снег и фон меняются в одном и том же кадре, а не по очереди
const beat = (now, ms) => (Math.floor((performance.timeOrigin + now) / ms + .2) + 1) * ms - performance.timeOrigin;
function step(now) {
  if (!run) return; const wait = due - now; if (wait > 3) { timer = requestAnimationFrame(step); return; }
  due = beat(now, 1000 / fps); nap = setTimeout(() => { timer = requestAnimationFrame(step); }, Math.max(0, due - now - 9)); // между кадрами спим: на мониторах быстрее 60 Гц видеокарта не просыпается зря
  const dt = Math.max(0, Math.min(.06, (now - last) / 1000)) * S.speed; last = now; t += dt; if (g) draw(dt);
}
// Вода: полоски самой картинки чуть сдвигаются волной
function water([x0, x1, y0, y1]) {
  const top = Y(y0), end = Math.min(H, Y(y1)), h = 3, sx = X(x0), w = X(x1) - sx, k = box.k;
  for (let y = top; y < end; y += h) { const f = (y - top) / (end - top), dx = Math.sin(y * .11 + t * 1.7) * (.6 + f * 3.2) * Math.min(1, f * 6), hh = Math.min(h, end - y); g.drawImage(img, (sx - box.x) / k, (y - box.y) / k, w / k, hh / k, sx + dx, y, w, hh + .5); }
}
function draw(dt) {
  const s = S.scene, u = H / 900; g.clearRect(0, 0, W, H);
  if (img && s.w) water(s.w);
  if (img && s.sway) { const y = Y(s.sway), k = box.k, dx = Math.sin(t * .8) * 9 * u, z = 14 * u; g.drawImage(img, z / k, (y - box.y) / k, (box.w - 2 * z) / k, (box.h - (y - box.y)) / k, box.x + dx - z * .2, y + Math.sin(t * 1.3) * 2 * u + 1, box.w + z * .4, box.h - (y - box.y)); }
  if (s.beam) beam(X(s.beam[0]), Y(s.beam[1]), u);
  if (s.grid) grid(Y(s.grid));
  if (s.bolt) bolt(dt);
  const k = s.p; g.fillStyle = '#fff';
  for (const p of ps) {
    if (k === 'star') { g.globalAlpha = Math.max(0, Math.sin(t * p.v + p.a)) * .8; const r = p.s * 1.5 * u; g.fillRect(p.x, p.y, r, r); continue; }
    if (k === 'fly') { p.a += dt * p.v * .7; p.x += Math.cos(p.a) * 16 * dt * u; p.y += Math.sin(p.a * 1.3) * 12 * dt * u - 3 * dt * u; if (p.y < -10) { p.y = H * .95; } glow(p.x, p.y, 7 * p.s * u, S.c[0], .35 + .55 * Math.max(0, Math.sin(t * p.v * 1.4 + p.a))); continue; }
    if (k === 'ember') { if (s.from) { p.life += dt; p.x += p.dx * dt * u; p.y += (-95 + p.life * 34) * p.v * dt * u; if (p.life > 5) born(p); glow(p.x, p.y, 6 * p.s * u, '#ffb15c', Math.max(0, 1 - p.life / 5)); } else { p.y -= 34 * p.v * dt * u; p.x += Math.sin(t + p.a) * 10 * dt * u; if (p.y < -10) born(p); glow(p.x, p.y, 5 * p.s * u, S.c[0], .55 * Math.min(1, p.y / H * 1.6)); } continue; }
    if (k === 'rain') { p.y += 1150 * p.v * dt * u; p.x -= 130 * p.v * dt * u; if (p.y > H) { p.y = -60 * u; p.x = R() * W * 1.15; } g.globalAlpha = .22 * p.v; g.strokeStyle = '#cfe8ff'; g.lineWidth = 1.3 * u; g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(p.x - 5 * u, p.y + 42 * u); g.stroke(); continue; }
    if (k === 'dust') { p.x += 46 * p.v * dt * u; p.y += Math.sin(t * .8 + p.a) * 9 * dt * u; if (p.x > W + 10) born(p); g.globalAlpha = .28 * p.s; g.beginPath(); g.arc(p.x, p.y, 1.7 * p.s * u, 0, TAU); g.fill(); continue; }
    if (k === 'snow') { p.y += 46 * p.v * p.s * dt * u; p.x += Math.sin(t * .9 + p.a) * 18 * dt * u; if (p.y > H + 5) born(p); g.globalAlpha = .85; g.beginPath(); g.arc(p.x, p.y, 2.5 * p.s * u, 0, TAU); g.fill(); continue; }
    // лепестки и листья кружатся
    p.y += 42 * p.v * dt * u; p.x += (Math.sin(t * .8 + p.a) * 34 + 16) * dt * u; if (p.y > H + 20) born(p);
    const r = (k === 'petal' ? 8 : 10) * p.s * u; g.save(); g.translate(p.x, p.y); g.rotate(t * p.v * .9 + p.a); g.scale(1, .45 + .5 * Math.abs(Math.sin(t * p.v + p.a))); g.globalAlpha = .9; g.fillStyle = k === 'petal' ? (p.s > 1 ? '#ffb7cf' : '#ff93b6') : p.s > 1 ? S.c[0] : S.c[1];
    g.beginPath(); g.moveTo(-r, 0); g.quadraticCurveTo(0, -r, r, 0); g.quadraticCurveTo(0, r, -r, 0); g.fill(); g.restore(); g.fillStyle = '#fff';
  }
  g.globalAlpha = 1;
}
const spots = new Map();
function glow(x, y, r, c, a) { // мягкое пятно рисуется один раз, потом только копируется
  let b = spots.get(c); if (!b) { b = new OffscreenCanvas(32, 32); const q = b.getContext('2d'), f = q.createRadialGradient(16, 16, 0, 16, 16, 16); f.addColorStop(0, '#fff'); f.addColorStop(.35, c); f.addColorStop(1, c + '00'); q.fillStyle = f; q.fillRect(0, 0, 32, 32); spots.set(c, b); }
  g.globalAlpha = Math.max(0, Math.min(1, a)); g.drawImage(b, x - r, y - r, r * 2, r * 2);
}
// Луч маяка обходит круг: вбок он длинный, к нам и от нас превращается во вспышку
function beam(x, y, u) {
  const a = t * .55, c = Math.cos(a), face = Math.max(0, Math.sin(a)), len = W * .8 * Math.abs(c), d = Math.sign(c) || 1; g.globalCompositeOperation = 'lighter';
  const f = g.createLinearGradient(x, y, x + d * Math.max(1, len), y); f.addColorStop(0, 'rgba(255,240,190,.5)'); f.addColorStop(1, 'rgba(255,240,190,0)'); g.fillStyle = f; const s = len * .085;
  g.beginPath(); g.moveTo(x, y - 3 * u); g.lineTo(x + d * len, y - s); g.lineTo(x + d * len, y + s * .7); g.lineTo(x, y + 3 * u); g.fill(); glow(x, y, (34 + 80 * face * face) * u, '#ffe9a8', .5 + .5 * face); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
}
function grid(y0) { g.strokeStyle = '#ff7ae6'; g.lineWidth = 1.6; const f = t * .35 % 1; for (let i = 0; i < 11; i++) { const q = ((i + f) / 11) ** 2.3, y = y0 + (H - y0) * q; g.globalAlpha = .5 * Math.min(1, q * 8); g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); } }
function bolt(dt) { nextBolt -= dt; if (nextBolt < 0) { flash = .16; nextBolt = 6 + R() * 7; } if (flash > .004) { g.globalAlpha = flash; g.fillStyle = '#bcd8ff'; g.fillRect(0, 0, W, H); flash *= .9 ** (dt * 30); } }
