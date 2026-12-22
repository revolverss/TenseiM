// Пустышка вместо рекламных скриптов: сайт думает, что они загрузились, и не ломается.
(() => {
  const no = () => {}, w = window;
  const chain = () => new Proxy(no, { get: (t, k) => k === Symbol.toPrimitive || k === 'then' ? undefined : k === 'length' ? 0 : () => chain(), apply: () => chain() });
  const run = q => { for (const f of q || []) try { typeof f === 'function' && f(); } catch { } };
  if (!w.googletag?.apiReady) {
    const q = w.googletag?.cmd, slot = chain(), pub = new Proxy({}, { get: (t, k) => k === 'getSlots' ? () => [] : k === 'addEventListener' ? () => pub : k === 'then' ? undefined : no });
    w.googletag = { apiReady: true, pubadsReady: true, cmd: { push: f => { run([f]); return 1; } }, pubads: () => pub, companionAds: () => pub, content: () => pub, defineSlot: () => slot, defineOutOfPageSlot: () => slot, sizeMapping: () => ({ addSize() { return this; }, build: () => [] }), enableServices: no, display: no, destroySlots: no, openConsole: no, setAdIframeTitle: no, getVersion: () => '1', enums: { OutOfPageFormat: {} } };
    run(q);
  }
  w.adsbygoogle = Object.assign([], { loaded: true, push: no });
  w.ga = w.ga || Object.assign((...a) => { const f = a[a.length - 1]; if (typeof f === 'function') try { f({ get: no, set: no, send: no }); } catch { } else if (f && typeof f.hitCallback === 'function') f.hitCallback(); }, { create: () => ({ get: no, set: no, send: no }), getAll: () => [], getByName: () => null, remove: no, loaded: true });
})();
