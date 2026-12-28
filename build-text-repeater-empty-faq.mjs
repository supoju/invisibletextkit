import {readFileSync, writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {addTextRepeaterExamples} from './build-text-repeater-examples.mjs';
import {messages} from './dist/text-copy.mjs';
import {createTextSession} from './dist/text-session.mjs';

const filename = 'text-repeater.html';
const start = '<!-- text-repeater-empty-faq:start -->';
const end = '<!-- text-repeater-empty-faq:end -->';
const heading = 'Why does my repeated text look empty?';
const examplesEnd = '<!-- text-repeater-examples:end -->';

// Exercise the same session action and message lookup used by text-ui.mjs.
function emptyInputFeedback() {
  let state;
  const unexpectedWrite = () => { throw new Error('Empty Text Repeater input attempted to copy'); };
  const session = createTextSession('repeater', {
    render(value) { state = value; },
    modernWrite: unexpectedWrite, legacyWrite: unexpectedWrite,
    select: () => false, schedule: unexpectedWrite, cancel() {}
  });
  try {
    session.render();
    if (state?.input !== '') throw new Error('Unexpected initial Text Repeater input');
    session.dispatch({type: 'compute', trusted: true, modern: true});
    const message = messages[state?.message];
    if (state?.message !== 'invalid.input_empty' || typeof message !== 'string' || !message.trim()) {
      throw new Error('Missing or unexpected Text Repeater empty-input feedback');
    }
    return message.replace('{count}', state.count);
  } finally {
    session.destroy();
  }
}

const feedback = emptyInputFeedback().replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
const faq = [
  start,
  `<section><h2>${heading}</h2>`,
  `<p>If <strong>Your text</strong> is empty, selecting <strong>Repeat &amp; Copy</strong> shows “${feedback}”</p>`,
  '<p>An invisible character such as Hangul Filler (<code>U+3164</code>) looks blank even when it’s there. Repeating it gives you more invisible characters, not an empty result.</p>',
  '<ol>',
  '<li>Follow the home page link and select <strong>Copy 1</strong> to copy one <code>U+3164</code>. Wait for confirmation.</li>',
  '<li>Return to Text Repeater and paste once into the empty <strong>Your text</strong> field.</li>',
  '<li>Set <strong>Number of copies</strong> to <code>2</code> and choose <strong>None</strong> under <strong>Between copies</strong>. Select <strong>Repeat &amp; Copy</strong> and wait for confirmation.</li>',
  '<li>Go back to the home page and paste once into the empty <strong>Your test text</strong> field. The paste check should show <strong>2 target characters</strong> (<code>U+3164</code>) and <strong>0 ordinary spaces</strong>.</li>',
  '</ol>',
  '<p>If the count is different, check that your original input contains exactly one <code>U+3164</code> and no extra characters. Make sure <strong>Between copies</strong> is set to <strong>None</strong>, then repeat and check again.</p></section>',
  end
].join('\n');

function unique(source, marker) {
  const index = source.indexOf(marker);
  if (index < 0 || index !== source.lastIndexOf(marker)) {
    throw new Error('Text Repeater FAQ anchor missing or duplicated: ' + marker);
  }
  return index;
}

export function addTextRepeaterEmptyFaq(source) {
  // Validate the previous overlay without moving or rewriting its introduction.
  unique(source, examplesEnd);
  if (addTextRepeaterExamples(source) !== source) {
    throw new Error('Text Repeater FAQ requires the existing examples overlay');
  }
  const intro = source.match(/<p\b[^>]*\bclass="intro"[^>]*>[^<]*<\/p>/g);
  if (intro?.length !== 1) throw new Error('Expected one Text Repeater FAQ introduction anchor');
  const boundary = examplesEnd + intro[0];
  const insertion = unique(source, boundary) + boundary.length;
  const mainEnd = unique(source, '</main>');
  if (insertion >= mainEnd || !/<a\b[^>]*\bhref="\/"[^>]*>/i.test(source)) {
    throw new Error('Unsafe Text Repeater FAQ boundary or missing existing home link');
  }
  if (source.includes(start) || source.includes(end)) {
    const first = unique(source, start);
    const last = unique(source, end);
    unique(source, heading);
    if (first !== insertion || last + end.length > mainEnd || source.slice(first, last + end.length) !== faq) {
      throw new Error('Incomplete or misplaced Text Repeater FAQ');
    }
    return source;
  }
  if (source.includes(heading)) throw new Error('Conflicting Text Repeater FAQ heading');
  return source.slice(0, insertion) + faq + source.slice(insertion);
}

export function buildTextRepeaterEmptyFaq(root = new URL('./', import.meta.url)) {
  const page = new URL('./dist/' + filename, root);
  const inventory = new URL('./build-manifest-zalgo.json', root);
  const source = readFileSync(page, 'utf8');
  const html = addTextRepeaterEmptyFaq(source);
  const manifest = JSON.parse(readFileSync(inventory, 'utf8'));
  if (!manifest.files || !Object.hasOwn(manifest.files, filename)) {
    throw new Error('Missing English Text Repeater FAQ page in build inventory');
  }
  const hash = createHash('sha256').update(html).digest('hex');
  if (html !== source) writeFileSync(page, html);
  if (manifest.files[filename] !== hash) {
    manifest.files[filename] = hash;
    writeFileSync(inventory, JSON.stringify(manifest, null, 2));
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) buildTextRepeaterEmptyFaq();
