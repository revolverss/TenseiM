'use strict';
// Круг перерождений, «Продолжить серию» и ранги.

Object.assign(ICONS, {
  ring: 'M12 3.500a8.500 8.500 0 1 0 0 17 8.500 8.500 0 0 0 0-17z|M12 7l4.300 7.500H7.700zM12 17l-4.300-7.500h8.600z', film: 'M4 5h16v14H4z|M10 9l5 3-5 3z', rank: 'M12 3l2.600 5.600 6 .8-4.400 4.200 1.100 6L12 16.700 6.700 19.600l1.100-6L3.400 9.400l6-.8z',
  world: 'M12 6a6 6 0 1 0 0 12 6 6 0 0 0 0-12z|M6.800 9C3.500 11 1.800 13.200 2.400 14.300c1 1.700 6.200.7 11.600-2.400s8.700-7 7.700-8.600c-.6-1-3-.8-6.200.3', book: 'M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3z|M9 8.500h6M9 12h4', prev: 'M18 6l-9 6 9 6z|M6 6v12', next: 'M6 6l9 6-9 6z|M18 6v12', mouse: 'M12 4a5 5 0 0 0-5 5v6a5 5 0 0 0 10 0V9a5 5 0 0 0-5-5z|M12 8v3'
});
NAMES['tensei:ring'] = 'Круг перерождений'; PICS['tensei:ring'] = 'ring';
const ringPic = p => 'https://wall.tenseim.invalid/ring/' + encodeURIComponent(p), still = () => S.anim === 'off';

// ---------- печать: магический круг, который растёт вместе с рангом ----------
const RUNES = 'ᚠᚢᚦᚨᚱᚲᚷᚹᚺᚾᛁᛃᛇᛈᛉᛊᛏᛒᛖᛗᛚᛜᛞᛟ転生';
// С какого запуска, как называется, что открывает
const RANKS = [[0, 'Начальный ранг', 'Печать мага', ''], [10, 'Средний ранг', 'Круг магии в приветствии', 'Круг'], [30, 'Продвинутый ранг', 'Руны вокруг круга', 'Руны'], [75, 'Святой ранг', 'Магия воды: ливень', 'Ливень'], [150, 'Королевский ранг', 'Магия льда: метель', 'Метель'], [300, 'Императорский ранг', 'Магия огня: искры', 'Искры'], [600, 'Божественный ранг', 'Звёздное небо', 'Звёзды']];
const rankOf = n => RANKS.reduce((r, [at], i) => n >= at ? i : r, 0), rankNow = () => rankOf(S.lives);
const runeNow = () => { const r = rankNow(); return S.rune === 'off' ? 0 : S.rune === 'auto' ? r : Math.min(r, +S.rune.slice(1) || 0); };
function seal(r, cls = '') {
  const at = (n, rad, k = 0) => { const a = (n + k) * Math.PI * 2 - Math.PI / 2; return (100 + rad * Math.cos(a)).toFixed(2) + ' ' + (100 + rad * Math.sin(a)).toFixed(2); };
  const poly = (n, rad, step = 1, k = 0) => { let d = ''; for (let s = 0; s < (n % step ? 1 : step); s++) d += Array.from({ length: n % step ? n : n / step }, (_, i) => (i ? 'L' : 'M') + at(((s + i * step) % n) / n, rad, k)).join('') + 'z'; return d; };
  const ring = (rad, c = '') => `<circle cx="100" cy="100" r="${rad}" class="${c}"/>`, n = [3, 4, 6, 8, 8, 10, 12][r], out = [], turn = [];
  out.push(ring(96, 'b')); if (r > 0) out.push(ring(90)); if (r > 1) out.push(ring(76));
  if (r > 1) for (let i = 0; i < 24; i++) out.push(`<text transform="rotate(${i * 15} 100 100)" x="100" y="21.500">${RUNES[i]}</text>`);
  const R = r > 1 ? 74 : 86; turn.push(`<path class="a" d="${poly(n, R, r > 2 ? 3 : r > 1 ? 2 : 1)}"/>`); if (r > 0) turn.push(`<path d="${poly(n, R, 1, .5 / n)}"/>`); if (r > 3) turn.push(ring(52, 'a')); if (r > 4) turn.push(`<path d="${poly(6, 50, 2)}"/>`);
  if (r > 5) turn.push(`<path class="a" d="${poly(6, 50, 2, 1 / 12)}"/>`); if (r > 0) for (let i = 0; i < n; i++) { const [x, y] = at(i / n, R).split(' '); turn.push(`<circle class="p" cx="${x}" cy="${y}" r="${r > 3 ? 3.4 : 2.6}"/>`); }
  const e = h('div', { class: 'seal ' + cls, 'aria-hidden': 'true' }); e.innerHTML = `<svg viewBox="0 0 200 200"><g class="t1">${out.join('')}</g><g class="t2">${turn.join('')}</g><g class="mid">${ring(r > 3 ? 27 : 24, 'b')}<text x="100" y="101" class="k">${'転生'[r % 2]}</text></g></svg>`; return e;
}

