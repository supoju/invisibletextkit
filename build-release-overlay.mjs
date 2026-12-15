import {readFileSync, writeFileSync} from 'node:fs';
import {routes} from './routes-zalgo.mjs';
import {DEV, measurementEntry} from './worker-domain.mjs';
import release from './pt-br-release-overlay.json' with {type: 'json'};
import portuguese from './content/pt-BR.json' with {type: 'json'};
import cleaner from './text-cleaner-release-overlay.json' with {type: 'json'};
import {clean, defaultOptions} from './dist/text-engine.mjs';

const asset = file => new URL('./dist/' + file, import.meta.url);
const escapeHtml = value => value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&#x27;');

function requireUnique(source, anchor) {
  if (!anchor || source.split(anchor).length !== 2) {
    throw new Error('Release overlay anchor missing or duplicated: ' + anchor);
  }
}

function replaceOnce(source, anchor, replacement) {
  requireUnique(source, anchor);
  return source.replace(anchor, () => replacement);
}

function singleMatch(source, pattern, label) {
  const matches = [...source.matchAll(pattern)];
  if (matches.length !== 1) throw new Error('Expected one ' + label + ', found ' + matches.length);
  return matches[0];
}

const visibleCharacters = new Map([
  [' ', '\\u0020'], ['\t', '\\t'], ['\r', '\\r'], ['\n', '\\n'],
  ['\u00a0', '\\u00A0'], ['\u200b', '\\u200B']
]);
const show = text => escapeHtml(Array.from(text, char => visibleCharacters.get(char) ?? char).join(''));

function renderExamples(source) {
  const controls = [...source.matchAll(/<input\b[^>]*\bdata-option="([^"]+)"[^>]*>/g)].map(match => match[1]);
  const defaults = defaultOptions();
  if (controls.length !== Object.keys(defaults).length || new Set(controls).size !== controls.length ||
      controls.some(key => !Object.hasOwn(defaults, key) || defaults[key] !== false)) {
    throw new Error('Cleaner controls do not match the built engine');
  }
  const examples = cleaner.examples.map(({heading, operation, options: enabled, input, output, explanation}) => {
    const options = defaultOptions();
    for (const key of enabled) {
      if (!Object.hasOwn(options, key) || options[key]) throw new Error('Invalid cleaner option: ' + key);
      options[key] = true;
    }
    const result = clean({tool: 'cleaner', input, options});
    if (result.ok !== true || result.text !== output) throw new Error('Cleaner example mismatch: ' + heading);
    return `<h3>${escapeHtml(heading)}</h3><p>Options: ${escapeHtml(operation)}</p>` +
      `<p>Input: <code>${show(input)}</code></p><p>Output: <code>${show(result.text)}</code></p>` +
      `<p>${escapeHtml(explanation)}</p>`;
  });
  return '<p>These examples use visible labels for real characters, not literal text to type. ' +
    '<code>\\u0020</code> is an ordinary space, <code>\\t</code> a tab, <code>\\r</code> a carriage return (CR), ' +
    '<code>\\n</code> a line feed (LF), <code>\\u00A0</code> a non-breaking space and <code>\\u200B</code> a zero-width space. ' +
    'Only the listed options are on.</p>' + examples.join('');
}

// Keep the generated heading, section attributes and neighboring tool regions.
function replaceSectionBody(source, headingPattern, body, label) {
  const heading = singleMatch(source, headingPattern, label);
  const start = heading.index + heading[0].length;
  const end = source.indexOf('</section>', start);
  const oldBody = source.slice(start, end);
  if (end < start || /<(?:section|h2|form|textarea|button|input|script|main|footer)\b|Related tools|href="\/narrow-no-break-space"/i.test(oldBody)) {
    throw new Error('Unsafe cleaner section boundary: ' + label);
  }
  return source.slice(0, start) + body + source.slice(end);
}

