export const hangulFillerPath = '/hangul-filler';
export const hangulFillerFile = 'hangul-filler.html';
export const copyLink = '/#copy-form';
export const inspectLink = '/#inspect';

const title = 'Hangul Filler U+3164: Identify, Copy and Verify a Paste | Invisible Text Kit';
const description = 'Learn to identify and copy Hangul Filler U+3164, distinguish it from an ordinary space or empty text, and verify what you pasted with a local check.';
const examples = [
  ['Hangul Filler (U+3164)', '\u3164'],
  ['Ordinary space (U+0020)', ' '],
  ['Empty string', ''],
];

export function renderHangulFiller(origin) {
  const comparison = examples.map(([label, sample]) => {
    const count = Array.from(sample).length;
    return `<dt>${label}</dt><dd><code class="hf-example">[<span data-hf-sample>${sample}</span>]</code> — <span data-hf-count>${count}</span> ${count === 1 ? 'code point' : 'code points'}</dd>`;
  }).join('\n');
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title}</title>
<meta name="description" content="${description}">
<meta name="robots" content="noindex, nofollow">
<link rel="canonical" href="${origin}${hangulFillerPath}">
<link rel="stylesheet" href="/style.css">
<style>
.hf-guide { max-width: 48rem; margin: auto; padding: 1.25rem; line-height: 1.6; }
.hf-guide section { margin-block: 1.75rem; }
.hf-guide dt { font-weight: 650; }
.hf-guide dd { margin: 0 0 .9rem; }
.hf-guide .hf-example { white-space: pre; font-family: monospace; }
</style>
</head>
<body>
<main class="hf-guide" data-clarity-mask="true">
<h1>Hangul Filler U+3164: identify, copy and verify</h1>
<p>Hangul Filler is a Unicode character that can look blank depending on the font and app. It is not an ordinary space, an empty string, or necessarily zero-width. Appearance alone cannot tell you which one you have.</p>
<section aria-labelledby="compare-hangul">
<h2 id="compare-hangul">Compare three blank-looking samples</h2>
<p>Each sample is the text between the square brackets. The brackets are visible boundaries and are not included in the counts.</p>
<dl>
${comparison}
</dl>
<p>The first two samples both contain one code point. To tell them apart, check the code point itself, not just the count.</p>
</section>
<section aria-labelledby="copy-hangul">
<h2 id="copy-hangul">Copy one and verify the paste</h2>
<ol>
<li>Open the <a href="${copyLink}">invisible character copy tool</a>. Leave the quantity at its default of 1 and choose <strong>Generate and copy</strong>, or choose <strong>Copy 1</strong>. Either action copies one U+3164, not U+0020 and not the brackets shown above.</li>
<li>Open the <a href="${inspectLink}">local paste checker</a> and paste manually into <strong>Your test text</strong>. The check runs in your browser and does not read your clipboard automatically.</li>
<li>Open <strong>Detailed information</strong>. Look for one code point in total and a single entry, <strong>U+3164 — Hangul Filler</strong>. U+0020 means you pasted an ordinary space; zero code points means the field is empty.</li>
</ol>
<p>A successful copy does not mean another app will accept the character. Some apps filter it out, replace it, or reject the paste. If the app lets you copy the resulting text back out, check that text again; the first local paste only verifies what reached the checker.</p>
</section>
</main>
</body>
</html>`;
}
