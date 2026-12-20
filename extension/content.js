(() => {
  'use strict';
  if (!(document instanceof HTMLDocument) || !document.documentElement) return;

  const flow = globalThis.Pageflow;
  const siteKey = 'site:' + location.hostname;
  const buttonKey = 'buttons:' + location.hostname;
  let enabled = true, siteEnabled = true, allowButtons = false, paused = false, ready = false;
  let route = location.href, state = 'idle', pages = 0, nativePages = 0;
  let plan = null, original = null, next = null, pending = null;
  let added = [], count = 0, known = new Set(), visited = new Set();
  let timer = 0, viewport = null, previousY = 0, lastLoad = 0, scheduled = 0, deferred = 0;
  const active = () => ready && enabled && siteEnabled && !paused;
  const time = () => performance.now();

  function stateForPopup() {
    return {hostname: location.hostname, enabled, siteEnabled, allowButtons, paused, pages, nativePages,
      state: !enabled || !siteEnabled ? 'off' : paused ? 'restored' : state,
      buttons: original?.type === 'button', added: count, busy: !!pending,
      canLoad: !!(active() && next && !pending && (next.type === 'link' || allowButtons) &&
        (state === 'ready' || state === 'error'))};
  }

  function detach() {
    viewport?.removeEventListener('scroll', onScroll);
    viewport?.removeEventListener('wheel', shortWheel);
    document.removeEventListener('keydown', shortKey);
    cancelAnimationFrame(scheduled);
    clearTimeout(deferred);
    deferred = 0;
    scheduled = 0;
    viewport = null;
  }

  function abort() {
    clearTimeout(timer);
    timer = 0;
    pending?.abort();
    pending = null;
    detach();
  }

  function reset() {
    abort();
    for (const el of added) if (el.parentElement === plan?.parent && flow.owned.has(el)) el.remove();
    plan = original = next = null;
    pages = nativePages = lastLoad = count = 0;
    added = [];
    known = new Set();
    visited = new Set();
    state = 'idle';
  }

  function initialStillHere() {
    if (!plan || !original || route !== location.href || !plan.parent.isConnected ||
        !original.el.isConnected || !flow.visible(original.el) ||
        original.el.closest('[disabled],[aria-disabled=true i],.disabled,.is-disabled,[hidden],[inert]') ||
        original.el.getAttribute('href') !== original.href ||
        plan.last.parentElement !== plan.parent || plan.nodes[0].parentElement !== plan.parent) return false;
    return flow.key(plan.nodes[0], document.baseURI) === plan.headKey &&
      flow.key(plan.nodes.at(-1), document.baseURI) === plan.tailKey;
  }

  // Only attach scroll listeners after finding a concrete destination and its list.
  function attach() {
    detach();
    if (!active() || !next || state !== 'ready') return;
    viewport = window;
    for (let p = plan.parent; p && p !== document.body && p !== document.documentElement; p = p.parentElement) {
      if (/^(?:auto|scroll|overlay)$/.test(getComputedStyle(p).overflowY) && p.scrollHeight > p.clientHeight) {
        viewport = p;
        break;
      }
    }
    previousY = y();
    viewport.addEventListener('scroll', onScroll, {passive: true});
    viewport.addEventListener('wheel', shortWheel, {passive: true});
    document.addEventListener('keydown', shortKey, {passive: true});
  }

  function detect() {
    if (!active() || pending || document.visibilityState === 'hidden' || !document.body ||
        document.designMode === 'on' || document.body.isContentEditable) return;
    if (route !== location.href) return routeChanged();
    if (plan && initialStillHere()) {
      if (original.type === 'button' && ['permission','ready'].includes(state))
        state = allowButtons ? 'ready' : 'permission';
      attach();
      return;
    }
    if (plan) reset();
    const found = flow.findNext(document, route, document.baseURI);
    if (!found) { state = 'idle'; return; }
    const region = flow.findList(document, found);
    if (!region) { state = 'uncertain'; return; }
    plan = region;
    original = {...found, href: found.el.getAttribute('href')};
    next = found;
    plan.headKey = flow.key(plan.nodes[0], document.baseURI);
    plan.tailKey = flow.key(plan.nodes.at(-1), document.baseURI);
    known = new Set(plan.nodes.map(el => flow.key(el, document.baseURI)));
    visited.add(flow.canonical(route));
    state = found.type === 'button' && !allowButtons ? 'permission' : 'ready';
    attach();
  }

  function later(delay = 450) {
    if (!active() || timer || pending || document.hidden) return;
    timer = setTimeout(() => {
      timer = 0;
      if (!chrome.runtime?.id) { observer.disconnect(); abort(); return; }
      detect();
    }, delay);
  }

  function routeChanged() {
    if (route === location.href) return;
    const previous = route.split('#')[0];
    route = location.href;
    if (previous === route.split('#')[0] && !/^#(?:\/|!)/.test(location.hash)) return;
    paused = false;
    reset();
    later(200);
  }

  function y() { return viewport === window ? scrollY : viewport?.scrollTop || 0; }
  function isShort() {
    return viewport === window && document.scrollingElement?.scrollHeight <= innerHeight + 2;
  }
  function shortWheel(e) {
    if (e.isTrusted && !e.ctrlKey && e.deltaY > 0 && isShort()) nearEnd();
  }
  function shortKey(e) {
    if (e.isTrusted && ['PageDown','End',' ','ArrowDown'].includes(e.key) && !e.defaultPrevented &&
        !e.ctrlKey && !e.altKey && !e.metaKey && !e.shiftKey && isShort() &&
        (e.target === document.body || e.target === document.documentElement)) nearEnd();
  }
  function onScroll() {
    const position = y();
    if (position > previousY && !scheduled) scheduled = requestAnimationFrame(nearEnd);
    previousY = position;
  }
  function nearEnd() {
    scheduled = 0;
    if (!viewport || !active() || !next || pending || document.hidden) return;
    const pause = 450 - (time() - lastLoad);
    if (lastLoad && pause > 0) {
      if (!deferred) deferred = setTimeout(() => { deferred = 0; nearEnd(); }, Math.ceil(pause));
      return;
    }
    const edge = viewport === window ? innerHeight : Math.min(innerHeight, viewport.getBoundingClientRect().bottom);
    const rect = plan.edge.getBoundingClientRect();
    if (rect.bottom <= edge + Math.min(650, innerHeight * 0.8) && rect.bottom > -innerHeight &&
        rect.right > 0 && rect.left < innerWidth) void load();
  }

  function pressMore(button, signal) {
    // A site-specific opt-in is mandatory. Observe the native list and never
    // duplicate a click when a site ignores it or responds with an error.
    return new Promise((resolve, reject) => {
      const parent = plan.parent;
      const size = parent.childElementCount;
      const watch = new MutationObserver(() => {
        if (parent.childElementCount > size) finish(true);
      });
      const timeout = setTimeout(() => finish(false), 10000);
      function finish(success) {
        watch.disconnect();
        clearTimeout(timeout);
        success ? resolve() : reject(new Error('No new items'));
      }
      watch.observe(parent, {childList: true});
      signal.addEventListener('abort', () => finish(false), {once: true});
      if (!allowButtons || button.form || !button.isConnected || button.disabled ||
          flow.findNext(document, route, document.baseURI)?.el !== button) return finish(false);
      button.click();
    });
  }

  async function load() {
    if (!active() || !next || pending || document.hidden || !['ready','error'].includes(state)) return;
    if (!initialStillHere()) { reset(); later(200); return; }
    if (next.type === 'button' && !allowButtons) return;
    const fresh = flow.findNext(document, route, document.baseURI);
    if (fresh?.el !== original.el || fresh?.url !== original.url) { reset(); later(); return; }
    const request = new AbortController();
    pending = request;
    state = 'loading';
    detach();
    const timeout = setTimeout(() => request.abort(), 15000);
    try {
      if (next.type === 'button') {
        await pressMore(next.el, request.signal);
        if (pending !== request || !active() || request.signal.aborted) return;
        pages++;
        nativePages++;
        plan = original = next = null;
        state = 'end';
        lastLoad = time();
        return;
      }
      const target = next.url;
      const key = flow.canonical(target);
      if (visited.has(key)) { next = null; state = 'end'; return; }
      const result = await flow.read(target, plan, known, request.signal);
      if (pending !== request || !active() || request.signal.aborted) return;
      if (!initialStillHere()) { reset(); return; }
      if (document.hidden) { state = 'ready'; return; }
      visited.add(key);
      if (!result) { state = 'stopped'; next = null; return; }
      const batch = document.createDocumentFragment();
      const groups = result.items.map(group => group.map(el => document.importNode(el, true)));
      const items = groups.flat();
      for (const el of items) { flow.owned.add(el); batch.append(el); }
      // This is the only insertion. All original nodes, attributes and handlers stay intact.
      plan.last.after(batch);
      plan.last = items.at(-1);
      plan.edge = groups.at(-1)[0];
      count += groups.length;
      added.push(...items);
      for (const id of result.keys) known.add(id);
      pages++;
      lastLoad = time();
      next = result.next && !visited.has(flow.canonical(result.next.url)) ? result.next : null;
      state = next ? 'ready' : 'end';
    } catch {
      if (pending === request) {
        state = next?.type === 'button' ? 'stopped' : 'error';
        if (state === 'stopped') next = null;
      }
    } finally {
      clearTimeout(timeout);
      if (pending === request) {
        pending = null;
        if (!plan) later(450);
        else if (state === 'ready' && !document.hidden) attach();
      }
    }
  }

  const observer = new MutationObserver(changes => {
    if (!active() || timer || pending || document.hidden) return;
    if (route !== location.href) return routeChanged();
    if (plan) {
      if (!plan.parent.isConnected || !original.el.isConnected || !plan.last.isConnected ||
          changes.some(c => c.target === original.el || (c.target === plan.parent &&
              (!c.addedNodes.length || ![...c.addedNodes].every(el => flow.owned.has(el)))) ||
            c.target === plan.nodes[0] || c.target === plan.nodes.at(-1))) later(300);
      return;
    }
    // Ignore unrelated timers, clocks, animation and most lazy media updates.
    for (const c of changes) {
      if (c.type === 'attributes' && c.target.matches('a,link,button,nav,[role=navigation]')) { later(); return; }
      for (const el of c.addedNodes) {
        if ((el.nodeType === 1 && (el.matches('a,button,link,article,li,tr,main,nav') ||
            el.querySelector('a[href],button,link[rel~=next i],article,li,tr'))) ||
            (el.nodeType === 3 && c.target.matches('a,button'))) { later(); return; }
      }
    }
  });

  function sync() {
    observer.disconnect();
    if (!active()) {
      abort();
      if (state === 'loading') state = 'ready';
      return;
    }
    observer.observe(document.documentElement, {childList: true, subtree: true, attributes: true,
      attributeFilter: ['href','rel','disabled','aria-disabled','aria-label','hidden']});
    detect();
  }
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'local') return;
    if (changes.enabled) enabled = changes.enabled.newValue !== false;
    if (changes[siteKey]) siteEnabled = changes[siteKey].newValue !== false;
    if (changes[buttonKey]) allowButtons = changes[buttonKey].newValue === true;
    if (changes.enabled || changes[siteKey] || changes[buttonKey]) sync();
  });
  chrome.runtime.onMessage.addListener((msg, sender, reply) => {
    if (sender.id !== chrome.runtime.id || msg?.pageflow !== 1) return;
    if (msg.action === 'load') void load();
    if (msg.action === 'restore' && added.length) { paused = true; reset(); sync(); }
    if (msg.action === 'resume') { paused = false; sync(); }
    if (msg.action === 'rescan' && !pending && !added.length) { reset(); paused = false; sync(); }
    reply(stateForPopup());
  });
  window.navigation?.addEventListener('currententrychange', routeChanged);
  window.addEventListener('popstate', routeChanged);
  window.addEventListener('hashchange', routeChanged);
  window.addEventListener('pagehide', () => {
    observer.disconnect();
    abort();
    if (state === 'loading') state = 'ready';
  });
  window.addEventListener('pageshow', e => { if (e.persisted) sync(); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden && active()) later(120); });
  chrome.storage.local.get(['enabled',siteKey,buttonKey]).then(values => {
    enabled = values.enabled !== false;
    siteEnabled = values[siteKey] !== false;
    allowButtons = values[buttonKey] === true;
    ready = true;
    sync();
  }).catch(() => { /* A revoked extension must stay inactive. */ });
})();
