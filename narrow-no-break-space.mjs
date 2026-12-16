export const guidePath='/narrow-no-break-space';

const narrow='\u202F';
const examples=[
 ['0020','Ordinary space',' ','The ordinary space allows a line break after 25, so kg can start the next line on its own.'],
 ['00A0','No-break space','\u00A0','The number and unit move together with regular spacing.'],
 ['202F','Narrow no-break space',narrow,'The number and unit move together with a narrower gap.']
];

export function addGuideLink(html){
 return html.replace('</main>',`<section class="wrap" lang="en"><h2>Choosing a space</h2><p>Need to keep a number and its unit together rather than generate blank text? See how to copy and use a <a href="${guidePath}">narrow no-break space (U+202F)</a>.</p></section></main>`);
}

export function renderGuide(origin){
 const cards=examples.map(([point,name,space,explanation])=>`<section class="space-card">
 <h3>${name}</h3><code>U+${point}</code>
 <div class="space-column" data-space="${point}">Mass: <span>25${space}kg</span></div>
 <p>${explanation}</p>
 </section>`).join('\n');
 return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Narrow No-Break Space U+202F – Copy and Use It | Invisible Text Kit</title>
<meta name="description" content="Copy a narrow no-break space (U+202F), compare how three spaces wrap between a number and its unit, and find the HTML and JavaScript escapes.">
<meta name="robots" content="noindex, nofollow">
<link rel="canonical" href="${origin}${guidePath}">
<link rel="stylesheet" href="/style.css">
<script type="module" src="/narrow-no-break-space-client.mjs"></script>
<style>
.space-guide{margin:0;background:#f6f8fc;color:#17243b;font:1rem/1.65 system-ui,sans-serif;overflow-wrap:anywhere}
.space-guide *{box-sizing:border-box}
.space-guide .wrap{width:min(100% - 2rem,60rem);max-width:60rem;margin-inline:auto;padding-inline:0}
.space-guide a{color:#174eb1;text-decoration:underline;text-underline-offset:.18em}
.space-guide a:focus-visible,.space-guide textarea:focus-visible,.space-guide button:focus-visible{outline:3px solid #205ec9;outline-offset:4px}
.space-guide #copy-narrow-space{max-width:100%;min-height:44px;margin-top:.85rem;padding:.65rem 1rem;border:0;border-radius:.6rem;background:#174eb1;color:white;font:inherit;font-weight:650;white-space:normal;cursor:pointer}
.space-guide #copy-narrow-space[hidden]{display:none}
.space-guide #copy-narrow-space:hover{background:#123e8d}
.space-guide #copy-narrow-space[aria-disabled="true"]{cursor:wait}
.space-guide #copy-status{font-weight:600;color:#214786}
.space-guide nav,.space-guide footer{display:flex;flex-wrap:wrap;align-items:center;gap:.75rem 1.5rem;padding-block:1.25rem}
.space-guide nav a:first-child{font-weight:750;margin-right:auto;text-decoration:none}
.space-guide main{display:block;padding-block:1rem 2rem}
.space-guide h1,.space-guide h2,.space-guide h3{color:#14233e;line-height:1.22;letter-spacing:-.02em;margin:0 0 .75rem}
.space-guide h1{font-size:clamp(2rem,5vw,3.1rem)}
.space-guide h2{font-size:clamp(1.3rem,3vw,1.65rem)}
.space-guide h3{font-size:1.08rem}
.space-guide p{margin:.65rem 0;max-width:70ch}
.space-guide .intro{font-size:1.1rem}
.space-guide .panel{background:white;border:1px solid #d9e1ee;border-radius:1rem;padding:clamp(1rem,3vw,1.75rem);margin-top:1.25rem}
.space-guide label{display:block;font-weight:650;margin-bottom:.45rem}
.space-guide textarea{display:block;width:100%;max-width:24rem;height:4rem;min-height:0;resize:none;padding:.55rem 1rem;background:#f2f6ff;border:2px solid #7f9ed7;border-radius:.6rem;font:1.6rem/1.5 system-ui,sans-serif;white-space:pre;user-select:text;-webkit-user-select:text;cursor:text}
.space-guide .cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,15rem),1fr));gap:1rem;margin-block:1rem}
.space-guide .space-card{min-width:0;padding:1rem;background:#f6f8fc;border:1px solid #dee6f1;border-radius:.75rem}
.space-guide .space-card h3{margin-bottom:.3rem}
.space-guide code{font:600 .96em/1.5 ui-monospace,monospace;color:#214786;background:#edf3ff;border-radius:.25rem;padding:.1em .25em}
.space-guide .space-column{box-sizing:content-box;width:8ch;max-width:calc(100% - .9em - 2px);padding:.45em;margin:1rem 0;background:white;border:1px dashed #8095b6;border-radius:.35rem;font:20px/1.45 Arial,sans-serif;color:#14233e;letter-spacing:normal;word-spacing:normal;white-space:normal;word-break:normal;overflow-wrap:normal;hyphens:none}
.space-guide .space-column span{display:inline;white-space:normal;word-break:normal;overflow-wrap:normal}
.space-guide dl{margin:.75rem 0;display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,11rem),1fr));gap:.75rem}
.space-guide dt{font-weight:600}
.space-guide dd{margin:.3rem 0}
.space-guide footer{border-top:1px solid #d9e1ee}
</style>
</head>
<body class="space-guide">
<nav class="wrap" aria-label="Main"><a href="/">Invisible Text Kit</a><a href="/text-repeater">Text Repeater</a><a href="/about">About</a></nav>
<main class="wrap" data-clarity-mask="true">
<h1>Narrow no-break space U+202F</h1>
<p class="intro">The narrow no-break space (U+202F) leaves a small gap between characters while keeping them on the same line. In a measurement like 25${narrow}kg, it helps prevent the unit from appearing alone on the next line.</p>
<section class="panel" aria-labelledby="copy-heading">
<h2 id="copy-heading">Copy one narrow no-break space</h2>
<label for="copy-space">One character · U+202F</label>
<textarea id="copy-space" rows="1" readonly spellcheck="false" aria-describedby="copy-help">${narrow}</textarea>
<button id="copy-narrow-space" type="button" hidden aria-describedby="copy-help">Copy U+202F</button>
<p id="copy-status" role="status" aria-live="polite" aria-atomic="true"></p>
<p id="copy-help">The field looks blank, but it contains exactly one narrow no-break space. To copy manually, click inside the field, press Ctrl+A or Cmd+A, then Ctrl+C or Cmd+C. On a phone, touch and hold inside the field, choose Select All, then Copy.</p>
<p>Paste it between a number and a unit in place of the ordinary space. The field contains the character itself, not an escape sequence.</p>
</section>
<section class="panel" aria-labelledby="compare-heading">
<h2 id="compare-heading">What happens at the end of a line?</h2>
<p>Each box uses the same width, font, label, number and unit. Only the space between 25 and kg changes. Watch where your browser wraps the text: an ordinary space (U+0020) lets kg move to the next line alone, while a no-break space keeps the whole measurement together.</p>
<div class="cards">${cards}</div>
<p>Both no-break spaces normally keep 25 and kg together. U+202F is intended to be narrower than U+00A0, but the exact gap depends on the font. Some fonts make them look almost identical. Font metrics and the app’s line-breaking rules can also change where the text wraps.</p>
</section>
<section class="panel">
<h2>When should you use it?</h2>
<p>Use U+202F for a compact measurement such as 12${narrow}km or 250${narrow}mL when the value and unit belong together. Some French typography conventions also use it before punctuation such as a question mark. Follow the style guide for your language and publication.</p>
<p>Choose U+00A0 if you need the usual word-sized gap without a line break. For ordinary prose, use U+0020 so lines can wrap freely. A narrow no-break space is not a zero-width character.</p>
</section>
<section class="panel">
<h2>How to identify U+202F</h2>
<p>Appearance alone is unreliable. Copy a short sample such as 25${narrow}kg into the <a href="/">home page’s paste checker</a>, then open Detailed information. In the code point list, look for U+202F between the digits and the letters. The checker may show “name not provided”; the code point is what matters.</p>
<p>The home page’s copy buttons generate U+3164 (Hangul Filler), not U+202F. Use the single-character field above for this space. To compare repeated samples, paste your example into <a href="/text-repeater">Text Repeater</a>.</p>
</section>
<section class="panel">
<h2>Unicode, HTML and JavaScript</h2>
<dl>
<div><dt>Unicode code point</dt><dd><code>U+202F</code></dd></div>
<div><dt>HTML decimal</dt><dd><code>&amp;#8239;</code></dd></div>
<div><dt>HTML hexadecimal</dt><dd><code>&amp;#x202F;</code></dd></div>
<div><dt>JavaScript escape</dt><dd><code>\\u202F</code></dd></div>
</dl>
<p>In HTML source, write <code>25&amp;#8239;kg</code> or <code>25&amp;#x202F;kg</code>. In JavaScript, the string <code>"25\\u202Fkg"</code> contains the same space. The HTML entity <code>&amp;nbsp;</code> produces U+00A0 instead.</p>
<p>In a plain-text editor, paste the actual character rather than typing the escape. If an app replaces unusual spaces when saving, check the saved text again.</p>
</section>
</main>
<footer class="wrap"><a href="/">Invisible Character</a><a href="/privacy">Privacy</a><a href="/terms">Terms</a></footer>
</body>
</html>`;
}
