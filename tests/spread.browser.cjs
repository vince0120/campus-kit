'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs/promises');
const run=require('./browser.cjs');
const ready=p=>p.waitForSelector('#desk:not([inert]) #original canvas');
async function exitReader(p){
 // dialog.close() queues the close event. The original sheet can still be
 // visible until the handler frees the reader canvas and selects the source.
 await p.click('#exit');
 await p.waitForSelector('#sheet canvas',{state:'detached'});
 await ready(p);
}
async function get(p,id){
 const [d]=await Promise.all([p.waitForEvent('download'),p.click(id)]);
 return fs.readFile(await d.path());
}
async function checkPdf(p,kind,n){
 await p.click('#output');
 await p.check('[name=format][value="'+kind+'"]');
 const pdf=await get(p,'[data-do=download]');
 assert.equal(pdf.subarray(0,5).toString(),'%PDF-');
 const [count,contents]=await p.evaluate(async b64=>{
   const doc=await Reader.open(new Blob([Uint8Array.from(atob(b64),c=>c.charCodeAt(0))]));
   try{return [doc.numPages,await Reader.read(doc,2)];}finally{await Reader.close(doc);}
 },pdf.toString('base64'));
 assert.equal(count,n);
 if(kind==='image')assert.equal(contents.trim(),'');
 else assert.match(contents,/Contour|trail profile/);
}
run(async({base,page,offline,fits})=>{
 const p=await page();p.setDefaultTimeout(18000);
 await p.goto(base+'spread/');await ready(p);await fits(p);
 assert.equal(await p.innerText('#stats'),'4 张 → 6 页');
 const detected=Number(await p.inputValue('#percent'));
 assert.ok(detected>52&&detected<54);
 await p.click('#center');assert.equal(await p.inputValue('#percent'),'50');
 await p.click('#detected');await p.press('#split','ArrowRight');
 assert.ok(Math.abs(Number(await p.inputValue('#percent'))-detected-.1)<1e-4);
 await p.click('#undo');await ready(p);
 await p.click('#focus');
 const r=await p.locator('#split').boundingBox(),x=r.x+r.width/2,y=r.y+r.height/2;
 await p.mouse.move(x,y);await p.mouse.down();await p.mouse.move(x+60,y,{steps:4});await p.mouse.up();
 assert.ok(Number(await p.inputValue('#percent'))>detected+4);
 await p.keyboard.press('Escape');await p.waitForSelector('#desk #preview');
 await p.click('#detected');await p.click('#trim');await p.fill('#margin0','62');await p.click('[data-do=applyTrim]');
 assert.match(await p.innerText('#notice'),/15%/);
 await p.fill('#margin0','2');await p.fill('#margin1','1');await p.click('[data-do=applyTrim]');
 assert.ok(await p.isVisible('#trimBox'));
 // Range edits are atomic. Cropping a whole sheet past its old divider
 // must not make the split mode inaccessible.
 await p.click('[data-value=whole]');await p.click('#trim');
 await p.fill('#margin0','60');await p.click('[data-do=applyTrim]');
 await p.click('#batch');await p.fill('#range','1-2');await p.selectOption('#batchMode','both');
 await p.click('[data-do=applyBatch]');assert.ok(await p.isVisible('#notice'));await p.click('#close');
 assert.match(await p.innerText('#strip button:first-child'),/整张/);
 await p.click('[data-value=both]');assert.ok(Number(await p.inputValue('#percent'))>64);
 await p.click('#batch');await p.fill('#range','2-9');await p.click('[data-do=applyBatch]');
 assert.match(await p.innerText('#notice'),/范围/);
 await p.fill('#range','1-4');await p.selectOption('#batchMode','skip');await p.click('[data-do=applyBatch]');
 for(const id of ['#output','#read','#map','#review'])assert.ok(await p.isDisabled(id));
 await p.click('#undo');await ready(p);
 assert.equal(await p.innerText('#stats'),'4 张 → 6 页');
 await p.click('#sample');await ready(p);await p.click('#cw');await ready(p);
 assert.ok(await p.isHidden('#split'));assert.match(await p.innerText('#decision'),/竖页/);
 await p.click('#undo');await ready(p);await p.click('#review');
 assert.match(await p.innerText('#sheetTitle'),/4/);await p.click('#review');
 assert.match(await p.innerText('#review'),/阅读/);await p.click('#prev');await p.click('#prev');
 await p.selectOption('#order','rtl');
 await p.click('#read');await p.waitForSelector('#sheet canvas');
 assert.match(await p.innerText('#from'),/右页/);await p.keyboard.press('ArrowLeft');
 assert.equal(await p.inputValue('#jump'),'3');assert.match(await p.innerText('#from'),/左页/);
 await p.click('#zoom');await p.waitForSelector('#sheet canvas');
 assert.equal(await p.innerText('#zoom'),'1.5×');
 await exitReader(p);
 await p.click('#map');const map=(await get(p,'[data-do=csv]')).toString('utf8');
 assert.match(map,/\r\n2,2,right,0,/);assert.match(map,/\r\n3,2,left,0,/);
 await p.click('#close');
 await checkPdf(p,'source',6);await checkPdf(p,'image',6);
 await p.setInputFiles('#file',{name:'wrong.zip',mimeType:'application/zip',buffer:Buffer.from('bad')});
 await p.waitForSelector('#error');assert.match(await p.innerText('#stats'),/6 页/);
 const bytes=await p.evaluate(async ()=>{
   const d=await PDFLib.PDFDocument.create();d.addPage([330,490]);return Array.from(await d.save());
 });
 await p.setInputFiles('#file',{name:'<a>blank.PDF',mimeType:'application/pdf',buffer:Buffer.from(bytes)});
 await p.waitForSelector('#demo',{state:'hidden'});await ready(p);
 assert.equal(await p.innerText('#stats'),'1 张 → 1 页');
 assert.equal(await p.locator('#name a').count(),0);assert.match(await p.innerText('#decision'),/空白/);
 await p.click('#output');assert.ok(await p.isDisabled('[data-do=download]'));
 await p.check('#emptyOK');assert.ok(await p.isEnabled('[data-do=download]'));await p.click('#close');
 const q=await page(320);q.setDefaultTimeout(15000);
 await q.context().setOffline(true);await q.goto(offline('spread')+'?lang=en');await ready(q);
 assert.equal(await q.innerText('#title'),'Spread Reader');await fits(q);
 await q.click('#read');await q.waitForSelector('#sheet canvas');
 const dims=()=>q.evaluate(()=>{
   const f=document.querySelector('#pageFrame'),r=f.getBoundingClientRect(),c=f.querySelector('canvas').getBoundingClientRect();
   return [r.width-c.width,r.height-c.height,Math.abs((r.top+r.bottom)-(c.top+c.bottom))];
 });
 const [width,height,off]=await dims();assert.ok(width>=0&&height>=0&&off<3,[width,height,off].join(' '));
 const touch=await q.context().newCDPSession(q);
 for(const [type,x] of [['touchStart',260],['touchMove',140],['touchEnd',0]])
   await touch.send('Input.dispatchTouchEvent',{type,touchPoints:x?[{x,y:390}]:[]});
 await q.waitForFunction(()=>document.querySelector('#jump').value==='3');
 await q.click('#zoom');await q.waitForSelector('#sheet canvas');assert.ok((await dims())[0]<0);
 await q.fill('#jump','6');await q.press('#jump','Enter');await q.waitForSelector('#sheet canvas');
 assert.ok(await q.isDisabled('#ahead'));assert.match(await q.innerText('#from'),/Sheet 4/);
 await exitReader(q);
 assert.match(await q.innerText('#sheetTitle'),/Sheet 4/);
 for(const id of ['#focus','#trim','#batch','#map','#output','#help']){
   await q.click(id);await q.waitForSelector('#box[open]');
   assert.ok(await q.evaluate(()=>{const v=document.querySelector('#box');return v.scrollWidth<=v.clientWidth+1;}),id);
   await q.click('#close');
 }
 await q.click('#language');assert.equal(await q.innerText('#title'),'分开读');await fits(q);
 console.log('Spread Reader • PDF and CSV round trips, review, edit, undo, swipe and offline reader passed');
}).catch(e=>{console.error(e);process.exitCode=1;});
