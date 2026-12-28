import {readFileSync, writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {routes} from './routes-zalgo.mjs';
import {clean, defaultOptions} from './dist/text-engine.mjs';
import release from './text-cleaner-release-overlay.json' with {type: 'json'};

const filename = 'text-cleaner.html';
const start = '<!-- text-cleaner-example:start -->';
const end = '<!-- text-cleaner-example:end -->';
const heading = 'Clean up spacing around a heading and emoji';
const input = '📌 Team   notes\n\nRoom   4';
const output = '📌 Team notes\nRoom 4';
const options = {...defaultOptions(), collapse_ascii_space: true, remove_blank_lines: true};
const result = clean({tool: 'cleaner', input, options});
if (!result.ok || result.text !== output) throw new Error('Text Cleaner example does not match the built engine');

function unique(source, anchor) {
  const index = source.indexOf(anchor);
  if (index < 0 || index !== source.lastIndexOf(anchor)) throw new Error('Text Cleaner anchor missing or duplicated: ' + anchor);
  return index;
}

function one(source, pattern, label) {
  const matches = [...source.matchAll(pattern)];
  if (matches.length !== 1) throw new Error('Expected one Text Cleaner ' + label + ', found ' + matches.length);
  return matches[0];
}

// The technical note about UTF-16 units is not an emoji preservation claim.
export function emojiNotes(source) {
  const text = source.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ');
  return text.split(/[.!?]+/).filter(sentence => /\bemojis?\b/i.test(sentence) &&
    /\b(?:keep(?:s|ing)?|kept|preserv(?:e|es|ed|ing)|retain(?:s|ed)?|remain(?:s|ed)?|stay(?:s|ed)?|unchanged|intact|does not remove|not removed|won’t remove|won't remove)\b/i.test(sentence));
}

function example(existingNote) {
  return [
    start,
    '<section data-cleaner-example="heading-spacing">',
    `<h3>${heading}</h3>`,
    '<p>Original text:</p>',
    `<pre>${input}</pre>`,
    '<p>Select only <strong>Merge repeated spaces</strong> and <strong>Remove blank lines</strong>, then click <strong>Clean text</strong>.</p>',
    '<p>Result:</p>',
    `<pre>${result.text}</pre>`,
    '<p>Cleaning plain text cannot change the font size of a heading.' + (existingNote ? '' : ' Text Cleaner keeps the emoji.') + '</p>',
    '<p><a href="#clean-input">Return to the input</a> to compare the original with the result, then click <strong>Copy result</strong>.</p>',
    '</section>',
    end
  ].join('\n');
}

// Only an entire plain pre block containing the old single-line A/B pair is
// eligible. Never match the tab, line-ending or invisible-character examples.
function legacyPairs(body) {
  const space = String.raw`(?: |\\u0020)`;
  const before = `${space}*A${space}{2,}B${space}*`;
  const after = `A${space}B`;
  const pair = new RegExp(`^(?:Input: *|Before: *)?[“"']?${before}[”"']? *(?:→|->|-&gt;|=&gt;|⇒|\\n(?:Output|After|Result): *) *(?:Output: *|After: *|Result: *)?[“"']?${after}[”"']?$`, 'i');
  const matches = [];
  for (const match of body.matchAll(/<pre>([^<]*)<\/pre>/g)) {
    if (pair.test(match[1])) matches.push(match);
  }
  const separate = new RegExp(`<pre>(?:Input: *|Before: *)?${before}</pre>\\s*<pre>(?:Output: *|After: *|Result: *)?${after}</pre>`, 'g');
  matches.push(...body.matchAll(separate));
  return matches;
}

// The release overlay replaces the inherited example section wholesale. In
// that known state there is no inherited pre to remove. Recognize its exact
// four-example body, including the visible-character legend, before inserting
// the real-whitespace example ahead of the legend. Never replace those cards.
function releaseBody() {
  const escape = value => value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&#x27;');
  const labels = new Map([[' ', '\\u0020'], ['\t', '\\t'], ['\r', '\\r'], ['\n', '\\n'], ['\u00a0', '\\u00A0'], ['\u200b', '\\u200B']]);
  const show = value => escape(Array.from(value, char => labels.get(char) ?? char).join(''));
  const headings = ['Ordinary spaces and tabs', 'Empty and whitespace-only lines', 'Mixed line endings', 'Lines that only look blank'];
  if (release.examples.length !== headings.length || release.examples.some((item, i) => item.heading !== headings[i])) {
    throw new Error('Unrecognized Text Cleaner release examples');
  }
  return '<p>These examples use visible labels for real characters, not literal text to type. ' +
    '<code>\\u0020</code> is an ordinary space, <code>\\t</code> a tab, <code>\\r</code> a carriage return (CR), ' +
    '<code>\\n</code> a line feed (LF), <code>\\u00A0</code> a non-breaking space and <code>\\u200B</code> a zero-width space. ' +
    'Only the listed options are on.</p>' + release.examples.map(item =>
      `<h3>${escape(item.heading)}</h3><p>Options: ${escape(item.operation)}</p>` +
      `<p>Input: <code>${show(item.input)}</code></p><p>Output: <code>${show(item.output)}</code></p>` +
      `<p>${escape(item.explanation)}</p>`).join('');
}

export function updateTextCleanerExample(source) {
  let previous = -1;
  for (const anchor of ['<html lang="en"', 'data-tool="cleaner"', '<main ', '</h1>', 'class="text-workbench"', 'id="cleaner-form"', 'id="clean-input"', 'data-option="collapse_ascii_space"', 'data-option="remove_blank_lines"', 'id="text-primary"', 'id="text-result"', 'id="text-copy"', 'id="text-details"', 'id="text-measures"', 'id="tool-article"', 'Related tools', '</main>']) {
    const position = unique(source, anchor);
    if (position <= previous) throw new Error('Misplaced Text Cleaner anchor: ' + anchor);
    previous = position;
  }
  one(source, /<textarea\b[^>]*\bid="clean-input"[^>]*>/g, 'input textarea');
  const article = one(source, /<article\b[^>]*\bid="tool-article"[^>]*>[\s\S]*?<\/article>/g, 'article');
  const title = one(article[0], /<h2\b[^>]*>[^<]*\bexamples?\b[^<]*<\/h2>/gi, 'examples heading');
  const from = article.index + title.index + title[0].length;
  const boundary = source.slice(from).search(/<\/section>|<h2\b|<\/article>/i);
  if (boundary < 0 || from + boundary > source.indexOf('Related tools')) throw new Error('Unsafe Text Cleaner example boundary');
  // A previously inserted nested section must not truncate the search range.
  const present = source.includes(start) || source.includes(end);
  if (present) {
    const first = unique(source, start), last = unique(source, end);
    unique(source, heading);
    if (first < from || first >= from + boundary || last <= first || last >= article.index + article[0].length) throw new Error('Misplaced Text Cleaner example');
    const outside = source.slice(0, first) + source.slice(last + end.length);
    const expected = example(emojiNotes(outside).length === 1);
    if (source.slice(first, last + end.length) !== expected || emojiNotes(source).length !== 1) throw new Error('Incomplete Text Cleaner example');
    const rest = outside.slice(from).split(/<\/section>|<h2\b|<\/article>/i, 1)[0];
    if (legacyPairs(rest).length) throw new Error('Conflicting Text Cleaner legacy example');
    return source;
  }
  if (source.includes(heading) || source.includes('data-cleaner-example="heading-spacing"')) throw new Error('Conflicting Text Cleaner example');
  const body = source.slice(from, from + boundary);
  const pairs = legacyPairs(body);
  let offset, length;
  if (pairs.length === 1) {
    offset = from + pairs[0].index;
    length = pairs[0][0].length;
  } else if (!pairs.length && body === releaseBody()) {
    offset = from;
    length = 0;
  } else {
    throw new Error('Missing or ambiguous Text Cleaner A B example; refusing to overwrite article content');
  }
  const retained = source.slice(0, offset) + source.slice(offset + length);
  const notes = emojiNotes(retained);
  if (notes.length > 1) throw new Error('Duplicate existing Text Cleaner emoji preservation notes');
  let html = source.slice(0, offset) + example(notes.length === 1) + source.slice(offset + length);

  // Keep a short owner-written hint in place. Move only the known long release
  // introduction, intact, below the workbench rather than deleting its answer.
  const intro = one(html, /<p\b[^>]*\bclass="intro"[^>]*>[^<]*<\/p>/g, 'introduction');
  if (intro.index < html.indexOf('class="text-workbench"') && intro[0] === `<p class="intro">${release.intro}</p>`) {
    const details = one(html, /<details\b[^>]*\bid="text-details"[^>]*>[\s\S]*?<\/details>/g, 'technical details');
    const insertion = details.index + details[0].length;
    html = html.slice(0, intro.index) + html.slice(intro.index + intro[0].length, insertion) + intro[0] + html.slice(insertion);
  }
  return html;
}

export function buildTextCleanerExample(root = new URL('./', import.meta.url)) {
  const targets = routes.filter(route => route.path === '/text-cleaner');
  if (targets.length !== 1 || targets[0].locale !== 'en' || targets[0].file !== filename || targets[0].page !== 'text-cleaner') {
    throw new Error('Unexpected English Text Cleaner route mapping');
  }
  const page = new URL('./dist/' + filename, root);
  const inventory = new URL('./build-manifest-zalgo.json', root);
  const source = readFileSync(page, 'utf8');
  const manifest = JSON.parse(readFileSync(inventory, 'utf8'));
  if (!manifest.files || !Object.hasOwn(manifest.files, filename)) throw new Error('Missing Text Cleaner in build inventory');
  const html = updateTextCleanerExample(source);
  if (updateTextCleanerExample(html) !== html) throw new Error('Non-idempotent Text Cleaner example');
  const hash = createHash('sha256').update(html).digest('hex');
  if (html !== source) writeFileSync(page, html);
  if (manifest.files[filename] !== hash) {
    manifest.files[filename] = hash;
    writeFileSync(inventory, JSON.stringify(manifest, null, 2));
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) buildTextCleanerExample();
