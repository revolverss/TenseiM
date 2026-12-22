// YouTube: убираем описание рекламы из ответа сервера, до того как плеер его прочитает.
(() => {
  const KEYS = ['adPlacements', 'playerAds', 'adSlots', 'adBreakHeartbeatParams'];
  const cut = o => { if (o && typeof o === 'object') { for (const k of KEYS) if (k in o) delete o[k]; if (o.playerResponse && typeof o.playerResponse === 'object') cut(o.playerResponse); } return o; };
  const hit = o => o && typeof o === 'object' && ('adPlacements' in o || 'playerAds' in o || 'adSlots' in o || 'playerResponse' in o);
  const clean = o => { if (hit(o)) cut(o); else if (Array.isArray(o) && o.length < 12) for (const x of o) if (hit(x)) cut(x); return o; };
  const parse = JSON.parse;
  JSON.parse = new Proxy(parse, { apply: (f, t, a) => clean(Reflect.apply(f, t, a)) });
  // Просим сервер сразу отдать ролик без рекламы: иначе он держит паузу длиной в рекламу, которую мы вырезали.
  const str = JSON.stringify;
  JSON.stringify = new Proxy(str, { apply: (f, t, a) => { const c = a[0]?.playbackContext?.contentPlaybackContext; if (c && a[0].videoId) c.isInlinePlaybackNoAd = true; return Reflect.apply(f, t, a); } });
  const json = Response.prototype.json;
  Response.prototype.json = new Proxy(json, { apply: (f, t, a) => Reflect.apply(f, t, a).then(clean) });
  let first, again = false; try { Object.defineProperty(window, 'ytInitialPlayerResponse', { configurable: true, get: () => first, set: v => { again = !!v && KEYS.some(k => k in v) && location.pathname === '/watch'; first = clean(v); } }); } catch { }

  // Запасной путь: если ролик всё же начался, проматываем его и жмём «Пропустить».
  let muted = false;
  const skip = p => {
    const v = p.querySelector('video'), ad = p.classList.contains('ad-showing') || p.classList.contains('ad-interrupting');
    if (!ad) { if (muted && v) { v.muted = false; muted = false; } return; }
    if (v && !v.muted) { v.muted = true; muted = true; }
    p.querySelector('.ytp-ad-skip-button, .ytp-ad-skip-button-modern, .ytp-skip-ad-button')?.click();
    if (v && isFinite(v.duration) && v.duration > 0 && v.currentTime < v.duration - .2) v.currentTime = v.duration - .1;
  };
  let seen = null;
  // Первый ролик на странице пришёл вместе с рекламой: просим плеер запросить его ещё раз, уже без неё.
  const retry = p => {
    if (!again || new URLSearchParams(location.search).has('list')) return;
    if (document.hidden) return document.addEventListener('visibilitychange', () => retry(p), { once: true }); // в фоне видео само не включаем
    again = false; let n = 0;
    const k = setInterval(() => {
      const q = new URLSearchParams(location.search), id = q.get('v');
      if (++n > 60 || location.pathname !== '/watch' || p.querySelector('video')?.currentTime > .1 && !p.classList.contains('ad-showing')) return clearInterval(k);
      if (!id || typeof p.loadVideoById !== 'function' || p.getVideoData?.().video_id !== id) return;
      clearInterval(k); const at = /^(?:(\d+)h)?(?:(\d+)m)?(\d+)?s?$/.exec(q.get('t') || '');
      p.loadVideoById(id, at ? (at[1] | 0) * 3600 + (at[2] | 0) * 60 + (at[3] | 0) : 0);
    }, 100);
  };
  const watch = () => {
    const p = document.getElementById('movie_player'); if (!p || p === seen) return; seen = p; retry(p);
    new MutationObserver(() => skip(p)).observe(p, { attributes: true, attributeFilter: ['class'] }); skip(p);
  };
  for (const e of ['yt-navigate-finish', 'DOMContentLoaded', 'loadeddata']) document.addEventListener(e, watch, true);
})();
