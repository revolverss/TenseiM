'use strict';
// Вид страницы настроек: шапка с картинкой темы, карточки в две колонки, поиск, логотипы программ и сервисов.

// ---------- логотипы ----------
const PNG = new Set(['firefox', 'edge', 'telegram']); // взяты из самих программ, остальные нарисованы линиями
const brandPic = n => h('img', { class: 'bp', src: `brand/${n}.${PNG.has(n) ? 'png' : 'svg'}${location.search}`, alt: '', draggable: false });
// Логотип стоит слева от подписи, но в разметке после неё: по первому элементу строки настройку находит поиск
const withPic = (n, row) => { if (row) row.firstChild.after(h('span', { class: 'lg' }, [n].flat().map(brandPic))); return row; };
const picNames = (names, o) => Object.fromEntries(Object.entries(o).map(([k, t]) => [k, names[k] ? [brandPic(names[k]), t] : t]));
const cloudPic = name => { const n = [[/onedrive/i, 'onedrive'], [/google/i, 'gdrive'], [/yandex|\u044f\u043d\u0434\u0435\u043a\u0441/i, 'yandex'], [/dropbox/i, 'dropbox']].find(([r]) => r.test(name)); return n ? brandPic(n[1]) : icon('cloud'); };
const keyCaps = k => h('span', { class: 'caps' }, k.split('+').map(x => h('kbd', {}, x)));

// ---------- что написано в шапке раздела ----------
const TAB_SAY = {
  themes: 'Выбери, каким будет браузер: спокойным или дерзким.', walls: 'Картинка на главном экране. Возьми готовую или поставь свою.', look: 'Где стоят вкладки, какого размера кнопки и что показывать наверху.',
  line: 'Рамка вокруг страницы и меню. Выбери рисунок, толщину и цвета.', motion: 'Как всё двигается. Если компьютер слабый, поставь спокойные или выключи совсем.', home: 'То, что ты видишь на новой вкладке и при запуске.',
  tiles: 'Твои сайты на главном экране и то, как выглядят их плитки.', widget: 'Часы, календарь, заметка и другое по углам главного экрана.', speed: 'Сколько памяти можно браузеру и как он ведёт себя, пока ты играешь.',
  tools: 'Два сайта рядом, видео поверх окон и мессенджеры сбоку.', ext: 'Ставь что угодно из магазина Chrome. Перед установкой увидишь, что расширение сможет делать.', sound: 'Тихие щелчки кнопок и вкладок. Не нравятся? Выключи.',
  keys: 'Все сочетания, которые понимает браузер.', priv: 'Реклама, слежка, пароли и очистка. Всё, что касается твоих данных.', about: 'Версия, обновления и поддержка.'
};

// ---------- карточки ----------
const WIDE = '.tviews,.tnow,.tpets,.tzones,.tarts,.tcard,.tfwrap,.wcards,.ranks,.rankme,.themes,.fsets,.ltiles,.tsets,.who-cards,.wgrid,.extadd,#pwList';
const cutWas = new Map(); // где раздел делился на колонки: пока карточки те же, они не перепрыгивают
const rowWeight = e => e.matches('h3') ? 1 : 1 + (e.textContent.length > 110 ? .5 : 0) + e.querySelectorAll('.shapes button').length / 8 + (e.matches('.imp,.clouds') ? e.children.length - 1 : 0);
function setCards(kids, fresh) {
  const cards = []; let g = null;
  for (const e of kids) { if (!g || e.matches('h3')) cards.push(g = h('section', { class: 'grp' })); g.append(e); }
  const out = []; let run = [];
  const flush = () => {
    if (run.length < 2) run.forEach(c => { c.classList.add('wide'); out.push(c); });
    else {
      const key = tab + '|' + run.map(c => c.querySelector('h3')?.textContent || '').join('|'), w = run.map(c => [...c.children].reduce((s, e) => s + rowWeight(e), .6)), all = w.reduce((a, b) => a + b, 0); let cut = 1, best = 1e9;
      for (let i = 1; i < run.length; i++) { const left = w.slice(0, i).reduce((a, b) => a + b, 0), d = Math.max(left, all - left); if (d < best) { best = d; cut = i; } }
      if (!fresh) cut = cutWas.get(key) || cut; cutWas.set(key, cut); out.push(h('div', { class: 'cols2' }, h('div', {}, run.slice(0, cut)), h('div', {}, run.slice(cut))));
    }
    run = [];
  };
  for (const c of cards) if (c.querySelector(WIDE)) { flush(); c.classList.add('wide'); out.push(c); } else run.push(c);
  flush();
  // одинокая строка в широкой карточке занимает всю ширину, а не половину
  for (const c of out) if (c.matches('.grp.wide')) { let n = 0; for (const e of [...c.children, null]) { if (e?.matches('.opt,.extcard')) { n++; continue; } const last = e ? e.previousElementSibling : c.lastElementChild; if (n % 2) last.classList.add('solo'); else if (n && !e) last.previousElementSibling.classList.add('end'); n = 0; } }
  return out;
}

// ---------- шапка ----------
function setHero(page, ic, name, say) {
  const e = page.hero ||= h('header', { class: 'shero' }, h('i', { class: 'spic' }), h('span', { class: 'sico' }), h('div', {}, h('h2'), h('p', { class: 'sub' }))), [pic, box, text] = e.children;
  const src = `url("${picUrl(picId())}")`; if (pic.src !== src) { pic.src = src; pic.style.backgroundImage = src; } setIcon(box, ic);
  text.firstChild.textContent = name; text.lastChild.textContent = say || ''; return e;
}

// ---------- поиск по настройкам ----------
function setFinder() {
  const hits = h('div', { class: 'nhits', hidden: true }), inp = h('input', { type: 'text', spellcheck: false, placeholder: 'Найти настройку', 'aria-label': 'Найти настройку' }); let list = [];
  const go = o => { inp.value = ''; draw(); o.f(); };
  const draw = () => {
    const q = inp.value.trim().toLowerCase(), words = q.split(/\s+/), hit = o => words.every(w => (o.t + ' ' + o.w).toLowerCase().includes(w));
    list = q ? settingsList().filter(hit).sort((a, b) => b.t.toLowerCase().includes(q) - a.t.toLowerCase().includes(q)).slice(0, 14) : []; hits.hidden = !q; hits.parentNode?.classList.toggle('seek', !!q);
    hits.replaceChildren(...list.map(o => h('button', { type: 'button', class: 'g', onclick: () => go(o) }, icon(o.ic), h('span', {}, o.t, h('small', {}, o.s)))), ...(q && !list.length ? [h('p', { class: 'sub' }, 'Ничего не нашлось')] : []));
  };
  inp.oninput = draw; inp.onkeydown = e => { if (e.key === 'Enter' && list[0]) go(list[0]); else if (e.key === 'Escape' && inp.value) { e.stopPropagation(); inp.value = ''; draw(); } };
  return [h('label', { class: 'finder nfind' }, icon('search'), inp), hits];
}
