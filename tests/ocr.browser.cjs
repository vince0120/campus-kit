'use strict';
const run=require('./browser.cjs'),assert=require('node:assert/strict'),fs=require('node:fs/promises'),path=require('node:path');
const ready=p=>p.waitForSelector('#desk:not([inert]) #paper[aria-busy=false] #original canvas');
const control=(p,key)=>p.locator('[data-do="'+key+'"]');
async function grab(p,key){
 const [d]=await Promise.all([p.waitForEvent('download'),control(p,key).click()]);
 const b=await fs.readFile(await d.path());
 if(key==='pdf'&&process.env.OCR_QA_DIR)await fs.writeFile(path.join(process.env.OCR_QA_DIR,'reader.pdf'),b);
 return b;
}
async function fitDialog(p){
 await p.waitForSelector('#box[open]');
 assert.ok(await p.evaluate(()=>document.querySelector('#box').scrollWidth<=document.querySelector('#box').clientWidth+2),
  await p.innerText('#boxTitle'));
}
const tune=p=>p.waitForSelector('#go:enabled');
async function fixture(p){
 const bytes=await p.evaluate(async()=>{
   const {PDFDocument,StandardFonts}=PDFLib;
   const d=await PDFDocument.create(),font=await d.embedFont(StandardFonts.Helvetica);
   for(let i=0;i<6;i++){
     const src=d.addPage([690,365]);
     if(i===5)continue;
     const left=['First column','Alpha waves','Lab notebook','Use a ruler','Keep each sample'];
     const right=['Second column','Beta waves','Source data','Find an angle','Check the result'];
     for(let j=0;j<left.length;j++){
       src.drawText(left[j],{x:35,y:302-j*57,font,size:17});
       src.drawText(right[j],{x:386,y:302-j*57,font,size:17});
     }
   }
   return Array.from(await d.save());
 });
 return {name:'Scan <img> group.pdf',mimeType:'application/pdf',buffer:Buffer.from(bytes)};
}
run(async({base,page,offline,fits})=>{
 const p=await page();p.setDefaultTimeout(30000);
 await p.goto(base+'ocr/');await ready(p);await fits(p);
 assert.match(await p.innerText('#summary'),/2 \/ 2/);
 assert.equal(await p.inputValue('#query'),'焦距');
 assert.ok(await p.locator('.snippet').count()>=2);
 assert.ok(await p.isVisible('#detail'));assert.ok(await p.isVisible('#layer .selected'));
 await p.click('#zoom');assert.equal(await p.innerText('#zoom'),'1.6×');
 await p.click('#after');await p.click('#before');
 await control(p,'clip').click();await p.click('#proof');await fitDialog(p);
 assert.ok(await p.evaluate(()=>document.querySelector('.sampleLine').scrollWidth<=document.querySelector('.sampleLine').clientWidth+1));
 await p.click('#enlargeLine');assert.equal(await p.getAttribute('#enlargeLine','aria-pressed'),'true');await p.click('#enlargeLine');
 await p.fill('#correct','并未保存');await p.click('#cnAgain');await p.waitForSelector('#take');
 assert.equal(await p.inputValue('#correct'),'并未保存');
 assert.match(await p.innerText('#candidate'),/焦距|透镜/);
 await p.click('#take');assert.equal(await p.inputValue('#correct'),await p.innerText('#candidate'));
 const replacement='已核对 焦距 53 mm <img src=x> & data [a](https://example.org)';
 await p.fill('#correct',replacement);await control(p,'saveLine').click();
 assert.ok((await p.innerText('#list')).includes('53 mm'));
 assert.equal(await p.locator('#list img').count(),0);
 await p.click('[data-do=tab][data-value=clips]');assert.equal(await p.locator('.entry').count(),1);
 assert.match(await p.innerText('#list'),/53 mm/);
 const notes=(await grab(p,'notes')).toString();
 assert.ok(notes.includes('53 mm')&&!notes.includes('<img')&&!notes.includes('Optics-01'));
 await p.click('#output');await fitDialog(p);
 await p.fill('#exportRange','3');await control(p,'txt').click();assert.ok(await p.isVisible('#notice'));
 await p.fill('#exportRange','1-2');await p.check('#names');
 const text=(await grab(p,'txt')).toString();
 assert.ok(text.includes(replacement)&&text.includes('Optics-02.jpg'));
 const pdf=await grab(p,'pdf');await ready(p);
 assert.equal(pdf.subarray(0,5).toString(),'%PDF-');
 const [n,words]=await p.evaluate(async data=>{
   const doc=await Reader.open(new Blob([Uint8Array.from(atob(data),c=>c.charCodeAt(0))]));
   try{return [doc.numPages,await Reader.read(doc,1)];}finally{await Reader.close(doc);}
 },pdf.toString('base64'));
 assert.equal(n,2);assert.match(words,/53 mm/);assert.match(words,/焦距/);
 await p.click('#setup');await tune(p);await p.fill('#range','1-2');
 assert.ok(await p.isVisible('#recheck'));await p.click('#go');
 assert.match(await p.innerText('#notice'),/确认/);await p.click('#close');
 await p.click('#sample');await p.waitForSelector('#swap');await p.click('#close');
 assert.match(await p.innerText('#list'),/53 mm/);
 await p.setInputFiles('#file',await fixture(p));await p.click('#swap');await tune(p);
 assert.equal(await p.locator('#source img').count(),0);
 await p.selectOption('#layout','dual');await p.selectOption('#lang','eng');await p.fill('#range','1-5');
 assert.ok(await p.isVisible('#divider'));await p.click('#go');
 // Wait for the second source page, then cancel and keep the first.
 await p.waitForFunction(()=>document.getElementById('status').textContent.includes('第 2 页')&&!document.getElementById('busy').hidden);
 await p.click('#cancel');await ready(p);await p.waitForFunction(()=>/已识别 [1-4] \/ 6/.test(document.getElementById('summary').textContent));
 const body=await p.innerText('#list');
 assert.ok(body.includes('Alpha')&&body.includes('Beta'),body);
 assert.ok(body.indexOf('Keep')<body.indexOf('Second'),body);
 await p.click('#setup');await tune(p);await p.fill('#range','6');await p.selectOption('#layout','block');await p.click('#go');
 await ready(p);await p.waitForFunction(()=>document.getElementById('jump').value==='6');
 await p.click('#output');assert.ok(await p.isVisible('#blank'));await control(p,'pdf').click();
 assert.match(await p.innerText('#notice'),/没有可搜/);await p.click('#close');
 await p.click('#summary');await p.click('[data-do=goto][data-value="0"]');await ready(p);
 assert.ok((await p.innerText('#list')).includes('Alpha'));
 await p.fill('#query','Blpha');await p.check('#fuzzy');
 await p.waitForSelector('.pill.maybe');assert.ok(await p.isVisible('#detail'));
 assert.equal(new URL(p.url()).search,'');assert.equal(new URL(p.url()).hash,'');
 await p.setInputFiles('#file',{name:'bad.jpg',mimeType:'image/jpeg',buffer:Buffer.from('bad')});
 await p.waitForSelector('#error');assert.ok((await p.innerText('#source')).includes('Scan'));
 await p.goto(base+'folio/');await p.waitForSelector('.position');
 await p.setInputFiles('#file',{name:'searchable.pdf',mimeType:'application/pdf',buffer:pdf});
 await p.waitForSelector('#demo',{state:'hidden'});await p.waitForSelector('#search:enabled');
 await p.fill('#outline','焦距\n已核对');await p.uncheck('#trim');await p.click('#search');
 await p.waitForSelector('[data-i="1"]');assert.equal(await p.innerText('[data-i="1"] span'),'A · 1');
 assert.equal(await p.locator('#hits img').count(),0);assert.ok(!await p.isVisible('#scanTip'));
 await p.close();
 const q=await page(320);q.setDefaultTimeout(24000);await q.context().setOffline(true);
 await q.goto(offline('ocr')+'?lang=en');await ready(q);await fits(q);
 assert.equal(await q.innerText('#name'),'Scan Finder');assert.match(await q.innerText('#summary'),/2 \/ 2/);
 assert.ok(await q.locator('.snippet').count()>=2);
 for(const id of ['#summary','#proof','#output','#expand','#help']){
   await q.click(id);await fitDialog(q);await q.click('#close');
 }
 await q.click('#proof');await q.click('#enAgain');await q.waitForSelector('#take');
 assert.match(await q.innerText('#candidate'),/focal/i);await fitDialog(q);
 await q.click('#cnAgain');await q.click('#close');
 await q.click('#setup');await tune(q);await fitDialog(q);
 await q.click('#whole');await q.click('#coords summary');await q.fill('#edge0','15');await q.press('#edge0','Tab');
 assert.match(await q.innerText('#zone'),/85%/);await fitDialog(q);
 await q.fill('#edge2','5');await q.press('#edge2','Tab');
 assert.equal(await q.inputValue('#edge2'),'100');assert.ok(await q.isVisible('#notice'));
 await q.click('#coords summary');
 await q.click('#rotate');await tune(q);assert.match(await q.innerText('#zone'),/90°/);
 await q.selectOption('#layout','dual');
 const box=await q.locator('#draw').boundingBox();
 await q.mouse.move(box.x+box.width*.1,box.y+box.height*.2);await q.mouse.down();
 await q.mouse.move(box.x+box.width*.9,box.y+box.height*.8,{steps:8});await q.mouse.up();
 assert.ok(!(await q.innerText('#zone')).includes('100%'));
 await q.click('#whole');assert.match(await q.innerText('#zone'),/100%/);
 await q.fill('#range','3');await q.click('#go');assert.ok(await q.isVisible('#notice'));
 await q.click('#close');await q.click('#language');assert.equal(await q.innerText('#name'),'扫页找词');
 await q.click('#after');await fits(q);
 console.log('Scan Finder • real offline OCR, locate, edit, notes, PDF, two-column order, cancellation, resume, blank and mobile controls passed');
}).catch(e=>{console.error(e);process.exitCode=1;});
