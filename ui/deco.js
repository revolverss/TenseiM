'use strict';
// Украшения верхней панели: наклейки, маленький персонаж и виджеты. Всё рисуется, только когда человек сам это включил.

// ---------- персонажи: рисунки по клеточкам, кадры: шаг, шаг, сидит, спит ----------
const PETS = {
  cat: ['Котик', { o: '#f2a65a', d: '#8a4b22', w: '#fff1dc', e: '#2b1a12', p: '#ff9fb0' }], shade: ['Чёрный кот', { o: '#565c7a', d: '#2b2e42', w: '#7d86a8', e: '#ffd95e', p: '#ff9fb0' }], slime: ['Слайм', { g: '#5fd4a4', d: '#2f9a74', l: '#c9ffe6', e: '#12382b', p: '#ff9fb0' }],
  ember: ['Дракончик', { g: '#e2574c', d: '#8f2b2b', y: '#ffd68a', r: '#ffab4a', e: '#2a0f12', w: '#fff4e0' }], ghost: ['Призрак', { g: '#eef1ff', d: '#a9b4e6', e: '#39407a', p: '#ffb3d1' }]
};
const CAT = [`
..........d...d.
d.........do.od.
d.........ooooo.
d.........oeoeo.
.d........oopoo.
.dooooooooowwwo.
..oodoodooooooo.
..oooooooooowwo.
..ooooooooowwo..
..oo.oo..oo.oo..
..o...o..o...o..
..d...d..d...d..`, `
................
..........d...d.
d.........do.od.
.d........ooooo.
.d........oeoeo.
.d........oopoo.
..ooooooooowwwo.
..oodoodooooooo.
..oooooooooowwo.
..ooooooooowwo..
...oo.oo.oooo...
...dd.dd..dd....`, `
................
.........d...d..
.........do.od..
.........ooooo..
.........oeoeo..
.........oopoo..
........oowwwo..
.......ooooooo..
......oodooowo..
.d....oooooowo..
.dd..ooooooooo..
..dddooooodood..`, `
................
................
................
................
................
................
...........d..d.
....ooooo..oooo.
..oodoodooooooo.
.ooooooooooddod.
dooooooooooowwo.
.ddddddooooooo..`];
const SLIME = [`
................
................
................
................
.....gggggg.....
...gglggggggg...
..glggggggggggg.
..gggegggeggggg.
.ggggegggeggggg.
.gggpggggggpggg.
.gdggggggggggdg.
..dddddddddddd..`, `
................
.....ggggg......
....glggggg.....
...glgggggggg...
...ggegggeggg...
...ggegggeggg...
...gpggggggpg...
...gggggggggg...
...gdggggggdg...
....dddddddd....
................
................`, `
................
................
................
................
.....gggggg.....
...gglggggggg...
..glggggggggggg.
..gggegggeggggg.
.ggggegggeggggg.
.gggpggggggpggg.
.gdggggggggggdg.
..dddddddddddd..`, `
................
................
................
................
................
................
....ggggggg.....
..gglggggggggg..
.glgggggggggggg.
.ggeeegggeeeggg.
ggdggggggggggdgg
.dddddddddddddd.`];
const EMBER = [`
..........w...w.
..........gg.gg.
...r......ggggg.
..rrr.....gegeg.
..rrrr....gggggg
g..rrrr...gggddg
gd..rrgggggyyyg.
.gg.ggggggyyyg..
..gggggggggyyg..
...ggggggggyg...
...gg.gg.gg.gg..
...d...d.d...d..`, `
................
..........w...w.
.rr.......gg.gg.
.rrrr.....ggggg.
..rrrrr...gegeg.
g...rrrr..gggggg
g....rgggggggddg
gg..ggggggyyyg..
.ggggggggggyyg..
...ggggggggyg...
....gggg.gggg...
....dd.d..dd....`, `
................
.........w...w..
.........gg.gg..
...rr....ggggg..
..rrrr...gegeg..
...rrrr..gggggg.
....rrr..gggddg.
......rggyyyg...
......gggyyyg...
.g...ggggyyyg...
.gg.ggggggyygg..
..gggggdggdggd..`, `
................
................
................
................
................
......rr........
....rrrr...w..w.
...ggggggg.gggg.
..gggggggggggggg
.gggggggggggddgg
ggggggggggggggg.
.dddddddggyyyy..`];
const GHOST = [`
......ggggg.....
....ggggggggg...
...ggggggggggg..
...gggeggegggg..
...gggeggegggg..
...ggpggggpggg..
...ggggddggggg..
...ggggggggggg..
..dggggggggggg..
.dgggggggggggg..
..gg.ggg.ggg.g..
................`, `
................
......ggggg.....
....ggggggggg...
...ggggggggggg..
...gggeggegggg..
...gggeggegggg..
...ggpggggpggg..
...ggggddggggg..
...ggggggggggg..
.ddggggggggggg..
..ggggggggggggg.
...g.ggg.ggg.g..`, `
......ggggg.....
....ggggggggg...
...ggggggggggg..
...gggeggegggg..
...gggeggegggg..
...ggpggggpggg..
...ggggddggggg..
...ggggggggggg..
..dggggggggggg..
.dgggggggggggg..
..gg.ggg.ggg.g..
................`, `
................
................
................
......ggggg.....
....ggggggggg...
...ggggggggggg..
...gggggggggggg.
...ggeeggeeggg..
...ggpggggpggg..
..dggggggggggg..
.dgggggggggggg..
..gg.ggg.ggg.g..`];
const PET_ART = { cat: CAT, shade: CAT, slime: SLIME, ember: EMBER, ghost: GHOST }, petSheets = {};
const PET_HAT = { cat: [[10, 1], [10, 2], [9, 2], [10, 6]], slime: [[5, 4], [5, 1], [5, 4], [5, 5]], ember: [[10, 1], [10, 2], [9, 2], [10, 6]], ghost: [[6, 0], [6, 1], [6, 0], [6, 3]] }; PET_HAT.shade = PET_HAT.cat; // где край шапки в каждом кадре
function petSheet(k, hat) { // все кадры одной полоской, клеточка в клеточку. Шапке нужны ещё четыре ряда сверху
  const key = k + (hat ? 1 : 0), up = hat ? 4 : 0; if (petSheets[key]) return petSheets[key]; const c = document.createElement('canvas'), g = c.getContext('2d'), pal = PETS[k][1]; c.width = 64; c.height = 12 + up;
  PET_ART[k].forEach((f, n) => f.trim().split('\n').forEach((row, y) => [...row].forEach((ch, x) => { if (pal[ch]) { g.fillStyle = pal[ch]; g.fillRect(n * 16 + x, y + up, 1, 1); } })));
  if (hat) PET_HAT[k].forEach(([hx, hy], n) => ['..rr..', 'wrrrr.', '.rrrrR', '.wwwww'].forEach((row, y) => [...row].forEach((ch, x) => { if (ch !== '.') { g.fillStyle = { r: '#e03a48', R: '#a81f2e', w: '#ffffff' }[ch]; g.fillRect(n * 16 + hx - 1 + x, hy + up - 3 + y, 1, 1); } })));
  return petSheets[key] = c.toDataURL();
}

