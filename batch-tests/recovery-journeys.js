// Author regression for QA-P1-02; actual CDP gestures, synthetic clipboard only.
async function retired(label){
 check(label,await ev(`(()=>{const m=document.querySelector('#manual-payload'),r=document.querySelector('#raw-result'),s=getSelection();return m.hidden&&r.childNodes.length===0&&(!s||(!r.contains(s.anchorNode)&&!r.contains(s.focusNode)));})()`));
}
async function currentSelection(payload,label){
 await click('#text-select');await state('selected');
 check(label,await ev(`(()=>{const m=document.querySelector('#manual-payload'),r=document.querySelector('#raw-result');return !m.hidden&&r.firstChild.textContent===${JSON.stringify(payload)}&&getSelection().toString()===${JSON.stringify(payload)}&&!getSelection().containsNode(r.lastChild,false);})()`));
}
for(const width of [1365,390,320])for(const entry of ['failure','select']){
 await navigate('cleaner',width,{modern:'reject',legacy:false});
 await type('#clean-input','  A  B \n');await click('#ascii_line_edge_trim');await click('#text-primary');await state('ready');
 check('first literal '+width+entry,await ev(`document.querySelector('#text-result').value==='A  B\n'`));
 await click('#collapse_ascii_space');await click('#text-primary');await state('ready');
 if(entry==='failure'){await click('#text-copy');await state('failure');}
 else await currentSelection('A B\n','selected before undo '+width);
 check('recovery opened '+width+entry,await ev(`!document.querySelector('#manual-payload').hidden&&document.querySelector('#raw-result').firstChild.textContent==='A B\n'`));
 await click('#text-undo');await state('ready');
 check('Undo restored snapshot/options '+width+entry,await ev(`document.querySelector('#text-result').value==='A  B\n'&&!document.querySelector('#collapse_ascii_space').checked&&document.querySelector('#text-undo').disabled`));
 await retired('Undo retires previous raw DOM and selection '+width+entry);
 if(entry==='failure')await screenshot('undo-after-failure-'+width,'.text-output');
 await currentSelection('A  B\n','restored precise Range '+width+entry);
 // New identity even for byte-identical output must retire recovery.
 await click('#text-primary');await state('ready');await retired('recompute same bytes retires recovery '+width+entry);
 await currentSelection('A  B\n','same-text new identity selectable '+width+entry);
 await click('#collapse_ascii_space');await retired('dirty option retires recovery '+width+entry);
 check('dirty disallows stale actions '+width+entry,await ev(`['#text-copy','#text-select','#text-undo'].every(x=>document.querySelector(x).disabled)`));
 await click('#text-primary');await state('ready');await currentSelection('A B\n','recomputed current payload '+width+entry);
 await type('#clean-input','new 👩🏽‍💻\n');await retired('input edit retires recovery '+width+entry);
 await click('#text-primary');await state('ready');await currentSelection('new 👩🏽‍💻\n','new revision Range '+width+entry);
 await click('#text-undo');await retired('Undo initial clears raw '+width+entry);
 check('Undo initial retains original '+width+entry,await ev(`document.querySelector('#text-result').value===''&&document.querySelector('#clean-input').value==='new 👩🏽‍💻\n'`));
 await click('#text-primary');await currentSelection('new 👩🏽‍💻\n','select before Reset '+width+entry);
 await click('#text-reset');await retired('Reset retires raw '+width+entry);
 check('Reset clears all '+width+entry,await ev(`document.querySelector('#clean-input').value===''&&document.querySelector('#text-result').value===''&&[...document.querySelectorAll('[data-option]')].every(x=>!x.checked)`));
}
// Pure Range CRLF remains literal; textarea capture is tested separately above.
await navigate('cleaner',390,{modern:'reject',legacy:false});
for(const payload of ['A\n','A\r\n','\n','\r\n','  ','👩🏽‍💻\n']){
 const r=await ev(`(async()=>{const {exactRange}=await import('/text-range.mjs');const p=document.querySelector('#raw-result');document.querySelector('#manual-payload').hidden=false;const text=${JSON.stringify(payload)};const ok=exactRange(p,text,'End of result');return {ok,text:getSelection().toString(),markerSelected:getSelection().containsNode(p.lastChild,false)};})()`);
 check('literal Range '+JSON.stringify(payload),r.ok&&r.text===payload&&!r.markerSelected);
}
check('no external requests/errors',events.every(x=>x.method!=='Network.requestWillBeSent'||x.params.request.url.startsWith(origin))&&!events.some(x=>x.method==='Runtime.exceptionThrown'));
fs.writeFileSync(path.join(E,'results.json'),JSON.stringify({status:'AUTHOR_REWORK_PASS',checks,screenshots,osClipboardUsed:false,browser:version.Browser},null,2));
console.log('RECOVERY_CHROME_PASS',checks.length,screenshots.length);
