'use strict';
// Виджеты стартовой страницы: часы и не только. Движение в них делает видеокарта, раз в секунду меняются только цифры.

const two = n => String(n).padStart(2, '0');
const NUM = 'ноль один два три четыре пять шесть семь восемь девять десять одиннадцать двенадцать тринадцать четырнадцать пятнадцать шестнадцать семнадцать восемнадцать девятнадцать'.split(' '), TENS = ['', '', 'двадцать', 'тридцать', 'сорок', 'пятьдесят'];
const say = n => n < 20 ? NUM[n] : TENS[n / 10 | 0] + (n % 10 ? ' ' + NUM[n % 10] : '');
const DOTS = [[14, 17, 19, 21, 25, 17, 14], [4, 12, 4, 4, 4, 4, 14], [14, 17, 1, 2, 4, 8, 31], [31, 2, 4, 2, 1, 17, 14], [2, 6, 10, 18, 31, 2, 2], [31, 16, 30, 1, 1, 17, 14], [6, 8, 16, 30, 17, 17, 14], [31, 1, 2, 4, 8, 8, 8], [14, 17, 17, 14, 17, 17, 14], [14, 17, 17, 15, 1, 2, 12]];
const KAN = ['〇', '一', '二', '三', '四', '五', '六', '七', '八', '九'], kan = n => n < 10 ? KAN[n] : (n >= 20 ? KAN[n / 10 | 0] : '') + '十' + (n % 10 ? KAN[n % 10] : '');
const dayName = (d, o) => fmt(d, o), dateLine = d => S.widDate ? dayName(d, { weekday: 'short', day: 'numeric', month: 'long' }) : '', dayShort = d => S.widDate ? dayName(d, { day: 'numeric', month: 'short' }) : '';
const put = (e, t) => { if (e.textContent !== t) e.textContent = t; };
const hm = d => two(d.getHours()) + ':' + two(d.getMinutes());

// ---------- как меняются цифры ----------
const FX = {
  roll: ['Барабан', [{ transform: 'none', opacity: 1 }, { transform: 'translateY(-42%)', opacity: 0, offset: .45 }, { transform: 'translateY(42%)', opacity: 0, offset: .46 }, { transform: 'none', opacity: 1 }], 420],
  flip: ['Перекид', [{ transform: 'perspective(9rem) rotateX(0)' }, { transform: 'perspective(9rem) rotateX(90deg)', offset: .45 }, { transform: 'perspective(9rem) rotateX(-90deg)', offset: .46 }, { transform: 'perspective(9rem) rotateX(0)' }], 480],
  zoom: ['Вспышка', [{ transform: 'none', opacity: 1 }, { transform: 'scale(.6)', opacity: 0, offset: .45 }, { transform: 'scale(1.5)', opacity: 0, offset: .46 }, { transform: 'none', opacity: 1 }], 460],
  drop: ['Падение', [{ transform: 'none', opacity: 1 }, { transform: 'translateY(60%) rotate(8deg)', opacity: 0, offset: .35 }, { transform: 'translateY(-90%)', opacity: 0, offset: .36 }, { transform: 'translateY(8%)', opacity: 1, offset: .75 }, { transform: 'none' }], 620],
  glitch: ['Помехи', [{ transform: 'none' }, { transform: 'translateX(-.12em) skewX(18deg)', opacity: .5 }, { transform: 'translateX(.14em) skewX(-22deg)', opacity: 1 }, { transform: 'translateX(-.06em)', opacity: .3 }, { transform: 'translateX(.05em) skewX(10deg)', opacity: 1 }, { transform: 'none' }], 380],
  off: ['Без анимации', null, 0]
};
function dig(e, t) {
  if (e.val === t) return; const first = e.val === undefined; e.val = t; const f = FX[S.widFx] || FX.roll;
  if (first || !f[1] || S.anim === 'off' || !e.isConnected) { e.textContent = t; return; }
  e.animate(f[1], { duration: f[2], easing: 'cubic-bezier(.4,0,.2,1)' }); setTimeout(() => { e.textContent = e.val; }, f[2] * .42);
}
const each = (list, text) => list.forEach((b, i) => dig(b, text[i] || ''));

