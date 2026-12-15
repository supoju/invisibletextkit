import {readFileSync, writeFileSync} from 'node:fs';
import {routes} from './routes-zalgo.mjs';
import {DEV, measurementEntry} from './worker-domain.mjs';
import release from './pt-br-release-overlay.json' with {type: 'json'};
import portuguese from './content/pt-BR.json' with {type: 'json'};

const asset = file => new URL('./dist/' + file, import.meta.url);
const escapeHtml = value => value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&#x27;');

function requireUnique(source, anchor) {
  if (!anchor || source.split(anchor).length !== 2) {
    throw new Error('Portuguese release anchor missing or duplicated: ' + anchor);
  }
}

function replaceOnce(source, anchor, replacement) {
  requireUnique(source, anchor);
  return source.replace(anchor, () => replacement);
}

// Update only the inherited Portuguese home. Entry pages are deliberately not
// changed until the canonical tool and its return links have been verified.
export function applyReleaseOverlay() {
  const {canonicalPath, inheritedPath, heading, returnLinks} = release;
  const homes = routes.filter(route => route.locale === 'pt-BR' && route.page === 'home');
  if (homes.length !== 1 || homes[0].path !== inheritedPath || homes[0].file !== 'pt-BR/index.html' ||
      routes.some(route => route.path === canonicalPath || route.path === canonicalPath + '/')) {
    throw new Error('Portuguese home route contract changed');
  }
  const {file} = homes[0];
  const original = readFileSync(asset(file), 'utf8');
  const entry = measurementEntry(original);
  if (!entry || entry !== measurementEntry(readFileSync(asset('index.html'), 'utf8'))) {
    throw new Error('Portuguese home measurement entry does not match the build');
  }
  const origin = 'https://' + DEV;
  const previous = origin + inheritedPath;
  const canonical = origin + canonicalPath;
  for (const marker of ['<html lang="pt-BR"', 'id="copy-form"', 'id="inspection"', 'src="/ui.mjs"',
    '<meta name="robots" content="noindex, nofollow">', '<link rel="canonical"',
    '<meta property="og:url"', '<link rel="alternate" hreflang="pt-BR"',
    `<link rel="alternate" hreflang="en" href="${origin}/">`, entry]) {
    requireUnique(original, marker);
  }

  let html = replaceOnce(original, '>' + escapeHtml(portuguese.blocks['home.h1']) + '</h1>',
    '>' + escapeHtml(heading) + '</h1>');
  for (const prefix of ['<link rel="canonical" href="', '<meta property="og:url" content="',
    '<link rel="alternate" hreflang="pt-BR" href="']) {
    html = replaceOnce(html, prefix + previous + '">', prefix + canonical + '">');
  }
  // Local navigation may also reference this home. Never rewrite support paths.
  html = html.replace(/href="\/pt-BR\/(?=["#?])/g, () => 'href="' + canonicalPath);
  const links = returnLinks.map(([path, label]) => {
    const target = new URL(path, origin);
    const route = routes.find(item => item.locale === 'en' && item.path === target.pathname);
    if (target.origin !== origin || !path.startsWith('/') || !route) {
      throw new Error('Invalid Portuguese return link: ' + path);
    }
    const destination = readFileSync(asset(route.file), 'utf8');
    if (target.hash) requireUnique(destination, 'id="' + target.hash.slice(1) + '"');
    return `<a href="${escapeHtml(path)}" hreflang="en">${escapeHtml(label)}</a>`;
  }).join(' · ');
  html = replaceOnce(html, '</footer>', '<p>' + links + '</p></footer>');
  requireUnique(html, entry);
  writeFileSync(asset(file), html);
  return [file];
}
