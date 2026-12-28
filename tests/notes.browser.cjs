'use strict';
const a=require('node:assert/strict'),run=require('./browser.cjs'),fs=require('node:fs');
const Z=require('../docs/deck/package.js'),{zip}=require('./changes-fixture.cjs');
const {PDFDocument}=require('../docs/handout/vendor/pdf-lib.js');
const file=(name,buffer)=>({name,buffer:Buffer.from(buffer),mimeType:'application/octet-stream'});
const words=['Warmup rehearsal for organizers','Random assignment and samples','Variance and risk estimates','Lab'];
const rel='http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const ns='xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" xmlns:r="'+rel+'" '+
 'xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:mc="http://schemas.openxmlformats.org/markup-compatibility/2006" xmlns:a14="http://schemas.microsoft.com/office/drawing/2010/main"';
function link(type,path,external=false){
 return '<Relationship Id="rId1" Type="'+rel+'/'+type+'" Target="'+path+'"'+(external?' TargetMode="External"':'')+'/>';
}
const rels=body=>'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'+body+'</Relationships>';
const shape=(text,role,hidden=false)=>'<p:sp><p:nvSpPr><p:cNvPr'+(hidden?' hidden="1"':'')+
 '/><p:nvPr><p:ph type="'+role+'"/></p:nvPr></p:nvSpPr><p:txBody><a:p><a:r><a:t>'+text+
 '</a:t></a:r></a:p></p:txBody></p:sp>';
