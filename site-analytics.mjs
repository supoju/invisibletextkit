import {startSiteEvents} from './site-events-client.mjs';

let initialized = false;

export function initializeAnalytics(siteConfig, win = window, doc = document) {
  if (initialized) return;
  initialized = true;
  const {ga4, clarity, gtm, cloudflare: token, plausible} = siteConfig.analyticsTags || {};
  function append(src, attrs = {}) {
    const script = doc.createElement('script');
    script.src = src;
    script.async = true;
    for (const [name, value] of Object.entries(attrs)) script.setAttribute(name, value);
    doc.head.appendChild(script);
  }
  if (ga4 || gtm) win.dataLayer = win.dataLayer || [];
  if (ga4) {
    win.gtag = function () { win.dataLayer.push(arguments); };
    win.gtag('consent', 'default', {
      analytics_storage: 'denied', ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied'
    });
    win.gtag('js', new Date());
    // The shared reporter owns page_view; don't also send GA4's automatic one.
    win.gtag('config', ga4, {send_page_view: false, allow_google_signals: false, allow_ad_personalization_signals: false});
    append('https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(ga4));
  }
  if (clarity) {
    win.clarity = win.clarity || function () { (win.clarity.q = win.clarity.q || []).push(arguments); };
    win.clarity('consentv2', {ad_Storage: 'denied', analytics_Storage: 'denied'});
    append('https://www.clarity.ms/tag/' + encodeURIComponent(clarity));
  }
  if (gtm) {
    win.dataLayer.push({'gtm.start': Date.now(), event: 'gtm.js'});
    append('https://www.googletagmanager.com/gtm.js?id=' + encodeURIComponent(gtm));
  }
  if (token) append('https://static.cloudflareinsights.com/beacon.min.js', {'data-cf-beacon': JSON.stringify({token})});
  if (plausible?.src && plausible?.domain) {
    win.plausible = win.plausible || function () { (win.plausible.q = win.plausible.q || []).push(arguments); };
    append(plausible.src, {'data-domain': plausible.domain});
  }
}

// Only the production overlay emits this entrypoint and its settings attribute.
const entry = globalThis.document?.querySelector('script[data-analytics-tags][src="/site-analytics.mjs"]');
if (entry) {
  const siteConfig = {analyticsTags: JSON.parse(entry.dataset.analyticsTags)};
  initializeAnalytics(siteConfig);
  startSiteEvents();
}
