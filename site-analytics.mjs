import {startSiteEvents, measurementAllowed} from './site-events-client.mjs';

import {productionLocation, productionTags} from './site-production-analytics.mjs';

const initialized = new WeakSet();

// The static build supplies the environment through its production-only entry.
// A Worker rendering the entry directly can pass the same build environment.
export function initializeAnalytics(siteConfig, win = window, doc = document, buildEnv = '') {
  if (buildEnv !== 'production' || !productionLocation(win.location ?? doc.location ?? globalThis.location) ||
      initialized.has(doc) || !measurementAllowed(win) || siteConfig?.runtimePrivacy?.analytics === 'none' ||
      siteConfig?.runtimePrivacy?.analytics === false) return;
  const tags = siteConfig?.analyticsTags;
  if (!tags || typeof tags !== 'object' || Array.isArray(tags)) return;
  const configured = value => typeof value === 'string' && value.trim() ? value : undefined;
  const ga4 = configured(tags.ga4);
  const clarity = configured(tags.clarity);
  const gtm = configured(tags.gtm);
  const token = configured(tags.cloudflare);
  const plausible = configured(tags.plausible?.src) && configured(tags.plausible?.domain) ? tags.plausible : undefined;
  if (!ga4 && !clarity && !gtm && !token && !plausible) return;
  initialized.add(doc);
  const existing = Array.from(doc.scripts ?? []);
  function hasScript(src) {
    const wanted = new URL(src);
    return existing.some(script => {
      if (!script.src) return false;
      const actual = new URL(script.src, wanted.origin);
      return actual.origin === wanted.origin && actual.pathname === wanted.pathname &&
        (!wanted.searchParams.has('id') || actual.searchParams.get('id') === wanted.searchParams.get('id'));
    });
  }
  function append(src, attrs = {}) {
    if (hasScript(src)) return;
    const script = doc.createElement('script');
    script.src = src;
    script.async = true;
    for (const [name, value] of Object.entries(attrs)) script.setAttribute(name, value);
    doc.head.appendChild(script);
  }
  if (ga4 || gtm) win.dataLayer = win.dataLayer || [];
  if (ga4) {
    win.gtag ||= function () { win.dataLayer.push(arguments); };
    const queued = (command, value) => win.dataLayer.some(row => row?.[0] === command && (value === undefined || row[1] === value));
    if (!queued('config', ga4)) {
      if (!queued('consent', 'default')) win.gtag('consent', 'default', {
        analytics_storage: 'denied', ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied'
      });
      if (!queued('js')) win.gtag('js', new Date());
      // The shared reporter owns page_view; don't also send GA4's automatic one.
      win.gtag('config', ga4, {send_page_view: false, allow_google_signals: false, allow_ad_personalization_signals: false});
    }
    append('https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(ga4));
  }
  if (clarity) {
    win.clarity = win.clarity || function () { (win.clarity.q = win.clarity.q || []).push(arguments); };
    const src = 'https://www.clarity.ms/tag/' + encodeURIComponent(clarity);
    if (!hasScript(src)) {
      win.clarity('consentv2', {ad_Storage: 'denied', analytics_Storage: 'denied'});
      append(src);
    }
  }
  if (gtm) {
    const src = 'https://www.googletagmanager.com/gtm.js?id=' + encodeURIComponent(gtm);
    if (!hasScript(src)) {
      win.dataLayer.push({'gtm.start': Date.now(), event: 'gtm.js'});
      append(src);
    }
  }
  if (token) append('https://static.cloudflareinsights.com/beacon.min.js', {'data-cf-beacon': JSON.stringify({token})});
  if (plausible) {
    win.plausible = win.plausible || function () { (win.plausible.q = win.plausible.q || []).push(arguments); };
    append(plausible.src, {'data-domain': plausible.domain});
  }
}

// Shared entry for the static overlay and the formal Worker's page adapter.
export function startMeasurement(siteConfig, buildEnv = '') {
  const production = buildEnv === 'production' && productionLocation(window.location ?? globalThis.location);
  const tags = production ? productionTags(siteConfig) : undefined;
  if (tags === false) return;
  startSiteEvents(tags, () => {
    if (production) initializeAnalytics({analyticsTags: tags}, window, document, buildEnv);
  });
}

// The measurement postbuild publishes this entry and its settings only for
// NEXT_PUBLIC_BUILD_ENV=production. Preview imports the event client directly.
const entry = globalThis.document?.querySelector('script[src="/site-analytics.mjs"]');
if (entry) {
  const {analyticsTags, buildEnv} = entry.dataset;
  // Only the production overlay publishes this module with a configuration
  // attribute. An explicit environment from a page adapter always takes priority.
  const environment = buildEnv ?? (analyticsTags !== undefined ? 'production' : '');
  const siteConfig = {};
  if (environment === 'production' && analyticsTags) {
    try {
      const tags = JSON.parse(analyticsTags);
      if (tags === false || (tags && typeof tags === 'object' && !Array.isArray(tags))) siteConfig.analyticsTags = tags;
    } catch { /* The production entry can resolve its public IDs locally. */ }
  }
  startMeasurement(siteConfig, environment);
}