// ---------- круг перерождений ----------
let ringList = [], ringQ = '', ringNo = 0, ringEl = null;
const HALO = 11; // столько карточек одновременно стоит в круге
const ringPicBox = o => { const box = h('span', { class: 'rpic' }), bare = () => { box.classList.add('bare'); box.replaceChildren(fav(o.u, o.f)); }; if (o.pic) box.append(h('img', { src: ringPic(o.pic), alt: '', draggable: false, decoding: 'async', onerror: bare })); else bare(); return box; };
const ringOpen = (o, back) => { send('ring', { act: 'open', ring: o.id, back: !!back }); };
function ringTurn(d) { const n = Math.min(HALO, ringList.length); if (n < 2) return; ringNo += d; ringSet(); }
function ringSet() {
  const cards = [...ringEl.halo.children], n = cards.length; if (!n) return;
  cards.forEach((e, i) => {
    let k = ((i - ringNo) % n + n) % n; if (k > n / 2) k -= n; const step = Math.PI * 2 / Math.max(n, 7), a = k * step, z = Math.cos(a), front = k === 0; // ближняя карточка стоит прямо, остальные уходят по кругу назад
    e.style.transform = `translate3d(${(Math.sin(a) * 25).toFixed(2)}rem, ${(-(1 - z) * 1.5).toFixed(2)}rem, ${((z - 1) * 17).toFixed(2)}rem) rotateY(${(-Math.sin(a) * 38).toFixed(1)}deg)`; e.style.zIndex = Math.round(z * 100) + 100; e.style.filter = front ? '' : `brightness(${(.35 + .3 * (z + 1) / 2).toFixed(2)})`; e.style.visibility = z < -.75 && n > 7 ? 'hidden' : '';
    e.classList.toggle('front', front); e.tabIndex = front ? 0 : -1;
  });
  const o = ringList[((ringNo % n) + n) % n]; if (!o) return; ringEl.name.textContent = o.t || host(o.u); ringEl.say.textContent = host(o.u) + ' · ' + ringAgo(o.d); ringEl.go.onclick = () => ringBack(o);
}
const ringAgo = d => { const m = Math.round((Date.now() - d) / 6e4); return m < 1 ? 'только что' : m < 60 ? plural(m, 'минуту', 'минуты', 'минут') + ' назад' : fmt(new Date(d), withYear(new Date(d), { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })); };
function ringBack(o) {
  const e = [...ringEl.halo.children].find(x => x.o === o); if (!e || S.anim !== 'full') return ringOpen(o);
  e.animate([{ filter: 'none' }, { filter: 'brightness(2.4)', transform: e.style.transform + ' scale(1.25)', opacity: 0 }], { duration: 260 / (S.speed / 100), easing: 'cubic-bezier(.5,0,.8,.4)', fill: 'forwards' }).onfinish = () => ringOpen(o);
}
function ringPage() {
  ringQ = ''; ringNo = 0;
  const halo = h('div', { class: 'halo', role: 'group', 'aria-label': 'Последние закрытые вкладки' }), name = h('b'), say = h('small'), go = btn('Переродить', () => { }), grid = h('div', { class: 'rgrid' });
  const stage = h('section', { class: 'altar' }, seal(rankNow()), halo, ib('back', 'Предыдущая', () => ringTurn(-1), { id: 'ringL' }), ib('fwd', 'Следующая', () => ringTurn(1), { id: 'ringR' }), h('div', { class: 'rsay' }, name, say, go));
  let wheel = 0; stage.addEventListener('wheel', e => { if (Math.abs(e.deltaY) < 4 && Math.abs(e.deltaX) < 4) return; e.preventDefault(); const now = Date.now(); if (now - wheel < 130) return; wheel = now; ringTurn(e.deltaY + e.deltaX > 0 ? 1 : -1); }, { passive: false });
  stage.addEventListener('keydown', e => { const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (!d) return; e.preventDefault(); ringTurn(d); halo.querySelector('.front')?.focus({ preventScroll: true }); });
  go.classList.add('main'); ringEl = { halo, name, say, go, grid, stage };
  $('stage').replaceChildren(h('div', { class: 'page sheet ringpage' }, h('div', { class: 'list wide' }, head('Круг перерождений', '', btn('Настроить', () => goTo('tools', 'Помнить закрытые вкладки')), twice('Очистить', () => send('ring', { act: 'clear' }))), stage, finder('Найти закрытую вкладку', q => { ringQ = q; ringFill(); }), grid)));
  ringFill();
}
function ringFill() {
  if (!ringEl?.grid.isConnected) return; const { halo, grid, stage } = ringEl, q = ringQ.toLowerCase(), l = ringList.filter(o => (o.t + ' ' + o.u).toLowerCase().includes(q));
  const top = ringList.slice(0, HALO), sig = top.map(o => o.id).join(); if (halo.sig !== sig) { halo.sig = sig; ringNo = 0; halo.replaceChildren(...top.map((o, i) => { const e = h('button', { type: 'button', class: 'hcard', title: o.t || o.u, 'aria-label': 'Переродить: ' + (o.t || host(o.u)), onclick: () => { const n = top.length, k = ((i - ringNo) % n + n) % n; if (!k) return ringBack(o); ringTurn(k > n / 2 ? k - n : k); } }, ringPicBox(o)); e.o = o; return e; })); }
  stage.hidden = !ringList.length; stage.classList.toggle('one', top.length < 2); if (top.length) ringSet();
  const days = []; for (const o of l) { const k = dayKey(new Date(o.d)); if (days.at(-1)?.[0] !== k) days.push([k, []]); days.at(-1)[1].push(o); }
  swap(grid, days.flatMap(([k, list]) => [h('h3', {}, k), h('div', { class: 'rrow' }, list.map(o => Object.assign(h('article', { class: 'rcard' }, h('button', { type: 'button', class: 'rgo', title: o.u, onclick: e => ringOpen(o, e.ctrlKey), onauxclick: e => { if (e.button === 1) ringOpen(o, true); } }, ringPicBox(o), h('span', { class: 'rtxt' }, fav(o.u, o.f), h('span', {}, h('b', {}, o.t || host(o.u)), h('small', {}, host(o.u) + ' · ' + fmt(new Date(o.d), { hour: '2-digit', minute: '2-digit' }))))), ib('x', 'Убрать из круга', e => leave(e.currentTarget.closest('.rcard'), () => send('ring', { act: 'drop', ring: o.id })))), { k: o.id })))]), { sel: ":scope > h3, .rcard", key: e => e.k || e.textContent });
  if (!l.length) grid.replaceChildren(blank('ring', ringList.length ? 'Ничего не нашлось' : 'Круг пока пуст', ringList.length ? 'Попробуй написать по-другому.' : S.ring ? 'Закрой любую вкладку, и она появится здесь. Вернуть можно и через неделю, на то же место страницы.' : 'Сейчас браузер забывает закрытые вкладки, когда его закрываешь. Включить память можно в настройках.'));
  $('psub').textContent = ringList.length ? 'Закрытые вкладки не пропадают. Нажми, и страница откроется там, где ты остановился.' : '';
}
ON.ring = m => { ringList = m.list; ringFill(); };

