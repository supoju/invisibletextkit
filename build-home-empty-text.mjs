import {readFileSync, writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {generate, inspect} from './app/src/core.mjs';

const anchor = '<section id="how-it-works">';
const start = '<!-- home-empty-text:start -->';
const end = '<!-- home-empty-text:end -->';
const headings = [
  'Keep the copier and paste check first',
  'Is blank text actually empty?',
  'Check what sits between A and B',
  'Try it in the paste check'
];

const blank = generate({character_id: 'hangul_filler', quantity_raw: '1', generation_revision: 0}).snapshot.output;
if (blank !== '\u3164') throw new Error('Unexpected home copy character');

function example(label, text) {
  const result = inspect({text});
  const points = result.displayed_code_points.map(row => row.code_point);
  if (result.error || result.truncated || points.length !== result.code_point_count) {
    throw new Error('Invalid home paste example: ' + label);
  }
  return `<li><strong>${label}:</strong> <code>${text}</code><br>Code points: ${result.code_point_count}. In order: <code>${points.join(' → ')}</code>.</li>`;
}

const tutorial = [
  start,
  `<section id="empty-text"><h2>${headings[0]}</h2>`,
  '<p>Use the <a href="#copy">copier</a> to get one blank character, then use the <a href="#inspect">paste check</a> to see what you actually pasted. The check runs in your browser and only examines the text you enter in the field.</p></section>',
  `<section id="empty-text-meaning"><h2>${headings[1]}</h2>`,
  '<p>An empty string contains 0 code points. A field that looks blank is not necessarily empty. Click <strong>Copy 1</strong>, then manually paste once into the empty <strong>Your test text</strong> field. The paste check shows one circle (○). Open <strong>Detailed information</strong> to see that the field contains 1 code point: <code>U+3164</code> (Hangul Filler). Click <strong>Clear</strong> to see 0 code points again.</p>',
  '<p>Matching counts do not mean the characters are the same. When you copy blank space with this tool, you copy an invisible character (<code>U+3164</code>), not the ordinary space (<code>U+0020</code>) you type with the space bar. Try this blank space copy and paste comparison:</p>',
  '<ol>',
  '<li>Click <strong>Copy 3</strong>, wait for confirmation, then manually paste once into the empty <strong>Your test text</strong> field. The paste check shows <code>○○○</code>: <code>U+3164 → U+3164 → U+3164</code>.</li>',
  '<li>Click <strong>Clear</strong>, then click <strong>Copy 1</strong> just once. Wait for confirmation, manually paste into the field, press the space bar once, then paste again without copying again. The paste check shows <code>○◆○</code>.</li>',
  '</ol>',
  '<p>Both inputs contain 3 code points and 3 UTF-16 code units. Open <strong>Detailed information</strong> to confirm the second sequence: <code>U+3164 → U+0020 → U+3164</code>. The middle character is an ordinary space. The ◆ mark only means another code point, so the mark alone cannot identify an ordinary space.</p></section>',
  `<section id="empty-text-example"><h2>${headings[2]}</h2>`,
  '<p>Start with two letters and insert one Hangul Filler between them. The second example contains the actual character, not the letters and digits of its Unicode label.</p>',
  '<ul>',
  example('Before', 'AB'),
  example('After', `A${blank}B`),
  '</ul>',
  '<p>The letters stay in the same order. The new middle entry, <code>U+3164</code>, accounts for the increase from 2 to 3 code points.</p></section>',
  `<section id="empty-text-steps"><h2>${headings[3]}</h2>`,
  '<ol>',
  '<li>Choose <strong>Copy 1</strong> in the copier above and wait for the copied message.</li>',
  '<li>Under <strong>Check what you copied</strong>, clear <strong>Your test text</strong> and type <code>AB</code> with no spaces. Open <strong>Detailed information</strong> to see 2 code points in the Code point list.</li>',
  '<li>Place the cursor between A and B and paste once using your device’s Paste command. Do not press the space bar.</li>',
  '<li>Check that the list now has 3 entries, with <strong>U+3164 — Hangul Filler</strong> between the two letters. The summary should show 1 target character, 0 ordinary spaces and 2 other code points.</li>',
  '</ol></section>',
  end
].join('\n');

function uniquePosition(source, marker) {
  const position = source.indexOf(marker);
  if (position < 0 || position !== source.lastIndexOf(marker)) {
    throw new Error('Home empty text anchor missing or duplicated: ' + marker);
  }
  return position;
}

export function addHomeEmptyText(source) {
  const insertion = uniquePosition(source, anchor);
  const mainEnd = uniquePosition(source, '</main>');
  if (insertion >= mainEnd) throw new Error('Home empty text anchor outside main');
  for (const marker of ['<html lang="en"', 'data-home-copy', 'id="copy"', 'id="copy-form"',
    'data-copy="tool.quick.one"', 'id="inspect"', 'id="inspection"', 'id="code-points"']) {
    if (uniquePosition(source, marker) >= insertion) {
      throw new Error('Home tool must precede empty text tutorial: ' + marker);
    }
  }

  // An existing overlay must be intact and at its original insertion point.
  const present = source.includes(start) || source.includes(end);
  if (present) {
    const first = uniquePosition(source, start);
    const last = uniquePosition(source, end);
    if (last + end.length !== insertion || source.slice(first, insertion) !== tutorial) {
      throw new Error('Incomplete or misplaced home empty text tutorial');
    }
  }
  const original = present ? source.replace(tutorial, '') : source;
  for (const marker of [...headings, 'id="empty-text"', 'id="empty-text-meaning"', 'id="empty-text-example"', 'id="empty-text-steps"']) {
    if (original.includes(marker)) throw new Error('Conflicting home empty text content: ' + marker);
  }
  return present ? source : source.slice(0, insertion) + tutorial + source.slice(insertion);
}

export function buildHomeEmptyText(root = new URL('./', import.meta.url)) {
  const home = new URL('./dist/index.html', root);
  const inventory = new URL('./build-manifest-zalgo.json', root);
  const source = readFileSync(home, 'utf8');
  const html = addHomeEmptyText(source);
  const manifest = JSON.parse(readFileSync(inventory, 'utf8'));
  if (!manifest.files || !Object.hasOwn(manifest.files, 'index.html')) {
    throw new Error('Missing English home in build inventory');
  }
  const hash = createHash('sha256').update(html).digest('hex');
  if (html !== source) writeFileSync(home, html);
  if (manifest.files['index.html'] !== hash) {
    manifest.files['index.html'] = hash;
    writeFileSync(inventory, JSON.stringify(manifest, null, 2));
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) buildHomeEmptyText();