// ---------- слой украшений ----------
const decoBox = h('div', { id: 'topdeco', hidden: true }), petBox = h('div', { id: 'pet', 'aria-hidden': 'true', hidden: true }, h('div', { class: 'turn' }, h('div', { class: 'body' }))), petBody = petBox.querySelector('.body'), petTurn = petBox.firstChild; tbBox.after(decoBox); decoBox.append(petBox);
let stkSig = '', petSig = '', petAt = null, petWalk = null, petT = 0, petW = 0, stkOn = false, stkNow = -1;
function decoDraw(b) {
  decoBox.hidden = !b.st.length && b.pet === 'none' && !stkOn; decoBox.classList.toggle('edit', stkOn);
  const sig = JSON.stringify([b.st, stkOn, stkNow, tbBad.size]); if (sig !== stkSig) { stkSig = sig; const keep = document.activeElement?.closest?.('#topdeco .stk')?.dataset.i; decoBox.querySelectorAll('.stk').forEach(e => e.remove()); b.st.forEach((x, i) => { if (!(x.k === 'p' && tbBad.has(x.v))) decoBox.insertBefore(stkEl(x, i), petBox); }); if (keep != null) decoBox.querySelector(`.stk[data-i="${keep}"]`)?.focus({ preventScroll: true }); }
  petDraw(b); widRun();
}
function decoPlace(b) { tbPut(decoBox, 'height', $('bar').getBoundingClientRect().bottom + 'px'); if (b.pet !== 'none') petSize(b); movRun(); }