// ---------- продолжить серию ----------
let films = [];
const mmssLong = s => { s = Math.floor(s); const H = Math.floor(s / 3600), M = Math.floor(s / 60) % 60; return (H ? H + ':' + two(M) : M) + ':' + two(s % 60); };
const filmSay = f => f.over ? `Серия ${f.e} досмотрена` : f.e ? `Серия ${f.e} · ${mmssLong(f.s)}` : `Остановка на ${mmssLong(f.s)}`;
function filmsBox() {
  const box = h('section', { id: 'films', 'aria-label': 'Продолжить просмотр' }); filmsFill(box); return box;
}
function filmsFill(box = $('films')) {
  if (!box) return; const l = S.series ? films.slice(0, S.cardW >= 480 ? 2 : 1) : []; box.hidden = !l.length;
  box.replaceChildren(...l.map(f => { const pic = h('span', { class: 'fpic' }, f.pic ? h('img', { src: ringPic(f.pic), alt: '', draggable: false, onerror: e => e.target.remove() }) : null, icon('play'), h('i')); pic.lastChild.style.width = Math.min(100, f.s / Math.max(1, f.all) * 100) + '%';
    return h('article', { class: 'film' }, h('button', { type: 'button', class: 'fgo', title: f.n, onclick: () => send('series', { act: 'go', film: f.id }) }, pic, h('span', { class: 'ftxt' }, h('small', {}, f.over ? 'Дальше' : 'Продолжить'), h('b', {}, f.n), h('small', {}, filmSay(f)))), ib('x', 'Убрать', e => leave(e.currentTarget.closest('.film'), () => send('series', { act: 'drop', film: f.id })))); }));
}
ON.series = m => { const had = !!films.length; films = m.list; filmsFill(); if (!!films.length !== had) fitWid(); };

