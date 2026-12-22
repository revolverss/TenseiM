// Twitch вшивает рекламу прямо в поток. Плеер читает список кусочков видео в отдельном потоке, там и вырезаем рекламные.
(() => {
  const inner = () => {
    const real = self.fetch;
    const clean = text => {
      if (!text.includes('stitched')) return text;
      const out = []; let drop = false;
      for (const l of text.split('\n')) {
        if (l.startsWith('#EXT-X-DATERANGE') && l.includes('stitched')) continue;
        if (l.startsWith('#EXTINF')) drop = !/,live\s*$/.test(l);
        else if (l.startsWith('#EXT-X-TWITCH-PREFETCH')) { if (drop) continue; }
        else if (l && !l.startsWith('#')) { if (drop) { drop = false; out.pop(); continue; } }
        out.push(l);
      }
      return out.join('\n');
    };
    self.fetch = async function (u, o) {
      const url = typeof u === 'string' ? u : u?.url || '', r = await real.apply(this, arguments);
      if (!r.ok || !/\.m3u8(\?|$)/.test(url)) return r;
      const text = await r.clone().text(), next = clean(text);
      return next === text ? r : new Response(next, { status: r.status, statusText: r.statusText, headers: r.headers });
    };
  };
  const W = window.Worker;
  window.Worker = new Proxy(W, {
    construct(T, [url, opt]) {
      try {
        const s = String(url);
        if (s.startsWith('blob:')) {
          const x = new XMLHttpRequest(); x.open('GET', s, false); x.send();
          if (/amazon-ivs|wasmworker|\.m3u8|ivs-/i.test(x.responseText)) return new T(URL.createObjectURL(new Blob([`(${inner})();\n`, x.responseText], { type: 'text/javascript' })), opt);
        }
      } catch { }
      return new T(url, opt);
    }
  });
})();