// ---------- наклейки ----------
const stkStyle = (e, x) => Object.assign(e.style, { left: x.x + '%', top: x.y + '%', width: x.s + 'px', height: x.s + 'px', fontSize: x.s * .82 + 'px', transform: `translate(-50%,-50%) rotate(${x.r}deg)` });
function stkEl(x, i) {
  const e = x.k === 'e' ? h('span', { class: 'stk', 'data-i': i }, x.v) : h('span', { class: 'stk', 'data-i': i }, h('img', { src: tbUrl(x.v), alt: '', draggable: false })); stkStyle(e, x); if (!stkOn) return e;
  e.tabIndex = 0; e.setAttribute('role', 'button'); e.setAttribute('aria-label', 'Наклейка'); e.classList.toggle('on', stkNow === i);
  e.onpointerdown = p => {
    if (p.button) return; p.preventDefault(); e.focus({ preventScroll: true }); e.setPointerCapture(p.pointerId); const y = { ...x }, r = decoBox.getBoundingClientRect(), dx = p.clientX - r.width * x.x / 100, dy = p.clientY - r.height * x.y / 100; let moved = false;
    e.onpointermove = m => { moved = true; y.x = Math.max(0, Math.min(100, (m.clientX - dx) / r.width * 100)); y.y = Math.max(-30, Math.min(130, (m.clientY - dy) / r.height * 100)); stkStyle(e, y); };
    e.onpointerup = e.onpointercancel = () => { e.onpointermove = e.onpointerup = e.onpointercancel = null; stkNow = i; if (moved) stkPut(i, { x: +y.x.toFixed(2), y: +y.y.toFixed(1) }); else { stkSig = ''; decoDraw(tb()); } redrawTab('top'); };
  };
  e.onkeydown = k => { const d = { ArrowLeft: [-.3, 0], ArrowRight: [.3, 0], ArrowUp: [0, -4], ArrowDown: [0, 4] }[k.key], now = tb().st[i]; if (!now) return; if (d) { k.preventDefault(); stkNow = i; stkPut(i, { x: Math.max(0, Math.min(100, now.x + d[0])), y: Math.max(-30, Math.min(130, now.y + d[1])) }); } else if (k.key === 'Delete') { k.preventDefault(); stkDrop(i); } else if (k.key === 'Enter') { stkNow = i; stkSig = ''; decoDraw(tb()); redrawTab('top'); } };
  e.addEventListener('wheel', w => { w.preventDefault(); const now = tb().st[i]; if (!now) return; stkNow = i; stkPut(i, w.shiftKey ? { r: (now.r + (w.deltaY < 0 ? 5 : -5) + 540) % 360 - 180 } : { s: Math.max(12, Math.min(140, Math.round(now.s * (w.deltaY < 0 ? 1.08 : 1 / 1.08)))) }); stkSay(); }, { passive: false }); return e;
}
const stkPut = (i, o) => tbSet({ st: tb().st.map((x, n) => n === i ? { ...x, ...o } : x) }), stkSay = later(() => redrawTab('top'), 200);
function stkAdd(k, v) { const st = tb().st; if (st.length >= 16) { toast('Шестнадцати наклеек хватит. Убери лишнюю'); return; } stkOn = true; stkNow = st.length; tbSet({ st: [...st, { k, v, x: +(18 + st.length * 37 % 64).toFixed(1), y: 50, s: k === 'e' ? 34 : 44, r: st.length % 2 ? 10 : -10 }] }, false); }
function stkDrop(i) { stkNow = -1; tbSet({ st: tb().st.filter((x, n) => n !== i) }, false); }
function stkMode(on) { if (stkOn === on) return; stkOn = on; stkNow = -1; decoDraw(tb()); redrawTab('top'); }
const stkCheck = () => { if (stkOn && !(cur()?.url === 'tensei:settings' && tab === 'top')) { stkOn = false; stkNow = -1; decoDraw(tb()); } }; // ушли из раздела: наклейки снова пропускают щелчки
{ const was = ON.tabs; ON.tabs = m => { was(m); stkCheck(); if (petSig) petTabs(m.list.length); }; }
{ const was = drawSettings; drawSettings = f => { was(f); stkCheck(); }; } // eslint-disable-line no-func-assign

