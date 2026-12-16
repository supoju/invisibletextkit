const endpoint = '/api/_site/events';
const sourceCode = /^[a-z0-9][a-z0-9_.+-]{0,79}$/;
const attributionKeys = ['utm_source', 'utm_medium', 'utm_campaign'];
// Only a namespaced placement code, never arbitrary campaign content.
const placementCode = /^shipsite[.:_-][a-z0-9][a-z0-9_-]{0,38}(?:[.:][a-z0-9][a-z0-9_-]{0,38})?$/;
const reasonCode = /^[a-z][a-z0-9_]{0,39}$/;
const names = new Set(['page_view', 'task_start', 'task_complete', 'task_error', 'export', 'tool_job']);
let enabled = false;
let installed = false;
let viewed = false;
let consent;
let generation = 0;
let vendors = {};

// Aggregate measurement has no browser storage or visitor identifier. An
// explicit refusal always wins, including before the first module executes.
export function measurementAllowed(win = window) {
  const nav = win.navigator ?? globalThis.navigator ?? {};
  const dnt = [nav.doNotTrack, nav.msDoNotTrack, win.doNotTrack];
  return consent !== false && win.__shipsiteAnalyticsConsent !== false &&
    nav.globalPrivacyControl !== true && !dnt.some(value => ['1', 'yes'].includes(String(value).toLowerCase()));
}

function active() {
  return enabled && measurementAllowed();
}
let starts = 0;
let pendingJob;
const nextActions = new Set(['another', 'adjust', 'retry']);

// Only the site's known scalar fields can cross the reporting boundary.
function eventProps(name, props) {
  const clean = {};
  if (name === 'page_view' && props.entrance === true) {
    clean.entrance = true;
    if (typeof props.referrer === 'string' && props.referrer.length <= 253 && /^[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?$/i.test(props.referrer)) clean.referrer = props.referrer;
    for (const key of attributionKeys) {
      if (typeof props[key] === 'string' && sourceCode.test(props[key])) clean[key] = props[key];
    }
    if (typeof props.utm_content === 'string' && props.utm_content.length <= 80 && placementCode.test(props.utm_content)) clean.utm_content = props.utm_content;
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
  if (!active() || !names.has(name)) return;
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
  const query = new URLSearchParams(location.search);
  for (const key of [...attributionKeys, 'utm_content']) {
    const values = query.getAll(key);
    if (values.length !== 1 || values[0].length > 80) continue;
    const value = values[0].toLowerCase();
    if ((key === 'utm_content' ? placementCode : sourceCode).test(value)) props[key] = value;
  }
  return props;
}

export function startSiteEvents(productionTags = {}, initializeVendors) {
  if (installed) return;
  installed = true;
  vendors = productionTags ?? {};
  function refresh() {
    const allowed = measurementAllowed();
    if (enabled === allowed) return;
    enabled = allowed;
    generation++;
    if (!allowed) {
      pendingJob = undefined;
      starts = 0;
      if (vendors.ga4) window['ga-disable-' + vendors.ga4] = true;
      if (vendors.clarity) {
        try { window.clarity?.('stop'); } catch {}
      }
      return;
    }
    if (vendors.ga4) window['ga-disable-' + vendors.ga4] = false;
    if (vendors.clarity && viewed) {
      try { window.clarity?.('start'); } catch {}
    }
    try { initializeVendors?.(); } catch { /* First-party reporting remains independent. */ }
    if (!viewed) {
      viewed = true;
      track('page_view', pageProps());
    }
  }
  addEventListener('shipsite:analytics-consent', event => {
    if (typeof event.detail !== 'boolean') return;
    consent = event.detail;
    window.__shipsiteAnalyticsConsent = consent;
    refresh();
  });
  addEventListener('pagehide', () => finishPending('leave', true));
  document.addEventListener('click', event => {
    if (!active() || !event.isTrusted || event.defaultPrevented) return;
    const target = event.target?.closest?.('a[download], [data-shipsite-export]');
    if (!target || target.matches(':disabled, [aria-disabled="true"]')) return;
    finishPending('download');
    track('export');
  });
  document.addEventListener('visibilitychange', () => {
    refresh();
    if (document.visibilityState === 'hidden') finishPending('leave', true);
  });
  refresh();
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
  if (!active()) return () => {};
  const current = generation;
  finishPending(nextActions.has(next) ? next : 'another');
  const start = performance.now();
  track('task_start', starts++ ? {retry: true} : {});
  let finished = false;
  return error => {
    if (finished || current !== generation || !active()) return;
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
  if (!active()) return;
  const current = generation;
  // Legacy copy can finish synchronously inside the generation action. Let the
  // action publish its outcome first, then count the confirmed clipboard export.
  queueMicrotask(() => {
    if (current !== generation || !active()) return;
    finishPending('download');
    track('export', {format: 'text'});
  });
}
