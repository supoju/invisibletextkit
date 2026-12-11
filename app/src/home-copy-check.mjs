// Called with the text the user entered in the local inspection field and
// the existing inspector's bounded result. Never accesses the clipboard.
function homePasteMessage(text, {known_count, other_count}) {
 if (text === '') return 'Nothing to check yet. The field is empty (0 target characters).';
 let spaces = 0;
 for (const char of text) if (char === ' ') spaces++;
 const other = other_count - spaces;
 return `Target characters (U+3164): ${known_count}. Ordinary spaces (U+0020): ${spaces}.` +
  (other ? ` Other code points: ${other}.` : '');
}
