const endpoint = '/api/_site/events';
const sourceCode = /^[a-z0-9][a-z0-9_.+-]{0,79}$/;
const reasonCode = /^[a-z][a-z0-9_]{0,39}$/;
const names = new Set(['page_view', 'task_start', 'task_complete', 'task_error', 'export', 'tool_job']);
let enabled = false;
let starts = 0;
let pendingJob;

export function track(name, props = {}, leaving = false) {
  if (!enabled || !names.has(name)) return;
  // QA browser traffic is stored as a probe, not an owner metric.
  const probe = navigator.webdriver === true;
  if (probe) props = {...props, probe: 1};
  const path = location.pathname;
  (window.__shipsiteEvents ||= []).push({name, path, at: new Date().toISOString()});
  const body = JSON.stringify({name, path, props, sid: ''});
  let queued = false;
  if (leaving) {
    try { queued = navigator.sendBeacon(endpoint, body); } catch {}
  }
  if (!queued) {
    void fetch(endpoint, {
      method: 'POST', credentials: 'omit', headers: {'Content-Type': 'application/json'}, body, keepalive: true
    }).catch(() => {});
  }
  if (probe) return;
  // One vendor failure must not block the other reporting destinations.
  try { window.gtag?.('event', name, props); } catch {}
  // The standard Plausible tag already records its canonical pageview.
  if (name !== 'page_view') {
    try { window.plausible?.(name, {props}); } catch {}
  }
  try {
    window.clarity?.('event', name);
    window.clarity?.('set', 'funnel_step', name);
  } catch {}
}

function pageProps() {
  let referrer;
  try { referrer = new URL(document.referrer).hostname; } catch {}
  if ((referrer && referrer === location.hostname) || performance.getEntriesByType('navigation')[0]?.type === 'reload') return {};
  const props = {entrance: true};
  if (referrer && referrer.length <= 253 && /^[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?$/i.test(referrer)) props.referrer = referrer;
  const utmSource = new URLSearchParams(location.search).get('utm_source');
  if (utmSource && sourceCode.test(utmSource.toLowerCase())) props.utm_source = utmSource.toLowerCase();
  return props;
}

export function startSiteEvents() {
  if (enabled) return;
  enabled = true;
  addEventListener('pagehide', () => finishPending('leave', true));
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') finishPending('leave', true);
  });
  track('page_view', pageProps());
}

function finishPending(next, leaving = false) {
  if (!pendingJob) return;
  const job = pendingJob;
  pendingJob = undefined;
  track('tool_job', {...job, next}, leaving);
}

// The tool calls this around its real synchronous work, never from render.
// Only the outcome code and elapsed time cross this boundary, not the input or result.
export function beginJob(next = 'another') {
  finishPending(next);
  const start = performance.now();
  track('task_start', starts++ ? {retry: true} : {});
  let finished = false;
  return error => {
    if (finished) return;
    finished = true;
    const reason = error ? String(error).toLowerCase() : '';
    const props = error ? {reason: reasonCode.test(reason) ? reason : 'tool_error'} : {};
    pendingJob = {outcome: error ? 'error' : 'ok', lane: 'device', ms: Math.round(performance.now() - start), ...props};
    track(error ? 'task_error' : 'task_complete', props);
  };
}

export function viewResult() {
  finishPending('play');
}

export function exportResult() {
  // Legacy copy can finish synchronously inside the generation action. Let the
  // action publish its outcome first, then count the confirmed clipboard export.
  queueMicrotask(() => {
    finishPending('download');
    track('export', {format: 'text'});
  });
}