// ---------- движение ----------
// Узор, частицы и персонаж идут одним общим тактом, 30 раз в секунду. По кадрам экрана (144 и больше) это стоило втрое дороже, а разницы не видно.
let movT = 0, movAt = 0, movSig = '', movAn = [];
function movRun() {
  const sig = tbFlySig + '~' + tbArtSig; if (sig !== movSig) { movSig = sig; movAn = tbBox.getAnimations({ subtree: true }); movAn.forEach(a => a.pause()); }
  if (movT || !movOn()) return; movAt = performance.now(); movT = setTimeout(movTick, 33);
}
const movOn = () => focused && !document.hidden && (petWalk || movAn.length > 0 && !tbBox.classList.contains('stop'));
function movTick() {
  movT = 0; if (!movOn()) return; if (movAn.some(a => a.playState === 'idle')) { movSig = ''; movAn = []; movRun(); return; } const now = performance.now(), dt = Math.min(100, now - movAt); movAt = now; if (!tbBox.classList.contains('stop')) for (const a of movAn) a.currentTime += dt;
  if (petWalk) { petAt += petWalk.v * dt; petWalk.t += dt; const end = petWalk.v > 0 ? petAt >= petWalk.to : petAt <= petWalk.to; petBox.dataset.f = petWalk.t / 210 & 1; petBox.style.transform = `translateX(${petAt.toFixed(1)}px)`; if (end) { petWalk = null; petPose('sit'); petT = setTimeout(petLife, 2500 + Math.random() * 6000); } }
  if (movOn()) movT = setTimeout(movTick, 33);
}
document.addEventListener('visibilitychange', movRun);

// ---------- персонаж ----------
const petOk = b => b.pet !== 'none' && !(b.pet === 'pic' && (!TB_FILE.test(b.petV) || tbBad.has(b.petV)));
function petDraw(b) {
  const ok = petOk(b); petBox.hidden = !ok; if (!ok) { petStop(); petSig = ''; return; } if (b.pet === 'pic') tbProbe(b.petV);
  const hat = yearHas('yearHat'), sig = [b.pet, b.pet in PETS ? '' : b.petV, hat].join('|'); if (sig !== petSig) {
    petSig = sig; petBody.className = 'body ' + (b.pet in PETS ? hat ? 'px hat' : 'px' : b.pet); petBody.style.backgroundImage = b.pet in PETS ? `url("${petSheet(b.pet, hat)}")` : ''; petBody.replaceChildren(...(b.pet === 'pic' ? [h('img', { src: tbUrl(b.petV), alt: '', draggable: false })] : b.pet === 'emoji' ? [tbGlyphs(b.petV)[0] || '🐹', ...(hat ? [yearHatEl()] : [])] : []));
  }
  petSize(b); if (!petWalk && !petT) petLife();
}
function petSize(b) { const hh = Math.round(24 * b.petS / 100); petW = b.pet in PETS ? hh / 12 * 16 : hh; tbPut(petBox, '--ph', hh + 'px'); tbPut(petBox, '--pw', petW + 'px'); const max = innerWidth - petW; if (petAt === null) petAt = max * .25; if (petAt > max) { petStop(); petAt = Math.max(0, max); petLife(); } if (!petWalk) petBox.style.transform = `translateX(${petAt}px)`; }
const petPose = p => { petBox.dataset.p = p; };
function petStop() { clearTimeout(petT); petT = 0; petWalk = null; }
function petLife(first) { // постоял, прошёлся, посидел. Без окна в фокусе спит и ничего не тратит
  petStop(); if (petBox.hidden) return; const b = tb(); if (!focused) { petPose('nap'); return; } if (S.anim === 'off' || !b.petGo) { petPose('sit'); return; }
  const night = new Date().getHours() < 6, dice = Math.random(), wait = (pose, ms) => { petPose(pose); petT = setTimeout(petLife, ms); };
  if (!first && dice < .3) return wait('sit', 5000 + Math.random() * 9000); if (!first && dice < (night ? .7 : .38)) return wait('nap', 12000 + Math.random() * 16000);
  const max = Math.max(0, innerWidth - petW), to = Math.max(0, Math.min(max, petAt + (Math.random() - .5) * Math.min(max, 900))), way = to - petAt; if (Math.abs(way) < 30) return wait('sit', 3000);
  petPose('go'); petTurn.style.transform = way < 0 ? 'scaleX(-1)' : ''; petWalk = { to, v: Math.sign(way) * (S.anim === 'calm' ? 16 : 26) / 1000, t: 0 }; movRun();
}
function petJoy(sign) { // погладили или что-то случилось: подпрыгивает
  if (petBox.hidden || S.anim === 'off' || !focused) return; petStop(); petPose('sit'); petBody.animate([{ transform: 'none' }, { transform: 'translateY(-45%) scale(.96,1.06)' }, { transform: 'scale(1.08,.9)' }, { transform: 'none' }], { duration: 420, easing: 'ease-out', iterations: 2 });
  const s = h('span', { class: 'love' }, sign); petBox.append(s); s.animate([{ opacity: 0, transform: 'translate(-50%,40%) scale(.5)' }, { opacity: 1, transform: 'translate(-50%,-20%) scale(1)', offset: .3 }, { opacity: 0, transform: 'translate(-50%,-90%) scale(1)' }], { duration: 1300, easing: 'ease-out' }).onfinish = () => s.remove(); petT = setTimeout(petLife, 2600);
}
let petN = 0; const petTabs = n => { if (petN && n > petN && Math.random() < .35) petJoy('✨'); petN = n; };
addEventListener('pointerdown', e => { if (e.button || petBox.hidden || stkOn || !hold(e)) return; const r = petBox.getBoundingClientRect(); if (e.clientX >= r.left - 4 && e.clientX <= r.right + 4 && e.clientY >= r.top - 4 && e.clientY <= r.bottom + 4) petJoy('❤️'); });
{ const was = ON.focus; ON.focus = m => { was(m); if (petSig) petLife(); widRun(); movRun(); }; }
{ const was = ON.downloads; ON.downloads = m => { const busy = dls.filter(d => d.state === 'InProgress').map(d => d.id); was(m); if (petSig && dls.some(d => d.state === 'Completed' && busy.includes(d.id))) petJoy('⭐'); }; }

