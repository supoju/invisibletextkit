import {createHash} from 'node:crypto';
import {readFileSync, writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {routes} from './routes-zalgo.mjs';

const path = '/zalgo-text-generator';
const file = 'zalgo-text-generator/index.html';
const hash = value => createHash('sha256').update(value).digest('hex');
const title = '<h1 itemprop="name">Zalgo Text Generator</h1>';
const intro = '<p class="fancy-intro" itemprop="description">';
const article = '<article><h2>How to make Zalgo text</h2>';
const boundary = '</noscript></section></div><p class="privacy-note">Your text is processed in this browser, not uploaded or saved. <a href="/privacy">Privacy</a></p>';
const question = 'Can I remove Zalgo effects here?';
const example = 'Try the same input at Light and 0';
const hint = '<p id="zalgo-zero-guide-hint">Set intensity to 0 to copy your input unchanged.</p>';
const guide = '<section id="zalgo-zero-guide" aria-labelledby="zalgo-zero-guide-question">' +
  `<h2 id="zalgo-zero-guide-question">${question}</h2>` +
  '<p>No. At intensity 0, the generator adds no new combining marks, but it does not remove marks already in your input. To copy plain text, start with the original unmarked text.</p>' +
  '</section><section id="zalgo-zero-guide-example" aria-labelledby="zalgo-zero-guide-steps">' +
  `<h2 id="zalgo-zero-guide-steps">${example}</h2>` +
  '<ol><li><a href="#zalgo-input">Go back to the generator</a> and click <strong>Use example</strong> to load editable text. Choose <strong>Light</strong> and click <strong>Copy text</strong>. The copy includes added combining marks.</li>' +
  '<li>Without editing the input, move the intensity slider to <strong>0</strong> and click <strong>Copy text</strong> again. This time the copy matches the input exactly.</li>' +
  '<li>To check text that already has effects, copy the Light result again, set intensity to <strong>0</strong>, and paste that copied result into the input box. Click <strong>Copy text</strong> again: the marks you pasted are still there.</li></ol></section>';

function unique(source, anchor) {
  const index = source.indexOf(anchor);
  if (index < 0 || index !== source.lastIndexOf(anchor)) {
    throw new Error(`Zalgo zero guide: missing or duplicate anchor: ${anchor}`);
  }
  return index;
}

function insert(source) {
  if (['id="zalgo-zero-guide', question, example].some(marker => source.includes(marker))) {
    throw new Error('Zalgo zero guide: conflicting or partial insertion');
  }
  let previous = -1;
  for (const anchor of [
    '<html lang="en">', 'src="/zalgo/ui.mjs"', '<body class="zalgo-page">',
    'itemtype="https://schema.org/WebApplication">', title, intro,
    '<div class="zalgo-workbench"><section class="zalgo-input-card"',
    '<textarea id="zalgo-input"', '<button type="button" disabled id="zalgo-example">Use example</button>',
    '<input id="zalgo-intensity" disabled type="range" min="0" max="4" step="1" value="1"',
    'data-level="1" aria-pressed="true">Light</button>',
    '<section class="zalgo-output-card"', 'id="zalgo-output"',
    '<button type="button" disabled id="zalgo-copy">Copy text</button>', boundary, article, '</main>'
  ]) {
    const position = unique(source, anchor);
    if (position <= previous) throw new Error(`Zalgo zero guide: misplaced anchor: ${anchor}`);
    previous = position;
  }
  unique(source, 'id="zalgo-input"');
  unique(source, '</h1>');
  unique(source, '<article>');
  if (!source.includes(title + intro) || !source.includes(boundary + article)) {
    throw new Error('Zalgo zero guide: unrecognized heading or tool boundary');
  }
  return source.replace(title, () => title + hint)
    .replace(article, () => '<article>' + guide + article.slice('<article>'.length));
}

export function updateZalgoZeroGuide(source) {
  if (!source.includes(hint) && !source.includes(guide)) return insert(source);
  unique(source, hint);
  unique(source, guide);
  if (insert(source.replace(hint, '').replace(guide, '')) !== source) {
    throw new Error('Zalgo zero guide: misplaced insertion');
  }
  return source;
}

export function buildZalgoZeroGuide(root = new URL('./', import.meta.url)) {
  const matches = routes.filter(route => route.path === path || route.file === file);
  if (matches.length !== 1 || matches[0].path !== path || matches[0].file !== file ||
      matches[0].locale !== 'en' || matches[0].page !== 'zalgo-text-generator') {
    throw new Error('Zalgo zero guide: unexpected English route mapping');
  }
  const target = new URL('./dist/' + file, root);
  const inventory = new URL('./build-manifest-zalgo.json', root);
  const source = readFileSync(target, 'utf8');
  const manifest = JSON.parse(readFileSync(inventory, 'utf8'));
  if (manifest.files?.[file] !== hash(source)) {
    throw new Error('Zalgo zero guide: missing or stale target inventory hash');
  }
  const html = updateZalgoZeroGuide(source);
  if (html === source) return;
  writeFileSync(target, html);
  manifest.files[file] = hash(html);
  writeFileSync(inventory, JSON.stringify(manifest, null, 2));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) buildZalgoZeroGuide();
