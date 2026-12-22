'use strict';
// Заставка. Обычный режим: огонёк души рисует кистью круг, в нём рождается мир текущей темы и раскрывается на всё окно.
// Game: логотип собирается из косых осколков под прицелом, потом экран разрубает по диагонали.

let splashOn = null; // пока идёт заставка, окно под сайт закрыто
const helloText = () => { const H = new Date().getHours(), t = H < 5 ? 'Доброй ночи' : H < 12 ? 'Доброе утро' : H < 18 ? 'Добрый день' : H < 23 ? 'Добрый вечер' : 'Доброй ночи'; return t + (S.hello ? ', ' + S.hello : ''); };
function awayText(ms) {
  const m = ms / 6e4; if (!ms || m < 2) return '';
  return m < 60 ? plural(Math.round(m), 'минуту', 'минуты', 'минут') : m < 1440 ? plural(Math.round(m / 60), 'час', 'часа', 'часов') : plural(Math.round(m / 1440), 'день', 'дня', 'дней');
}
function greetStart(fresh) {
  const now = Date.now(), last = S.seen, sameDay = last && new Date(last).toDateString() === new Date(now).toDateString();
  if (fresh !== null) { S.lives++; S.seen = now; send('settings', { data: S }); }
  if (!fresh || S.splash === 'off' || S.splash === 'day' && sameDay || S.anim === 'off') { $('splash').remove(); return; }
  playSplash(last ? now - last : 0);
}
async function playSplash(away) {
  if (splashOn) return; closePop();
  const box = $('splash') || document.body.appendChild(h('div', { id: 'splash' })), g = game(), id = picId(), wait = ms => new Promise(r => setTimeout(r, ms)), q = 100 / S.splashSpeed; let skip, out = false; const skipped = new Promise(r => { skip = r; });
  splashOn = box; box.className = g ? 'sg' : 'sn'; box.replaceChildren(); box.style.setProperty('--q', q); sendLayout(); if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur();
  const key = e => { e.preventDefault(); e.stopPropagation(); skip(); }; addEventListener('keydown', key, true); box.onpointerdown = () => skip();
  await Promise.race([preload(picUrl(id)), wait(700)]);
  const a = awayText(away), n = S.lives, words = [h('b', {}, helloText()), h('span', {}, (g ? 'Жизнь № ' : 'Перерождение № ') + n + (a ? (g ? ' · тебя не было ' : ' · мир ждал тебя ') + a : ''))];
  const anim = (e, f, ms, delay = 0, easing = 'cubic-bezier(.4,0,.2,1)') => e.animate(f, { duration: ms * q, delay: delay * q, easing, fill: 'both' });
  try { await (g ? gameSplash : inkSplash)(box, words, anim, () => Promise.race([wait(S.splashHold * q), skipped]), skipped, id); }
  catch (e) { console.error(e); }
  finally { removeEventListener('keydown', key, true); box.remove(); splashOn = null; sendLayout(); if (cur()?.url === '') document.querySelector('.search input')?.focus(); }
}

