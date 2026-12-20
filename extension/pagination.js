// Runs in Chromium's isolated extension world. Never guess a destination.
(() => {
  'use strict';
  const flow = globalThis.Pageflow = {};
  const owned = flow.owned = new WeakSet();
  const pagerPattern = /(?:^|[^a-z])(?:paginat(?:ion|or|e)|pagenavi|page[-_ ]?(?:nav(?:igation)?|links?|numbers?|list|bar)|pager|paging|pagination|pages|pagenav|wp-pagenavi|nav-links|posts-navigation)(?:[^a-z]|$)/i;
  const blocked = 'form,dialog,[role=dialog],[role=menu],[role=menubar],[role=tablist],[role=tree],aside,[contenteditable]:not([contenteditable=false]),[aria-roledescription=carousel i],[hidden],[inert],[aria-hidden=true],template,noscript';
  const widget = /(?:^|[-_ ])(?:carousel|swiper|slider|slideshow|slick|gallery-controls|datepicker|calendar|wizard|lightbox|breadcrumbs?|checkout|onboarding|stepper|quiz|modal|tabs|menu|cookie-banner|toolbar)(?:$|[-_ ])/i;
  const risky = /(?:^|[\/_.-])(?:sign[-_]?out|sign[-_]?in|log[-_]?(?:in|out|off)|logout|checkout|cart|basket|password|unsubscribe|delete|destroy|purchase|payment|confirm|subscribe|add-to-cart|remove|register|reset|auth|oauth|vote|follow|unfollow|buy|order|settings|edit|compose|admin)(?:$|[\/_.-])/i;
  const change = /^(?:action|do|op|command|cmd|delete|remove|buy|unsubscribe|logout|signout|add[-_]?to[-_]?cart|nonce|_wpnonce|_?csrf(?:token)?|token|_method|redirect|redirect_uri|return_url)$/i;
  const pageKey = /^(?:page|p|pg|pageno|page_?num(?:ber)?|paged|pageindex|page_index|currentpage|page\[number\]|.+_page)$/i;
  const positionKey = /^(?:start|startat|offset|skip|from|b|first|s|startindex)$/i;
  const cursorKey = /^(?:after|cursor|next|pagetoken|page_token|next_cursor|nextpagetoken|page\[after\]|continuation|last_id|older_than|starting_after)$/i;
  const nextText = /^(?:next(?:\s+(?:page|results?|posts?|entries|set|[0-9]+(?:\s+results?)?))?|go to (?:the )?next page|older(?: (?:posts?|entries|results?|articles?|messages?))?|more (?:posts?|results?|entries)|suivant(?:e)?|page suivante|siguiente|página siguiente|siguiente página|weiter|nächste(?: seite)?|avanti|successiv[ao]|pagina successiva|próxim[ao](?: página)?|seguinte|volgende(?: pagina)?|nästa|neste|næste|seuraava|další|następn[ay]|следующ(?:ая|ие)(?: страница)?|далее|вперёд|вперед|sonraki|ileri|επόμενη|հաջորդ(?: էջ)?|التالي|التالية|بعدی|הבא|अगला|ถัดไป|tiếp theo|selanjutnya|berikutnya|下一[页頁]|下[一個个]+頁|次へ|次のページ|次|다음(?: 페이지)?)$/iu;
  const moreText = /^(?:(?:load|show|view) (?:\d+ )?more(?: (?:results?|items?|products?|posts?|articles?|entries|listings?|comments?|reviews?|videos?|photos?|stories))?|more results|mehr (?:laden|anzeigen)|voir plus|afficher plus|charger plus|cargar más|mostrar más|carregar mais|показать ещё|загрузить еще|もっと見る|加载更多|顯示更多|더 보기)$/iu;
  const arrow = /^[›»⟩→⟶➡❯❱➜➝►▶>]+$/u;
  const edgeMarks = /^[\s.«»‹›→➡›❯▶►>←⟶➜➝⟩❱|]+|[\s.«»‹›→➡›❯▶►>←⟶➜➝⟩❱|]+$/gu;
  const trim = flow.trim = s => (s || '').replace(/[\s\u200b\u200c\u200d]+/g, ' ').trim();
  const label = el => [el.getAttribute('aria-label'), el.getAttribute('title'),
    el.textContent, el.querySelector('img[alt]')?.alt, el.querySelector('svg title')?.textContent]
    .map(trim).filter(s => s && s.length <= 70);
  const tags = flow.tags = el => (el.id || '') + ' ' + (el.getAttribute('class') || '') + ' ' + (el.getAttribute('aria-label') || '');
  const seenInside = flow.seenInside = el => {
    for (let p = el; p; p = p.parentElement) if (owned.has(p)) return true;
    return false;
  };
  const safeLocation = flow.safeLocation = value => {
    try {
      const u = new URL(value);
      return /^https?:$/.test(u.protocol) && !u.username && !u.password &&
        !risky.test(decodeURIComponent(u.pathname)) && ![...u.searchParams.keys()].some(key => change.test(key));
    } catch { return false; }
  };
  const visible = flow.visible = el => {
    if (el.matches('link')) return true;
    if (el.closest('[hidden],[inert],[aria-hidden=true]')) return false;
    if (el.ownerDocument !== document) return true;
    const css = getComputedStyle(el);
    return css.visibility === 'visible' && css.opacity !== '0' &&
      (el.getClientRects().length > 0 || (css.display === 'contents' && !!el.firstElementChild?.getClientRects().length));
  };
  const exclude = flow.exclude = el => {
    if (el.closest(blocked) || seenInside(el)) return true;
    for (let p = el; p && p.localName !== 'body'; p = p.parentElement) {
      if (widget.test(tags(p))) return true;
    }
    return false;
  };
  const disabled = el => !!el.closest('[disabled],[aria-disabled=true i],[aria-current=page i],.disabled,.is-disabled,[data-disabled=true]') ||
    /(?:^|[\s_-])disabled(?:$|[\s_-])/i.test(tags(el));
  const pager = flow.pager = el => {
    for (let p = el.parentElement, n = 0; p && n < 6; p = p.parentElement, n++) {
      if (p.matches('body,main,article,html,[role=main]')) break;
      if (pagerPattern.test(tags(p))) return p;
      if (p.matches('nav,[role=navigation]') &&
          p.querySelector('[aria-current=page],.current,.active,[rel~=prev]')) return p;
      if (p.children.length <= 32 && p.querySelector(':scope > [aria-current=page],:scope > .current,:scope > .active,:scope > strong,:scope > b') &&
          p.querySelector('a[href]')) return p;
    }
    return null;
  };
  function numericPage(s) {
    const match = /^(?:page\s*)?(\d{1,7})(?:\s+(?:of|\/)\s+\d+)?$/i.exec(trim(s));
    return match ? Number(match[1]) : null;
  }
  function currentNumber(box) {
    if (!box) return null;
    for (const e of box.querySelectorAll('[aria-current=page],[aria-current=true],.current,.active,.selected,.is-current,strong,b,span:not(a span)')) {
      if (e.closest('a[href]') && !e.closest('[aria-current=page],[aria-current=true],.current,.active,.selected')) continue;
      const num = numericPage(e.textContent);
      if (num !== null) return num;
    }
    const plain = [...box.childNodes].find(n => n.nodeType === 3 && /^\s*\d+\s*$/.test(n.nodeValue));
    return plain ? Number(plain.nodeValue) : null;
  }
  const pathInfo = path => {
    const m = /^(.*?)(?:\/(?:page|pages|pg|p)[=\/_-]?|[\/_-](?:page[-_]?)?)(\d{1,7})(?:\/|\.html?)?$/i.exec(path);
    return m && { prefix: m[1], n: Number(m[2]) };
  };
  function progression(from, to, marker) {
    // Require adjacent numeric pages when a page number is known. Back links never qualify.
    const a = from.pathname.replace(/\/$/, ''), b = to.pathname.replace(/\/$/, '');
    const same = a === b;
    if (same) {
      for (const [name, next] of to.searchParams) {
        const old = from.searchParams.get(name);
        if (old === next) continue;
        if (pageKey.test(name) && /^\d+$/.test(next)) {
          const current = old !== null && /^\d+$/.test(old) ? Number(old) : marker ?? 1;
          return Number(next) === current + 1 ? 3 : -1;
        }
        if (positionKey.test(name) && /^\d+$/.test(next))
          return Number(next) > Number(old || 0) ? 2 : -1;
        if (cursorKey.test(name) && next) return 2;
      }
      return 0;
    }
    const pa = pathInfo(from.pathname), pb = pathInfo(to.pathname);
    if (pb && (pb.prefix === a || pb.prefix === pa?.prefix))
      return pb.n === (pa?.prefix === pb.prefix ? pa.n : marker ?? 1) + 1 ? 3 : -1;
    // Some catalogues serve page one at the site root and link into a subdirectory.
    if (pb && marker !== null && /^.*\/page[-_]?\d+(?:\.html?|\/)?$/i.test(to.pathname))
      return pb.n === marker + 1 ? 3 : -1;
    if (a === '' && /^\/(?:news|index(?:\.html?)?)$/.test(b)) {
      const value = to.searchParams.get('p') || to.searchParams.get('page');
      if (value === '2') return 3;
    }
    return 0;
  }
  flow.canonical = value => {
    const u = new URL(value);
    u.hash = '';
    for (const key of [...u.searchParams.keys()]) {
      if (/^(?:utm_.*|fbclid|gclid)$/i.test(key)) u.searchParams.delete(key);
    }
    u.searchParams.sort();
    return u.href;
  };
  function candidate(el, from, base) {
    if (disabled(el) || el.hasAttribute('download') || el.hasAttribute('onclick') ||
        el.matches('[rel~=prev i],[rel~=previous i],[aria-haspopup],[aria-expanded],[aria-controls][role=tab]')) return null;
    const rel = el.matches('[rel~=next i]');
    const labels = label(el);
    const text = labels.map(s => s.replace(edgeMarks, '').trim());
    const num = numericPage(el.textContent);
    const next = text.some(s => nextText.test(s));
    const extra = text.some(s => moreText.test(s));
    const glyph = labels.some(s => arrow.test(s));
    const more = text.some(s => /^more$/i.test(s));
    const marked = /(?:^|[\s_-])(?:next|nextlink|nextpage|older)(?:$|[\s_-])/i.test(tags(el));
    if (!rel && !next && !extra && !glyph && !more && !marked && num === null) return null;
    if (exclude(el) || !visible(el)) return null;
    const box = pager(el);
    if (el.closest('header,footer,[role=banner],[role=contentinfo]') && !box) return null;
    if (el.matches('button')) {
      if (!extra || el.form || el.hasAttribute('form') || el.hasAttribute('formaction') ||
          el.hasAttribute('popovertarget') || el.hasAttribute('aria-controls') ||
          el.matches('[type=submit],[type=reset],[aria-pressed],[aria-busy=true]') ||
          el.closest('article,li,tr') && !box) return null;
      return {type: 'button', el, box, score: 20};
    }
    const raw = el.getAttribute('href')?.trim();
    if (!raw || raw.startsWith('#') || /^(?:javascript|data|file|blob|mailto|tel):/i.test(raw)) return null;
    let url;
    try { url = new URL(raw, base); } catch { return null; }
    if (url.origin !== from.origin || !safeLocation(url.href)) return null;
    url.hash = '';
    if (flow.canonical(url) === flow.canonical(from)) return null;
    if (/\.(?:pdf|zip|exe|jpe?g|png|webp|gif|svg|mp[34]|docx?|csv|xlsx?|xml|json)$/i.test(url.pathname)) return null;
    const marker = currentNumber(box);
    const step = progression(from, url, marker);
    if (step < 0) return null;
    if (num !== null && !(box && (marker !== null ? num === marker + 1 : step === 3 && num > 1))) return null;
    if (!step && !(box && num !== null && marker !== null && url.pathname === from.pathname)) return null;
    if (num === null && !rel && !next && !extra && !(step && (more || (box && (glyph || marked))))) return null;
    if (labels.some(s => /\b(?:article|product|story|chapter|slide|image|photo|video|month|week|day|lesson|episode|step|item|track|song|event|project|section)\b/i.test(s))) return null;
    if (el.closest('article,li,tr') && !box && !rel && !more) return null;
    return {type: 'link', el, box, url: url.href,
      score: (rel ? 70 : next || extra ? 50 : 30) + (box ? 15 : 0) + 5 * step + (el.localName === 'a' ? 2 : 0)};
  }

  flow.findNext = (root, pageURL, base) => {
    if (!safeLocation(pageURL)) return null;
    const from = new URL(pageURL);
    const options = root.querySelectorAll('link[rel~=next i][href],a[href],button');
    const choices = [];
    // Bound work on very long feeds, keeping head metadata and the bottom pager.
    for (let i = 0; i < options.length; ++i) {
      if (i === 80 && options.length > 2080) i = options.length - 2000;
      const el = options[i];
      if (el.childElementCount > 24 || (el.childElementCount > 0 && el.textContent.length > 180 && !el.matches('[rel~=next i]'))) continue;
      const item = candidate(el, from, base);
      if (item) choices.push(item);
    }
    choices.sort((a,b) => b.score - a.score);
    if (!choices.length) return null;
    const first = choices[0];
    // A disabled forward control is stronger evidence than stale head metadata.
    if (first.el.localName === 'link') {
      for (const el of root.querySelectorAll('[disabled],[aria-disabled=true i],.disabled,.is-disabled')) {
        if (!pager(el) || !visible(el)) continue;
        if (label(el).some(s => nextText.test(s.replace(edgeMarks,'').trim()) || arrow.test(s))) return null;
      }
    }
    if (choices.some(c => c !== first && c.type === first.type &&
        (first.type === 'button' || (c.url !== first.url && c.score >= first.score - 10)))) return null;
    return first;
  };
})();
