// Public measurement identifiers only. This module has no settings or network dependency.
export const productionDomain = 'invisibletextkit.com';
const defaults = {
  ga4: 'G-BDB8FEE0YP',
  clarity: 'zre055i6vi',
  plausible: {src: 'https://plausible.shipsolo.io/js/script.js', domain: productionDomain}
};

export function productionLocation(location) {
  return location?.hostname === productionDomain && (!location.protocol || location.protocol === 'https:');
}

const configured = value => typeof value === 'string' && value.trim() ? value.trim() : undefined;

// Resolve public IDs, never consent. Explicit opt-outs survive serialization into the page.
export function productionTags(siteConfig) {
  const input = siteConfig?.analyticsTags;
  const mode = siteConfig?.runtimePrivacy?.analytics;
  if (input === false || mode === 'none' || mode === false) return false;
  const tags = input && typeof input === 'object' && !Array.isArray(input) ? input : {};
  const result = {};
  for (const key of ['ga4', 'clarity']) {
    result[key] = tags[key] === false ? false : configured(tags[key]) || defaults[key];
  }
  const plausible = tags.plausible;
  if (plausible === false || plausible?.src === false || plausible?.domain === false) {
    result.plausible = false;
  } else {
    let src = configured(plausible?.src);
    try {
      if (new URL(src).protocol !== 'https:') src = undefined;
    } catch { src = undefined; }
    result.plausible = {src: src || defaults.plausible.src, domain: configured(plausible?.domain) || defaults.plausible.domain};
  }
  for (const key of ['gtm', 'cloudflare']) {
    const value = configured(tags[key]);
    if (value) result[key] = value;
  }
  return result;
}
