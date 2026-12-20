(() => {
  'use strict';
  const flow = globalThis.Pageflow;
  const regions = 'main,[role=main],#main,section,ol,ul,tbody,body,div,[role=list],[role=feed]';
  const excluded = 'header,footer,nav,aside,form,dialog,[role=banner],[role=contentinfo],[role=navigation],input,script,style,noscript,template,iframe,[hidden],[aria-hidden=true],[inert]';
  const noise = /(?:^|[\s_-])(?:pagination|paginator|pager|paging|page-numbers?|breadcrumb|sidebar|sidenav|related|recommended|social|sharing|toolbar|filters?|sort|ad|ads|sponsored|advertisement|adslot|menu|header|footer|facets?|tags|controls|actions|sticky-nav)(?:$|[\s_-])/i;
  const listings = /(?:^|[\s_-])(?:search-?results?|results?|posts?|entries|items?|products?|listings?|list|feed|grid|catalog|articles?|threads?|topics?|stories|cards|content-list|collection|archive|news|comments|replies|cards|hits)(?:$|[\s_-])/i;
  const articleTypes = /^(?:article|tr|li)$/;
  const safeItem = 'article,li,tr,div,section,a,figure,blockquote,[role=listitem],[role=article]';
  const anchorFor = flow.anchorFor = el =>
    (el.matches('a[href]') ? el : el.querySelector('h1 a[href],h2 a[href],h3 a[href],h4 a[href],.titleline a[href],[itemprop=url][href],a[rel=bookmark][href]') ||
      el.querySelector('a[href]:not([href^="#"])'));
  // A discussion table can put the title, details and spacing on separate rows.
  flow.parts = el => {
    const rows = [el];
    if (el.localName !== 'tr') return rows;
    const detail = el.nextElementSibling;
    if (detail?.matches('tr') && detail.querySelector(':scope > td.subtext,:scope > td.details') &&
        !detail.querySelector('a[rel~=next i],form,button')) {
      rows.push(detail);
      if (detail.nextElementSibling?.matches('tr.spacer:empty')) rows.push(detail.nextElementSibling);
    }
    return rows;
  };
  const commonClasses = nodes => [...nodes[0].classList].filter(token =>
    token.length < 70 && !/^(?:active|current|odd|even|last|first|selected|is-\w+|js-\w+)$/.test(token) &&
    nodes.every(el => el.classList.contains(token)));
  const content = el => !!(flow.trim(el.textContent) || el.querySelector('img[src],img[data-src]'));
  const identity = el => {
    const path = [];
    for (let p = el; p && p.localName !== 'body'; p = p.parentElement) {
      let index = 1;
      for (let sibling = p.previousElementSibling; sibling; sibling = sibling.previousElementSibling)
        if (sibling.localName === p.localName) index++;
      path.unshift(p.localName + ':nth-of-type(' + index + ')');
    }
    return path.length ? 'body > ' + path.join(' > ') : 'body';
  };
  const validItem = (el, next) => el.matches(safeItem) && !el.matches(excluded) &&
    !flow.owned.has(el) && !noise.test(flow.tags(el)) && !el.contains(next.el) &&
    !(next.box && el.contains(next.box)) && !el.closest('[hidden],[inert],[aria-hidden=true]') &&
    !el.querySelector('nav,form[action*="login"],[role=navigation],[contenteditable=true]') && content(el);

  function distance(parent, next) {
    if (next.el.localName === 'link') return 0;
    let pager = next.box || next.el;
    if (parent.contains(pager)) return 30;
    let node = parent;
    for (let h = 0; h < 4 && node; ++h, node = node.parentElement) {
      if (node.nextElementSibling === pager || node.nextElementSibling?.contains(pager)) return 28 - h * 3;
      if (node.parentElement?.contains(pager) && !node.contains(pager)) {
        return (node.compareDocumentPosition(pager) & Node.DOCUMENT_POSITION_FOLLOWING ? 18 : 5) - h * 3;
      }
    }
    return -4;
  }

  flow.findList = (doc, next) => {
    const candidates = [];
    const parents = doc.querySelectorAll(regions);
    if (parents.length > 16000) return null;
    for (const parent of parents) {
      if (parent.children.length < 2 || parent.children.length > 2500 || parent.closest(excluded) ||
          next.box?.contains(parent) || parent.closest('article,li,[role=listitem]') ||
          (parent.localName !== 'tbody' && parent.closest('td')) ||
          noise.test(flow.tags(parent)) || flow.exclude(parent)) continue;
      const groups = new Map();
      for (const item of parent.children) {
        if (!validItem(item, next)) continue;
        const key = item.localName;
        if (!groups.has(key)) groups.set(key, []);
        groups.get(key).push(item);
      }
      for (const [tag, raw] of groups) {
        if (raw.length < 2 || raw.length > 1000) continue;
        let nodes = raw;
        // Find the repeated card class even if the container also holds a page title or ad.
        const freq = new Map();
        for (const el of raw) for (const cls of el.classList) {
          if (!/^(?:odd|even|first|last|active|current|selected)$/.test(cls)) freq.set(cls, (freq.get(cls) || 0) + 1);
        }
        const best = [...freq.entries()].sort((a,b) => b[1] - a[1])[0];
        if (best && best[1] >= 2 && best[1] >= raw.length * (tag === 'tr' ? 0.45 : 0.55))
          nodes = raw.filter(el => el.classList.contains(best[0]));
        const common = commonClasses(nodes);
        const sample = nodes.slice(0, 10);
        const linked = sample.filter(el => anchorFor(el)).length >= sample.length * 0.65;
        const named = listings.test(flow.tags(parent)) || common.some(t => listings.test(t)) ||
          parent.matches('[role=feed],[role=list]');
        const semantic = articleTypes.test(tag) || nodes.every(el => el.matches('[role=listitem],[role=article]'));
        if (!semantic && !named && !(linked && common.length)) continue;
        if (!linked && !named && tag !== 'article' && tag !== 'tr' && tag !== 'li') continue;
        if (tag === 'a' && !named && !nodes.some(el => el.querySelector('img,h2,h3'))) continue;
        if (sample.some(el => el.querySelectorAll('article,li,[role=listitem]').length > 4) && !semantic) continue;
        if (sample.every(el => /^\d{1,6}$/.test(flow.trim(el.textContent))) && linked) continue;
        if (!flow.visible(nodes[0]) || !flow.visible(nodes.at(-1))) continue;
        const close = distance(parent, next);
        if (next.type === 'button' && close < 14) continue;
        let score = close + (named ? 27 : 0) + (linked ? 12 : 0) + (semantic ? 17 : 0) +
          (parent.closest('main,[role=main],#main') ? 8 : 0) + Math.min(10, nodes.length) +
          (common.length ? 6 : 0) + (tag === 'article' ? 6 : 0);
        if (parent.matches('body') && !semantic) score -= 15;
        if (score < 26) continue;
        candidates.push({parent, nodes, tag, common, linked, score});
      }
    }
    candidates.sort((a,b) => b.score - a.score);
    const plan = candidates[0];
    if (!plan || (candidates[1] && plan.score - candidates[1].score < 4)) return null;
    plan.path = identity(plan.parent);
    plan.id = plan.parent.id;
    plan.parentClasses = [...plan.parent.classList];
    plan.edge = plan.nodes.at(-1);
    plan.last = flow.parts(plan.edge).at(-1);
    return plan;
  };

  // Require the same structural region on the new page. Do not substitute the body
  // if the destination is a sign-in screen, a challenge or a different template.
  flow.matchList = (doc, plan) => {
    const sameTag = e => e?.localName === plan.parent.localName && !e.closest(excluded);
    let parent = plan.id && doc.getElementById(plan.id);
    if (!parent && plan.id && !/\d/.test(plan.id)) return [];
    if (!parent) parent = doc.querySelector(plan.path);
    const classMatch = p => plan.parentClasses.some(c => p.classList.contains(c));
    if ((!sameTag(parent) || (plan.parentClasses.length && !classMatch(parent))) && plan.parentClasses.length) {
      const matching = [...doc.getElementsByTagName(plan.parent.localName)].filter(e =>
        classMatch(e) && sameTag(e) && [...e.children].some(x => x.localName === plan.tag));
      if (matching.length !== 1) return [];
      parent = matching[0];
    }
    if (!sameTag(parent) || flow.exclude(parent) || noise.test(flow.tags(parent)) ||
        (plan.id && parent.id && parent.id !== plan.id && !/\d/.test(plan.id))) return [];
    const result = [];
    for (const el of parent.children) {
      if (el.localName !== plan.tag || el.matches(excluded) || noise.test(flow.tags(el)) ||
          (!plan.common.every(token => el.classList.contains(token))) ||
          (plan.linked && !anchorFor(el)) || !content(el) ||
          el.querySelector('nav,[role=navigation],a[rel~=next i],a[rel~=prev i],form[action*="login"],[contenteditable=true]')) continue;
      if (el.localName === 'a' && /^(?:next|previous|more|[←→›»‹«]+)$/i.test(flow.trim(el.textContent))) continue;
      result.push(el);
    }
    if (result.length > Math.max(plan.nodes.length * 4, 100)) return [];
    return result;
  };

  flow.key = (el, base) => {
    const a = anchorFor(el);
    const bodyText = flow.trim(el.querySelector('[itemprop=text],blockquote')?.textContent);
    if (bodyText && (bodyText.length > 20 || !a)) return 'text:' + bodyText.slice(0, 1024);
    const raw = a?.getAttribute('href')?.trim();
    if (raw && !raw.startsWith('#') && !a.matches('[rel=author],[href*="/author/"],[href*="/tag/"]')) {
      try {
        const url = new URL(raw, base);
        if (/^https?:$/.test(url.protocol)) return 'a:' + flow.canonical(url);
      } catch { /* use the text instead */ }
    }
    const words = flow.trim(el.textContent).slice(0, 1024);
    if (words) return 't:' + words;
    const img = el.querySelector('img');
    const image = img?.getAttribute('data-src') || img?.getAttribute('src');
    if (image) {
      try { return 'i:' + new URL(image, base).href; } catch { /* no usable key */ }
    }
    return null;
  };
})();
