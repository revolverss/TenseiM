'use strict';
// Приветствие при запуске. Сам рисунок живёт в splashw.js, в отдельном потоке.

let splashOn = null, splashStat = null; // пока идёт приветствие, окно под сайт закрыто
const helloText = () => { const name = S.hello ? ', ' + S.hello : '', y = yearHello(); if (y) return y + name; const H = new Date().getHours(), t = H < 5 ? 'Доброй ночи' : H < 12 ? 'Доброе утро' : H < 18 ? 'Добрый день' : H < 23 ? 'Добрый вечер' : 'Доброй ночи'; return t + name; };
function awayText(ms) {
  const m = ms / 6e4; if (!ms || m < 2) return '';
  return m < 60 ? plural(Math.round(m), 'минуту', 'минуты', 'минут') : m < 1440 ? plural(Math.round(m / 60), 'час', 'часа', 'часов') : plural(Math.round(m / 1440), 'день', 'дня', 'дней');
}
const greeted = () => { if (!greeted.done) { greeted.done = 1; send('greeted'); } };
function greetStart(fresh) { // fresh: true обычный запуск, false запуск по ссылке, null интерфейс перезагрузился
  const now = Date.now(), last = S.seen, sameDay = last && new Date(last).toDateString() === new Date(now).toDateString();
  if (fresh != null) { S.lives++; S.seen = now; clearTimeout(saveT); saveT = setTimeout(() => send('settings', { data: S }), 1500); }
  if (!fresh || S.splash === 'off' || S.splash === 'day' && sameDay || S.anim === 'off') { $('splash')?.remove(); greeted(); return; }
  playSplash(last ? now - last : 0);
}
const bootColor = () => { const p = palette(); return game() ? p.base : mix(p.c[2], '#05070d', .6); };
function playSplash(away) {
  if (splashOn) return Promise.resolve(); closePop();
  const box = $('splash') || document.body.appendChild(h('div', { id: 'splash' })), p = palette(), g = game(), a = awayText(away), cv = h('canvas');
  const D = Math.min(devicePixelRatio, 1.5); cv.width = Math.round(innerWidth * D); cv.height = Math.round(innerHeight * D);
  splashOn = box; box.className = ''; box.style.background = bootColor(); box.style.opacity = ''; box.replaceChildren(cv); sendLayout();
  if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur();
  let x = 5; const glyphs = GLYPHS.map(([d, a2, w]) => { const r = [d, a2, x]; x += w + 17; return r; });
  return new Promise(done => {
    let over = false; const w = new Worker('splashw.js' + location.search), skip = () => w.postMessage({ skip: 1 }), key = e => { e.preventDefault(); e.stopPropagation(); skip(); };
    const end = () => {
      if (over) return; over = true; clearTimeout(guard); removeEventListener('keydown', key, true); w.terminate(); greeted();
      splashOn = null; sendLayout(); fx(); const bye = () => { box.remove(); if (cur()?.url === '') document.querySelector('.search input')?.focus(); done(); };
      if (g) bye(); else box.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 260, fill: 'forwards' }).onfinish = bye;
    }, guard = setTimeout(end, 9000);
    addEventListener('keydown', key, true); box.onpointerdown = skip; w.onerror = e => { console.error(e.message); end(); };
    w.onmessage = ({ data }) => { if (data.m === 'first') { greetStart.first = performance.now(); requestAnimationFrame(() => { box.style.background = 'none'; }); } else if (data.m === 'open') greeted(); else if (data.m === 'end') { splashStat = data; end(); } };
    const off = cv.transferControlToOffscreen(), id = picId();
    w.postMessage({ canvas: off, dpr: D, game: g, bg: bootColor(), c1: p.c[0], c2: p.c[1], accent: p.dark ? p.accent : p.c[0], font: FONTS[S.font][1] + ', "Segoe UI", sans-serif', wall: new URL(picUrl(id), location.href).href, dim: S.dim / 100, glyphs, logoW: x - 12, speed: S.splashSpeed / 100, hold: S.splashHold / 1000,
      rune: runeNow(), year: yearOn() ? { cols: yearCols(), snow: S.yearSnow, gar: S.yearGar } : null, words: [helloText(), (g ? 'Жизнь № ' : 'Перерождение № ') + S.lives + (S.rune === 'off' ? '' : ' · ' + RANKS[rankNow()][1].toLowerCase()) + (a ? (g ? ' · тебя не было ' : ' · мир ждал тебя ') + a : '')] }, [off]);
  });
}
const splashSect = () => [sub('Приветствие', 'spark'), seg('splash', 'Показывать приветствие', 'У обычного режима и у Game рисунок свой. Пропустить можно любой клавишей или щелчком.', { on: 'Каждый раз', day: 'Раз в день', off: 'Выключено' }),
  opt('Как к тебе обращаться', 'Так браузер с тобой поздоровается.', h('input', { class: 'field short', type: 'text', maxLength: 24, value: S.hello, placeholder: 'Без имени', 'aria-label': 'Имя для приветствия', oninput: e => set('hello', e.target.value.trimStart(), true) })),
  rng('splashSpeed', 'Скорость приветствия', '', 60, 200, 10, pc), rng('splashHold', 'Сколько держать надпись', '', 100, 3000, 100, v => (v / 1000).toFixed(1).replace('.', ',') + ' с'), opt('Посмотреть приветствие', '', btn('Показать', () => playSplash(0)))];
