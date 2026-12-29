'use strict';
const a=require('node:assert/strict'),fs=require('node:fs/promises'),run=require('./browser.cjs');
const {PDFDocument,StandardFonts,degrees,PDFName}=require('../docs/handout/vendor/pdf-lib.js');
const hit=async(p,...names)=>{for(const k of names)await p.click('#'+k);};
const fit=async p=>{
 const nodes=await p.evaluate(()=>Array.from(document.querySelectorAll('body,main,#work,#sheet,#queue,#shelf,#scope,#list,#jump,#draft,#evidence,#decide,#content,#modal[open],.comparison,.context,.body,.source,.mapping,.row,.between,.field,#locator,#library,.variant,#address,.typed'))
   .filter(e=>e.clientWidth&&e.scrollWidth>e.clientWidth+2).map(e=>[e.id||e.className,e.clientWidth,e.scrollWidth]));
 a.deepEqual(nodes,[]);
};
async function download(p){
 const [file]=await Promise.all([p.waitForEvent('download'),p.click('#txt')]);
 return fs.readFile(await file.path(),'utf8');
}
async function source(labels=false){
 const d=await PDFDocument.create(),font=await d.embedFont(StandardFonts.Helvetica);
 if(labels)d.catalog.set(PDFName.of('PageLabels'),d.context.obj({Nums:[0,{S:'D',St:81}]}));
 const pages=[
   ['A short study','PRIVATE number fell by 1.8 minutes.','Students waited'],
   ['for a quiet room.','The team did not support more seats.'],
   ['The team did support more seats.']
 ];
 for(const [i,lines] of pages.entries()){
   const page=d.addPage([520,680]);if(i===2)page.setRotation(degrees(90));
   for(const [j,text] of lines.entries())page.drawText(text,{x:55,y:590-j*70,size:18,font});
   page.drawText(String(81+i),{x:260,y:16,size:12,font});
 }
 d.addPage([520,680]);
 return {name:'PRIVATE-source.pdf',mimeType:'application/pdf',buffer:Buffer.from(await d.save())};
}
async function loaded(p){
 await p.waitForSelector('#work[data-ready=yes]');await p.waitForSelector('#modal',{state:'hidden'});
}
run(async({page,base,offline,fits})=>{
 const p=await page(1366),go=(...k)=>hit(p,...k),get=id=>p.innerText('#'+id);
 const network=[];p.on('request',r=>{if(/^https?:/.test(r.url()))network.push(r.url());});
 p.setDefaultTimeout(14000);await p.goto(base+'quote/');await loaded(p);
 a.ok(!network.some(x=>x.includes('pdfjs.js')));
 a.match(await get('sourceName'),/周末/);await go('number');a.match(await get('sourceName'),/工作日/);
 a.match(await p.innerText('.comparison'),/1\.8/);a.equal(await p.innerText('.comparison .minus'),'18');await go('revise');
 await p.selectOption('#candidate','0');await p.waitForSelector('#restore');await go('restore');
 a.match(await get('sourceName'),/工作日/);
 await go('language');a.match(await get('sourceName'),/Weekday/);a.match(await get('tally'),/1 \/ 6/);
 await go('row1');a.match(await p.innerText('mark.gap'),/not/);
 await go('row2','view');a.equal(await p.locator('#paper mark').count(),1);
 await go('jump1');a.match(await get('address'),/42/);a.equal(await p.locator('#paper mark').count(),1);
 await go('exit','row3');a.match(await get('evidence'),/Different pages/);
 await go('row4');a.equal(await p.locator('#candidate option').count(),2);
 await go('row5');a.match(await get('evidence'),/No passage/);
 await go('open');await p.setInputFiles('#pdfInput',{name:'bad.pdf',mimeType:'application/pdf',buffer:Buffer.from('wrong')});
 await p.waitForSelector('#problem');a.equal(await p.locator('#files .source').count(),0);
 await p.setInputFiles('#pdfInput',await source());await p.waitForSelector('#manual0');
 a.ok(network.filter(s=>s.endsWith('/folio/vendor/pdfjs.js')).length===1);
 await p.check('#manual0');await p.fill('#printed0','81');await p.check('#skip0');
 await p.fill('#quotes','B:1\twrong address');await go('run');await p.waitForSelector('#problem');
 await p.fill('#quotes','A:81\tPRIVATE number fell by 18 minutes.\nA:81-82\tStudents waited for a quiet room.\nA:82\tThe team did […] support more seats.\nA:83\tThe team did support more seats.');
 await go('run');await loaded(p);await p.waitForSelector('#candidate,#number');a.match(await get('evidence'),/1\.8/);
 await go('revise');await p.click('#notes summary');await p.fill('#memo','PRIVATE verify that decimal');
 await go('row1');a.match(await get('evidence'),/81–82/);await go('view');await p.waitForSelector('#paper canvas');
 const marked=await p.locator('#paper canvas').evaluate(c=>c.toDataURL());
 await go('ink');await p.waitForSelector('#paper canvas');a.notEqual(await p.locator('#paper canvas').evaluate(c=>c.toDataURL()),marked);
 await go('jump1');await p.waitForSelector('#paper canvas');a.match(await get('address'),/82/);
 await go('zoom');await p.waitForSelector('#paper.zoom canvas');await go('exit','checked','row2');
 a.match(await get('evidence'),/Omitted · not/);
 await go('row3','view');await p.waitForSelector('#paper canvas');
 a.ok(await p.locator('#paper canvas').evaluate(c=>c.width>c.height));await go('next');await p.waitForSelector('#paper canvas');
 a.match(await get('viewNote'),/No marks/);await go('exit','export');
 const short=await download(p);a.doesNotMatch(short,/PRIVATE|support more seats/);a.match(short,/Manual labels 81–82/);
 await p.check('#full');const full=await download(p);a.match(full,/PRIVATE verify/);a.match(full,/PRIVATE-source\.pdf/);
 await go('close','sheets');a.match(await get('content'),/1 page without text/);await go('close');
 await go('sample','cancel');a.match(await get('tally'),/2 \/ 4/);await fit(p);await fits(p);
 a.ok(network.every(s=>!s.includes('PRIVATE')));
 for(const en of [false,true]){
   const q=await page(320);q.setDefaultTimeout(11000);await q.context().setOffline(true);
   const tap=(...k)=>hit(q,...k);
   await q.goto(offline('quote')+(en?'?lang=en':''));await loaded(q);await fit(q);
   await q.tap('#number');await fit(q);await tap('revise','forward','view');await fit(q);
   await tap('exit','sheets');await fit(q);await tap('close','open');await fit(q);
   await q.setInputFiles('#pdfInput',await source(true));await q.waitForSelector('#manual0');
   a.match(await q.innerText('#files'),/81/);await fit(q);
   await q.fill('#quotes','The team did support more seats.');await tap('prefix');await q.fill('#range','83');await fit(q);
   await tap('applyRef');a.match(await q.inputValue('#quotes'),/^A:83\t/);await tap('run');await loaded(q);
   a.match(await q.innerText('#evidence'),/83/);await tap('view');await q.waitForSelector('#paper canvas');await fit(q);
   await tap('exit','open','resetAll','addText');
   await q.fill('#name','<img src=x onerror=bad>'.repeat(4));
   await q.fill('#plain','abc def\n---\nAnother long file. <strong>PRIVATE</strong>');
   await tap('put');await q.fill('#quotes','A:2\t<strong>PRIVATE</strong>');
   await tap('run');await loaded(q);a.equal(await q.locator('#sourceName img,#sentence strong').count(),0);
   a.equal(await q.innerText('#sentence'),'<strong>PRIVATE</strong>');await fit(q);
   await tap('export');await q.check('#full');await fit(q);await tap('close','help');await fit(q);
   await tap('ok');await fits(q);await q.close();
 }
 console.log('Quote Check: PDF page labels, cross-page marks, separate decisions, private notes and offline mobile passed');
}).catch(e=>{console.error(e);process.exitCode=1;});
