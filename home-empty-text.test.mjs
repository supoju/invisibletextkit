import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {runInNewContext} from 'node:vm';
import {addHomeEmptyText, buildHomeEmptyText} from './build-home-empty-text.mjs';
import {event, initialState, reduceCopy, inspect, summarizePaste} from './app/src/core.mjs';
import registry from './contracts/character-registry.json' with {type: 'json'};
import english from './content/en.json' with {type: 'json'};

const read = file => readFileSync(new URL(file, import.meta.url), 'utf8');
const built = read('./dist/index.html');
const marker = /<!-- home-empty-text:start -->[\s\S]*?<!-- home-empty-text:end -->/g;
const original = built.replace(marker, '');
const headings = [
  'Keep the copier and paste check first',
  'Is blank text actually empty?',
  'Check what sits between A and B',
  'Try it in the paste check'
];
const hash = value => createHash('sha256').update(value).digest('hex');

function tutorial(html) {
  const matches = html.match(marker) || [];
  assert.equal(matches.length, 1);
  return matches[0];
}

test('the English home keeps its tools first and adds four ordered sections without changing surrounding bytes', () => {
  const added = tutorial(built);
  const start = built.indexOf(added);
  for (const control of ['id="copy-form"', 'data-copy="tool.quick.one"', 'id="inspection"', 'id="code-points"']) {
    assert.ok(built.indexOf(control) >= 0 && built.indexOf(control) < start, control);
  }
  assert.equal(start + added.length, built.indexOf('<section id="how-it-works">'));
  assert.deepEqual([...added.matchAll(/<h2>([^<]+)<\/h2>/g)].map(match => match[1]), headings);
  for (const heading of headings) assert.equal(built.split(heading).length, 2, heading);
  assert.match(added, /empty string contains 0 code points/);
  assert.match(added, /contains 1 code point/);
  assert.doesNotMatch(added, /<(?:script|form|button|textarea|input)\b/i);
  for (const label of ['tool.quick.one', 'inspector.label', 'inspector.details']) {
    assert.ok(added.includes(english.blocks[label]), label);
  }
  for (const existing of ['id="definition"', 'id="troubleshooting"', 'href="/narrow-no-break-space"', 'href="/pt-br"', 'src="/ui.mjs"']) {
    assert.ok(original.includes(existing), existing);
  }
  assert.equal(addHomeEmptyText(original), built);
  assert.equal(addHomeEmptyText(built), built);
  const fixture = original.replace('<section id="how-it-works">', '<p>Keep &amp; preserve this text.</p>\r\n<section id="how-it-works">');
  assert.equal(addHomeEmptyText(fixture).replace(marker, ''), fixture);
  assert.equal(JSON.parse(read('./build-manifest-zalgo.json')).files['index.html'], hash(built));
});

test('the blank versus empty comparison appears once and reuses the paste check link', () => {
  const added = tutorial(built);
  const comparison = added.match(/<section id="empty-text-meaning">([\s\S]*?)<\/section>/)[1];
  const text = comparison.replace(/<[^>]+>/g, '');
  assert.match(text, /A field that looks blank is not necessarily empty\./);
  assert.match(text, /Copy 1.*manually paste once into the empty Your test text field.*one circle \(○\).*Detailed information.*1 code point: U\+3164.*Clear.*0 code points again/);
  assert.equal(built.split('one circle (○)').length, 2);
  assert.equal(added.split('href="#inspect"').length, 2);
  assert.match(added, /<a href="#inspect">paste check<\/a>/);
  assert.doesNotMatch(comparison, /<a\b/);
});

