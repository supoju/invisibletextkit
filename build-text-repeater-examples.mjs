import {readFileSync, writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';

const filename = 'text-repeater.html';
const start = '<!-- text-repeater-examples:start -->';
const end = '<!-- text-repeater-examples:end -->';
const headings = [
  'Repeat a single character with no spaces',
  'Add a separator between copies'
];
const examples = [
  start,
  `<section><h2>${headings[0]}</h2>`,
  '<p>Type <code>A</code> in <strong>Your text</strong>. Set <strong>Number of copies</strong> to <code>3</code> and choose <strong>None</strong> under <strong>Between copies</strong>.</p>',
  '<p>Select <strong>Repeat &amp; Copy</strong> to generate and copy the full result:</p>',
  '<pre>AAA</pre>',
  '<p>The three letters sit together with no spaces.</p></section>',
  `<section><h2>${headings[1]}</h2>`,
  '<p>Keep <code>A</code> in <strong>Your text</strong> and leave <strong>Number of copies</strong> at <code>3</code>. Change only <strong>Between copies</strong> from <strong>None</strong> to <strong>Space</strong>.</p>',
  '<p>Select <strong>Repeat &amp; Copy</strong> again to generate and copy the full result:</p>',
  '<pre>A A A</pre>',
  '<p>Now there is one ordinary space between each pair of letters, with no space before the first A or after the last.</p></section>',
  end
].join('\n');

function unique(source, marker) {
  const index = source.indexOf(marker);
  if (index < 0 || index !== source.lastIndexOf(marker)) {
    throw new Error('Text Repeater anchor missing or duplicated: ' + marker);
  }
  return index;
}

function matchOne(source, pattern, label) {
  const matches = [...source.matchAll(pattern)];
  if (matches.length !== 1) throw new Error('Expected one Text Repeater ' + label + ', found ' + matches.length);
  return matches[0];
}

export function addTextRepeaterExamples(source) {
  const h1 = matchOne(source, /<h1\b[^>]*>[^<]*<\/h1>/g, 'H1');
  const intro = matchOne(source, /<p\b[^>]*\bclass="intro"[^>]*>[^<]*<\/p>/g, 'introduction');
  const details = matchOne(source, /<details\b[^>]*\bid="text-details"[^>]*>[\s\S]*?<\/details>/g, 'text details');
  const insertion = details.index + details[0].length;
  const ordered = ['<html lang="en"', '<title>', 'data-tool="repeater"', '<main ', h1[0],
    'class="text-workbench"', 'id="repeater-form"', 'id="repeat-input"', 'id="repeat-count"',
    'id="repeat-separator"', 'id="text-primary"', 'id="text-result"', 'id="text-copy"',
    'id="text-details"', 'id="text-measures"', '</main>'];
  let previous = -1;
  for (const marker of ordered) {
    const position = unique(source, marker);
    if (position <= previous) throw new Error('Misplaced Text Repeater anchor: ' + marker);
    previous = position;
  }
  if (!details[0].includes('id="text-measures"') || insertion >= previous) {
    throw new Error('Unsafe Text Repeater details boundary');
  }
  const present = source.includes(start) || source.includes(end);
  if (present) {
    unique(source, start);
    unique(source, end);
    if (!source.startsWith(examples + intro[0], insertion)) {
      throw new Error('Incomplete or misplaced Text Repeater examples');
    }
    for (const heading of headings) unique(source, heading);
    return source;
  }
  for (const heading of headings) {
    if (source.includes(heading)) throw new Error('Conflicting Text Repeater heading: ' + heading);
  }
  if (intro.index < h1.index + h1[0].length || intro.index + intro[0].length > source.indexOf('class="text-workbench"')) {
    throw new Error('Misplaced Text Repeater introduction');
  }
  // Move the complete original paragraph, keeping all tool and article bytes intact.
  return source.slice(0, intro.index) + source.slice(intro.index + intro[0].length, insertion) +
    examples + intro[0] + source.slice(insertion);
}

export function buildTextRepeaterExamples(root = new URL('./', import.meta.url)) {
  const page = new URL('./dist/' + filename, root);
  const inventory = new URL('./build-manifest-zalgo.json', root);
  const source = readFileSync(page, 'utf8');
  const html = addTextRepeaterExamples(source);
  const manifest = JSON.parse(readFileSync(inventory, 'utf8'));
  if (!manifest.files || !Object.hasOwn(manifest.files, filename)) {
    throw new Error('Missing English Text Repeater in build inventory');
  }
  const hash = createHash('sha256').update(html).digest('hex');
  if (html !== source) writeFileSync(page, html);
  if (manifest.files[filename] !== hash) {
    manifest.files[filename] = hash;
    writeFileSync(inventory, JSON.stringify(manifest, null, 2));
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) buildTextRepeaterExamples();
