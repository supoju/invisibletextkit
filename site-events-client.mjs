const endpoint = '/api/_site/events';
const sourceCode = /^[a-z0-9][a-z0-9_.+-]{0,79}$/;
const reasonCode = /^[a-z][a-z0-9_]{0,39}$/;
const names = new Set(['page_view', 'task_start', 'task_complete', 'task_error', 'export', 'tool_job']);
let enabled = false;
let vendors = {};
let starts = 0;
let pendingJob;
const nextActions = new Set(['another', 'adjust', 'retry']);

// Only the site's known scalar fields can cross the reporting boundary.
function eventProps(name, props) {
  const clean = {};
  if (name === 'page_view' && props.entrance === true) {
    clean.entrance = true;
    if (typeof props.referrer === 'string' && props.referrer.length <= 253 && /^[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?$/i.test(props.referrer)) clean.referrer = props.referrer;
    if (typeof props.utm_source === 'string' && sourceCode.test(props.utm_source)) clean.utm_source = props.utm_source;
  }
  if (name === 'task_start' && props.retry === true) clean.retry = true;
  if (name === 'task_error' || (name === 'tool_job' && props.outcome === 'error')) {
    clean.reason = typeof props.reason === 'string' && reasonCode.test(props.reason) ? props.reason : 'tool_error';
  }
  if (name === 'export' && props.format === 'text') clean.format = 'text';
  if (name === 'tool_job') {
    if (!['ok', 'error', 'stopped'].includes(props.outcome) || !['play', 'download', 'adjust', 'retry', 'another', 'leave'].includes(props.next)) return null;
    clean.outcome = props.outcome;
    clean.next = props.next;
    clean.lane = 'device';
    if (Number.isFinite(props.ms) && props.ms >= 0) clean.ms = Math.round(props.ms);
  }
  return clean;
}

export function track(name, props = {}, leaving = false) {
  if (!enabled || !names.has(name)) return;
  props = eventProps(name, props ?? {});
  if (!props) return;
  // QA browser traffic is stored as a probe, not an owner metric.
  const probe = navigator.webdriver === true;
  if (probe) props.probe = 1;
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
  if (vendors.ga4) {
    try { window.gtag?.('event', name, props); } catch {}
  }
  if (vendors.plausible?.src && vendors.plausible?.domain) {
    try { window.plausible?.(name, {props}); } catch {}
  }
  if (vendors.clarity) {
    try {
      window.clarity?.('event', name);
      window.clarity?.('set', 'funnel_step', name);
    } catch {}
  }
}

function pageProps() {
  let referrer;
  try { referrer = new URL(document.referrer).hostname; } catch {}
  if ((document.referrer && (!referrer || referrer === location.hostname)) || performance.getEntriesByType('navigation')[0]?.type === 'reload') return {};
  const props = {entrance: true};
  if (referrer && referrer.length <= 253 && /^[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?$/i.test(referrer)) props.referrer = referrer;
  const utmSource = new URLSearchParams(location.search).get('utm_source');
  if (utmSource && sourceCode.test(utmSource.toLowerCase())) props.utm_source = utmSource.toLowerCase();
  return props;
}

export function startSiteEvents(productionTags = {}) {
  if (enabled) return;
  enabled = true;
  vendors = productionTags ?? {};
  addEventListener('pagehide', () => finishPending('leave', true));
  document.addEventListener('click', event => {
    if (!event.isTrusted || event.defaultPrevented) return;
    const target = event.target?.closest?.('a[download], [data-shipsite-export]');
    if (!target || target.matches(':disabled, [aria-disabled="true"]')) return;
    finishPending('download');
    track('export');
  });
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
  if (!enabled) return () => {};
  finishPending(nextActions.has(next) ? next : 'another');
  const start = performance.now();
  track('task_start', starts++ ? {retry: true} : {});
  let finished = false;
  return error => {
    if (finished) return;
    finished = true;
    const reason = typeof error === 'string' ? error.toLowerCase() : '';
    const props = error ? {reason: reasonCode.test(reason) ? reason : 'tool_error'} : {};
    pendingJob = {outcome: error ? 'error' : 'ok', lane: 'device', ms: Math.round(performance.now() - start), ...props};
    track(error ? 'task_error' : 'task_complete', props);
  };
}

export function viewResult() {
  finishPending('play');
}

export function exportResult() {
  if (!enabled) return;
  // Legacy copy can finish synchronously inside the generation action. Let the
  // action publish its outcome first, then count the confirmed clipboard export.
  queueMicrotask(() => {
    finishPending('download');
    track('export', {format: 'text'});
  });
}