test('the ordinary space comparison matches both quick-copy payloads and the paste check', () => {
  const added = tutorial(built);
  const comparison = added.match(/<section id="empty-text-meaning">([\s\S]*?)<\/section>/)[1];
  const text = comparison.replace(/<[^>]+>/g, '');
  const opening = 'Matching counts do not mean the characters are the same.';
  assert.equal(built.split(opening).length, 2);
  assert.ok(comparison.includes('<p>' + opening));
  assert.match(text, /copy blank space.*invisible character.*ordinary space.*blank space copy and paste/);
  assert.match(text, /Copy 3.*manually paste once.*○○○/);
  assert.match(text, /Clear, then click Copy 1 just once.*manually paste.*press the space bar once, then paste again without copying again.*○◆○/);
  assert.match(text, /Both inputs contain 3 code points and 3 UTF-16 code units\. Open Detailed information/);
  assert.match(text, /◆ mark only means another code point.*mark alone cannot identify an ordinary space/);
  assert.ok(built.indexOf('id="inspection"') < built.indexOf(opening));
  assert.equal(added.split('href="#inspect"').length, 2);
  const copy = quantity => {
    const quick = reduceCopy(initialState(), event('quick', {quick_quantity: quantity, modern_available: true}));
    return quick.effects.find(effect => effect.kind === 'modern_write').payload;
  };
  const three = copy(3);
  const one = copy(1);
  const homePasteMessage = runInNewContext(read('./app/src/home-copy-check.mjs') + '\nhomePasteMessage');
  for (const [input, marks, expected, targets, spaces] of [
    [three, '○○○', ['U+3164', 'U+3164', 'U+3164'], 3, 0],
    [one + ' ' + one, '○◆○', ['U+3164', 'U+0020', 'U+3164'], 2, 1]
  ]) {
    const result = inspect({text: input});
    const summary = summarizePaste({text: input});
    assert.equal(result.code_point_count, 3);
    assert.equal(result.utf16_count, 3);
    assert.deepEqual(result.displayed_code_points.map(row => row.code_point), expected);
    assert.equal(summary.sample.map(kind => kind === 'known' ? '○' : '◆').join(''), marks);
    assert.equal(homePasteMessage(input, summary), `Target characters (U+3164): ${targets}. Ordinary spaces (U+0020): ${spaces}.`);
    assert.equal(comparison.split(`<code>${marks}</code>`).length, 2);
    assert.equal(comparison.split(`<code>${expected.join(' → ')}</code>`).length, 2);
  }
});

test('real Copy 1 payload, Unicode enumeration, local list and home summary agree with the examples', () => {
  const added = tutorial(built);
  const quick = reduceCopy(initialState(), event('quick', {quick_quantity: 1, modern_available: true}));
  const copied = quick.effects.find(effect => effect.kind === 'modern_write').payload;
  const character = registry.characters.find(item => item.id === registry.default_character_id);
  assert.ok(registry.enabled_character_ids.includes(character.id));
  assert.equal(copied, character.payload);
  assert.deepEqual(Array.from(copied, c => c.codePointAt(0)), [0x3164]);
  const rows = [...added.matchAll(/<strong>(Before|After):<\/strong> <code>([^<]*)<\/code><br>Code points: (\d+)\. In order: <code>([^<]+)<\/code>/g)];
  assert.deepEqual(rows.map(row => row[1]), ['Before', 'After']);
  assert.deepEqual(rows.map(row => row[2]), ['AB', 'A' + copied + 'B']);
  const expected = [[0x41, 0x42], [0x41, 0x3164, 0x42]];
  const homePasteMessage = runInNewContext(read('./app/src/home-copy-check.mjs') + '\nhomePasteMessage');
  for (const [index, row] of rows.entries()) {
    const text = row[2];
    const points = Array.from(text, c => c.codePointAt(0));
    assert.deepEqual(points, expected[index]);
    assert.equal(Number(row[3]), points.length);
    const labels = points.map(cp => 'U+' + cp.toString(16).toUpperCase().padStart(4, '0'));
    assert.deepEqual(row[4].split(' → '), labels);
    const result = inspect({text});
    assert.equal(result.code_point_count, points.length);
    assert.deepEqual(result.displayed_code_points.map(item => item.code_point), labels);
    const list = result.displayed_code_points.map(item => english.blocks[item.copy_block_id].replace('{code_point}', item.code_point));
    assert.deepEqual(list, labels.map(label => label === 'U+3164' ? 'U+3164 — Hangul Filler' : label + ' — name not provided'));
    assert.equal(homePasteMessage(text, summarizePaste({text})), `Target characters (U+3164): ${index}. Ordinary spaces (U+0020): 0. Other code points: 2.`);
  }
  assert.equal(inspect({text: ''}).code_point_count, 0);
  assert.deepEqual(summarizePaste({text: ''}).sample, []);
  assert.equal(inspect({text: copied}).code_point_count, 1);
  assert.deepEqual(inspect({text: copied}).displayed_code_points.map(row => row.code_point), ['U+3164']);
  assert.deepEqual(summarizePaste({text: copied}).sample, ['known']);
  assert.ok(added.includes(english.blocks['inspector.row.known']));
  assert.ok(added.includes('1 target character, 0 ordinary spaces and 2 other code points'));
});

