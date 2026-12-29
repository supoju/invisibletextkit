import {copyLink, inspectLink, hangulFillerPath} from './hangul-filler.mjs';

export const highlightPath = '/instagram-highlight-name-blank';
export const highlightFile = highlightPath.slice(1) + '.html';

export function renderHighlightGuide(origin, measurement) {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Instagram Highlight Name Blank? Check After Saving</title>
<meta name="description" content="Test one invisible character in an Instagram Highlight name. Reopen your profile to check the saved title, recognize a default name or rejection, and undo the edit.">
<meta name="robots" content="noindex, nofollow">
<link rel="canonical" href="${origin}${highlightPath}">
<link rel="stylesheet" href="/style.css">
<style>
.highlight-guide { max-width: 48rem; margin: auto; padding: 0 1.25rem 2rem; }
.highlight-guide ol { padding-left: 1.5rem; }
.highlight-guide li::marker { color: var(--green); font-weight: bold; }
.highlight-guide dt { font-weight: bold; margin-top: 1rem; }
.highlight-guide dd { margin: .2rem 0 1rem; }
.highlight-guide .outcomes { background: var(--pale); border-top: 3px solid var(--green); padding: 1.25rem; }
.highlight-guide .outcomes dl, .highlight-guide dd:last-child { margin-bottom: 0; }
.highlight-guide .tool-link { display: flex; width: fit-content; font-weight: bold; }
</style>
${measurement}
</head>
<body>
<main class="highlight-guide" data-clarity-mask="true">
<nav class="nav" aria-label="Main"><a href="/">Invisible Text Kit</a><a href="#results">Check the result</a><a href="#restore">Restore the name</a></nav>
<article>
<h1>Does your Instagram Highlight name stay blank after saving?</h1>
<p class="intro">Look under the Highlight cover when you reopen your profile. An empty-looking name in the editor alone does not tell you what Instagram saved.</p>
<section>
<h2>Copy and check one character</h2>
<ol>
<li><strong>Write down the original name first.</strong> Keep its spelling, spaces and emoji in a note so you can put it back. Remember which cover belongs to this Highlight.</li>
<li><a class="tool-link" href="${copyLink}">Open the homepage copy tool</a>Choose <strong>Copy 1</strong> and wait for the copied message. This copies one Hangul Filler, not an ordinary space.</li>
<li><a class="tool-link" href="${inspectLink}">Go to the homepage paste checker</a>Choose <strong>Clear</strong>, then paste once into <strong>Your test text</strong>. Open <strong>Detailed information</strong>. Look for <strong>Code points: 1</strong> and just one entry: <strong>U+3164 — Hangul Filler</strong>.</li>
</ol>
<p>Zero code points means nothing was pasted. U+0020 is an ordinary space. If you see either of these or more than one entry, clear the field and repeat the copy and paste. The checker verifies only what you pasted here, not whether Instagram will accept it.</p>
</section>
<section>
<h2>Edit the Highlight and reopen your profile</h2>
<ol>
<li>On your own Instagram profile, find the cover you noted. Open its menu and choose <strong>Edit Highlight</strong> if available. Menu labels may vary.</li>
<li>Select the entire name, remove it and paste the checked character once. Do not add a space or type the letters and digits of its Unicode label.</li>
<li>Choose <strong>Save</strong> or <strong>Done</strong>. If Instagram asks for a visible name or refuses the change, follow that prompt rather than trying to get around it.</li>
<li>Leave your profile and open another screen, then <strong>reopen your profile</strong>. Find the same Highlight cover and read the label directly beneath it, outside the editor.</li>
</ol>
</section>
<section class="outcomes" id="results">
<h2>What do you see after saving?</h2>
<dl>
<dt>The name stays blank</dt>
<dd>The cover is still there, but no title is visible beneath it after you return. That describes what you see in this view, not what every device or viewer will show.</dd>
<dt>The default title returns</dt>
<dd>A generic label such as “Highlights” appears beneath the cover. Even if the editor looked blank, the profile now shows a title.</dd>
<dt>Instagram rejects the save</dt>
<dd>The save control is unavailable, an error appears or Instagram asks for a name. Do not assume the change took effect. Cancel the edit and reopen your profile to check whether the original name is still there.</dd>
</dl>
</section>
<section id="restore">
<h2>Restore the original name</h2>
<p>Open <strong>Edit Highlight</strong> for the same cover. Select all text in the name field, even if it looks empty, and delete it. Enter the original name from your note and save. Leave and reopen your profile again, then compare the label under the cover with your note.</p>
<p>If you need to tell an invisible character from an empty field, see <a href="${hangulFillerPath}">how to identify Hangul Filler</a>.</p>
<a class="return" href="/">Back to the homepage tools</a>
</section>
</article>
</main>
</body>
</html>`;
}
