'use strict';
// Новый год: гирлянда на панели, снег, шапки, отсчёт и салют. Само включается 20 декабря и убирается после 14 января.

let yearShift = 0; // сдвиг часов: нужен только проверкам
const yearNow = () => new Date(Date.now() + yearShift), yearTime = d => d.getMonth() === 11 && d.getDate() >= 20 || d.getMonth() === 0 && d.getDate() <= 14;
const yearOn = () => S.year === 'on' || S.year === 'auto' && yearTime(yearNow()), yearHas = k => yearOn() && S[k];
const yearNext = d => d.getMonth() === 0 && d.getDate() <= 14 ? d.getFullYear() : d.getFullYear() + 1; // какой год встречаем
const yearHello = () => { const d = yearNow(); return !yearOn() || !yearTime(d) ? '' : d.getMonth() === 11 ? 'С наступающим' : 'С Новым годом'; };
const YEAR_MIX = ['#ff5a68', '#ffd155', '#57d48c', '#58b6ff', '#c98bff'], yearCols = () => S.yearCol === 'warm' ? ['#ffd48a'] : S.yearCol === 'theme' ? [...palette().c.slice(0, 2), palette().accent] : YEAR_MIX;

// ---------- гирлянда: провод и три слоя огоньков, горит то один, то другой ----------
const garBox = h('div', { id: 'garland', 'aria-hidden': 'true', hidden: true }, h('i'), h('i', { class: 'lit' }), h('i', { class: 'lit' }), h('i', { class: 'lit' })); decoBox.before(garBox);
const GAR_W = 160, GAR_N = 5; let garSig = '', garT = 0, garN = 0;
const garAt = i => { const u = (i % GAR_N + .5) / GAR_N; return [(Math.floor(i / GAR_N) + u) * GAR_W, 24 * u * (1 - u), (u - .5) * -26]; }; // где висит лампочка и куда наклонена
const garUrl = body => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${GAR_W * 3}" height="26">${body}</svg>`)}")`;
function garDraw() {
  const on = yearHas('yearGar'), cols = yearCols(), sig = on ? cols.join() : ''; garBox.hidden = !on;
  if (sig !== garSig) {
    garSig = sig; if (!on) return garRun(); const all = Array.from({ length: GAR_N * 3 }, (x, i) => [i, cols[i % cols.length], ...garAt(i)]);
    const bulb = (x, y, r, fill, more = '') => `<g transform="translate(${x} ${y}) rotate(${r})"><rect x="-1.7" y="0" width="3.4" height="3.6" rx=".8" fill="#26402f"/><path d="M-1.9 3.4C-4.6 6.2-3.2 11 0 13 3.200 11 4.600 6.200 1.900 3.400z" fill="${fill}"/>${more}</g>`;
    garBox.children[0].style.backgroundImage = garUrl([0, 1, 2].map(n => `<path d="M${n * GAR_W} 0Q${(n + .5) * GAR_W} 12 ${(n + 1) * GAR_W} 0" fill="none" stroke="#1d3427" stroke-width="1.6"/>`).join('') + all.map(([i, c, x, y, r]) => bulb(x, y, r, mix(c, '#1b2230', .52))).join(''));
    for (let g = 0; g < 3; g++) garBox.children[g + 1].style.backgroundImage = garUrl(`<defs>${cols.map((c, i) => `<radialGradient id="g${i}"><stop stop-color="${c}" stop-opacity=".75"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></radialGradient>`).join('')}</defs>` + all.filter(([i]) => i % 3 === g).map(([i, c, x, y, r]) => `<circle cx="${x}" cy="${y + 8}" r="12" fill="url(#g${i % cols.length})"/>` + bulb(x, y, r, c, '<ellipse cx="-1" cy="6.600" rx=".9" ry="1.700" fill="#fff" opacity=".85"/>')).join(''));
  }
  garRun();
}
function garRun() { // переключается раз в секунду-другую, без окна в фокусе замирает
  clearTimeout(garT); const go = garSig && S.yearGo && S.anim !== 'off'; garBox.dataset.n = go ? garN % 3 : 'all'; if (!go || !focused || document.hidden) return;
  garT = setTimeout(() => { garN++; garRun(); }, S.anim === 'calm' ? 2400 : 1300);
}

// ---------- шапка ----------
const HAT = '<svg viewBox="0 0 30 24"><path fill="#d8313f" d="M6 17C7 8 13 2 21 4c4 1 6 4 6 8-3-3-5-3-6-2 2 2 3 4 3 7z"/><path fill="#a81f2e" d="M21 10c2 2 3 4 3 7h-4c0-3-.500-5-2-7z"/><rect x="3.500" y="15.500" width="22.500" height="6" rx="3" fill="#fff"/><circle cx="27" cy="13.500" r="3" fill="#fff"/></svg>';
const yearHatEl = () => { const e = h('i', { class: 'yhat' }); e.innerHTML = HAT; return e; };

// ---------- снег и салют: рисует отдельный поток ----------
let snowCv = null, snowW = null, boomCv = null, boomW = null, boomT = 0;
const yearSkyOff = () => { snowW?.terminate(); snowCv?.remove(); snowW = snowCv = null; }, boomOff = () => { clearTimeout(boomT); boomW?.terminate(); boomCv?.remove(); document.querySelector('.ybig')?.remove(); boomW = boomCv = null; };
function yearCanvas(box, cls, first) {
  const W = box.clientWidth || innerWidth, H = box.clientHeight || innerHeight, q = Math.min(1, 1600 / W), cv = h('canvas', { class: cls, width: Math.round(W * q), height: Math.round(H * q), 'aria-hidden': 'true' }); box[first ? 'prepend' : 'append'](cv);
  const w = new Worker('yearw.js' + location.search); w.onerror = e => { console.error(e.message); w.terminate(); cv.remove(); }; const off = cv.transferControlToOffscreen(); w.postMessage({ canvas: off, kind: first ? 'snow' : 'boom', n: SCENES[picId()]?.p === 'snow' && !LIVE[picId()] ? 40 : 130, speed: S.speed / 100, cols: YEAR_MIX }, [off]); return [cv, w];
}
function yearSky() {
  const hero = cur()?.url === '' && document.querySelector('.hero'), on = hero && !splashOn && yearHas('yearSnow') && S.fx && S.anim !== 'off'; if (!on) return yearSkyOff();
  if (snowCv && (snowCv.parentNode !== hero || Math.abs(snowCv.clientWidth - hero.clientWidth) > 2 || snowCv.sizeOf !== hero.clientWidth + 'x' + hero.clientHeight)) yearSkyOff();
  if (!snowCv) { [snowCv, snowW] = yearCanvas(hero, 'ysnow', true); snowCv.sizeOf = hero.clientWidth + 'x' + hero.clientHeight; } snowW.postMessage({ run: focused && !document.hidden });
}
function yearBoom(say) {
  boomOff(); if (S.anim === 'off' || !isOwn()) return false; const st = $('stage'); [boomCv, boomW] = yearCanvas(st, 'yboom'); boomW.postMessage({ run: true }); if (say) st.append(h('div', { class: 'ybig say', role: 'status' }, say));
  boomW.onmessage = boomOff; boomT = setTimeout(boomOff, 16000); return true;
}
const isOwn = () => { const u = cur()?.url; return u === '' || !!u?.startsWith('tensei:'); };
const yearSay = y => 'С Новым {0} годом!'.replace('{0}', y);

// ---------- отсчёт на главном экране ----------
function yearChip() {
  const e = h('button', { type: 'button', class: 'ychip', title: 'Нажми, будет салют', onclick: () => yearBoom('') }, h('span'), h('b')), [text, num] = e.children; let was = 0;
  const tick = () => {
    const d = yearNow(), y = yearNext(d), left = Math.ceil((new Date(y, 0, 1) - d) / 1000);
    if (left > 0) {
      put(text, 'До Нового года'); put(num, left >= 86400 ? plural(Math.floor(left / 86400), 'день', 'дня', 'дней') : [left / 3600, left / 60 % 60, left % 60].map(two0).join(':'));
      if (left <= 10 && left !== was && S.yearBang && S.anim !== 'off') { document.querySelector('.ybig')?.remove(); $('stage').append(h('div', { class: 'ybig', 'aria-hidden': 'true' }, String(left))); } was = left;
    } else {
      put(text, yearSay(y)); put(num, '');
      if (S.yearBang && S.yearSeen < y && focused && !document.hidden && !splashOn && e.isConnected) { S.yearSeen = y; clearTimeout(saveT); saveT = setTimeout(() => send('settings', { data: S }), 400); yearBoom(yearSay(y)); }
    }
  };
  ticks.push(tick); return e;
}
const two0 = v => two(Math.floor(v));

// ---------- всё вместе ----------
{ const was = homePage; homePage = t => { // eslint-disable-line no-func-assign
  const page = was(t); if (!yearOn()) return page; const card = page.querySelector('.card'), mark = card.querySelector('.logo');
  if (S.yearHat && mark) { const svg = mark.querySelector('svg'), g = document.createElementNS('http://www.w3.org/2000/svg', 'g'); g.setAttribute('class', 'yhat'); g.setAttribute('transform', 'translate(-11 -19) rotate(-14 12 14) scale(1.2)'); g.innerHTML = HAT.replace(/<\/?svg[^>]*>/g, ''); svg.append(g); }
  if (S.yearBang) { const c = yearChip(); if (mark) mark.after(c); else card.querySelector('.search').before(c); }
  if (S.yearSnow && S.card) { const d = h('i', { class: 'ydrift', 'aria-hidden': 'true' }); d.innerHTML = '<svg viewBox="0 0 400 20" preserveAspectRatio="none"><path fill="#cfe0f2" d="M0 20C10 9 30 8 52 11 84 4 108 5 134 11 160 3 196 1 226 9 252 4 286 5 306 11 340 5 376 8 400 20z"/><path fill="#fff" d="M0 20C10 9 30 8 52 11 84 4 108 5 134 11 160 3 196 1 226 9 252 4 286 5 306 11 340 5 376 8 400 20 380 14 350 13 330 16 300 12 270 13 240 17 210 11 170 11 140 17 110 13 80 13 56 17 36 13 16 14 0 20z"/></svg>'; card.append(d); }
  return page;
}; }
{ const was = fx; fx = () => { was(); yearSky(); }; } // eslint-disable-line no-func-assign
let yearWas = '', yearDay = null;
const YEAR_KEYS = ['year', 'yearSnow', 'yearHat', 'yearBang'];
{ const was = apply; apply = () => { // eslint-disable-line no-func-assign
  was(); garDraw(); const now = yearOn(), sig = YEAR_KEYS.map(k => S[k]).join() + now; yearDay = now; if (sig !== yearWas) { const first = !yearWas; yearWas = sig; if (!first && booted && cur()?.url === '') rehome(); else yearSky(); }
}; }
{ const was = ON.focus; ON.focus = m => { was(m); if (booted && yearDay !== yearOn()) apply(); garRun(); if (m.on) yearHi(); }; }
document.addEventListener('visibilitychange', () => { garRun(); yearSky(); });
new ResizeObserver(later(() => yearSky(), 300)).observe($('stage'));
// Один раз за праздник говорим, где это выключить
const yearHi = later(() => { const d = yearNow(), y = yearNext(d); if (!booted || !focused || splashOn || S.year !== 'auto' || !yearTime(d) || S.yearSaid >= y || $('toast')) return; S.yearSaid = y; clearTimeout(saveT); saveT = setTimeout(() => send('settings', { data: S }), 400); toast('Браузер нарядился к Новому году', 'Настроить', () => goTo('year')); }, 5000);
{ const was = ON.tabs; ON.tabs = m => { was(m); if (!yearHi.once) { yearHi.once = 1; yearHi(); } if (boomCv && !isOwn()) boomOff(); }; }

// ---------- настройки ----------
ICONS.tree = 'M12 3l-4 5.500h2L6 14h2.500L5 18.500h14L15.500 14H18l-4-5.500h2z|M12 18.500V21';
SECT.year = ['tree', 'Новый год', () => [
  seg('year', 'Новогоднее оформление', 'В праздники: само включится 20 декабря и уберётся после 14 января.', { auto: 'В праздники', on: 'Всегда', off: 'Выключено' }), sub('Гирлянда', 'spark'), sw('yearGar', 'Гирлянда на верхней панели', ''),
  seg('yearCol', 'Цвет огоньков', '', { mix: 'Разноцветные', warm: 'Тёплые', theme: 'В цвет темы' }), sw('yearGo', 'Огоньки мигают', 'Выключи, и они будут гореть ровно.'),
  sub('Снег и шапки', 'tree'), sw('yearSnow', 'Снег на главном экране', 'Падает поверх обоев и ложится на карточку. Если живые обои выключены, снег не идёт.'), sw('yearHat', 'Праздничные шапки', 'На логотипе и на персонаже верхней панели.'),
  sub('Новогодняя ночь', 'clock'), sw('yearBang', 'Отсчёт и салют', 'На главном экране видно, сколько осталось до Нового года. В полночь будет салют, а если тебя не было, он дождётся.'), opt('Посмотреть салют', S.anim === 'off' ? 'Сейчас выключены анимации, без них салюта не будет.' : '', btn('Запустить', () => yearBoom(yearSay(yearNext(yearNow())))))]];
NAVS[0][1].push('year'); TAB_SAY.year = 'Гирлянда, снег, отсчёт до полуночи и салют.'; HINTS.year = 'праздник гирлянда снег ёлка салют шапка рождество';