// ---------- виды: название, вид «часы»?, сборка → обновление раз в секунду ----------
const WID = {
  slab: ['Столбец', 1, e => {
    e.innerHTML = '<time><b></b><b class="a"></b></time><aside><i></i><strong></strong><i></i></aside><u></u>'; const [H, M] = e.querySelectorAll('b'), [w, m] = e.querySelectorAll('i'), n = e.querySelector('strong');
    return d => { dig(H, two(d.getHours())); dig(M, two(d.getMinutes())); e.children[1].hidden = !S.widDate; put(w, dayName(d, { weekday: 'long' })); put(n, String(d.getDate())); put(m, dayName(d, { day: 'numeric', month: 'long' }).replace(/^\d+\s*/, '')); e.children[2].style.transform = `scaleY(${(d.getSeconds() + 1) / 60})`; e.children[2].hidden = !S.widSec; };
  }],
  petal: ['Цветок', 1, e => {
    e.innerHTML = '<div class="fl">' + Array.from({ length: 12 }, (_, i) => `<i style="--r:${i * 30}deg;--n:${i}"></i>`).join('') + '</div><div class="mid"><time></time><small></small></div>'; const p = [...e.querySelectorAll('i')], t = e.querySelector('time'), s = e.querySelector('small');
    return d => { const H = d.getHours() % 12 || 12; p.forEach((x, i) => { x.className = i < H ? i === H - 1 ? 'now' : 'on' : ''; }); dig(t, hm(d)); put(s, dayShort(d)); };
  }],
  wave: ['Прилив', 1, e => {
    const w = 'M0 14Q25 0 50 14T100 14T150 14T200 14V120H0z'; e.innerHTML = `<div class="tank"><div class="lvl"><svg viewBox="0 0 200 120" preserveAspectRatio="none"><path d="${w}"/></svg><svg viewBox="0 0 200 120" preserveAspectRatio="none"><path d="${w}"/></svg></div><div class="mid"><time></time><small></small></div></div>`; const l = e.querySelector('.lvl'), t = e.querySelector('time'), s = e.querySelector('small');
    return d => { l.style.transform = `translateY(${92 - (d.getMinutes() * 60 + d.getSeconds()) / 3600 * 84}%)`; dig(t, hm(d)); put(s, dayShort(d)); };
  }],
  neon: ['Неон', 1, e => { e.innerHTML = '<time><b></b><b></b><s>:</s><b></b><b></b></time><small></small>'; const b = [...e.querySelectorAll('b')], s = e.querySelector('s'); return d => { each(b, two(d.getHours()) + two(d.getMinutes())); s.classList.toggle('dim', S.widSec && d.getSeconds() % 2 === 1); put(e.lastChild, dateLine(d)); }; }],
  drum: ['Барабаны', 1, e => {
    e.innerHTML = Array.from({ length: 6 }, (_, i) => `<span class="col${i > 3 ? ' sec' : ''}"><i>${'0123456789'.split('').map(x => `<b>${x}</b>`).join('')}</i></span>${i === 1 || i === 3 ? '<s></s>' : ''}`).join(''); const c = [...e.querySelectorAll('.col i')];
    return d => { const t = two(d.getHours()) + two(d.getMinutes()) + two(d.getSeconds()); c.forEach((x, i) => { x.style.transform = `translateY(${-10 * t[i]}%)`; }); e.classList.toggle('nosec', !S.widSec); };
  }],
  kanji: ['Иероглифы', 1, e => { e.innerHTML = '<p></p><p class="a"></p><small></small>'; const [H, M] = e.querySelectorAll('p'); return d => { dig(H, kan(d.getHours()) + '時'); dig(M, kan(d.getMinutes()) + '分'); put(e.lastChild, S.widDate ? kan(d.getMonth() + 1) + '月' + kan(d.getDate()) + '日' : ''); }; }],
  sky: ['Небосвод', 1, e => {
    e.innerHTML = '<svg viewBox="0 0 220 92"><path class="t" d="M10 84A100 78 0 0 1 210 84"/><path class="p" pathLength="100" d="M10 84A100 78 0 0 1 210 84"/><path class="g" d="M0 88H220"/></svg><i class="orb"></i><div class="row"><time></time><small></small></div>'; const o = e.querySelector('.orb'), p = e.querySelector('.p'), t = e.querySelector('time'), s = e.querySelector('small');
    return d => { const m = d.getHours() * 60 + d.getMinutes(), sun = m >= 360 && m < 1080, k = ((m + 1080) % 720) / 720, a = Math.PI * (1 - k); o.className = 'orb ' + (sun ? 'sun' : 'moon'); o.style.left = (110 + 100 * Math.cos(a)) / 220 * 100 + '%'; o.style.top = (84 - 78 * Math.sin(a)) / 92 * 5.9 + 'em'; p.setAttribute('stroke-dasharray', k * 100 + ' 200'); dig(t, hm(d)); put(s, dayShort(d)); };
  }],
  radar: ['Радар', 1, e => { e.innerHTML = '<i class="sw1"></i><i class="r1"></i><i class="r2"></i><u class="hh"></u><u class="mm"></u><div class="mid"><time></time><small></small></div>'; const t = e.querySelector('time'), s = e.querySelector('small'), H = e.querySelector('.hh'), M = e.querySelector('.mm'); return d => { H.style.transform = `rotate(${(d.getHours() % 12 + d.getMinutes() / 60) * 30}deg) translateY(-2.9em)`; M.style.transform = `rotate(${d.getMinutes() * 6}deg) translateY(-4.4em)`; dig(t, hm(d)); put(s, dayShort(d)); }; }],
  orbit: ['Орбиты', 1, e => {
    const c = (r, k) => `<circle class="t" cx="100" cy="100" r="${r}"/><circle class="${k}" cx="100" cy="100" r="${r}" pathLength="100" stroke-dasharray="0 100"/>`; e.innerHTML = `<svg viewBox="0 0 200 200">${c(93, 's')}${c(80, 'm')}${c(67, 'h')}</svg><div><time></time><small></small></div>`; const q = k => e.querySelector(k);
    return d => { const s = d.getSeconds(), m = d.getMinutes(), H = d.getHours(), a = (k, v) => q(k).setAttribute('stroke-dasharray', `${Math.max(.5, v * 100)} 200`); a('.s', S.widSec ? (s + 1) / 60 : 1); a('.m', (m + s / 60) / 60); a('.h', (H + m / 60) / 24); dig(q('time'), hm(d)); put(q('small'), dayShort(d)); };
  }],
  flip: ['Табло', 1, e => { e.innerHTML = '<div><b></b><b></b><s></s><b></b><b></b></div><small></small>'; const b = [...e.querySelectorAll('b')]; return d => { each(b, two(d.getHours()) + two(d.getMinutes())); e.querySelector('s').classList.toggle('dim', S.widSec && d.getSeconds() % 2 === 1); put(e.lastChild, dateLine(d)); }; }],
  words: ['Словами', 1, e => { e.innerHTML = '<p></p><p class="a"></p><small></small>'; const [H, M] = e.querySelectorAll('p'); return d => { const m = d.getMinutes(); dig(H, say(d.getHours())); dig(M, m ? (m < 10 ? 'ноль ' : '') + say(m) : 'ровно'); put(e.lastChild, dateLine(d)); }; }],
  hands: ['Стрелки', 1, e => {
    let t = ''; for (let i = 0; i < 60; i += 5) t += `<path class="${i % 15 ? 'tk' : 'tk big'}" d="M100 ${i % 15 ? 12 : 10}V${i % 15 ? 18 : 26}" transform="rotate(${i * 6} 100 100)"/>`;
    e.innerHTML = `<svg viewBox="0 0 200 200">${t}<path class="hh" d="M100 108V58"/><path class="mm" d="M100 112V32"/><circle class="ss" cx="100" cy="14" r="6"/><circle class="c" cx="100" cy="100" r="5"/><text x="100" y="146" text-anchor="middle"></text></svg>`; const q = k => e.querySelector(k), rot = (k, a) => { q(k).style.transform = `rotate(${a}deg)`; }; let turn = 0, was = -1;
    return d => { const s = d.getSeconds(), m = d.getMinutes(); if (s < was) turn++; was = s; rot('.hh', (d.getHours() % 12 + m / 60) * 30); rot('.mm', (m + s / 60) * 6); rot('.ss', turn * 360 + s * 6); q('.ss').style.display = S.widSec ? '' : 'none'; put(q('text'), dayShort(d)); };
  }],
  day: ['День', 1, e => {
    e.innerHTML = '<div class="top"><time></time><small></small></div><div class="bars">' + Array.from({ length: 24 }, (_, i) => `<i style="height:${Math.round(22 + 78 * Math.max(0, Math.sin((i - 4) / 18 * Math.PI)))}%;--n:${i}"></i>`).join('') + '</div><small></small>'; const b = e.querySelectorAll('.bars i'), [dt, pr] = e.querySelectorAll('small');
    return d => { const H = d.getHours(), k = Math.round((H * 60 + d.getMinutes()) / 14.4); dig(e.querySelector('time'), hm(d)); put(dt, dateLine(d)); b.forEach((x, i) => { const c = i < H ? 'past' : i === H ? 'now' : ''; if (x.className !== c) x.className = c; }); put(pr, `Прошло ${k}% дня`); };
  }],
  dots: ['Точки', 1, e => {
    e.innerHTML = '<svg viewBox="0 0 250 72"><path class="off"/><path class="on"/></svg><small></small>'; const [off, on] = e.querySelectorAll('path'); let was = '';
    return d => { const blink = S.widSec && d.getSeconds() % 2, t = hm(d), k = t + blink; put(e.lastChild, dateLine(d)); if (k === was) return; was = k; let x = 0, A = '', B = ''; for (const c of t) { const w = c === ':' ? 1 : 5; for (let r = 0; r < 7; r++) for (let i = 0; i < w; i++) { const lit = c === ':' ? !blink && (r === 2 || r === 4) : DOTS[c][r] >> (4 - i) & 1, p = `M${6 + (x + i) * 10} ${6 + r * 10}h.01`; if (lit) B += p; else if (c !== ':') A += p; } x += w + 1; } off.setAttribute('d', A); on.setAttribute('d', B); };
  }],
  moon: ['Фаза луны', 0, e => {
    e.innerHTML = '<svg viewBox="0 0 100 100"><circle class="dk" cx="50" cy="50" r="46"/><path class="lt"/></svg><div><b></b><small></small></div>'; const p = e.querySelector('.lt'), b = e.querySelector('b'), s = e.querySelector('small');
    return d => { const age = ((d - Date.UTC(2000, 0, 6, 18, 14)) / 864e5) % 29.530588, k = age / 29.530588, full = (1 - Math.cos(2 * Math.PI * k)) / 2, up = k < .5, rx = Math.abs(Math.cos(2 * Math.PI * k)) * 46, bulge = full > .5; p.setAttribute('d', `M50 4A46 46 0 0 ${up ? 1 : 0} 50 96A${rx} 46 0 0 ${up === bulge ? 1 : 0} 50 4z`); put(b, full < .02 ? 'Новолуние' : full > .98 ? 'Полнолуние' : up ? 'Растущая луна' : 'Убывающая луна'); put(s, `Освещена на ${Math.round(full * 100)}%`); };
  }],
  cal: ['Календарь', 0, e => { let was = ''; return d => { if (was === d.toDateString()) return; was = d.toDateString(); const y = d.getFullYear(), m = d.getMonth(), f = (new Date(y, m, 1).getDay() + 6) % 7, n = new Date(y, m + 1, 0).getDate(); e.innerHTML = `<b>${dayName(d, { month: 'long' })} ${y}</b><div>${['пн', 'вт', 'ср', 'чт', 'пт', 'сб', 'вс'].map(x => `<small>${x}</small>`).join('')}${'<i></i>'.repeat(f)}${Array.from({ length: n }, (_, i) => `<i class="${i + 1 === d.getDate() ? 'now' : i + 1 < d.getDate() ? 'past' : ''}">${i + 1}</i>`).join('')}</div>`; }; }],
  focus: ['Таймер', 0, e => {
    e.innerHTML = '<svg viewBox="0 0 120 120"><circle class="t" cx="60" cy="60" r="54"/><circle class="v" cx="60" cy="60" r="54" pathLength="100"/></svg><div class="mid"><time></time><span></span></div>'; const v = e.querySelector('.v'), t = e.querySelector('time'), r = e.querySelector('span');
    const draw = () => { const all = S.focusMin * 60, left = Math.max(0, focus.end ? Math.ceil((focus.end - Date.now()) / 1000) : focus.left ?? all); put(t, two(left / 60 | 0) + ':' + two(left % 60)); v.setAttribute('stroke-dasharray', left / all * 100 + ' 200'); };
    const b = (ic, name, fn) => h('button', { type: 'button', class: 'ib', title: name, 'aria-label': name, onclick: x => { x.stopPropagation(); fn(); btns(); draw(); } }, icon(ic)), btns = () => r.replaceChildren(focus.end ? b('pause', 'Пауза', () => { focus.left = Math.max(0, Math.ceil((focus.end - Date.now()) / 1000)); focus.end = 0; }) : b('play', 'Старт', () => { focus.end = Date.now() + (focus.left ?? S.focusMin * 60) * 1000; focusTick(); }), b('reload', 'Сначала', () => { focus.end = 0; focus.left = null; })); btns(); let run = focus.end; return () => { if (!!run !== !!focus.end) { run = focus.end; btns(); } draw(); };
  }],
  load: ['Нагрузка', 0, e => { e.innerHTML = '<div><small>Процессор</small><b>…</b><i></i></div><div><small>Память</small><b>…</b><i></i></div><div><small>Вкладок спит</small><b>…</b><i></i></div>'; const b = e.querySelectorAll('b'), i = e.querySelectorAll('i'); let n = 0; e.perf = m => { [[m.cpu + '%', m.cpu / 50], [gb(m.mem), m.mem / (S.memLimit || 4096)], [m.asleep + ' из ' + m.total, m.total ? m.asleep / m.total : 0]].forEach(([t, k], x) => { put(b[x], t); i[x].style.setProperty('--v', Math.min(1, k)); }); }; return () => { if (!e.classList.contains('prev')) { if (n++ % 4 === 0) send('perf'); } else if (!n++) e.perf({ cpu: 3, mem: 640, asleep: 5, total: 8 }); }; }],
  note: ['Заметка', 0, e => { const a = h('textarea', { spellcheck: false, placeholder: 'Напиши что-нибудь', 'aria-label': 'Заметка', maxLength: 600, value: S.note, oninput: () => { S.note = a.value; clearTimeout(saveT); saveT = setTimeout(() => send('settings', { data: S }), 500); } }); e.append(a); a.onclick = x => x.stopPropagation(); return () => { }; }]
};
// Таймер идёт и когда главный экран закрыт
const focus = { end: 0, left: null }; let focusT = 0;
function focusTick() { clearInterval(focusT); focusT = setInterval(() => { if (!focus.end) return clearInterval(focusT); if (Date.now() >= focus.end) { focus.end = 0; focus.left = null; clearInterval(focusT); toast('Время вышло. Можно отдохнуть'); } }, 1000); }