function updateCleaner(source) {
  const title = escapeHtml(cleaner.title), description = escapeHtml(cleaner.description);
  let html = replaceOnce(source, singleMatch(source, /<title>[^<]*<\/title>/g, 'cleaner title')[0], `<title>${title}</title>`);
  for (const [attribute, value] of [['name="description"', description], ['property="og:title"', title], ['property="og:description"', description]]) {
    const tags = [...html.matchAll(/<meta\b[^>]*>/g)].filter(match => match[0].includes(attribute));
    const tag = `<meta ${attribute} content="${value}">`;
    if (tags.length === 0 && attribute.startsWith('property=')) html = replaceOnce(html, '</head>', tag + '</head>');
    else {
      if (tags.length !== 1) throw new Error('Unexpected cleaner metadata: ' + attribute);
      html = replaceOnce(html, tags[0][0], tag);
    }
  }
  const intro = singleMatch(html, /<p\b[^>]*\bclass="intro"[^>]*>[\s\S]*?<\/p>/g, 'cleaner introduction');
  html = replaceOnce(html, intro[0], `<p class="intro">${escapeHtml(cleaner.intro)}</p>`);
  html = replaceSectionBody(html, /<h2\b[^>]*>[^<]*\bexamples?\b[^<]*<\/h2>/gi, renderExamples(source), 'cleaner examples');
  const faq = cleaner.faq.map(([question, answer]) => `<h3>${escapeHtml(question)}</h3><p>${escapeHtml(answer)}</p>`).join('');
  const check = '<p><a href="/#inspect">Check pasted text for invisible characters on the homepage</a>. ' +
    'Copy a short sample and paste it manually into the check field. Open Detailed information to see up to 50 code points. ' +
    'The check runs in your browser. It does not read your clipboard automatically or upload the text.</p>';
  html = replaceSectionBody(html, /<h2\b[^>]*>[^<]*(?:\bFAQs?\b|frequently asked questions)[^<]*<\/h2>/gi, faq + check, 'cleaner FAQ');
  for (const marker of ['id="cleaner-form"', 'id="clean-input"', 'id="text-result"', 'id="text-copy"',
    'id="text-select"', 'id="text-status"', 'src="/text-ui.mjs"', 'Related tools']) requireUnique(html, marker);
  return html;
}

function addPortugueseEntry(source, file, origin) {
  const {canonicalPath, inheritedPath} = release;
  let html = source.replace(/href="([^"]*)"/g, (attribute, href) => {
    const prefix = href.startsWith(origin + '/') ? origin : '';
    const path = href.slice(prefix.length);
    const base = path.split(/[?#]/, 1)[0];
    if (![inheritedPath, inheritedPath.slice(0, -1), canonicalPath + '/'].includes(base)) return attribute;
    return `href="${prefix}${canonicalPath}${path.slice(base.length)}"`;
  });
  if (file === 'index.html') {
    requireUnique(html, `<link rel="alternate" hreflang="pt-BR" href="${origin}${canonicalPath}">`);
    requireUnique(html, `<a lang="pt-BR" hreflang="pt-BR" href="${canonicalPath}">`);
    requireUnique(html, 'id="inspect"');
    singleMatch(html, /<textarea\b[^>]*\bid="inspection"[^>]*>/g, 'home paste field');
  }
  // The English-only cleaner and repeater are not translations of the home tool.
  const link = `<a href="${canonicalPath}" lang="pt-BR" hreflang="pt-BR">${escapeHtml(portuguese.name)} — caractere invisível</a>`;
  return replaceOnce(html, '</main>', `<p class="wrap">Copy invisible text in Brazilian Portuguese: ${link}.</p></main>`);
}

// Validate the tool and all linked destinations before writing any entry page.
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
  singleMatch(html, /<form\b[^>]*\bid="copy-form"[^>]*>/g, 'Portuguese copy form');
  singleMatch(html, /<textarea\b[^>]*\bid="inspection"[^>]*>/g, 'Portuguese paste field');
  const documents = new Map([[file, html]]);
  for (const entryFile of release.entryPages) {
    const route = routes.find(item => item.locale === 'en' && item.file === entryFile);
    if (!route || documents.has(entryFile)) throw new Error('Invalid entry page: ' + entryFile);
    const source = readFileSync(asset(entryFile), 'utf8');
    const updated = entryFile === 'text-cleaner.html' ? updateCleaner(source) : source;
    const linked = addPortugueseEntry(updated, entryFile, origin);
    requireUnique(linked, entry);
    requireUnique(linked, 'href="/narrow-no-break-space"');
    documents.set(entryFile, linked);
  }
  for (const required of ['index.html', 'text-repeater.html', 'text-cleaner.html']) {
    if (!documents.has(required)) throw new Error('Missing entry page: ' + required);
  }
  for (const [filename, document] of documents) writeFileSync(asset(filename), document);
  return [...documents.keys()];
}
