import {copyLink, inspectLink} from './hangul-filler.mjs';

export const freeFirePath = '/free-fire-name-space';
export const freeFireFile = freeFirePath.slice(1) + '.html';

const samples = [
  ['joined', 'No space', 'No character between Nova and Star', ''],
  ['ordinary', 'One ordinary space', 'One U+0020 between Nova and Star', '\u0020'],
  ['filler', 'One Hangul Filler', 'One U+3164 between Nova and Star', '\u3164']
];

export function renderFreeFireGuide(origin, measurement) {
  const examples = samples.map(([id, label, detail, separator]) => `<div class="name-example">
<label for="name-${id}">${label}</label>
<textarea id="name-${id}" data-name-sample="${id}" rows="1" readonly spellcheck="false" aria-describedby="detail-${id}">Nova${separator}Star</textarea>
<p id="detail-${id}">${detail}.</p>
</div>`).join('\n');
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Free Fire Name Space: Check the Gap Before Renaming</title>
<meta name="description" content="Compare a Free Fire nickname with no space, one ordinary space and one Hangul Filler. Check the pasted gap before confirming a rename and know when to cancel.">
<meta name="robots" content="noindex, nofollow">
<link rel="canonical" href="${origin}${freeFirePath}">
<link rel="stylesheet" href="/style.css">
<style>
.ff-guide { max-width: 48rem; margin: auto; padding: 0 1.25rem 2rem; line-height: 1.6; overflow-wrap: anywhere; }
.ff-guide .nav { display: flex; flex-wrap: wrap; gap: .75rem 1.5rem; }
.ff-guide section { margin-block: 1.75rem; }
.ff-guide .name-examples { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 13rem), 1fr)); gap: 1rem; }
.ff-guide .name-example { min-width: 0; padding: 1rem; background: var(--pale, #f0f7f4); border-radius: .75rem; }
.ff-guide label { display: block; font-weight: 700; }
.ff-guide textarea { display: block; box-sizing: border-box; width: 100%; min-width: 0; height: 3.25rem; min-height: 0; margin: .5rem 0; padding: .55rem; border: 1px solid #70857c; border-radius: .4rem; background: white; color: #152d25; font: 1.125rem/1.6 system-ui, sans-serif; white-space: pre; resize: none; cursor: text; -webkit-user-select: text; user-select: text; }
.ff-guide textarea:focus-visible, .ff-guide a:focus-visible { outline: 3px solid var(--green, #126443); outline-offset: 3px; }
.ff-guide .name-example p { margin: 0; font-size: .95rem; }
.ff-guide ol { padding-left: 1.4rem; }
.ff-guide li { margin-block: .7rem; }
.ff-guide .stop { padding: 1rem 1.25rem; border-left: 4px solid var(--green, #126443); background: var(--pale, #f0f7f4); }
.ff-guide .stop h2 { margin-top: 0; }
.ff-guide .stop p:last-child { margin-bottom: 0; }
</style>
${measurement}
</head>
<body>
<main class="ff-guide" data-clarity-mask="true">
<nav class="nav" aria-label="Main"><a href="/">Invisible Text Kit</a><a href="#compare">Compare names</a><a href="#cancel">When to cancel</a></nav>
<article>
<h1>Does the space in your Free Fire nickname survive pasting?</h1>
<p class="intro">Before you confirm a rename, look at the gap between the two parts of your nickname in Free Fire. A gap you see here may disappear in the game. You do not need to complete a rename to check it.</p>
<section id="compare" aria-labelledby="compare-title">
<h2 id="compare-title">Compare the same nickname three ways</h2>
<p>Only the character between <strong>Nova</strong> and <strong>Star</strong> changes. The first name is your reference for what the other two look like if the gap disappears.</p>
<div class="name-examples">
${examples}
</div>
<p>On a phone, touch and hold inside a field, then choose <strong>Select All</strong> and <strong>Copy</strong>. On a computer, click inside a field and press Ctrl+A followed by Ctrl+C, or Command+A followed by Command+C on a Mac.</p>
<p>Each field contains the actual nickname, not a Unicode label. The last two names each have nine code points, but the middle characters are different. The width of the gap depends on the font.</p>
</section>
<section aria-labelledby="verify-title">
<h2 id="verify-title">Check which character you copied</h2>
<p>Paste a sample into <strong>Your test text</strong> in the <a href="${inspectLink}">local paste checker</a>. Open <strong>Detailed information</strong>. Between the final <strong>a</strong> of Nova and the first <strong>S</strong> of Star, look for no extra entry, U+0020 or U+3164, respectively.</p>
<p>To reproduce the third example yourself, open the <a href="${copyLink}">invisible character copy tool</a> and choose <strong>Copy 1</strong>. Wait for the copied message. This copies one Hangul Filler (U+3164), not an ordinary space. In the checker, type NovaStar, place the cursor between the two parts and paste once. Do not add a space with the keyboard.</p>
<p>This check tells you what reached the browser field. It cannot tell you what Free Fire will accept.</p>
</section>
<section aria-labelledby="preview-title">
<h2 id="preview-title">Check the gap before confirming a rename</h2>
<ol>
<li>Look at the no-space example first. Notice exactly where the lowercase <strong>a</strong> meets the capital <strong>S</strong>.</li>
<li>Only if the game allows it and you can exit without saving, paste one spaced example into the nickname field. Stay in the editor or the preview shown before confirmation.</li>
<li>Compare the pasted name with the no-space reference. Is there still a visible gap between the same two letters? If a preview is available, check it too. A gap in the editor alone does not establish what the preview will show.</li>
<li>Cancel the test without saving. If you compare another permitted example, start with a fresh field so the previous name is not mixed into the new one.</li>
</ol>
</section>
<section class="stop" id="cancel" aria-labelledby="cancel-title">
<h2 id="cancel-title">When to cancel instead of confirming</h2>
<p><strong>Cancel the rename. Do not confirm it</strong> if the gap disappears, a box appears in place of the character, the game rejects the input, or you cannot tell whether the spacing was preserved. If the field and preview disagree, cancel as well.</p>
<p>Follow the game's naming rules. Even a clear gap in a preview does not guarantee that Free Fire will accept or save the name, or that it will look the same on another device.</p>
</section>
</article>
</main>
</body>
</html>`;
}
