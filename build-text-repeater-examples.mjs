import {readFileSync, writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';

const filename = 'text-repeater.html';
const start = '<!-- text-repeater-examples:start -->';
const end = '<!-- text-repeater-examples:end -->';
const heading = 'Repeat one character with or without spaces';
const examples = [
  start,
  `<section><h2>${heading}</h2>`,
  '<p>For a simple character repeat, type <code>A</code> in <strong>Your text</strong> and set <strong>Number of copies</strong> to <code>3</code>.</p>',
  '<p>Under <strong>Between copies</strong>, choose <strong>None</strong> for no spaces or <strong>Space</strong> for a single space between letters. Select <strong>Repeat &amp; Copy</strong> to generate and copy the result with the text repeater.</p>',
  '<div class="repeat-settings">',
  '<strong>No spaces</strong><strong>One space</strong>',
  '<pre>AAA</pre><pre>A A A</pre>',
  '</div>',
  '<p>Neither result has a trailing space.</p></section>',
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
    unique(source, heading);
    return source;
  }
  if (source.includes(heading)) throw new Error('Conflicting Text Repeater heading: ' + heading);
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
