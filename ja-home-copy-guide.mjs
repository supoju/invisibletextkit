// Update explanatory copy after the Japanese workbench without changing the frozen tool.
const guide = `<section id="ja-home-copy-guide">
<h2>空白をコピペできたか確かめるには？</h2>
<p>「コピペ空白」や「コピペ 空白」で探した空白特殊文字は、見た目が同じでも種類が異なることがあります。このツールでコピーできるのは、半角スペースではなくU+3164（Hangul Filler）です。</p>
</section>`;

const originalStep = '3. 規則で認められる場所に貼り付け、貼り付け先を自分で確認してください。ローカルで試す場合は「ここに貼り付けて確認」に合成テキストを手動で貼り付けます。空の入力、このツールの空白文字、他のテキストを区別します。詳しい情報は技術的な数値を示すだけで、他のアプリでの受理や保存は保証しません。';
const verifiedStep = `3. 見えない文字を正しくコピペできたか、次の手順で確かめます。「消去する」で「テスト用テキスト」欄を空にし、「3個コピー」を押します。コピー完了の表示を待ってから、「ここに貼り付けて確認」の欄に手動で1回貼り付けてください。<br>
○○○と表示されたら、「詳しい情報」を開き、「コードポイント一覧」にU+3164が3件だけ並んでいることを確認します。○は確認用の記号で、コピーされる文字ではありません。<br>
「消去する」で欄を空にすると、コードポイントは0件に戻ります。半角スペースを1個だけ入力すると◆が表示されます。◆は他の文字でも表示されるので、一覧でU+0020が1件だけあることを確かめてください。<br>
結果が違う場合は欄を空にして、コピーからやり直してください。コピーに失敗した場合は「手動でコピー」で文字列を選択し、端末のコピー操作を使います。貼り付け先の規則に従い、実際に使うアプリでの表示や保存結果は別途確認してください。`;

export function addJaHomeCopyGuide(html) {
 const anchor = '<article id="seo-content">';
 const position = html.indexOf(anchor);
 if (position < 0 || position !== html.lastIndexOf(anchor) || html.includes('id="ja-home-copy-guide"')) return html;
 const before = html.slice(0, position);
 if (!before.includes('<html lang="ja"') || !before.includes('data-copy="tool.quick.three"') ||
     !before.includes('id="inspection"') || !before.includes('id="code-points"')) return html;
 const insertion = position + anchor.length;
 const articleEnd = html.indexOf('</article>', insertion);
 const heading = html.indexOf('空白文字をコピーして貼り付ける手順', insertion);
 const step = html.indexOf(originalStep, insertion);
 if (heading < insertion || step <= heading || step >= articleEnd || step !== html.lastIndexOf(originalStep)) return html;
 return html.slice(0, insertion) + guide + html.slice(insertion, step) + verifiedStep + html.slice(step + originalStep.length);
}