// ---------- ранги ----------
const rankSect = () => {
  const r = rankNow(), next = RANKS[r + 1], from = RANKS[r][0], left = next ? next[0] - S.lives : 0, k = next ? (S.lives - from) / (next[0] - from) : 1, bar = h('i', { class: 'rbar' }, h('b')); bar.firstChild.style.width = Math.max(2, k * 100) + '%';
  return [h('div', { class: 'rankme' }, seal(r), h('div', {}, h('h2', {}, RANKS[r][1]), h('p', { class: 'sub' }, 'Перерождение № ' + S.lives), bar, h('p', { class: 'sub' }, next ? `Следующий: ${next[1].toLowerCase()}. ` + (LANG === 'en' ? plural(left, 'start to go', '', 'starts to go') : 'Осталось: ' + plural(left, 'запуск', 'запуска', 'запусков')) + '.' : 'Выше уже некуда. Ты достиг вершины магии.'))),
    sub('Приветствие', 'spark'), seg('rune', 'Магия при запуске', 'Новый ранг открывает новую магию. Всё прежнее остаётся, а круг можно убрать совсем.', { auto: 'Самая сильная', ...Object.fromEntries(RANKS.slice(1, r + 1).map((x, i) => ['r' + (i + 1), x[3]])), off: 'Без круга' }), opt('Посмотреть приветствие', '', btn('Показать', () => playSplash(0))),
    sub('Все ранги', 'rank'), h('div', { class: 'ranks' }, RANKS.map(([at, n, w], i) => h('div', { class: 'rk' + (i > r ? ' far' : i === r ? ' on' : '') }, seal(i, 'calm'), h('b', {}, n), h('small', {}, w), h('small', {}, i > r ? 'С запуска № ' + at : i === r ? 'Твой ранг' : 'Открыто'))))];
};
SECT.rank = ['rank', 'Ранг', rankSect]; NAVS[1][1].push('rank');
function rankUp() { // новый ранг: говорим один раз
  const r = rankNow(); if (r === S.rankSeen) return; const first = S.rankSeen < 0, up = r > S.rankSeen; S.rankSeen = r; clearTimeout(saveT); saveT = setTimeout(() => send('settings', { data: S }), 400);
  if (up) setTimeout(() => toast((first ? 'Теперь в браузере есть ранги. Твой: ' : 'Новый ранг: ') + RANKS[r][1].toLowerCase(), 'Посмотреть', () => goTo('rank')), 1500);
}
{ const was = greetStart; greetStart = fresh => { was(fresh); if (fresh != null) rankUp(); }; } // eslint-disable-line no-func-assign

// ---------- разделы, меню, поиск ----------
{ const was = SECT.tools[2]; SECT.tools[2] = () => [...was(),
  sub('Круг перерождений', 'ring'), sw('ring', 'Помнить закрытые вкладки', 'Они лежат на странице «Круг перерождений», даже если закрыть браузер. Приватные туда не попадают.'), seg('ringDays', 'Сколько помнить', '', { 7: 'Неделю', 30: 'Месяц', 90: '3 месяца' }), sw('ringPics', 'Картинки страниц', 'Хранятся только на этом компьютере. Страницы с полем для пароля или карты не снимаются.'), opt('Открыть круг', '', h('div', { class: 'btns' }, keyCaps('Ctrl+Shift+H'), btn('Открыть', () => send('open', { page: 'ring' })))),
  sub('Аниме и сериалы', 'film'), sw('series', 'Продолжить серию', 'Браузер запомнит серию и минуту, а на главном экране появится карточка. Плееры на сайтах разные, поэтому где-то может не сработать. Приватные вкладки не запоминаются.')]; }
{ const was = set; set = (k, v, silent) => { was(k, v, silent); if (k === 'ring' && !v) send('ring', { act: 'clear' }); if (k === 'ringPics' && !v) send('ring', { act: 'nopics' }); if (k === 'series') filmsFill(); }; } // eslint-disable-line no-func-assign
DEEDS.push(['ring', 'Круг перерождений', 'закрытые вкладки вернуть', () => send('open', { page: 'ring' })], ['rank', 'Ранг', 'перерождение магия', () => goTo('rank')]);
Object.assign(TAB_SAY, { rank: 'Чем чаще открываешь TenseiM, тем выше ранг и сильнее магия в приветствии.' }); Object.assign(HINTS, { rank: 'перерождение приветствие магия круг' });
