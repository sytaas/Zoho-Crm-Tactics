(function() {
  // Already injected guard — prevents double-run if background.js also injects
  if (window.__busyKillerActive) return;
  window.__busyKillerActive = true;

  const BUSY_PHRASES = [
    'dialed number is busy',
    'number is busy',
    'called number is busy'
  ];

  const CLOSE_LABELS = new Set(['done', 'ok', 'okay', 'close']);

  // Safety cap: if a scan takes longer than this, bail out instead of
  // freezing the page. Zoho's DOM can be huge; we never want to block
  // the main thread for a long time.
  const MAX_SCAN_MS = 30;
  const MAX_NODES_PER_SCAN = 4000;

  function findAndClickDone() {
    const start = performance.now();
    let nodesVisited = 0;

    const walker = document.createTreeWalker(
      document.body,
      NodeFilter.SHOW_TEXT,
      null
    );

    let node;
    while ((node = walker.nextNode())) {
      nodesVisited++;

      // Bail out if we're taking too long or scanning too much —
      // protects the page from ever feeling slow, even on a huge DOM.
      if (nodesVisited % 200 === 0 && performance.now() - start > MAX_SCAN_MS) {
        return false;
      }
      if (nodesVisited > MAX_NODES_PER_SCAN) {
        return false;
      }

      const text = node.textContent.trim().toLowerCase();
      if (!text || !BUSY_PHRASES.some(p => text.includes(p))) continue;

      // Found the busy text — now walk up to find a close button
      let el = node.parentElement;
      for (let i = 0; i < 20; i++) {
        if (!el) break;
        const buttons = el.querySelectorAll(
          'button, [role="button"], input[type="button"], a'
        );
        for (const btn of buttons) {
          const label = (btn.innerText || btn.value || '').trim().toLowerCase();
          if (CLOSE_LABELS.has(label)) {
            btn.click();
            return true;
          }
        }
        el = el.parentElement;
      }
    }
    return false;
  }

  // Run the scan when the browser is idle, not in the middle of other work.
  // Falls back to setTimeout on browsers without requestIdleCallback.
  function scheduleScan() {
    if ('requestIdleCallback' in window) {
      requestIdleCallback(findAndClickDone, { timeout: 500 });
    } else {
      setTimeout(findAndClickDone, 150);
    }
  }

  // Debounce: don't run on every tiny DOM mutation, wait for things to settle
  let debounceTimer = null;
  function debouncedCheck() {
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(scheduleScan, 150);
  }

  // If mutations are firing rapidly (e.g. a big table re-rendering),
  // pause the observer briefly instead of queuing endless checks.
  let pausedUntil = 0;
  const observer = new MutationObserver(function(mutations) {
    const now = Date.now();
    if (now < pausedUntil) return;

    let addedCount = 0;
    for (const mutation of mutations) {
      addedCount += mutation.addedNodes.length;
    }

    if (addedCount === 0) return;

    // Heavy re-render (lots of nodes at once) — pause briefly, then
    // do a single check once things settle, rather than reacting to
    // every individual mutation in the burst.
    if (addedCount > 100) {
      pausedUntil = now + 500;
    }

    debouncedCheck();
  });

  function startObserver() {
    if (document.body) {
      observer.observe(document.body, {
        childList: true,
        subtree: true
      });
      // One-time check on load — no setInterval needed
      scheduleScan();
    } else {
      setTimeout(startObserver, 100);
    }
  }

  startObserver();

})();
