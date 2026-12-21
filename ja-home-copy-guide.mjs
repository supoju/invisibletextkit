// Add explanatory copy after the Japanese workbench without changing the frozen tool.
const guide = `<section id="ja-home-copy-guide">
<h2>空白をコピペできたか確かめるには？</h2>
<h3>「3個コピー」を押して、空の確認欄に貼り付ける</h3>
<p>コピー完了の表示を待ち、「ここに貼り付けて確認」の「テスト用テキスト」欄が空になっていることを確かめてから、端末の貼り付け操作で手動で1回貼り付けます。</p>
<h3>表示例：未入力は0件、貼り付け後は○○○（U+3164が3件）</h3>
<p>「詳しい情報」を開くと、未入力のときはコードポイントが0件です。貼り付けた後に○が3つ並び、「コードポイント一覧」にU+3164が3件だけ表示されれば、コピーした空白文字が3個とも入っています。</p>
<h3>半角スペース1個なら◆（U+0020）</h3>
<p>「消去する」で確認欄を空にしてから、半角スペースを1個だけ入力してみてください。◆が1つ表示され、一覧にはU+0020が1件表示されます。</p>
<p>○と◆は確認用の表示記号で、コピーされる文字ではありません。◆は半角スペース専用ではなく、U+3164以外の文字にも使われます。どの文字が入っているかは、記号とコードポイント一覧を照らし合わせて確認してください。</p>
<p>「コピペ空白」や「コピペ 空白」で探した空白特殊文字は、見た目が同じでも種類が異なることがあります。このツールでコピーできるのは、半角スペースではなくU+3164（Hangul Filler）です。</p>
</section>`;

export function addJaHomeCopyGuide(html) {
 const anchor = '<article id="seo-content">';
 const position = html.indexOf(anchor);
 if (position < 0 || position !== html.lastIndexOf(anchor) || html.includes('id="ja-home-copy-guide"')) return html;
 const before = html.slice(0, position);
 if (!before.includes('<html lang="ja"') || !before.includes('data-copy="tool.quick.three"') ||
     !before.includes('id="inspection"') || !before.includes('id="code-points"')) return html;
 const insertion = position + anchor.length;
 return html.slice(0, insertion) + guide + html.slice(insertion);
}
