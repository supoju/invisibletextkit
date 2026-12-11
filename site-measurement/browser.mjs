// Appended to the existing, same-origin controller module by the Power overlay.
const measurementProduction = __MEASUREMENT_PRODUCTION__ && location.origin === 'https://invisibletextkit.com';
const measurementTags = __MEASUREMENT_TAGS__;
const measurementPaths = new Set(__MEASUREMENT_PATHS__);
const activeTags = new Set();
const cleanLocation = () => location.origin + location.pathname;
function externalReferrer() {
 try {
  const url = new URL(document.referrer);
  if (['https:', 'http:'].includes(url.protocol) && url.hostname !== location.hostname) return url.hostname;
 } catch {}
 return '';
}
function loadMeasurementTags() {
 if (!measurementProduction) return;
 const add = (tag, src, attrs = {}) => {
  const script = document.createElement('script');
  script.async = true;
  script.defer = true;
  script.referrerPolicy = 'no-referrer';
  script.src = src;
  for (const [key, value] of Object.entries(attrs)) script.setAttribute(key, value);
  document.head.append(script);
  activeTags.add(tag);
 };
 const {ga4, plausible, clarity, gtm, cloudflare} = measurementTags;
 if (typeof ga4 === 'string' && /^G-[A-Z0-9]{4,20}$/.test(ga4)) {
  window.dataLayer ||= [];
  window.gtag = function () { window.dataLayer.push(arguments); };
  window.gtag('consent', 'default', {analytics_storage: 'denied', ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied'});
  window.gtag('js', new Date());
  window.gtag('config', ga4, {send_page_view: false, page_location: cleanLocation(), page_referrer: externalReferrer(), allow_google_signals: false});
  add('ga4', 'https://www.googletagmanager.com/gtag/js?id=' + ga4);
 }
 if (plausible?.src === 'https://plausible.shipsolo.io/js/script.js' && plausible.domain === location.hostname) {
  window.plausible ||= function (...args) { (window.plausible.q ||= []).push(args); };
  add('plausible', plausible.src, {'data-domain': plausible.domain});
 }
 if (typeof clarity === 'string' && /^[a-z0-9]{4,24}$/.test(clarity)) {
  window.clarity ||= function (...args) { (window.clarity.q ||= []).push(args); };
  add('clarity', 'https://www.clarity.ms/tag/' + clarity);
 }
 if (typeof gtm === 'string' && /^GTM-[A-Z0-9]{4,20}$/.test(gtm)) {
  (window.dataLayer ||= []).push({'gtm.start': Date.now(), event: 'gtm.js'});
  add('gtm', 'https://www.googletagmanager.com/gtm.js?id=' + gtm);
 }
 if (typeof cloudflare?.token === 'string' && /^[a-f0-9]{32}$/.test(cloudflare.token)) {
  add('cloudflare', 'https://static.cloudflareinsights.com/beacon.min.js', {'data-cf-beacon': JSON.stringify({token: cloudflare.token})});
 }
}

// No consented-session mode on this static site: no browser storage or sid.
function track(name, props = {}) {
 try {
  const path = location.pathname;
  if (!measurementPaths.has(path)) return;
  (window.__shipsiteEvents ||= []).push({name, path, at: new Date().toISOString()});
  const fromProbe = measurementProduction && navigator.webdriver;
  const payload = JSON.stringify({name, path, props: fromProbe ? {...props, probe: 1} : props});
  const endpoint = '/api/_site/events';
  let queued = false;
  try { queued = navigator.sendBeacon?.(endpoint, new Blob([payload], {type: 'application/json'})) === true; } catch {}
  if (!queued) fetch(endpoint, {method: 'POST', headers: {'Content-Type': 'application/json'}, body: payload, keepalive: true})
   .then(response => response.body?.cancel()).catch(() => {});
  if (fromProbe) return;
  if (activeTags.has('ga4')) window.gtag('event', name, {...props, page_location: cleanLocation(), page_referrer: externalReferrer()});
  // This approved Plausible script already emits its own pageviews.
  if (activeTags.has('plausible') && name !== 'page_view') window.plausible(name, {props});
  if (activeTags.has('clarity')) {
   window.clarity('event', name);
   window.clarity('set', 'funnel_step', name);
  }
 } catch { /* Measurement must not affect tool behavior. */ }
}

function recordVisit(restored = false) {
 const props = {};
 const referrer = externalReferrer();
 if (!restored && (!document.referrer || referrer) && performance.getEntriesByType('navigation')[0]?.type !== 'reload') {
  props.entrance = true;
  if (referrer) props.referrer = referrer;
  const source = new URLSearchParams(location.search).get('utm_source');
  if (source && /^[a-z0-9][a-z0-9._-]{0,39}$/i.test(source)) props.utm_source = source.toLowerCase();
 }
 track('page_view', props);
}
function activateMeasurement() {
 if (!measurementPaths.has(location.pathname)) return;
 try { loadMeasurementTags(); } catch {}
 recordVisit();
 // Tool UIs already reload their destroyed sessions on a BFCache restore.
 // Other static pages commit a visit without executing this module again.
 const tool = document.querySelector('#generated, #text-result, #fancy-input, #zalgo-input');
 if (!tool) addEventListener('pageshow', event => { if (event.persisted) recordVisit(true); });
}
if (document.prerendering) document.addEventListener('prerenderingchange', activateMeasurement, {once: true});
else activateMeasurement();

let pendingJob;
let attemptId;
let attemptFailed = false;
const reasonCodes = new Set(['invalid_input', 'too_large', 'unsupported_format', 'unavailable']);
export function measurementNext(next) {
 if (!pendingJob) return;
 const job = pendingJob;
 pendingJob = undefined;
 track('tool_job', {...job, next});
}
export function measurementRun(run, {next = 'another', retryable = false} = {}) {
 const start = performance.now();
 const outcome = run();
 if (!outcome) return;
 const retry = retryable && attemptFailed;
 measurementNext(retry ? 'retry' : next);
 if (!retry) attemptId = Array.from(crypto.getRandomValues(new Uint8Array(8)), byte => byte.toString(16).padStart(2, '0')).join('');
 const props = retry ? {attempt_id: attemptId, retry: true} : {attempt_id: attemptId};
 track('task_start', props);
 const reason = outcome === 'ok' ? null : reasonCodes.has(outcome) ? outcome : 'invalid_input';
 attemptFailed = !!reason;
 track(reason ? 'task_error' : 'task_complete', reason ? {attempt_id: attemptId, reason} : {attempt_id: attemptId});
 pendingJob = {outcome: reason ? 'error' : 'ok', ...(reason ? {reason} : {}), ms: Math.round(performance.now() - start), lane: 'device'};
}
export function measurementCopyObserver() {
 let previous;
 return status => {
  if (status === 'success' && ['pending', 'hang', 'working'].includes(previous)) {
   queueMicrotask(() => { measurementNext('download'); track('export'); });
  } else if (status === 'selected' && status !== previous) {
   queueMicrotask(() => measurementNext('play'));
  }
  previous = status;
 };
}
addEventListener('pagehide', () => measurementNext('leave'));
