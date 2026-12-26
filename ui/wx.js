'use strict';
// Погода и ранг в верхней панели, рамка-картинка у открытой вкладки.

// ---------- погода: Open-Meteo, бесплатно и без ключа. Город человек выбирает сам ----------
const WX_SAY = [[[0], 'Ясно', 'sun'], [[1], 'Почти ясно', 'cloudsun'], [[2], 'Облачно с прояснениями', 'cloudsun'], [[3], 'Пасмурно', 'clouds'], [[45, 48], 'Туман', 'fog'], [[51, 53, 55, 56, 57], 'Морось', 'rain'], [[61, 63, 65, 66, 67], 'Дождь', 'rain'], [[71, 73, 75, 77], 'Снег', 'snowy'], [[80, 81, 82], 'Ливень', 'rain'], [[85, 86], 'Снегопад', 'snowy'], [[95, 96, 99], 'Гроза', 'storm']];
const wxOf = (k, day = true) => { const x = WX_SAY.find(q => q[0].includes(k)) || WX_SAY[3]; return [x[1], day ? x[2] : { sun: 'night', cloudsun: 'cloudmoon' }[x[2]] || x[2]]; };
const wxPlace = () => { const p = S.wx; return p && typeof p === 'object' && typeof p.n === 'string' && p.n && Number.isFinite(p.la) && Number.isFinite(p.lo) ? p : null; };
const wxT = v => { const n = Math.round(S.wx?.f ? v * 9 / 5 + 32 : v) || 0; return (n < 0 ? '−' + -n : n) + '°'; };
const wxEls = () => widEls().filter(([, e]) => e.wid === 'wx').map(([, e]) => e), wxFresh = () => wx.data && Math.abs(Date.now() - wx.at) < 9e5;
let wx = { data: null, at: 0, bad: false }, wxSeq = 0, wxAsk = 0, wxDraw = null, wxFound = null;
function wxGet(force) { // свежий ответ живёт 15 минут, неудачу повторяем не чаще раза в минуту
  const p = wxPlace(); if (!p || !force && (wxFresh() || Math.abs(Date.now() - wxAsk) < 6e4)) return; wxAsk = Date.now(); send('weather', { act: 'get', seq: ++wxSeq, la: p.la, lo: p.lo });
}
ON.wx = m => {
  if (m.act === 'find') { wxFound?.(m); return; } if (m.seq !== wxSeq) return;
  if (m.bad) wx.bad = true; else wx = { data: m.data, at: Date.now(), bad: false }; wxEls().forEach(wxText); wxDraw?.();
};
function wxText(e) {
  const p = wxPlace(), d = p && wx.data, [say, ic] = d ? wxOf(d.k, d.day) : ['', 'cloudsun'], t = e.querySelector('.wv'), old = e.querySelector('svg'); put(t, d ? wxT(d.t) : p ? '…' : 'Погода');
  if (e.wxi !== ic) { e.wxi = ic; const n = icon(ic); old.replaceWith(n); if (moving() && d) n.animate([{ transform: 'scale(.4) rotate(-30deg)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: moveMs(420), easing: EASE }); } e.title = d ? p.n + ': ' + wxT(d.t) + ', ' + say.toLowerCase() : 'Погода';
}
function wxPop(at) {
  const w = popW(), box = h('div', { class: 'wxbox' }), p = openPop('bwwx', under(at, w), w, [box]); if (!p) return; let find = !wxPlace();
  const keep = o => set('wx', { ...S.wx, ...o }), place = () => { if (p.isConnected) { p.style.top = Math.round(Math.max(8, Math.min(innerHeight - p.offsetHeight - 8, p.offsetTop))) + 'px'; sendLayout(); } };
  const search = () => {
    let t = 0, seq = 0; const list = h('div', { class: 'wxlist gb' }), say = s => list.replaceChildren(h('p', { class: 'sub' }, s)), f = h('input', { class: 'field', type: 'text', maxLength: 60, spellcheck: false, placeholder: 'Название города', 'aria-label': 'Город' });
    const ask = () => { const q = f.value.trim(); clearTimeout(t); if (q.length < 2) { seq = 0; list.replaceChildren(); place(); return; } t = setTimeout(() => { seq = ++wxAsks; send('weather', { act: 'find', q, seq }); }, 350); };
    wxFound = m => { if (m.seq !== seq || !list.isConnected) return; if (m.bad) say('Не получилось спросить. Проверь интернет и попробуй ещё раз.'); else if (!m.list.length) say('Такого города не нашлось. Попробуй написать по-другому.'); else list.replaceChildren(...m.list.map((c, i) => h('button', { type: 'button', class: 'mi g', i, onclick: () => { wx = { data: null, at: 0, bad: false }; keep({ n: c.n, la: c.la, lo: c.lo }); find = false; wxGet(true); draw(); } }, icon('globe'), h('span', {}, c.n), h('small', {}, c.a)))); place(); };
    f.addEventListener('input', ask); f.addEventListener('keydown', e => { if (e.key === 'Enter') list.querySelector('button')?.click(); });
    box.replaceChildren(h('p', { class: 'sub' }, 'Какой город показывать? Где ты находишься, браузер сам не узнаёт.'), f, list, wxPlace() ? h('div', { class: 'wxfoot' }, h('span', { class: 'sub' }), btn('Назад', () => { find = false; draw(); })) : ''); setTimeout(() => f.focus({ preventScroll: true }), 30);
  };
  const draw = () => {
    if (!p.isConnected) return; if (find) { search(); place(); return; } const c = wxPlace(), d = wx.data;
    const foot = h('div', { class: 'wxfoot' }, h('button', { type: 'button', class: 'nlink sub', title: 'Откуда погода', onclick: () => { closePop(); send('newTab', { url: 'https://open-meteo.com/' }); } }, 'Open-Meteo'), btn(S.wx.f ? '°C' : '°F', () => { keep({ f: !S.wx.f }); wxEls().forEach(wxText); draw(); }), btn('Другой город', () => { find = true; draw(); }));
    if (!d) { box.replaceChildren(h('div', { class: 'wxnow' }, icon('cloudsun'), h('div', {}, h('b', {}, c.n), h('div', { class: 'sub' }, wx.bad ? 'Погода не загрузилась. Проверь интернет.' : 'Смотрю в окно…'))), foot); if (wx.bad) foot.prepend(btn('Ещё раз', () => { wx.bad = false; wxGet(true); draw(); })); place(); return; }
    const [say, ic] = wxOf(d.k, d.day), now = d.at.slice(0, 13), from = Math.max(0, d.hours.at.findIndex(x => x.slice(0, 13) === now) + 1), hours = d.hours.at.slice(from, from + 6).map((x, i) => h('span', {}, x.slice(11, 16), sicon(wxOf(d.hours.k[from + i], d.hours.day[from + i] > 0)[1]), h('b', {}, wxT(d.hours.t[from + i]))));
    const lo = Math.min(...d.days.lo), hi = Math.max(...d.days.hi), span = Math.max(1, hi - lo), day = (x, i) => i ? fmt(new Date(x + 'T12:00'), { weekday: 'short', day: 'numeric' }) : 'Сегодня';
    box.replaceChildren(h('div', { class: 'wxnow' }, icon(ic), h('div', {}, h('b', {}, c.n), h('strong', {}, wxT(d.t)), h('div', { class: 'sub' }, say), h('div', { class: 'sub' }, `Ощущается как ${wxT(d.f)}, ветер ${Math.round(d.w)} м/с, влажность ${Math.round(d.h)}%`))),
      h('div', { class: 'wxhours' }, hours), h('div', { class: 'wxdays' }, d.days.at.map((x, i) => h('div', {}, h('span', {}, day(x, i)), sicon(wxOf(d.days.k[i])[1]), h('small', {}, wxT(d.days.lo[i])), h('i', { style: `--a:${((d.days.lo[i] - lo) / span * 100).toFixed(1)}%;--b:${((hi - d.days.hi[i]) / span * 100).toFixed(1)}%` }), h('b', {}, wxT(d.days.hi[i]))))), foot); place();
  };
  wxDraw = () => { if (!find) draw(); }; draw(); wxGet();
}
let wxAsks = 0; const sicon = n => { const s = icon(n); s.setAttribute('class', 's'); return s; };

// ---------- ранг ----------
const rankMini = r => seal(r, 'calm');
function rankText(e) { const r = rankNow(); if (e.rk !== r) { e.rk = r; e.querySelector('.seal, svg')?.replaceWith(rankMini(r)); } put(e.querySelector('.wv'), RANKS[r][1]); e.title = 'Твой ранг: ' + RANKS[r][1]; }

// Общие виджеты панели спрашивают нас о своих двух новых соседях
{ const fill = widFill, text = widText, go = widGo;
  widFill = (e, o) => { fill(e, o); if (o.v === 'wx' || o.v === 'rank') { e.wxi = e.rk = null; e.prepend(icon(TB_WID[o.v][0])); widText(e); } }; // eslint-disable-line no-func-assign
  widText = (e, d) => { if (!e.querySelector('.wv')) return; if (e.wid === 'wx') { if (e.querySelector('svg')) { wxText(e); wxGet(); } } else if (e.wid === 'rank') { if (e.querySelector('svg')) rankText(e); } else text(e, d); }; // eslint-disable-line no-func-assign
  widGo = o => o.v === 'wx' ? wxPop(tbOwnEls.get(o.id)) : o.v === 'rank' ? goTo('rank') : go(o); } // eslint-disable-line no-func-assign

// ---------- рамка-картинка у открытой вкладки ----------
// Рисунок 42 на 42: углы по 14 остаются как есть, середины растягиваются на любую длину вкладки
const PIC_COL = ['#ffd36e', '#ff8fc7', '#7fe0ff', '#ff6b4a', '#8f8cff', '#8fe08a'];
const four = s => [0, 90, 180, 270].map(a => `<g transform="rotate(${a} 21 21)">${s}</g>`).join('');
const TAB_PICS = {
  gold: ['Золото', c => `<g fill="none" stroke="${c}" stroke-width="1.6">${four('<path d="M14 2H9M2 14V9"/><path d="M9 2c0 4-3 7-7 7M4.500 4.500l4 4"/>')}<path d="M14 2h14M40 14v14M14 40h14M2 14v14"/></g>${four(`<circle cx="4" cy="4" r="2.200" fill="${c}"/>`)}`],
  sakura: ['Сакура', c => `<path d="M14 1.500h14M40.500 14v14M14 40.500h14M1.500 14v14" stroke="${c}" stroke-width="1.400" fill="none"/>${four(`<path d="M14 1.500C8 1.500 1.500 8 1.500 14" stroke="${c}" stroke-width="1.400" fill="none"/>${[0, 72, 144, 216, 288].map(a => `<path transform="translate(5.500 5.500) rotate(${a})" d="M0 0C-2.600-1.800-2-4.600 0-5 2-4.600 2.600-1.800 0 0z" fill="${c}"/>`).join('')}<circle cx="5.500" cy="5.500" r="1" fill="#fff"/>`)}`],
  rune: ['Руны', c => `<g fill="none" stroke="${c}" stroke-width="1.300"><path d="M14 1.500h14M40.500 14v14M14 40.500h14M1.500 14v14"/>${four('<circle cx="6.500" cy="6.500" r="5"/><path d="M6.500 2.500l3.500 6H3zM14 1.500h-4M1.500 14v-4"/>')}</g>`],
  fire: ['Пламя', c => `<path d="M14 2h14M40 14v14M14 40h14M2 14v14" stroke="${c}" stroke-width="2" fill="none"/>${four(`<path d="M2 14C1 9 3 8 2.500 3.500 5 5 5.500 6.500 6 8 7 5.500 8 4 7.500 1 11 2.500 12 5 14 2v1.500C9 5 5 9 3.500 14z" fill="${c}"/>`)}`],
  steel: ['Клинок', c => `<g fill="none" stroke="${c}"><path d="M14 1.500h14M40.500 14v14M14 40.500h14M1.500 14v14" stroke-width="1.200"/>${four('<path d="M1.500 14V6L6 1.500h8" stroke-width="2.400"/><path d="M5 14V7.500L7.500 5H14" stroke-width="1"/>')}</g>`],
  leaf: ['Листва', c => `<path d="M14 2h14M40 14v14M14 40h14M2 14v14" stroke="${c}" stroke-width="1.500" fill="none"/>${four(`<path d="M14 2C8 2 2 8 2 14" stroke="${c}" stroke-width="1.500" fill="none"/><path d="M4 8C0 6 1 2 2 1c2 1 4 3 2 7zM8 4C6 0 2 1 1 2c1 2 3 4 7 2z" fill="${c}"/><path d="M12 2.500c0 3 2 4 2 4s.500-3-2-4z" fill="${c}"/>`)}`]
};
const tabPic = (k, c) => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="42" height="42" viewBox="0 0 42 42">${TAB_PICS[k][1](c)}</svg>`)}")`;
const picNow = () => TB_FILE.test(S.tabPic) || Object.hasOwn(TAB_PICS, S.tabPic) ? S.tabPic : 'gold', picCol = k => HEX6.test(S.tabOnCol) ? S.tabOnCol : PIC_COL[Object.keys(TAB_PICS).indexOf(k)];
{ const was = tabsLook; tabsLook = () => { // eslint-disable-line no-func-assign
  was(); const b = document.body, on = S.tabOn === 'pic', k = picNow(), own = !Object.hasOwn(TAB_PICS, k); tbPut(b, '--tpic', on ? own ? `url("${tbUrl(k)}")` : tabPic(k, picCol(k)) : null); tbPut(b, '--tcut', on && own ? '33.300%' : null); if (on && !own) tbPut(b, '--ton', picCol(k)); }; }
{ const was = lookPicked; lookPicked = (m, name) => { if (m.key !== 'frame') return was(m, name); set('tabPic', name); set('tabOn', 'pic'); }; } // eslint-disable-line no-func-assign
function picRow() {
  const now = picNow(), own = TB_FILE.test(S.tabPic), one = (k, n, p, q) => h('button', { type: 'button', class: now === k ? 'on' : '', 'aria-pressed': String(now === k), onclick: () => set('tabPic', k) }, h('i', { style: `--p:${p}` + (q ? ';--q:33.300%' : '') }), h('span', {}, n));
  return h('div', {}, h('div', { class: 'tpics' }, Object.entries(TAB_PICS).map(([k, [n]]) => one(k, n, tabPic(k, picCol(k)).replaceAll('"', "'"))), own ? one(S.tabPic, 'Своя', `url('${tbUrl(S.tabPic)}')`, true) : null), opt('Своя картинка для рамки', 'Лучше всего подходит квадратная рамка с прозрачной серединой. Углы останутся целыми, а края растянутся.', btn('Выбрать', () => tbPick('tab', 'frame'))));
}