// ---------- виджеты ----------
let widTm = 0, widN = 0; const widEls = () => [...tbOwnEls].filter(([, e]) => e.wid && e.isConnected);
function widFill(e, o) { e.wid = o.v; e.say = o.n; const t = h('b', { class: 'wv' }); e.replaceChildren(...(o.v === 'focus' || o.v === 'load' || o.v === 'tabs' ? [icon(TB_WID[o.v][0])] : []), t); e.dataset.w = o.v; e.dataset.pop = 1; widText(e, new Date()); }
const focusLeft = () => Math.max(0, focus.end ? Math.ceil((focus.end - Date.now()) / 1000) : focus.left ?? S.focusMin * 60);
function widText(e, d) {
  const t = e.querySelector('.wv'), k = e.wid; if (!t) return; if (k === 'clock') put(t, hm(d)); else if (k === 'date') put(t, dayName(d, { weekday: 'short', day: 'numeric', month: 'short' })); else if (k === 'tabs') put(t, String(T.list.length)); else if (k === 'text') put(t, e.say || 'Надпись'); else if (k === 'focus') { const s = focusLeft(); put(t, two(s / 60 | 0) + ':' + two(s % 60)); e.classList.toggle('run', !!focus.end); } else if (!t.textContent) put(t, '…');
}
function widRun() { // раз в секунду, а без внимания к окну раз в минуту; датчик нагрузки реже
  clearTimeout(widTm); widTm = 0; const l = widEls(); if (!l.length || document.hidden) return; const d = new Date(); l.forEach(([, e]) => widText(e, d)); if (focused && l.some(([, e]) => e.wid === 'load') && widN++ % 4 === 0) send('perf');
  if (l.some(([, e]) => !['text', 'tabs', 'rank'].includes(e.wid))) widTm = setTimeout(widRun, focused || focus.end ? 1003 - d.getMilliseconds() : nextTick(d));
}
{ const was = ON.perf; ON.perf = m => { was(m); for (const [, e] of widEls()) if (e.wid === 'load') put(e.querySelector('.wv'), Math.round(m.cpu) + '% · ' + gb(m.mem)); }; }
{ const was = drawTabs; drawTabs = () => { was(); for (const [, e] of widEls()) if (e.wid === 'tabs') widText(e); }; } // eslint-disable-line no-func-assign
function widGo(o) {
  const at = tbOwnEls.get(o.id); if (o.v === 'tabs') return palette_(); if (o.v === 'load') return perf(); if (o.v === 'text') { tbEdit = o.id; return goTo('top'); }
  const kind = o.v === 'focus' ? 'focus' : 'cal', [e, upd] = makeWid(kind, 'inpop c-theme s-plain'), box = openPop('bw' + o.v, under(at, 260), 260, [h('div', { class: 'wpop' }, kind === 'cal' ? h('p', { class: 'sub' }, dayName(new Date(), { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })) : null, e)]); if (!box) return;
  const go = () => { if (!box.isConnected || pop !== box) return; upd(new Date()); widEls().forEach(([, x]) => widText(x, new Date())); setTimeout(go, 500); }; go();
}