test('missing, duplicate, misplaced and partial overlay anchors fail closed', () => {
  for (const anchor of ['<html lang="en"', 'data-home-copy', 'id="copy-form"', 'data-copy="tool.quick.one"', 'id="inspection"', 'id="code-points"', '<section id="how-it-works">', '</main>']) {
    assert.throws(() => addHomeEmptyText(original.replace(anchor, '')), /anchor missing or duplicated/);
    assert.throws(() => addHomeEmptyText(original + anchor), /anchor missing or duplicated/);
  }
  assert.throws(() => addHomeEmptyText(original.replace('id="inspection"', '') + 'id="inspection"'), /must precede/);
  assert.throws(() => addHomeEmptyText(built.replace('<!-- home-empty-text:end -->', '')), /anchor missing or duplicated/);
  assert.throws(() => addHomeEmptyText(built.replace('A\u3164B', 'A B').replace(tutorial(built), '')), /Incomplete|misplaced|missing/);
  assert.throws(() => addHomeEmptyText(original + headings[0]), /Conflicting/);
  assert.throws(() => addHomeEmptyText(built + tutorial(built)), /duplicated/);
});

test('two build passes change only the English home and its inventory hash', t => {
  const directory = mkdtempSync(join(tmpdir(), 'home-empty-text-'));
  t.after(() => rmSync(directory, {recursive: true, force: true}));
  const root = pathToFileURL(directory + '/');
  const file = name => new URL(name, root);
  mkdirSync(file('dist/ja/'), {recursive: true});
  const other = {'ja/index.html': read('./dist/ja/index.html'), 'text-cleaner.html': read('./dist/text-cleaner.html')};
  const files = {'index.html': hash(original)};
  writeFileSync(file('dist/index.html'), original);
  for (const [name, source] of Object.entries(other)) {
    writeFileSync(file('dist/' + name), source);
    files[name] = hash(source);
    assert.ok(!source.includes('<!-- home-empty-text:start -->'));
  }
  const inventory = file('build-manifest-zalgo.json');
  writeFileSync(inventory, JSON.stringify({status: 'fixture', files}));
  const entries = readdirSync(file('dist/'), {recursive: true}).sort();
  buildHomeEmptyText(root);
  const first = readFileSync(file('dist/index.html'), 'utf8');
  const firstInventory = readFileSync(inventory, 'utf8');
  assert.equal(first, built);
  assert.equal(first.replace(marker, ''), original);
  assert.deepEqual(JSON.parse(firstInventory), {status: 'fixture', files: {...files, 'index.html': hash(first)}});
  buildHomeEmptyText(root);
  assert.equal(readFileSync(file('dist/index.html'), 'utf8'), first);
  assert.equal(readFileSync(inventory, 'utf8'), firstInventory);
  assert.deepEqual(readdirSync(file('dist/'), {recursive: true}).sort(), entries);
  for (const [name, source] of Object.entries(other)) assert.equal(readFileSync(file('dist/' + name), 'utf8'), source);
});