let ticks = [];
function runTicks() { clearTimeout(clockT); if (!ticks.length || document.hidden) return; const go = () => { const d = new Date(); ticks.forEach(f => f(d)); clockT = setTimeout(go, nextTick(d)); }; go(); }
const nextTick = d => focused ? 1003 - d.getMilliseconds() : 60003 - d.getSeconds() * 1e3 - d.getMilliseconds(); // окно на втором мониторе: часы идут, но просыпаемся раз в минуту
addEventListener('visibilitychange', () => { runTicks(); widRun(); });
const widPerf = m => document.querySelectorAll('#stage > .wid').forEach(e => e.perf?.(m));
function makeWid(kind, cls = '') { const e = h('div', { class: `wid w-${kind} ${cls}` }), upd = WID[kind][2](e); upd(new Date()); return [e, upd]; }
const widLook = () => `c-${S.widColor} s-${S.widSkin}${S.widSkin === 'glass' ? ' gl' : ''}${S.widLive && S.anim !== 'off' ? ' live' : ''}`;
function widStyle(e) { e.style.setProperty('--own', S.widOwn); if (S.widFont !== 'theme') e.style.setProperty('--display', FONTS[S.widFont][1] + ',"Segoe UI",sans-serif'); }
function widget(n = 1) {
  const kind = n === 1 ? S.wid : S.wid2, pos = n === 1 ? S.widPos : S.wid2Pos; if (!WID[kind]) return null;
  const [e, upd] = makeWid(kind, `${pos} ${widLook()}`); e.id = n === 1 ? 'wid' : 'wid2'; ticks.push(upd); widStyle(e); e.style.setProperty('--ws', S.widSize / 100); e.title = kind === 'note' ? '' : 'Сменить виджет'; e.tabIndex = 0; e.setAttribute('role', 'group'); e.setAttribute('data-pop', 1);
  const open = () => widPop(e, n); e.onclick = open; e.oncontextmenu = open; e.onkeydown = k => { if (k.key === 'Enter' && k.target === e) open(); }; return e;
}
const WPOS = { bl: 'Слева внизу', br: 'Справа внизу', tl: 'Слева вверху', tr: 'Справа вверху' };
function fitWid() { // виджеты не ложатся на карточку и друг на друга: ищем свободный угол, иначе прячем
  const c = document.querySelector('.card'), s = $('stage').getBoundingClientRect(), taken = c ? [c.getBoundingClientRect()] : [];
  for (const [id, want] of [['wid', S.widPos], ['wid2', S.wid2Pos]]) {
    const w = $(id); if (!w) continue; w.style.visibility = ''; let ok = null;
    for (const p of [want, ...Object.keys(WPOS).filter(p => p !== want)]) { w.classList.remove(...Object.keys(WPOS)); w.classList.add(p); const a = w.getBoundingClientRect(); if (a.top >= s.top && a.bottom <= s.bottom && a.left >= s.left && a.right <= s.right && !taken.some(b => a.left < b.right + 8 && a.right > b.left - 8 && a.top < b.bottom + 8 && a.bottom > b.top - 8)) { ok = a; break; } }
    if (ok) taken.push(ok); else w.style.visibility = 'hidden';
  }
}
const rehome = () => { if (cur()?.url === '') { shown = ''; drawStage(); } };
// Первый показ: по одному превью за кадр, чтобы раздел открывался без заминки
const seenWid = new Set(), lazy = []; let lazyOn = false;
function lazyRun() { if (lazyOn) return; lazyOn = true; const go = () => { const f = lazy.shift(); if (!f) { lazyOn = false; return; } f(); requestAnimationFrame(go); }; requestAnimationFrame(() => requestAnimationFrame(go)); }
function widGrid(key, list, done) {
  return h('div', { class: 'wgrid' }, list.map(k => {
    const on = S[key] === k, box = h('span', { class: 'wbox' }); if (k !== 'none') { const fill = () => { const [e] = makeWid(k, 'prev ' + widLook()); widStyle(e); e.inert = true; e.style.minWidth = 'max-content'; box.append(e); requestAnimationFrame(() => { const k = Math.min(1, (box.clientWidth - 12) / Math.max(e.offsetWidth, e.scrollWidth), (box.clientHeight - 8) / Math.max(e.offsetHeight, e.scrollHeight)); if (k > 0 && k < 1) e.style.zoom = k; }); }; /* целиком в рамке, без обрезанных цифр */ if (seenWid.has(k)) fill(); else { seenWid.add(k); lazy.push(fill); lazyRun(); } box.style.backgroundImage = `linear-gradient(rgba(0,0,0,.42),rgba(0,0,0,.42)),url("${picUrl(picId(), S.pic === 'own' ? '' : '-s')}")`; } else box.append('Пусто');
    return h('button', { type: 'button', class: 'wtile' + (on ? ' on' : ''), 'aria-pressed': String(on), onclick: () => { set(key, k, true); rehome(); done(); } }, box, h('span', {}, k === 'none' ? 'Выключен' : WID[k][0]));
  }));
}
const kinds = c => Object.keys(WID).filter(k => WID[k][1] === c);
function widPop(e, n) { const r = e.getBoundingClientRect(), key = n === 1 ? 'wid' : 'wid2'; openPop('wid' + n, { x: r.left, y: r.top > 480 ? r.top - 470 : r.bottom + 8 }, 480, [h('div', { class: 'qh' }, h('b', {}, 'Виджет'), btn('Убрать', () => { set(key, 'none', true); closePop(); rehome(); })), h('div', { class: 'wscroll' }, widGrid(key, [...kinds(1), ...kinds(0)], closePop)), item('gear', 'Настроить виджеты', () => { tab = 'widget'; shown = ''; send('open', { page: 'settings' }); })], 'quick'); }