// ---------- строки в настройках ----------
function decoRows(b) {
  const x = b.st[stkNow], one = (k, name, min, max, f) => { const out = h('output', {}, f(x[k])); return opt(name, '', h('div', { class: 'rng' }, h('input', { type: 'range', min, max, step: 1, value: x[k], 'aria-label': name, oninput: e => { out.textContent = f(+e.target.value); stkPut(stkNow, { [k]: +e.target.value }); } }), out)); };
  const petCard = (k, n, pic) => h('button', { type: 'button', class: b.pet === k ? 'on' : '', 'aria-pressed': String(b.pet === k), onclick: () => k === 'pic' && !TB_FILE.test(b.petV) ? tbPick('pet') : tbSet({ pet: k, ...(k === 'emoji' && (!b.petV || TB_FILE.test(b.petV)) ? { petV: '🐹' } : {}) }, false) }, h('i', { class: 'pbox' }, pic), h('span', {}, n));
  const draw = k => { const e = h('i', { class: 'px' }); e.style.backgroundImage = `url("${petSheet(k)}")`; return e; };
  return [
    sub('Наклейки', 'note'), h('p', { class: 'sub' }, 'Выбери эмодзи или свою картинку, а потом поставь прямо на панели, где нравится. Щелчки сквозь наклейки проходят.'), h('div', { class: 'tline' }, h('div', { class: 'temo' }, tEmoji.map(q => h('button', { type: 'button', onclick: () => stkAdd('e', q) }, q))), Object.assign(tbEmField('', 1, v => { if (v) stkAdd('e', v); }, 'Свой эмодзи'), { placeholder: 'Свой эмодзи' }), btn('Своя картинка', () => tbPick('st'))),
    b.st.length ? opt(stkOn ? 'Двигай наклейки мышью' : 'Наклеек на панели: ' + b.st.length, stkOn ? 'Колёсико меняет размер, с Shift поворачивает. Клавиша Delete убирает.' : '', h('div', { class: 'btns' }, main(btn(stkOn ? 'Готово' : 'Расставить', () => stkMode(!stkOn))), twice('Убрать все', () => { stkOn = false; stkNow = -1; tbSet({ st: [] }, false); }))) : null,
    stkOn && x ? h('div', { class: 'tcard' }, h('header', {}, h('span', { class: 'tico' }, x.k === 'e' ? x.v : h('img', { src: tbUrl(x.v), alt: '' })), h('b', {}, 'Выбранная наклейка'), h('div', { class: 'btns' }, btn('Поверх других', () => { const n = stkNow; stkNow = b.st.length - 1; tbSet({ st: [...b.st.filter((q, i) => i !== n), x] }, false); }), btn('Убрать', () => stkDrop(stkNow)))), one('s', 'Размер', 12, 140, px), one('r', 'Наклон', -180, 180, v => v + '°')) : null,
    sub('Персонаж', 'spark'), h('p', { class: 'sub' }, 'Гуляет по панели, иногда садится или спит. Нажми на него, и он обрадуется.'), h('div', { class: 'tpets' }, petCard('none', 'Никого', icon('x')), Object.entries(PETS).map(([k, [n]]) => petCard(k, n, draw(k))), petCard('emoji', 'Эмодзи', tbGlyphs(TB_FILE.test(b.petV) ? '' : b.petV)[0] || '🐹'), petCard('pic', 'Своя картинка', TB_FILE.test(b.petV) && !tbBad.has(b.petV) ? h('img', { src: tbUrl(b.petV), alt: '' }) : icon('image'))),
    b.pet === 'emoji' ? h('div', { class: 'tline' }, h('span', {}, 'Кто это будет'), tbEmField(b.petV, 1, v => tbSet({ petV: v || '🐹' }, false), 'Эмодзи персонажа')) : null, b.pet === 'pic' ? opt('Картинка персонажа', 'Можно и гифку. Лучше с прозрачным фоном.', btn('Выбрать другую', () => tbPick('pet'))) : null, b.pet !== 'none' ? tRng('petS', 'Рост', '', 50, 220, 10) : null, b.pet !== 'none' ? tSw('petGo', 'Гуляет по панели', 'Выключи, и он будет сидеть на месте.') : null
  ];
}