// ---------- круг кистью ----------
function brush() { // ворс: много тонких дуг с разной длиной, поэтому край живой, а конец мазка сухой
  let s = 7, o = ''; const R = () => (s = s * 16807 % 2147483647) / 2147483647;
  for (let i = 0; i < 26; i++) {
    const k = i / 25, r = 150 + (k - .5) * 25 + (R() - .5) * 1.500, from = -96 + R() * 5 * Math.abs(k - .4) * 2, len = 352 - R() * R() * 95 - Math.abs(k - .5) * 34, w = 1 + R() * 2.200, p = a => { const t = a * Math.PI / 180, d = r + 3.500 * Math.sin(t * 1.500 + .6); return `${(200 + d * Math.cos(t)).toFixed(1)} ${(200 + d * Math.sin(t)).toFixed(1)}`; };
    let d = 'M' + p(from); for (let a = 4; a <= len; a += 4) d += 'L' + p(from + a);
    o += `<path pathLength="1" d="${d}" stroke-width="${w.toFixed(1)}" opacity="${(.55 + R() * .45).toFixed(2)}"/>`;
  }
  for (let i = 0; i < 9; i++) { const t = (250 + R() * 34) * Math.PI / 180, r = 168 + R() * 26; o += `<circle cx="${(200 + r * Math.cos(t)).toFixed(1)}" cy="${(200 + r * Math.sin(t)).toFixed(1)}" r="${(.8 + R() * 2.400).toFixed(1)}"/>`; }
  return `<svg class="ring" viewBox="0 0 400 400">${o}</svg>`;
}
async function inkSplash(box, words, anim, hold, skipped, id) {
  const world = h('div', { class: 'world' }), scene = h('div', { class: 'scene' }), ink = h('div', { class: 'inkring' }), soul = h('i', { class: 'soul' }), orbit = h('div', { class: 'orbit' }, soul), txt = h('div', { class: 'swords' }, logo(), words);
  scene.style.backgroundImage = `linear-gradient(rgba(0,0,0,${S.dim / 100}),rgba(0,0,0,${S.dim / 100})),url("${picUrl(id)}")`; world.append(scene); ink.innerHTML = brush(); ink.append(orbit); box.append(world, ink, txt);
  const r = ink.getBoundingClientRect(), cx = r.x + r.width / 2, cy = r.y + r.height / 2, R0 = r.width * .372, circ = n => `circle(${n}px at ${cx}px ${cy}px)`, far = Math.hypot(Math.max(cx, innerWidth - cx), Math.max(cy, innerHeight - cy)) + 20, draw = 'cubic-bezier(.55,.05,.3,1)';
  world.style.clipPath = circ(0);
  // огонёк прилетает снизу и ведёт за собой кисть
  anim(soul, [{ transform: 'translate(-34vw,46vh) scale(.3)', opacity: 0 }, { transform: 'translate(-12vw,16vh) scale(.8)', opacity: 1, offset: .55 }, { transform: 'none', opacity: 1 }], 520, 0, 'cubic-bezier(.3,.2,.3,1)');
  anim(orbit, [{ transform: 'rotate(-96deg)' }, { transform: 'rotate(256deg)' }], 1050, 470, draw);
  ink.querySelectorAll('path').forEach(p => anim(p, [{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], 1050, 470, draw));
  ink.querySelectorAll('circle').forEach((c, i) => anim(c, [{ transform: 'scale(0)' }, { transform: 'none' }], 260, 1330 + i * 22));
  anim(soul, [{ opacity: 1 }, { opacity: 0, transform: 'scale(5)' }], 420, 1500);
  const bloom = anim(world, [{ clipPath: circ(0) }, { clipPath: circ(R0) }], 760, 1180, 'cubic-bezier(.2,.8,.2,1)');
  anim(scene, [{ transform: 'scale(1.22)' }, { transform: 'scale(1.05)' }], 1500, 1180, 'cubic-bezier(.2,.7,.2,1)');
  txt.querySelectorAll('.logo path').forEach((p, i) => anim(p, [{ strokeDashoffset: 1.02, opacity: 0 }, { opacity: 1, offset: .08 }, { strokeDashoffset: 0, opacity: 1 }], 620, 1150 + i * 40));
  words.forEach((w, i) => anim(w, [{ clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 -2% 0 0)' }], 560, 1560 + i * 160));
  await Promise.race([bloom.finished, skipped]); await hold();
  const ease = 'cubic-bezier(.7,0,.2,1)', from = getComputedStyle(world).clipPath;
  anim(txt, [{ opacity: getComputedStyle(txt).opacity }, { opacity: 0 }], 260); anim(ink, [{ transform: 'none', opacity: 1 }, { transform: `scale(${(far / R0 * .55).toFixed(2)})`, opacity: 0 }], 760, 0, ease);
  anim(scene, [{ transform: getComputedStyle(scene).transform }, { transform: 'none' }], 760, 0, ease); await anim(world, [{ clipPath: from }, { clipPath: circ(far) }], 760, 0, ease).finished;
  box.classList.add('thru'); splashOn = null; sendLayout(); await anim(box, [{ opacity: 1 }, { opacity: 0 }], 420, 0, 'ease-out').finished;
}

// ---------- сборка и разруб ----------
async function gameSplash(box, words, anim, hold, skipped) {
  const n = 7, slices = Array.from({ length: n }, (_, i) => { const e = h('div', { class: 'slice' }, logo()), a = i / n * 124 - 12, b = (i + 1) / n * 124 - 12; e.style.clipPath = `polygon(${a}% -20%,${b + .3}% -20%,${b - 11.700}% 120%,${a - 12}% 120%)`; return e; });
  const aim = h('div', { class: 'aim' }, [0, 1, 2, 3].map(() => h('i'))), bar = h('div', { class: 'sbar' }, Array.from({ length: 24 }, () => h('i'))), core = h('div', { class: 'score' }, aim, h('div', { class: 'slices' }, slices), bar, h('div', { class: 'swords' }, words));
  const A = h('div', { class: 'half ha' }, core); box.append(A);
  slices.forEach((e, i) => { const up = i % 2 ? 1 : -1; anim(e, [{ transform: `translate(${up * -9}vh,${up * 62}vh)`, opacity: 0 }, { opacity: 1, offset: .35 }, { transform: 'none', opacity: 1 }], 560, 120 + [3, 1, 5, 0, 6, 2, 4][i] * 70, 'cubic-bezier(.15,.9,.2,1)'); });
  anim(aim, [{ inset: '-34vh -40vw', opacity: 0 }, { opacity: 1, offset: .4 }, { inset: '-2.6rem -3.4rem', opacity: 1 }], 620, 640, 'cubic-bezier(.2,1.25,.35,1)');
  bar.childNodes.forEach((e, i) => anim(e, [{ transform: 'scaleY(0)' }, { transform: 'none' }], 160, 760 + i * 26 + (i > 15 ? 130 : 0)));
  words.forEach((w, i) => anim(w, [{ clipPath: 'polygon(0 0,0 0,-12% 100%,-12% 100%)' }, { clipPath: 'polygon(0 0,112% 0,100% 100%,-12% 100%)' }], 420, 1180 + i * 150));
  await Promise.race([new Promise(r => setTimeout(r, 1750 * 100 / S.splashSpeed)), skipped]); await hold();
  box.getAnimations({ subtree: true }).forEach(a => a.finish());
  const B = A.cloneNode(true), cutLine = h('i', { class: 'slashline' }); B.className = 'half hb'; box.append(B, cutLine); // вторая половина того же экрана
  A.style.clipPath = 'polygon(0 0,62% 0,38% 100%,0 100%)'; B.style.clipPath = 'polygon(62% 0,100% 0,100% 100%,38% 100%)';
  B.querySelectorAll('.aim').forEach(e => { e.style.inset = '-2.6rem -3.4rem'; }); cutLine.style.setProperty('--ang', Math.atan2(innerHeight, -.24 * innerWidth) + 'rad'); cutLine.style.width = Math.hypot(innerHeight, .24 * innerWidth) + 'px';
  await anim(cutLine, [{ clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0)' }], 170, 0, 'cubic-bezier(.7,0,.9,.6)').finished;
  box.classList.add('thru'); const ease = 'cubic-bezier(.7,0,.2,1)'; anim(cutLine, [{ opacity: 1 }, { opacity: 0 }], 160);
  anim(A, [{ transform: 'none' }, { transform: 'translate(-68vw,14vh)' }], 620, 60, ease); await anim(B, [{ transform: 'none' }, { transform: 'translate(68vw,-14vh)' }], 620, 60, ease).finished;
}
const splashSect = () => [h('h3', { class: 'gap' }, 'Заставка'), seg('splash', 'Заставка при запуске', 'Свой рисунок для обычного и Game-режима. Любая клавиша или щелчок пропускает её.', { on: 'Каждый запуск', day: 'Раз в день', off: 'Выключена' }),
  opt('Как к тебе обращаться', 'Имя появится в приветствии.', h('input', { class: 'field short', type: 'text', maxLength: 24, value: S.hello, placeholder: 'Без имени', 'aria-label': 'Имя для приветствия', oninput: e => set('hello', e.target.value.trimStart(), true) })),
  rng('splashSpeed', 'Скорость заставки', '', 60, 200, 10, pc), rng('splashHold', 'Сколько держать приветствие', '', 200, 3000, 100, v => (v / 1000).toFixed(1).replace('.', ',') + ' с'), opt('Посмотреть заставку', '', btn('Показать', () => playSplash(0)))];