// ---------- раздел настроек ----------
let widSlot = 1;
function widSect() {
  const key = widSlot === 1 ? 'wid' : 'wid2', again = () => drawSettings(false), slot = h('div', { class: 'seg gb' }, [[1, 'Первый'], [2, 'Второй']].map(([n, t]) => h('button', { type: 'button', class: 'g' + (widSlot === n ? ' on' : ''), 'aria-pressed': String(widSlot === n), onclick: () => { widSlot = n; again(); } }, t + ': ' + (WID[n === 1 ? S.wid : S.wid2]?.[0] || 'пусто').toLowerCase())));
  return [opt('Какой виджет настроить', 'На главный экран помещаются два, в разных углах. Выбрать можно и там: просто нажми на виджет.', slot),
    sub('Часы', 'clock'), widGrid(key, [...kinds(1), 'none'], again), sub('Не только время', 'layout'), widGrid(key, kinds(0), again),
    seg(key + (widSlot === 1 ? 'Pos' : 'Pos'), 'Угол', 'Если виджету не хватает места, он сам переедет в свободный угол.', WPOS), S[key] === 'focus' ? rng('focusMin', 'Длина таймера', '', 5, 90, 5, x => x + ' мин') : null,
    sub('Оформление', 'brush'), seg('widSkin', 'Подложка', '', { plain: 'Без неё', glass: 'Стекло', dark: 'Тёмная', line: 'Контур', glow: 'Сияние' }, true),
    seg('widColor', 'Цвет', '', { theme: 'Основной', second: 'Второй', grad: 'Градиент', white: 'Белый', own: 'Свой' }, true), S.widColor === 'own' ? opt('Свой цвет', '', h('div', { class: 'cols' }, h('input', { type: 'color', value: S.widOwn, 'aria-label': 'Свой цвет', oninput: e => set('widOwn', e.target.value, true), onchange: again }))) : null,
    seg('widFont', 'Шрифт', '', { theme: 'Как везде', ...Object.fromEntries(Object.entries(FONTS).map(([k, f]) => [k, f[0]])) }, true), rng('widSize', 'Размер', '', 70, 170, 5, pc),
    sub('Движение', 'spark'), seg('widFx', 'Как меняются цифры', '', Object.fromEntries(Object.entries(FX).map(([k, f]) => [k, f[0]])), true), opt('Посмотреть', '', btn('Показать смену цифр', () => { document.querySelectorAll('.wbox time, .wbox time b, .wbox p').forEach(e => { if (e.val !== undefined && e.offsetWidth) { const t = e.val; e.val = null; dig(e, t); } }); })),
    sw('widLive', 'Живое движение', 'Волны, цветок, радар и другие плавно двигаются. Когда ты в другом окне, они замирают.'), sw('widSec', 'Показывать секунды', ''), sw('widDate', 'Показывать дату', '')];
}
