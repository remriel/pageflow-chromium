(() => {
  'use strict';
  const flow = globalThis.Pageflow;
  const maxBytes = 5 * 1024 * 1024;
  const keep = new Set(('a abbr address article b bdi bdo blockquote br cite code data dd del div dl dt em figcaption figure h1 h2 h3 h4 h5 h6 hr i img ins kbd li mark ol p picture pre q s samp section small span strong sub sup table tbody td tfoot th thead time tr u ul var wbr').split(' '));
  const omit = new Set(('applet audio base button canvas dialog embed form frame frameset iframe input link math menu meta nav noscript object option portal script select source style svg template textarea video').split(' '));
  const namespace = 'http://www.w3.org/1999/xhtml';
  function webURL(raw, base) {
    if (!raw?.trim()) return null;
    try {
      const url = new URL(raw, base);
      if (/^https?:$/.test(url.protocol) && !url.username && !url.password) return url.href;
    } catch { /* malformed URL */ }
    return null;
  }
  function copyContent(node, parent, base, tree, depth = 0) {
    if (++tree.size > 24000 || depth > 50) throw new Error('Page too complex');
    const doc = parent.ownerDocument;
    if (node.nodeType === Node.TEXT_NODE) {
      parent.append(doc.createTextNode(node.data));
      return;
    }
    if (node.nodeType !== Node.ELEMENT_NODE || node.namespaceURI !== namespace ||
        omit.has(node.localName) || node.matches('[hidden],[inert],[aria-hidden=true], [contenteditable=true]')) return;
    let to = parent;
    if (keep.has(node.localName)) {
      to = doc.createElement(node.localName);
      for (const name of ['class', 'title', 'lang', 'dir', 'aria-label']) {
        if (node.hasAttribute(name)) to.setAttribute(name, node.getAttribute(name));
      }
      if (node.localName === 'a') {
        const href = webURL(node.getAttribute('href'), base);
        if (href) {
          to.setAttribute('href', href);
          to.setAttribute('rel', 'noopener noreferrer');
          if (node.getAttribute('target') === '_blank') to.setAttribute('target', '_blank');
        }
      } else if (node.localName === 'img') {
        const raw = node.getAttribute('data-src') || node.getAttribute('data-original') ||
          node.getAttribute('data-lazy-src') || node.getAttribute('src') ||
          (node.getAttribute('srcset') || '').trim().split(/\s+/)[0];
        const src = webURL(raw, base);
        if (!src) return;
        to.setAttribute('loading', 'lazy');
        to.setAttribute('decoding', 'async');
        to.setAttribute('referrerpolicy', 'no-referrer');
        to.setAttribute('alt', node.getAttribute('alt') || '');
        for (const size of ['width', 'height']) {
          const n = Number(node.getAttribute(size));
          if (Number.isInteger(n) && n > 0 && n <= 10000) to.setAttribute(size, String(n));
        }
        to.setAttribute('src', src);
      } else if (node.localName === 'time' && node.hasAttribute('datetime')) {
        to.setAttribute('datetime', node.getAttribute('datetime'));
      } else if (node.matches('td,th')) {
        for (const attr of ['colspan','rowspan']) {
          const n = Number(node.getAttribute(attr));
          if (Number.isInteger(n) && n >= 1 && n <= 120) to.setAttribute(attr, String(n));
        }
      }
      parent.append(to);
    }
    for (const child of node.childNodes) copyContent(child, to, base, tree, depth + 1);
  }
  async function readHTML(response) {
    const type = response.headers.get('content-type') || '';
    if (!response.ok || !/^text\/html(?:\s*;|$)/i.test(type) || !response.body ||
        /attachment/i.test(response.headers.get('content-disposition') || '')) {
      await response.body?.cancel();
      throw new Error('Unsupported response');
    }
    if (Number(response.headers.get('content-length')) > maxBytes) {
      await response.body.cancel();
      throw new Error('Page too large');
    }
    const charset = /charset\s*=\s*["']?([^;\s"']+)/i.exec(type)?.[1];
    const decode = new TextDecoder(charset || 'utf-8');
    const reader = response.body.getReader();
    let count = 0, html = '';
    while (true) {
      const {value, done} = await reader.read();
      if (done) return html + decode.decode();
      count += value.byteLength;
      if (count > maxBytes) {
        await reader.cancel();
        throw new Error('Page too large');
      }
      html += decode.decode(value, {stream: true});
    }
  }
  flow.read = async (target, plan, known, signal) => {
    const destination = new URL(target);
    if (destination.origin !== location.origin || !flow.safeLocation(target)) throw new Error('Unsafe URL');
    const response = await fetch(destination.href, {
      mode: 'same-origin', credentials: 'same-origin', redirect: 'error', signal,
      headers: {Accept: 'text/html'}, referrerPolicy: 'same-origin'
    });
    const html = await readHTML(response);
    signal.throwIfAborted();
    // A document with no browsing context keeps resources and custom elements inactive.
    // Never insert the parsed markup. Rebuild individual allowlisted elements below.
    const doc = document.implementation.createHTMLDocument('');
    const inert = doc.createElement('template');
    inert.innerHTML = html;
    doc.body.append(inert.content);
    if (doc.querySelector('meta[http-equiv=refresh i]') ||
        (doc.querySelector('input[type=password]') && !document.querySelector('input[type=password]')))
      return null;
    const base = webURL(doc.querySelector('base[href]')?.getAttribute('href'), target) || target;
    if (new URL(base).origin !== location.origin) return null;
    const nodes = flow.matchList(doc, plan);
    if (!nodes.length) return null;
    const items = [];
    const keys = new Set();
    const tree = {size: 0};
    for (const node of nodes) {
      const key = flow.key(node, base);
      if (!key || known.has(key) || keys.has(key)) continue;
      const fresh = doc.createDocumentFragment();
      copyContent(node, fresh, base, tree);
      const copy = fresh.firstElementChild;
      if (!copy || copy.localName !== plan.tag || (!flow.trim(copy.textContent) && !copy.querySelector('img[src]')) ||
          (plan.linked && !flow.anchorFor(copy))) continue;
      keys.add(key);
      const rows = [copy];
      for (const part of flow.parts(node).slice(1)) {
        const detail = doc.createDocumentFragment();
        copyContent(part, detail, base, tree);
        if (detail.firstElementChild?.localName === 'tr') rows.push(detail.firstElementChild);
      }
      items.push(rows);
    }
    if (!items.length) return null;
    const next = flow.findNext(doc, target, base);
    return {items, keys, next: next?.type === 'link' ? {type: 'link', url: next.url} : null};
  };
})();
