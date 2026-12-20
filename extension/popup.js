'use strict';
const $ = id => document.getElementById(id);
let tabId, snapshot, action, timeout;
const states = {
  idle: ['quiet', 'Standing by', 'No next page', 'This page stays as it is. Pageflow will check again if new results appear.'],
  uncertain: ['quiet', 'Standing by', 'No matching list', 'A link looks like pagination, but the results are unclear. Nothing was added.'],
  ready: ['go', 'Automatic', 'Ready to scroll', 'The next page will load as you reach the last results.'],
  loading: ['go', 'Automatic', 'Loading results…', 'Checking the next page for new items.'],
  end: ['done', 'Complete', 'End of the list', 'There’s no next page. You can keep reading or use the original page links.'],
  stopped: ['quiet', 'Stopped', 'No new results', 'The next page was different or repeated existing items. Original links still work.'],
  permission: ['quiet', 'Your choice', 'Load more button', 'This site uses a button. Allow it below to load results automatically.'],
  error: ['warn', 'Stopped', 'Couldn’t load the page', 'Pageflow stopped after one attempt. You can retry or use the original link.'],
  restored: ['quiet', 'Paused in this tab', 'Original list restored', 'Pageflow removed its results. Resume here whenever you’re ready.'],
  off: ['quiet', 'Paused', 'Scrolling is off', 'Pageflow won’t load more results until you turn it back on.'],
  unavailable: ['quiet', 'Unavailable', 'No access to this tab', 'Open a regular website or refresh a tab that was open before installation.']
};
function paint(s) {
  snapshot = s;
  const [tone, mode, title, detail] = states[s.state] || states.unavailable;
  $('panel').dataset.tone = tone;
  $('mode').textContent = mode;
  $('headline').textContent = title;
  $('detail').textContent = detail;
  $('count').textContent = s.pages ? '+' + s.pages + (s.pages === 1 ? ' PAGE' : ' PAGES') : '';
  $('enabled').checked = s.enabled;
  $('enabled').disabled = false;
  $('local').hidden = !s.hostname;
  $('site').checked = !!s.siteEnabled;
  $('site').disabled = !s.enabled;
  $('host').textContent = s.hostname || '';
  $('button-row').hidden = !(s.buttons || s.allowButtons);
  $('buttons').checked = s.allowButtons;
  $('buttons').disabled = !s.enabled || !s.siteEnabled || s.busy;
  $('restore').hidden = !s.added;
  $('restore').disabled = s.busy;
  $('primary').hidden = ['end','off','permission','stopped'].includes(s.state);
  $('restore').textContent = $('primary').hidden ? 'Restore original results' : 'Undo';
  $('primary').disabled = !!s.busy;
  action = s.canLoad ? 'load' : s.paused ? 'resume' : 'rescan';
  $('primary').textContent = s.busy ? 'Loading…' : s.canLoad ?
    (s.state === 'error' ? 'Try again' : s.buttons ? 'Load more now' : 'Load next page') :
    s.paused ? 'Resume in this tab' : 'Check again';
  if (s.buttons && s.state === 'ready') $('detail').textContent = 'This site’s “Load more” button will run as you reach the last results.';
  if (s.added && s.state === 'ready') $('detail').textContent = s.added + ' new ' + (s.added === 1 ? 'item' : 'items') + ' added. Scroll down to keep reading.';
  clearTimeout(timeout);
  if (s.hostname) timeout = setTimeout(() => refresh(), s.busy ? 260 : 1200);
}
async function refresh(task = 'status') {
  try {
    const answer = await chrome.tabs.sendMessage(tabId, {pageflow: 1, action: task}, {frameId: 0});
    if (!answer) throw new Error('No content script');
    paint(answer);
  } catch {
    const {enabled} = await chrome.storage.local.get('enabled');
    paint({state: 'unavailable', enabled: enabled !== false});
  }
}
async function setOption(key, value, defaultValue) {
  try {
    $('feedback').hidden = true;
    if (value === defaultValue) await chrome.storage.local.remove(key);
    else await chrome.storage.local.set({[key]: value});
    await refresh();
  } catch {
    $('feedback').textContent = 'Couldn’t save this setting. Please try again.';
    $('feedback').hidden = false;
  }
}
$('enabled').onchange = e => setOption('enabled', e.target.checked, true);
$('site').onchange = e => setOption('site:' + snapshot.hostname, e.target.checked, true);
$('buttons').onchange = e => setOption('buttons:' + snapshot.hostname, e.target.checked, false);
$('primary').onclick = () => refresh(action);
$('restore').onclick = () => refresh('restore');
$('version').textContent = 'v' + chrome.runtime.getManifest().version;
chrome.tabs.query({active: true, currentWindow: true}).then(([tab]) => {
  tabId = tab?.id;
  refresh();
});
