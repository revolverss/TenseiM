// Рунет: названия блоков там меняются каждый день, поэтому ищем саму подпись «Реклама» внутри карточки выдачи или ленты.
(() => {
  const CARD = 'li.serp-item, .serp-item, ._ads_block_data_w, .feed_row, [data-testid="post"], article, [data-testid="floor-feed"] > *, .feed-w, .js-feed-item';
  const LABEL = /^(реклама|рекламная запись|промо|sponsored|ad)(\s*[·•]|\s*$|\s*\d+\+)/i, done = new WeakSet(); let wait = 0;
  const scan = () => {
    wait = 0;
    for (const c of document.querySelectorAll(CARD)) {
      if (done.has(c)) continue;
      const w = document.createTreeWalker(c, NodeFilter.SHOW_TEXT); let n, i = 0, ad = false;
      while ((n = w.nextNode()) && i++ < 60) { const t = n.data.trim(); if (t && t.length < 40 && LABEL.test(t)) { ad = true; break; } }
      if (ad) { c.style.setProperty('display', 'none', 'important'); done.add(c); } else if (i > 8) done.add(c);
    }
  };
  const kick = () => { if (!wait) wait = setTimeout(() => (window.requestIdleCallback || setTimeout)(scan), 250); };
  new MutationObserver(kick).observe(document.documentElement, { childList: true, subtree: true }); scan();
})();