const wrap=body=>'<p:cSld><p:spTree>'+body+'</p:spTree></p:cSld>';
async function ppt(changed=false){
 const order=[8,2,7,3];
 const parts={
  '[Content_Types].xml':'<Types/>',
  'ppt/presentation.xml':'<p:presentation '+ns+'><p:sldIdLst>'+order.map(i=>'<p:sldId r:id="s'+i+'"/>').join('')+'</p:sldIdLst></p:presentation>',
  'ppt/_rels/presentation.xml.rels':rels(order.slice().reverse().map(n=>link('slide','slides/slide'+n+'.xml').replace('rId1','s'+n)).join('')),
  'ppt/notesSlides/notesSlide9.xml':'<p:notes '+ns+'>'+wrap(shape('Orphaned','body'))+'</p:notes>'
 };
 for(const [i,n] of order.entries()){
   const k=20-n;
   parts['ppt/slides/slide'+n+'.xml']='<p:sld '+ns+(i?'':' show="0"')+'>'+
    wrap(shape(words[i]+(changed&&i===1?' revised':''),'title')+shape('footer','ftr')+shape('Invisible','body',true))+'</p:sld>';
   parts['ppt/slides/_rels/slide'+n+'.xml.rels']=rels(i===3?
     link('notesSlide','https://invalid.example/notes.xml',true):link('notesSlide','../notesSlides/notesSlide'+k+'.xml'));
   const primary=shape(i===0?'Hidden speaker note':i===1?'Selected text &amp; example':'Other note','body');
   const note=i===1?'<mc:AlternateContent><mc:Choice Requires="a14">'+primary+'</mc:Choice><mc:Fallback>'+shape('Duplicate fallback','body')+'</mc:Fallback></mc:AlternateContent>':primary;
   parts['ppt/notesSlides/notesSlide'+k+'.xml']='<p:notes '+ns+'>'+wrap(note+
     shape('Slide number','sldNum')+shape('Extra text','obj')+shape('Not visible','body',true))+'</p:notes>';
   parts['ppt/notesSlides/_rels/notesSlide'+k+'.xml.rels']=rels(link('slide','../slides/slide'+n+'.xml'));
 }
 return Buffer.from(await (await zip(parts)).arrayBuffer());
}
async function pdf(order=[2,1,3]){
 const f=await PDFDocument.create();
 for(const s of order.map(i=>words[i])){
   const page=f.addPage([520,280]);page.drawText(s,{x:20,y:112,size:17});
 }
 return f.save();
}
async function get(p,btn){
 const [d]=await Promise.all([p.waitForEvent('download'),p.click(btn)]);
 return fs.readFileSync(await d.path());
}
async function inspect(raw){
 const zip=await Z.open(new Blob([raw])),text=await zip.text('word/document.xml');
 const names=[...zip.entries.keys()].filter(f=>f.endsWith('.jpg'));
 const rels=await zip.text('word/_rels/document.xml.rels'),images=[];
 a.ok(!rels.includes('External'));
 for(const [,id] of text.matchAll(/<a:blip r:embed="([^"]+)"/g)){
   const link=rels.match(new RegExp('Id="'+id+'" [^>]*Target="([^"]+)"'));
   a.ok(link);const data=await zip.read('word/'+link[1]);a.equal(data[0],255);
   images.push(require('node:crypto').createHash('sha256').update(data).digest('hex'));
 }
 a.equal(images.length,names.length);
 return {text,count:names.length,images};
}
async function load(p,x,y){
 await p.click('#open');
 if(await p.isVisible('#allow'))await p.check('#allow');
 if(x)await p.setInputFiles('#ppt',file('lecture.pptx',x));
 if(y)await p.setInputFiles('#pdf',file('lecture.pdf',y));
 await p.click('#read');await p.waitForSelector('#working',{state:'hidden'});
}
const fitsModal=async p=>a.ok(await p.locator('#modal').evaluate(el=>el.scrollWidth<=el.clientWidth+1));
run(async({base,page,offline,fits})=>{
 const p=await page(),x=await ppt(),y=await pdf();p.setDefaultTimeout(16000);
 await p.goto(base+'notes/');await fits(p);
 a.equal(await p.locator('#list button').count(),7);
 const zh=await inspect(await get(p,'#export'));a.equal(zh.count,6);
 a.match(zh.text,/午间|队伍/);a.ok(!zh.text.includes('本页仅供排练'));
 await p.click('#language');a.equal(await p.getAttribute('html','lang'),'en');
 await p.selectOption('#per','2');await p.click('#layout');await p.selectOption('#paperChoice','Letter');await p.click('#apply');
 await p.evaluate(()=>{window.print=()=>{};});await p.click('#preview');a.equal(await p.textContent('#number'),'1 / 3');
 await p.click('#plus');a.equal(await p.textContent('#number'),'2 / 3');
 await p.click('#printNow');await p.waitForSelector('body.printing');
 a.equal(await p.locator('#paper .sheet').count(),3);a.equal(await p.locator('#paper img').count(),6);
 await p.evaluate(()=>window.dispatchEvent(new Event('afterprint')));
 await p.click('[data-slide="2"]');a.ok(!await p.isChecked('#include'));await p.check('#include');await p.click('#export');
 await p.click('#go');a.match(await p.textContent('#warning'),/confirm/);await p.check('#hiddenOK');
 const hidden=await inspect(await get(p,'#go'));a.equal(hidden.count,7);a.match(hidden.text,/rehearsal slide/);
 await p.click('#batch');await p.selectOption('#pick','range');await p.fill('#range','1,3,6-7');await p.click('#applyBatch');
 a.match(await p.textContent('#counts'),/3 \/ 7/);
 await load(p,x);a.equal(await p.textContent('#position'),'2 / 4');
 a.match(await p.textContent('#counts'),/3 \/ 4 included/);a.equal(await p.inputValue('#note'),'Selected text & example');
 a.ok(!(await p.textContent('#list')).includes(words[0]));
 await p.click('#limits');a.match(await p.textContent('#body'),/unlinked/);await p.click('#close');
 const brief=await inspect(await get(p,'#export'));
 a.equal(brief.count,0);a.match(brief.text,/Random assignment/);
 a.doesNotMatch(brief.text.replace(/<[^>]*>/g,''),/Hidden speaker|Duplicate fallback|Slide number|Not visible|Orphaned|Invisible|Extra text|footer/);
 await p.fill('#memo','<img src="https://invalid.example/"> personal question');
 await p.fill('#note','New speaker text');await p.click('#star');
 await p.click('#addPdf');await p.setInputFiles('#pdf',file('lecture.pdf',y));await p.click('#attach');
 await p.waitForSelector('#verify');a.match(await p.textContent('#basis'),/PDF 2/);
 await p.click('#next');a.match(await p.textContent('#basis'),/PDF 1/);
 await p.click('#manage');a.equal(await p.locator('#order').count(),0);await p.click('#close');
 await p.click('#export');await p.click('#resolve');await p.waitForSelector('#checkPic img');
 a.equal(await p.inputValue('#page'),'2');
 await p.selectOption('#page','0');await p.click('#acceptPair');a.match(await p.textContent('#warning'),/Confirm reassignment/);
 await p.selectOption('#page','2');await p.click('#acceptPair');
 await p.click('#export');const pack=await inspect(await get(p,'#go'));a.equal(pack.count,3);
 a.match(pack.text,/New speaker text/);a.match(pack.text,/&lt;img/);a.doesNotMatch(pack.text,/<img/);
 await p.click('#md');a.match((await get(p,'#go')).toString(),/New speaker text/);
 await p.click('#drafts');const draft=await get(p,'#save');
 a.ok(!draft.includes(Buffer.from('Hidden speaker')));await load(p,await ppt(true),y);
 await p.click('#drafts');await p.setInputFiles('#restore',file('notes.json',draft));await p.waitForSelector('#warning');
 a.match(await p.textContent('#warning'),/same original/);await p.click('#close');
 await load(p,x,y);await p.click('#drafts');await p.setInputFiles('#restore',file('notes.json',draft));
 await p.waitForSelector('#modal',{state:'hidden'});await p.selectOption('#filter','star');await p.click('[data-slide="1"]');
 a.match(await p.inputValue('#memo'),/personal question/);await p.click('#reset');await p.click('#yesReset');
 a.equal(await p.inputValue('#note'),'Selected text & example');a.match(await p.inputValue('#memo'),/personal question/);
 await p.close();
 const check=await page(390);await check.goto(base+'notes/?lang=en');
 await load(check,x,await pdf([1,2,3]));
 await check.click('#manage');await check.click('#order');await check.click('#orderNow');
 a.match(await check.textContent('#warning'),/confirm/);
 await check.check('#acceptOrder');await check.click('#orderNow');a.equal(await check.locator('#verify').count(),0);
 await load(check,x,await pdf([3,3,3]));
 a.ok(await check.isVisible('#sparse'));a.match(await check.innerText('#sparse'),/same/);
 await check.click('#swapPdf');a.ok(await check.isVisible('#attach'));await check.click('#close');
 await check.click('#verify');await check.click('#pair');
 a.match(await check.textContent('#heading'),/2/);a.equal(await check.locator('#replaceMap').count(),0);
 await check.click('#acceptNext');
 await check.waitForSelector('#checkPic img');a.match(await check.textContent('#heading'),/3/);
 await check.click('#acceptNext');await check.waitForSelector('#checkPic img');
 a.match(await check.textContent('#heading'),/4/);a.equal(await check.locator('#acceptNext').count(),0);
 await check.click('#acceptPair');a.equal(await check.locator('#verify').count(),0);
 a.equal(await check.locator('#sparse').count(),0);
 await check.close();
 const q=await page(320);q.setDefaultTimeout(12000);
 await q.goto(offline('notes')+'?lang=en');await fits(q);await q.click('#help');await fitsModal(q);await q.click('#close');
 await q.click('#language');await q.click('#open');await fitsModal(q);await q.click('#read');a.match(await q.textContent('#warning'),/选择/);
 await q.click('#close');await load(q,x,y);await fits(q);await q.click('#manage');await fitsModal(q);
 await q.click('[data-match="3"]');await q.waitForSelector('#checkPic img');await fitsModal(q);
 await q.click('#noPicture');await q.click('#export');
 a.equal((await inspect(await get(q,'#go'))).count,2);
 await load(q,null,y);a.equal(await q.textContent('#position'),'1 / 3');
 await q.fill('#memo','只使用课件图');const only=await inspect(await get(q,'#export'));
 a.equal(only.count,3);a.match(only.text,/只使用课件图/);a.ok(!only.text.includes(words[1]));
 // Compare the actual embedded image bytes in XML reading order to a
 // PDF-only control. The first two pages should swap, the last should stay.
 a.equal(new Set(only.images).size,3);
 a.deepEqual(pack.images,[only.images[1],only.images[0],only.images[2]]);
 const rows=pack.text.split('<w:tr>').filter(r=>r.includes('<a:blip '));
 a.match(rows[0],/New speaker text/);a.match(rows[1],/Other note/);
 await q.selectOption('#content','blank');const blank=await inspect(await get(q,'#export'));
 a.ok(!blank.text.includes('只使用课件图'));
 await load(q,Buffer.from('corrupt'),null);a.match(await q.textContent('#warning'),/完整|读取/);
 await q.click('#close');a.equal(await q.inputValue('#memo'),'只使用课件图');await fits(q);await q.close();
 console.log('Slide Notes: body extraction, hidden selections, offline PDF matching, reviewed conflicts, drafts, Word and print passed');
}).catch(e=>{console.error(e);process.exitCode=1;});
