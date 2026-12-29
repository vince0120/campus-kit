'use strict';
const a=require('node:assert/strict'),fs=require('node:fs/promises'),path=require('node:path');
const run=require('./browser.cjs'),fixture=require('./handout-fixture.cjs');
const P=require('../docs/handout/vendor/pdf-lib.js');
const ready=async p=>{
 await p.waitForSelector('#busy',{state:'hidden'});
 await p.waitForSelector('#work[data-ready="yes"] #book .folio');
};
const stats=p=>p.locator('#totals b').evaluateAll(list=>list.map(n=>Number(n.textContent)));
const visible=p=>p.locator('#book .slot[data-page]').evaluateAll(list=>list.map(n=>+n.dataset.page));
const input=(data,name='private <brief>.pdf')=>({name,mimeType:'application/pdf',buffer:Buffer.from(data)});
async function dialog(p){
 a.ok(await p.locator('#modal').evaluate(el=>el.scrollWidth<=el.clientWidth+1),'overflow in dialog');
}
async function get(p,sel,name){
 const [f]=await Promise.all([p.waitForEvent('download'),p.click(sel)]);
 a.equal(f.suggestedFilename(),name);
 if(process.env.GUTTER_QA_DIR)await f.saveAs(path.resolve(process.env.GUTTER_QA_DIR,name));
 return fs.readFile(await f.path());
}
async function contents(p,bytes,count){
 const doc=await P.PDFDocument.load(bytes);
 a.equal(doc.getPageCount(),count);
 a.equal(doc.getTitle(),undefined);
 return p.evaluate(async b64=>{
   const d=await Reader.open(new Blob([Uint8Array.from(atob(b64),c=>c.charCodeAt(0))],{type:'application/pdf'}));
   try{
     const text=[];
     for(let i=1;i<=d.numPages;i++)text.push(await Reader.read(d,i));
     return text;
   }finally{await Reader.close(d);}
 },bytes.toString('base64'));
}
run(async({page,base,offline,fits})=>{
 const p=await page(1366);p.setDefaultTimeout(17000);
 await p.goto(base+'gutter/');await ready(p);await fits(p);
 a.deepEqual(await stats(p),[8,0,0,0]);
 a.deepEqual(await visible(p),[2,3]);
 a.match(await p.innerText('#detail'),/原页 2/);
 a.match(await p.innerText('#detail'),/右 · 装订/);
 a.equal(await p.locator('.edge.bad').count(),2);
 await p.click('#outputs');a.ok(await p.isDisabled('#compose'));
 a.ok(await p.isVisible('#agree'));await p.click('#done');
 await p.click('#trial');await ready(p);
 a.deepEqual(await stats(p),[1,1,0,0]);
 a.deepEqual(await visible(p),[2]);
 a.equal(await p.locator('#book .blank').count(),1);
 await p.click('#undo');await ready(p);
 a.deepEqual(await stats(p),[8,0,0,0]);
 await p.click('#mark');await p.fill('#anchors','3,12');
 a.ok(await p.isDisabled('#require'));a.ok(await p.isVisible('#warning'));
 await p.click('#clear');await p.click('#cover');
 a.equal(await p.inputValue('#anchors'),'2');await p.click('#require');await ready(p);
 await p.click('#findIssue');await ready(p);
 a.deepEqual(await visible(p),[7,8]);
 a.match(await p.innerText('#detail'),/原页 8/);
 await p.click('#adjustAll');await ready(p);
 a.deepEqual(await stats(p),[0,1,1,0]);
 a.equal(await p.locator('.edge.bad').count(),0);
 a.match(await p.innerText('#detail'),/89\.\d%/);
 await p.click('#guides');a.ok(await p.locator('.marks').first().isHidden());
 await p.click('#zoom');await p.click('#larger');await p.click('#hideLines');
 a.ok(await p.isVisible('#magnifier .marks'));a.equal(await p.innerText('#magnify'),'150%');
 await p.click('#done');await p.click('#guides');
 await p.click('#trySheet');await dialog(p);a.ok(await p.isEnabled('#compose'));
 a.match(await p.innerText('#fileSummary'),/原页 8 \/ 原页 9/);
 await p.click('#compose');await p.waitForSelector('#save');
 const proof=await get(p,'#save','CampusKit-proof-5-A4.pdf');
 const two=await contents(p,proof,2);
 a.match(two[0],/Three walks/);a.match(two[1],/next walk/);
 await p.click('#wholeAfter');await p.click('#compose');await p.waitForSelector('#save');
 const all=await get(p,'#save','CampusKit-print-A4.pdf');
 const ten=await contents(p,all,10);
 a.match(ten[0],/tree canopy/);a.equal(ten[1],'');a.match(ten[2],/A walk in the shade/);
 a.deepEqual(ten.slice(-2),two);await p.click('#done');
 const csv=(await get(p,'#csv','CampusKit-binding.csv')).toString('utf8').trim().split(/\r?\n/);
 a.equal(csv.length,11);a.match(csv[2],/^,2,1,back,2,/);a.match(csv[9],/^8,9,5,front/);
 a.ok(csv.every(row=>row.split(',').length===csv[0].split(',').length));
 a.doesNotMatch(csv.join('\n'),/tree canopy|Campus walk|PDF|树荫/);
 await p.fill('#no','1');await p.click('#jump button');await ready(p);
 await p.click('#trySheet');await p.click('#compose');await p.waitForSelector('#save');
 const first=await contents(p,await get(p,'#save','CampusKit-proof-1-A4.pdf'),2);
 a.deepEqual(first,ten.slice(0,2));await p.click('#done');
 await p.click('#language');await ready(p);
 a.equal(await p.textContent('h1'),'Binding Proof');
 a.deepEqual(await stats(p),[0,1,1,0]);
 await p.click('#settings');await p.selectOption('#format','A5');await p.fill('#inner','80');await p.fill('#outer','80');
 await p.click('#apply');a.match(await p.textContent('#warning'),/25 mm/);
 await p.click('#defaults');await p.fill('#inner','22.5');await p.selectOption('#format','Letter');
 await p.selectOption('#land','right');await p.click('#apply');await ready(p);
 a.match(await p.innerText('#margins'),/Letter.*22.5/);
 await p.click('[data-side="single"]');await ready(p);a.ok(await p.isDisabled('#mark'));
 a.deepEqual(await visible(p),[1]);await p.click('#next');await ready(p);a.deepEqual(await visible(p),[2]);
 await p.click('[data-side="right"]');await ready(p);a.deepEqual(await visible(p),[2]);a.match(await p.innerText('#detail'),/Right · Bind/);
 await p.click('#reset');await ready(p);a.deepEqual(await stats(p),[8,0,0,0]);
 await p.click('#prev');await ready(p);a.deepEqual(await visible(p),[1]);
 await p.keyboard.press('ArrowRight');await ready(p);a.deepEqual(await visible(p),[2,3]);
 await p.setInputFiles('#file',input(await fixture()));
 await p.waitForSelector('#sample',{state:'hidden'});await ready(p);
 a.match(await p.textContent('#name'),/private/);a.equal(await p.locator('#name brief').count(),0);
 a.match(await p.innerText('#notices'),/annotations/i);a.equal((await stats(p)).at(-1),1);
 await p.click('[data-mode="frame"]');await ready(p);
 await p.click('#outputs');a.ok(await p.isDisabled('#compose'));
 await p.check('#agree');await p.click('#compose');await p.waitForSelector('#save');
 const foreign=await get(p,'#save','CampusKit-print-A4.pdf');
 const words=await contents(p,foreign,5);
 for(const [i,n] of [0,90,180,270].entries())a.match(words[i],new RegExp('TOP\\s*'+n));
 a.equal(words[4],'');await p.click('#done');
 a.doesNotMatch((await get(p,'#csv','CampusKit-binding.csv')).toString('utf8'),/private|brief|TOP 90/i);
 await p.setInputFiles('#file',input('not a PDF file','bad.pdf'));await p.waitForSelector('#warning');
 a.match(await p.textContent('#name'),/private/);await p.click('#done');
 const many=await P.PDFDocument.create();
 for(let i=0;i<62;i++)many.addPage().drawText('page '+(i+1));
 const data=input(await many.save(),'large.pdf');
 await p.setInputFiles('#file',data);await p.waitForSelector('#busy');await p.click('#cancel');await ready(p);
 a.match(await p.textContent('#name'),/private/);
 await p.setInputFiles('#file',data);await p.waitForFunction(()=>document.querySelector('#name').textContent==='large.pdf');await ready(p);
 await p.click('#later');a.equal(await p.locator('.entry[data-go]').first().getAttribute('data-go'),'11');
 await p.click('[data-go="14"]');await ready(p);a.deepEqual(await visible(p),[14,15]);
 await p.click('#demo');await p.waitForSelector('#sample');await ready(p);
 a.deepEqual(await stats(p),[8,0,0,0]);
 for(const [width,lang] of [[320,'?lang=en'],[390,''],[790,'?lang=en'],[909,'']]){
   const m=await page(width);m.setDefaultTimeout(18000);
   await m.goto(offline('gutter')+lang);await m.context().setOffline(true);
   await ready(m);await fits(m);await m.click('#help');await dialog(m);await m.click('#done');
   await m.click('#trial');await ready(m);await fits(m);
   await m.click('#mark');await dialog(m);await m.fill('#anchors','２，５，７');await m.click('#require');await ready(m);
   await m.click('#settings');await dialog(m);await m.click('#done');
   await m.click('#outputs');await dialog(m);await m.click('#done');await fits(m);
   await m.click('#zoom');await m.click('#larger');await dialog(m);await m.click('#done');
   await m.click('[data-mode="smart"]');await ready(m);a.equal((await stats(m))[0],0);
   await m.click('[data-filter="changed"]');await fits(m);await m.click('#language');await ready(m);
   a.equal(await m.innerText('h1'),lang?'装订预检':'Binding Proof');await fits(m);
   if(width===320){
     await m.click('#reset');await m.click('#trial');await m.click('#adjustAll');await ready(m);
     await m.click('#outputs');await dialog(m);await m.click('#compose');await m.waitForSelector('#save');
     a.deepEqual(await contents(m,await get(m,'#save','CampusKit-print-A4.pdf'),10),ten);
   }
   await m.close();
 }
 console.log('Binding Proof · paired pages, blank insertion, trial sheet, rotated and annotated PDF, re-open, CSV, cancellation and bilingual offline passed');
});
