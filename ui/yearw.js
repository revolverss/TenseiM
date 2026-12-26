'use strict';
// Снег и салют рисуются в отдельном потоке. Снег 30 раз в секунду, салют 60.
let cv, g, o, W, H, u, run = false, raf = 0, nap = 0, due = 0, last = 0, t = 0, flakes = [], bits = [], next = 0, shots = 0, dot;
const R = Math.random, TAU = Math.PI * 2, LEN = 9; // салют длится девять секунд
onmessage = ({ data }) => {
  if (data.canvas) {
    o = data; cv = data.canvas; g = cv.getContext('2d'); W = cv.width; H = cv.height; u = H / 900;
    if (o.kind === 'snow') { dot = new OffscreenCanvas(32, 32); const x = dot.getContext('2d'), f = x.createRadialGradient(16, 16, 0, 16, 16, 16); f.addColorStop(0, 'rgba(255,255,255,1)'); f.addColorStop(.35, 'rgba(255,255,255,.9)'); f.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = f; x.fillRect(0, 0, 32, 32); flakes = Array.from({ length: o.n }, () => ({ x: R() * W, y: R() * H, z: .45 + R() ** 2 * 1.25, a: R() * TAU, v: .7 + R() * .6 })); }
  }
  if ('run' in data && data.run !== run) { run = data.run; cancelAnimationFrame(raf); clearTimeout(nap); if (run) { last = due = performance.now(); raf = requestAnimationFrame(step); } }
};
// Общий такт с другим потоком: снег и фон меняются в одном и том же кадре, а не по очереди
const beat = (now, ms) => (Math.floor((performance.timeOrigin + now) / ms + .2) + 1) * ms - performance.timeOrigin;
function step(now) {
  if (!run) return; if (due - now > 3) { raf = requestAnimationFrame(step); return; } due = beat(now, o.kind === 'snow' ? 100 / 3 : 50 / 3); nap = setTimeout(() => { raf = requestAnimationFrame(step); }, Math.max(0, due - now - 9));
  const dt = Math.max(0, Math.min(.06, (now - last) / 1000)); last = now; t += dt; g.clearRect(0, 0, W, H); if (o.kind === 'snow') snow(dt * o.speed); else boom(dt);
}
function snow(dt) {
  const wind = Math.sin(t * .23) * 14 + 8;
  for (const p of flakes) { p.y += 40 * p.v * (.4 + p.z) * dt * u; p.x += (Math.sin(t * p.v + p.a) * 16 + wind) * p.z * dt * u; const r = 7 * p.z * u; if (p.y > H + r) { p.y = -r; p.x = R() * W; } if (p.x > W + r) p.x = -r; else if (p.x < -r) p.x = W + r; g.globalAlpha = .35 + .5 * Math.min(1, p.z); g.drawImage(dot, p.x - r, p.y - r, r * 2, r * 2); }
  g.globalAlpha = 1;
}
// ---------- салют ----------
function fire() { const x = W * (.12 + R() * .76), top = H * (.14 + R() * .3), T = .75 + R() * .3; bits.push({ k: 'up', x, y: H, vx: (R() - .5) * 60 * u, vy: -(H - top) / T * 1.35, life: T, max: T, c: '#ffe2ae', w: 2.6 }); }
function burst(p) {
  const kind = R(), c = o.cols[R() * o.cols.length | 0], c2 = o.cols[R() * o.cols.length | 0], will = kind > .78, ring = kind < .2, n = ring ? 56 : will ? 80 : 110, pow = (will ? 330 : 480 + R() * 190) * u;
  bits.push({ k: 'glow', x: p.x, y: p.y, vx: 0, vy: 0, life: .55, max: .55, c, w: 0, drag: 0, g: 0 });
  for (let i = 0; i < n; i++) { const a = ring ? i / n * TAU : R() * TAU, s = pow * (ring ? .9 : Math.sqrt(R()) * .95 + .08), life = (will ? 2.3 : 1.45) + R() * .6; bits.push({ k: 'bit', x: p.x, y: p.y, vx: Math.cos(a) * s, vy: Math.sin(a) * s * (ring ? .45 : 1), life, max: life, c: will ? '#ffcf7a' : i % 3 ? c : c2, w: will ? 2 : 3, drag: will ? 1.3 : 1.9, g: will ? 120 : 95 }); }
}
function boom(dt) {
  next -= dt; if (t < LEN - 1.6 && next < 0) { fire(); if (shots++ % 4 === 3) fire(); next = t > LEN - 3.4 ? .14 : .26 + R() * .26; }
  g.globalCompositeOperation = 'lighter'; g.lineCap = 'round'; const born = [];
  for (const p of bits) {
    p.life -= dt; if (p.k === 'up') { p.vy *= 1 - .9 * dt; if (p.life <= 0) { born.push(p); continue; } } else { const f = Math.exp(-p.drag * dt); p.vx *= f; p.vy = p.vy * f + p.g * u * dt; }
    p.x += p.vx * dt; p.y += p.vy * dt; if (p.life <= 0) continue; const k = p.life / p.max, tail = p.k === 'up' ? .06 : .07 + .07 * k;
    if (p.k === 'glow') { const r = 190 * u * (1.3 - k * .5), f = g.createRadialGradient(p.x, p.y, 0, p.x, p.y, r); f.addColorStop(0, p.c); f.addColorStop(1, p.c + '00'); g.globalAlpha = k * .3; g.fillStyle = f; g.fillRect(p.x - r, p.y - r, r * 2, r * 2); continue; }
    g.globalAlpha = Math.min(1, k * 1.7) * (p.k === 'bit' && k < .35 ? .45 + R() * .55 : 1); g.strokeStyle = p.c; g.lineWidth = p.w * u * (.5 + k * .7); g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(p.x - p.vx * tail, p.y - p.vy * tail); g.stroke();
  }
  bits = bits.filter(p => p.life > 0); born.forEach(burst); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; if (t > LEN && !bits.length) { run = false; postMessage('end'); }
}
