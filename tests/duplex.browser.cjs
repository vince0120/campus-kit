'use strict';
const run=require('./browser.cjs'),a=require('node:assert/strict'),fs=require('node:fs/promises');
const {PDFDocument,PDFName,degrees,rgb}=require('../docs/handout/vendor/pdf-lib.js');

async function fixture(numbers,{mark=false,rotate=false,form=false}={}){
 const d=await PDFDocument.create();
 d.setTitle('PRIVATE-WORK');
 for(const n of numbers){
   const p=d.addPage([430,610]);
   if(n){
     p.drawText('SHEET-'+n,{x:40,y:460,size:30});
     p.drawText('Page '+n+' of 8',{x:170,y:19,size:15});
     p.drawRectangle({x:50+n*21,y:54+n*26,width:60+n*8,height:48,color:rgb(.2,.4,.7)});
     if(rotate)p.setRotation(degrees(90));
     if(mark&&n===6)p.drawLine({start:{x:340,y:345},end:{x:358,y:323},thickness:3});
   }
   if(form)d.getForm().createTextField('note').addToPage(p);
 }
 return {name:'private-test.pdf',mimeType:'application/pdf',buffer:Buffer.from(await d.save())};
}
async function download(p,id,name){
 const [dl]=await Promise.all([p.waitForEvent('download'),p.click('#'+id)]);
 a.equal(dl.suggestedFilename(),name);
 return fs.readFile(await dl.path());
}
async function wait(p,fail=false){
 await p.waitForSelector('#busy',{state:'hidden',timeout:20000});
 if(fail)await p.waitForSelector('#error');
 else if(await p.isVisible('#error'))throw Error(await p.innerText('#error'));
}
const submit=async p=>{
 await p.click('#export');await p.check('#confirm');await p.click('#apply');await wait(p);
 await p.waitForSelector('#pdf');
};
run(async({page,base,offline,fits})=>{
 const p=await page(1366);
 p.on('dialog',d=>d.accept());
 // On a poor network the contact sheet remains usable before the PDF decoder.
 const decoder='**/folio/vendor/pdfjs.js';
 await p.route(decoder,r=>r.abort());
 await p.goto(base+'duplex/');
 await p.waitForSelector('#retry');
 a.equal(await p.innerText('#ways'),'4 种配法');a.ok(await p.isDisabled('#export'));
 await p.click('#guess2');a.ok(!await p.isVisible('#recover'));
 await p.click('#guess4');await p.click('#recover');a.equal(await p.locator('.printed').count(),8);
 await p.click('#export');await p.click('#apply');a.ok(await p.isVisible('#error'));await p.click('#goBack');
 await p.unroute(decoder);await p.click('#retry');await p.waitForSelector('html[data-pdf=ready]');
 await submit(p);
 const demo=await download(p,'pdf','CampusKit-duplex-sample.pdf');
 a.equal((await PDFDocument.load(demo)).getPageCount(),8);await p.click('#close');
 await p.click('#undo');a.ok(await p.isDisabled('#export'));await p.click('#examples');await p.click('#extra');
 a.ok(await p.isEnabled('#export')); // Counts match, review is still needed.
 await p.click('#compareScans');await p.click('#markDiff');
 a.match(await p.innerText('#diffInfo'),/没有明显差异/);
 await p.click('#markDiff');await p.selectOption('#versus','A2');await p.click('#markDiff');
 a.match(await p.innerText('#diffInfo'),/红色/);
 await p.click('#zoom');a.ok(await p.isVisible('#diffCanvas.zoomIn canvas'));await p.click('#markDiff');
 await p.selectOption('#versus','B2');await p.click('#park');
 a.ok(await p.isDisabled('#export'));await p.click('[data-restore="B3"]');await p.click('#undo');
 await p.click('#guess4');await p.click('#recover');await fits(p);

 const front=await fixture([1,3,5,7]),back=await fixture([8,6,2]),patch=await fixture([4]);
 await p.click('#load');await p.setInputFiles('#aFiles',front);await p.setInputFiles('#bFiles',back);
 await p.uncheck('#reverse');await p.click('#apply');await wait(p);
 a.equal(await p.locator('.folio').count(),7);a.ok(await p.isDisabled('#export'));
 await p.click('[data-hint="1"]');await p.click('#head');await p.selectOption('#crop','left');
 await p.selectOption('#pinType','face');await p.fill('#pins','8 6 3');await p.click('#apply');
 a.match(await p.innerText('#error'),/偶数/);await p.click('#autoPins');
 a.equal(await p.innerText('#ways'),'位置唯一');a.ok(await p.isDisabled('#export'));
 a.equal(await p.innerText('[data-cell="1-2"]'),'缺面');
 await p.click('[data-cell="1-2"]');await p.setInputFiles('#patchFile',front);await p.click('#insert');await wait(p,true);
 a.match(await p.innerText('#error'),/一页/);
 await p.setInputFiles('#patchFile',patch);await p.click('#insert');await wait(p);
 await p.click('[data-face="4"]');await p.waitForSelector('#viewR1 canvas');await p.click('#turnLeft');await p.click('#apply');
 await submit(p);
 const csv=String(await download(p,'csv','CampusKit-duplex.csv'));
 a.match(csv,/2,back,4,R1,270,rescan,4,1,1/);a.match(csv,/4,back,8,B1,0,keep,8,1,1/);
 a.doesNotMatch(csv,/PRIVATE|private-test|SHEET-/);
 const bytes=await download(p,'pdf','CampusKit-duplex.pdf');
 const d=await PDFDocument.load(bytes,{updateMetadata:false});
 a.equal(d.getTitle(),undefined);a.equal(d.getPageCount(),8);
 a.equal(d.getPage(3).getRotation().angle,270);a.equal(d.catalog.has(PDFName.of('AcroForm')),false);
 const order=await p.evaluate(async arr=>{
   const doc=await Reader.open(new Blob([new Uint8Array(arr)])),out=[];
   try{for(let i=1;i<=doc.numPages;i++)out.push((await Reader.read(doc,i)).match(/SHEET-\d+/)[0]);}
   finally{await Reader.close(doc);}return out;
 },[...bytes]);
 a.deepEqual(order,Array.from({length:8},(_,i)=>'SHEET-'+(i+1)));await p.click('#close');
 // Check retention of the previous match after invalid, marked-up or canceled imports.
 await p.click('#load');await p.check('#allBlank');
 await p.setInputFiles('#aFiles',await fixture([1],{form:true}));await p.click('#apply');await wait(p,true);
 a.match(await p.innerText('#error'),/表单/);
 await p.setInputFiles('#aFiles',{name:'wrong.png',mimeType:'image/png',buffer:Buffer.from('wrong')});
 await p.click('#apply');await wait(p,true);a.match(await p.innerText('#error'),/JPEG/);
 await p.setInputFiles('#aFiles',front);
 await p.evaluate(()=>{document.querySelector('#apply').click();document.querySelector('#cancel').click();});
 await wait(p,true);a.match(await p.innerText('#error'),/取消/);await p.click('#close');
 a.equal(await p.locator('.printed').count(),8);
 await p.close();

 const q=await page(320);
 q.on('dialog',d=>d.accept());await q.context().setOffline(true);await q.goto(offline('duplex')+'?lang=en');
 a.equal(await q.innerText('h1'),'Duplex Check');await fits(q);
 await q.click('#load');await q.selectOption('#mode','split');await q.setInputFiles('#aFiles',await fixture([1,3,5,7,8,6,2]));
 await q.fill('#cut','4');await q.click('#apply');await wait(q);
 await q.click('[data-cell="1-2"]');await q.click('#white');await submit(q);
 a.match(String(await download(q,'csv','CampusKit-duplex.csv')),/2,back,4,,0,insert_blank,4/);
 const withEmpty=await PDFDocument.load(await download(q,'pdf','CampusKit-duplex.pdf'));
 a.equal(withEmpty.getPageCount(),8);a.deepEqual(withEmpty.getPage(3).getSize(),{width:430,height:610});
 await q.click('#close');await q.click('#undo');await q.click('[data-cell="1-2"]');await q.click('#skip');
 a.equal(await q.innerText('#outCount'),'7 pages');
 await q.click('#load');await q.selectOption('#mode','paired');
 await q.setInputFiles('#aFiles',await fixture([1,2,3,0,5,6,7,8]));await q.click('#apply');await wait(q);
 a.match(await q.innerText('#flags'),/faint writing/);
 await q.click('[data-scan="B2"]');await q.check('#suppress');await q.click('#apply');
 a.equal(await q.innerText('#outCount'),'7 pages');a.match(await q.innerText('[data-face="5"]'),/4 · A3/);
 await q.click('#load');await q.setInputFiles('#aFiles',front);await q.check('#allBlank');await q.click('#apply');await wait(q);
 a.equal(await q.innerText('#outCount'),'4 pages');await fits(q);
 await q.click('#load');await q.setInputFiles('#aFiles',front);
 await q.setInputFiles('#bFiles',[await fixture([8,6]),await fixture([6],{mark:true}),await fixture([2])]);
 await q.click('#apply');await wait(q);
 await q.click('[data-warn="B3"]');await q.click('#markDiff');
 a.match(await q.innerText('#diffInfo'),/Red marks/);await q.click('#zoom');
 a.ok(await q.evaluate(()=>document.querySelector('#diffCanvas').scrollLeft>0));
 await q.click('#markDiff');await q.click('#park');a.ok(await q.isDisabled('#export'));
 await q.click('[data-cell="1-2"]');
 const img=await q.evaluate(()=>{
   const c=document.createElement('canvas');c.width=390;c.height=600;
   const ctx=c.getContext('2d');ctx.fillStyle='white';ctx.fillRect(0,0,390,600);
   ctx.fillStyle='purple';ctx.fillRect(100,200,100,108);
   return c.toDataURL('image/png').split(',')[1];
 });
 await q.setInputFiles('#patchFile',{name:'photo.png',mimeType:'image/png',buffer:Buffer.from(img,'base64')});
 await q.click('#insert');await wait(q);await submit(q);
 const files=String(await download(q,'csv','CampusKit-duplex.csv'));
 a.match(files,/2,back,4,R1,0,rescan,4,1,1/);
 a.match(files,/,,,B3,0,set_aside,,2,1/);a.match(files,/1,back,2,B4,0,keep,2,3,1/);
 a.doesNotMatch(files,/photo\.png|private-test/);await fits(q);
 await q.click('#close');await q.click('#language');a.equal(await q.innerText('h1'),'配页核对');
 await q.click('#help');await fits(q);
 console.log('Duplex Check • anchors, duplicate comparison, rescan, PDF output, failures, offline phone');
}).catch(e=>{console.error(e);process.exitCode=1;});
