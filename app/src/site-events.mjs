// The build supplies measurementMode, productionBuild and initializeVendors.
const endpoint = '/api/_site/events';
const visitKey = 'shipsite:visit';
let initialized = false;
let viewed = false;
let restored = false;
let consent = false;
let attemptId;
let starts = 0;
let job;
let inputEvent;
let clickEvent;
const reportedClicks = new WeakSet();

const quiet = fn => { try { return fn(); } catch { /* Measurement is optional. */ } };
const enabled = () => measurementMode === 'aggregate' || (measurementMode === 'session' && consent);
const hex = () => Array.from(crypto.getRandomValues(new Uint8Array(8)), n => n.toString(16).padStart(2, '0')).join('');

function sessionId() {
  const now = Date.now();
  const visit = quiet(() => JSON.parse(sessionStorage.getItem(visitKey)));
  const sid = /^[a-f0-9]{16}$/.test(visit?.sid ?? '') && now >= visit.at && now - visit.at < 1800000 ? visit.sid : hex();
  quiet(() => sessionStorage.setItem(visitKey, JSON.stringify({ sid, at: now })));
  return sid;
}

export function track(name, props = {}, onLeave = false) {
  return quiet(() => {
    if (!enabled()) return false;
    const path = location.pathname;
    const sid = measurementMode === 'session' ? sessionId() : '';
    const safeProps = navigator.webdriver ? { ...props, probe: 1 } : props;
    const body = JSON.stringify({ name, path, props: safeProps, sid });
    quiet(() => (window.__shipsiteEvents ??= []).push({ name, path, at: new Date().toISOString() }));
    if (!onLeave || !quiet(() => navigator.sendBeacon(endpoint, body))) {
      quiet(() => fetch(endpoint, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body, keepalive: true, credentials: 'omit', redirect: 'error'
      }).catch(() => {}));
    }
    if (productionBuild) {
      quiet(() => window.gtag?.('event', name, { ...safeProps }));
      quiet(() => window.plausible?.(name, { props: { ...safeProps } }));
      quiet(() => window.clarity?.('event', name));
      quiet(() => window.clarity?.('set', 'funnel_step', name));
    }
    return true;
  }) === true;
}

function pageView() {
  if (viewed || !enabled()) return;
  const props = {};
  const host = document.referrer && quiet(() => new URL(document.referrer).hostname);
  const external = host && host !== location.hostname;
  if (!restored && (!document.referrer || external) && performance.getEntriesByType('navigation')[0]?.type !== 'reload') {
    props.entrance = true;
    if (external) props.referrer = host;
    const source = new URLSearchParams(location.search).get('utm_source');
    if (source && /^[a-zA-Z0-9][a-zA-Z0-9_.-]{0,63}$/.test(source)) props.utm_source = source;
    if (measurementMode === 'session') {
      quiet(() => {
        const today = new Date().toISOString().slice(0, 10);
        const first = localStorage.getItem('shipsite:first-visit');
        props.returning = Boolean(first && first < today);
        if (!first) localStorage.setItem('shipsite:first-visit', today);
      });
      quiet(() => sessionStorage.setItem('shipsite:landing', location.pathname));
    }
  }
  viewed = track('page_view', props);
}

export function initializeSiteEvents() {
  quiet(() => {
    if (initialized || measurementMode === 'none') return;
    initialized = true;
    if (measurementMode === 'session') {
      window.addEventListener('shipsite:analytics-consent', event => quiet(() => {
        consent = event.detail === true;
        if (consent) {
          quiet(initializeVendors);
          pageView();
        } else {
          job = undefined;
          attemptId = undefined;
          starts = 0;
          quiet(() => sessionStorage.removeItem(visitKey));
          quiet(() => sessionStorage.removeItem('shipsite:landing'));
          quiet(() => localStorage.removeItem('shipsite:first-visit'));
        }
      }));
    }
    document.addEventListener('input', event => {
      if (!event.isTrusted) return;
      inputEvent = event;
      queueMicrotask(() => { if (inputEvent === event) inputEvent = undefined; });
    }, true);
    document.addEventListener('click', event => {
      if (!event.isTrusted) return;
      clickEvent = event;
      queueMicrotask(() => { if (clickEvent === event) clickEvent = undefined; });
      if (event.target?.closest?.('a[download], [data-shipsite-export]')) reportExport();
    }, true);
    window.addEventListener('pagehide', () => quiet(() => closeJob('leave', true)));
    window.addEventListener('pageshow', event => quiet(() => {
      if (!event.persisted) return;
      restored = true;
      viewed = false;
      pageView();
    }));
    if (enabled()) quiet(initializeVendors);
    pageView();
  });
}

export function liveToolEdit() {
  return Boolean(inputEvent?.eventPhase);
}

function closeJob(next, onLeave = false) {
  if (!job) return;
  const finished = job;
  job = undefined;
  track('tool_job', {
    next, lane: 'device', outcome: finished.outcome ?? 'stopped',
    ms: finished.ms ?? Math.max(0, Math.round(performance.now() - finished.at)),
    ...(finished.reason ? { reason: finished.reason } : {})
  }, onLeave);
}

export function startTool() {
  return quiet(() => {
    if (!enabled()) return undefined;
    const target = liveToolEdit() ? inputEvent.target : null;
    const next = !target ? 'retry' : target.matches?.('select, input[type=range], input[type=checkbox], input[type=radio]') ? 'adjust' : 'another';
    closeJob(next);
    const props = starts++ ? { retry: true } : {};
    if (measurementMode === 'session') props.attempt_id = attemptId ??= hex();
    job = { at: performance.now() };
    track('task_start', props);
    return job;
  });
}

export function finishTool(run, reason) {
  quiet(() => {
    if (!run || run !== job || run.outcome || !enabled()) return;
    run.ms = Math.max(0, Math.round(performance.now() - run.at));
    run.outcome = reason ? 'error' : 'ok';
    run.reason = reason;
    const props = reason ? { reason } : {};
    if (measurementMode === 'session') props.attempt_id = attemptId;
    track(reason ? 'task_error' : 'task_complete', props);
  });
}

export function reportExport({ finishJob = true } = {}) {
  quiet(() => {
    if (!enabled()) return;
    if (clickEvent?.eventPhase) {
      if (!reportedClicks.has(clickEvent)) {
        reportedClicks.add(clickEvent);
        track('export');
      }
    } else {
      track('export');
    }
    if (finishJob && job?.outcome) closeJob('download');
  });
}

export function exportedJob(run) {
  quiet(() => { if (run && run === job && run.outcome === 'ok') closeJob('download'); });
}
