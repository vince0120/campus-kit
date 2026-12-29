'use strict';
const run=require('./browser.cjs'),assert=require('node:assert/strict'),fs=require('node:fs/promises');
const counts=p=>p.locator('#metrics strong').evaluateAll(items=>items.map(i=>Number(i.innerText)));
async function download(p,id,name){
 const [d]=await Promise.all([p.waitForEvent('download'),p.click(id)]);
 assert.equal(d.suggestedFilename(),name);
 return fs.readFile(await d.path());
}
async function fixture(p,old=false){
 const b64=await p.evaluate(async old=>{
   const a=new Uint8Array(await XrefSample(false,old).arrayBuffer());
   return btoa(String.fromCharCode(...a));
 },old);
 return {name:(old?'old':'current')+'-class-16-private.docx',mimeType:'application/octet-stream',buffer:Buffer.from(b64,'base64')};
}
async function mounted(p){
 await p.waitForSelector('#work[data-ready=yes] .item');
 await p.waitForSelector('#busy',{state:'hidden'});
}
async function inspect(p){
 await p.click('#inspect');
 await p.waitForSelector('#modal',{state:'hidden'});
 await p.waitForSelector('#busy',{state:'hidden'});
}
async function checkCases(p){
 const cases=await p.evaluate(async()=>{
   const doc=await WordCheck.read(XrefSample(false,false)),out={};
   const modified=(src,path=doc.path)=>doc.zip.rebuild(new Map([[path,new Blob([src])]]));
   const add=content=>doc.source.replace('<w:body>','<w:body><w:p>'+content+'</w:p>');
   const read=async content=>WordCheck.read(await modified(add(content)));
   const f=(type,body)=>'<w:r><w:fldChar w:fldCharType="'+type+'"/></w:r>'+body;
   const cmd=s=>'<w:r><w:instrText>'+s+'</w:instrText></w:r>';
   const value=s=>'<w:r><w:t>'+s+'</w:t></w:r>';
   const link=(name,txt,extra='')=>'<w:hyperlink w:anchor="'+name+'" '+extra+'>'+value(txt)+'</w:hyperlink>';
   const start=(name,id)=>'<w:bookmarkStart w:id="'+id+'" w:name="'+name+'"/>';
   const stop=id=>'<w:bookmarkEnd w:id="'+id+'"/>';
   const simple=(code,text,extra='')=>'<w:fldSimple w:instr="'+code+'" '+extra+'>'+value(text)+'</w:fldSimple>';
   const row=b=>b.book.refs.filter(f=>f.p===0&&f.part===0).map(f=>[f.kind,f.name,f.reason]);
   const split=await read('<w:pPr><w:tabs><w:tab w:val="left" w:pos="12"/></w:tabs></w:pPr>'+
      ' '+value('A')+f('begin',cmd(' PAGE')+cmd('REF _Ref9')+cmd('0317 \\h '))+f('separate',value('9'))+f('end','')+
       simple('NOTEREF AbsentNote','**')+simple('REF Locked','result','w:fldLock="true"')+
       link('BridgeSize','internal')+link('Elsewhere','web','r:id="rId223"')+
       simple('HYPERLINK &quot;https://example.org&quot; \\l &quot;outside&quot;','external')+
       simple('HYPERLINK \\l &quot;BridgeSize&quot;','local')+simple('SET Answer &quot;2&quot;','')+simple('REF Answer','2'));
   out.split=row(split);
   out.first=split.book.stories[0].text.slice(0,2);
   out.readOnly=[...Xref.proposal(split.book).links.values()].filter(x=>!x.allowed).map(x=>x.name);
   const alt=await read('<mc:AlternateContent><mc:Choice Requires="w14">'+link('Choice','1')+'</mc:Choice><mc:Fallback>'+
      link('Fallback','2')+'</mc:Fallback></mc:AlternateContent>');
   out.alt=[[...alt.flags.block],row(alt)];
   const edits=await read('<w:ins w:id="99">'+link('Added','A')+'</w:ins><w:del w:id="98">'+
     link('Removed','B')+'</w:del>');
   out.edits=[[...edits.flags.block],row(edits)];
   try{await WordCheck.copy(edits,null,new Map([['added','bridgesize']]));}catch(e){out.reject=e.message;}
   const complex=await read(f('begin',cmd('REF Lost'))+f('separate',value('old'))+f('end','')+
      '<w:txbxContent><w:p>'+link('Box','In a text box')+'</w:p></w:txbxContent>');
   out.box=[complex.book.stories[1].box,complex.book.refs.find(r=>r.name==='Box').part];
   const unsafe=await read(start('Unsafe',40)+simple('REF Unsafe','Result')+stop(40)+start('Unsafe',41)+value('copy')+stop(41));
   out.duplicate=[unsafe.flags.block.has('pairs'),row(unsafe)];
   const malformed=await read(f('end','')+cmd(' REF Orphan ')+start('Lone',49)+value('No end'));
   out.malformed=[malformed.flags.block.has('fields'),malformed.book.issues.map(x=>x.reason)];
   const built=await WordCheck.read(await modified('\ufeff'+add('<!-- <w:bookmarkStart/> -->'+simple('REF NewAlias','4'))));
   const fixed=await WordCheck.copy(built,null,new Map([['newalias','_ref90317'],['_ref41001','_ref90317']]));
   const readAgain=await WordCheck.read(fixed.doc);
   out.bytes=[readAgain.source.startsWith('\ufeff'),fixed.doc.type===WordCheck.MIME,
    readAgain.book.marks.length,readAgain.book.names.get('newalias')[0].text,readAgain.book.counts];
   const settings='word/settings.xml';
   const settingText=new TextDecoder().decode(await doc.zip.read(settings,1048576));
   const policy=await WordCheck.read(await modified(settingText.replace('</w:settings>','<w:documentProtection w:enforcement="1"/></w:settings>'),settings));
   out.protected=policy.flags.block.has('protected');
   const problems=[];
   for(const src of ['<!DOCTYPE document><document/>','<?xml version="1.0" encoding="UTF-16"?><document/>','<document>','<root/>']){
     try{WordCheck.parse(src,'document');}catch(e){problems.push(e.message);}
   }
   out.problems=problems;
   return out;
 });
 assert.deepEqual(cases.split,[['PAGEREF','_Ref90317','exists'],['NOTEREF','AbsentNote','missing'],['REF','Locked','missing'],
   ['LINK','BridgeSize','exists'],['HYPERLINK','BridgeSize','exists'],['REF','Answer','variable']]);
 assert.equal(cases.first,'A9');
 assert.deepEqual(cases.readOnly,['AbsentNote','Locked']);
 assert.deepEqual(cases.alt,[['alternate'],[['LINK','Choice','outside']]]);
 assert.deepEqual(cases.edits,[['tracked'],[['LINK','Added','missing']]]);
 assert.equal(cases.reject,'readonly');
 assert.deepEqual(cases.box,[1,1]);
 assert.deepEqual(cases.duplicate,[true,[['REF','Unsafe','duplicate']]]);
 assert.deepEqual(cases.malformed,[true,['end','code','pair']]);
 assert.deepEqual(cases.bytes,[true,true,6,'表 2',[1,4,1]]);
 assert.equal(cases.protected,true);
 assert.deepEqual(cases.problems,['xml','encoding','xml','xml']);
}
run(async({page,base,offline,fits})=>{
 const p=await page(1366);
 await p.goto(base+'xref/');await mounted(p);await fits(p);
 assert.deepEqual(await counts(p),[3,1,1]);
 assert.equal(await p.innerText('.before mark'),'表 1');
 assert.equal(await p.innerText('.now mark'),'表 2');
 const cur=await fixture(p),old=await fixture(p,true);
 await checkCases(p);
 await p.click('#same');
 assert.equal(await p.locator('.item').count(),2);
 await p.click('#all');await p.click('[data-level="1"]');
 assert.equal(await p.innerText('.item .stamp'),'文字不一致');
 assert.ok(await p.isHidden('#accept'));
 await p.click('#all');await p.selectOption('#types','LINK');
 assert.equal(await p.locator('.item').count(),2);
 await p.fill('#search','nobody');assert.ok(await p.isVisible('.empty'));
 await p.click('#all');await p.click('[data-row="0"]');await p.click('#accept');
 assert.match(await p.innerText('#number'),/1 个书签/);
 assert.equal(await p.locator('.item .tone3').count(),2);
 await p.click('#pending');assert.equal(await p.locator('.item').count(),2);
 await p.click('#remove');assert.equal(await p.locator('.item').count(),5);
 await p.click('#undo');assert.equal(await p.locator('.item .tone3').count(),2);
 await p.click('[data-row="1"]');await p.click('#accept');
 assert.equal(await p.innerText('#planned'),'关联 3 处引用');
 await p.click('#language');await mounted(p);
 assert.match(await p.innerText('#number'),/2 bookmarks/);
 assert.ok((await p.innerText('.now')).includes('MethodNow'));
 await p.click('#save');
 assert.equal(await p.locator('.reviewRow').count(),2);
 await p.click('#confirm');assert.ok(await p.isVisible('#warning'));
 await p.check('#agree');const bytes=await download(p,'#confirm','CampusKit-bridge-repaired.docx');
 await p.waitForSelector('#done');
 assert.match(await p.innerText('#panel'),/rechecking · 0/);
 await p.click('#done');
 assert.deepEqual(await counts(p),[3,1,1]);
 await p.click('#open');await p.setInputFiles('#draft',{...cur,buffer:bytes});await inspect(p);
 assert.deepEqual(await counts(p),[0,3,2]);
 assert.equal(await p.isVisible('#demo'),false);
 await p.click('#report');
 const csv=(await download(p,'#csv','CampusKit-references.csv')).toString('utf8');
 assert.equal(csv.trim().split('\r\n').length,6);
 assert.doesNotMatch(csv,/Paper bridge|Table 1|BridgeSize|_Ref|private|MeasureNotes/);
 await p.click('#report');await p.check('#include');
 const full=(await download(p,'#csv','CampusKit-references.csv')).toString('utf8');
 assert.match(full,/_Ref41001/);assert.match(full,/Table 1/);assert.doesNotMatch(full,/private/);
 await p.click('#open');await p.click('#inspect');assert.ok(await p.isVisible('#warning'));
 await p.setInputFiles('#draft',{...cur,buffer:Buffer.from('invalid')});await p.click('#inspect');
 await p.waitForSelector('#warning');await p.click('#close');assert.deepEqual(await counts(p),[0,3,2]);
 await p.click('#open');await p.setInputFiles('#draft',cur);await inspect(p);
 assert.equal(await p.locator('.now').count(),0);
 await p.click('#choose');await p.fill('#findMark','90317');
 assert.equal(await p.locator('[data-choose]').count(),1);
 await p.click('[data-choose]');assert.equal(await p.innerText('.now mark'),'表 2');
 await p.click('#compare');assert.equal(await p.locator('#draft').count(),0);
 await p.setInputFiles('#before',old);await inspect(p);
 assert.ok(await p.isDisabled('#save'));assert.ok(await p.isVisible('#accept'));
 await p.click('#accept');await p.click('#forget');await p.click('#dropOld');
 assert.ok(await p.isHidden('#forget'));assert.ok(await p.isDisabled('#save'));
 assert.doesNotMatch(p.url(),/private|_Ref|class-16/);
 await p.click('#scope');assert.match(await p.innerText('#panel'),/PAGEREF/);await p.click('#done');
 await p.click('#steps');assert.match(await p.innerText('#panel'),/F9/);await p.click('#done');
 await p.click('#help');assert.match(await p.innerText('#panel'),/Table 2/);await p.click('#done');
 await p.close();
 for(const width of [320,390,760,844]){
   const m=await page(width);
   await m.context().setOffline(true);await m.goto(offline('xref')+'?lang=en');await mounted(m);await fits(m);
   assert.equal(await m.innerText('h1'),'Reference Rescue');
   await m.click('[data-row="0"]');await fits(m);
   if(width<=810){
     assert.ok(await m.locator('#focusPane').evaluate(el=>el.getBoundingClientRect().top<100));
     await m.click('#returnList');await m.click('[data-row="0"]');
   }
   await m.click('#choose');await fits(m);await m.click('#close');
   await m.click('#accept');await m.click('#save');await fits(m);
   assert.ok(await m.locator('#modal').evaluate(el=>el.scrollWidth<=el.clientWidth));
   await m.check('#agree');
   const partial=await download(m,'#confirm','CampusKit-bridge-repaired.docx');
   await m.waitForSelector('#done');await m.click('#done');
   await m.click('#open');await m.setInputFiles('#draft',{...cur,buffer:partial,name:'a'.repeat(130)+'.docx'});await inspect(m);
   assert.deepEqual(await counts(m),[1,3,1]);await fits(m);
   await m.click('#language');assert.equal(await m.innerText('h1'),'找回引用');
   await fits(m);await m.close();
 }
 console.log('Xref · bilingual checks, guarded copy, independent file reopen, privacy, 4 offline widths passed');
}).catch(e=>{console.error(e);process.exitCode=1;});
