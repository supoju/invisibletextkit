const endpoint = '/api/_site/events';
const reasons = new Set([
  'invalid_quantity', 'id_exhausted', 'input_too_long', 'input_empty', 'count',
  'invalid_unicode', 'input_limit', 'separator', 'output_limit', 'options',
  'segmentation_unavailable', 'invalid_request', 'invalid_options', 'tool_error'
]);
const names = new Set(['task_start', 'task_complete', 'task_error', 'export', 'tool_job']);
let enabled = false;
let starts = 0;
let pendingJob;

export function track(name, props = {}, leaving = false) {
  if (!enabled || !names.has(name)) return;
  // QA browser traffic is stored as a probe, not an owner metric.
  const probe = navigator.webdriver === true;
  if (probe) props = {...props, probe: 1};
  const path = location.pathname;
  try {
    (window.__shipsiteEvents ||= []).push({name, path, at: new Date().toISOString()});
  } catch {}
  try {
    const body = JSON.stringify({name, path, props, sid: ''});
    let queued = false;
    if (leaving) {
      try {
        queued = navigator.sendBeacon(endpoint, new Blob([body], {type: 'application/json'}));
      } catch {}
    }
    if (!queued) {
      void fetch(endpoint, {
        method: 'POST', credentials: 'omit', headers: {'Content-Type': 'application/json'}, body, keepalive: true
      }).catch(() => {});
    }
  } catch {}
  if (probe) return;
  // One vendor failure must not block the other reporting destinations.
  try { window.gtag?.('event', name, props); } catch {}
  try { window.plausible?.(name, {props}); } catch {}
  try {
    window.clarity?.('event', name);
    window.clarity?.('set', 'funnel_step', name);
  } catch {}
}

export function startSiteEvents() {
  if (enabled) return;
  enabled = true;
  addEventListener('pagehide', () => finishPending('leave', true));
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') finishPending('leave', true);
  });
  // Initialization registers lifecycle hooks only; actions report their own events.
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
    const reason = typeof error === 'string' ? error.toLowerCase() : '';
    const props = error ? {reason: reasons.has(reason) ? reason : 'tool_error'} : {};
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
