export const grid = (n, count = 3, tag = 'article') =>
  '<div class="results" id="results">' + Array.from({length:count}, (_,i) =>
    '<' + tag + ' class="hit"><h2><a href="entry/' + n + '-' + i + '">Entry ' + n + '.' + i +
    '</a></h2>Read about item ' + i + '</' + tag + '>').join('') + '</div>';
export const link = (n, route = '?page=', attrs = 'rel="next"', text = 'Next') =>
  '<a ' + attrs + ' href="' + route + n + '">' + text + '</a>';
export const pager = (n, end = 3) => '<nav aria-label="Pagination">' +
  (n > 1 ? link(n-1, '?page=', 'rel="prev"','Previous') : '') +
  '<strong aria-current="page">' + n + '</strong>' +
  (n < end ? link(n+1) : '<span class="disabled" aria-disabled="true">Next</span>') + '</nav>';

export const sheet = '<style>body{margin:0} .hit,article,li,tr{min-height:320px;height:320px}body>main{padding:20px}nav{margin:5px}</style>';
export const doc = (body, head = '') => '<!doctype html><html><head><meta charset="utf-8"><title>Pageflow tests</title>' +
  '<link rel="icon" href="data:,">' + sheet + head + '</head><body>' + body + '</body></html>';
export function response(res, html, status = 200, type = 'text/html; charset=utf-8') {
  res.writeHead(status, {'Content-Type':type, 'Cache-Control':'no-store'});
  res.end(html);
}
export const observe = '<script>' +
  'window.records=[];window.presses=0;window.events=0;document.addEventListener("click",()=>window.presses++,true);' +
  'document.addEventListener("DOMContentLoaded",()=>{window.original=document.documentElement.outerHTML;' +
  'new MutationObserver(changes=>{window.records.push(...changes.map(c=>c.type))})' +
  '.observe(document.documentElement,{subtree:true,attributes:true,childList:true,characterData:true});' +
  'document.querySelector("#normal")?.addEventListener("click",()=>window.events++);});</script>';
