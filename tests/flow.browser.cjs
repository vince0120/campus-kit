'use strict';
const a=require('node:assert/strict'),fs=require('node:fs/promises'),run=require('./browser.cjs');
const {PDFDocument,degrees}=require('../docs/handout/vendor/pdf-lib.js');
async function fixture(n=3){
 const d=await PDFDocument.create();d.setTitle('Private title');
 for(let i=0;i<n;i++){
   const p=d.addPage([510,650]);
   if(i===1){p.drawRectangle({x:12,y:15,width:23,height:80});continue;}
   if(i===2)p.drawText('sideways',{x:478,y:50,size:12,rotate:degrees(90)});
   p.drawText(i===0?'First <img src=x>':'Last page',{x:27,y:610,size:15});
   for(let k=0;k<6;k++){
     p.drawText('Left '+k,{x:27,y:518-26*k,size:13});p.drawText('Right '+k,{x:214,y:518-26*k,size:14});
   }
 }
 return Buffer.from(await d.save());
}
async function ready(p){
 await p.waitForSelector('#busy',{state:'hidden'});
 await p.waitForSelector('#work[data-ready="yes"] #pdf');
}
async function dl(p,id){
 const [file]=await Promise.all([p.waitForEvent('download'),p.click(id)]);
 return fs.readFile(await file.path());
}
const order=p=>p.locator('#list .content').allTextContents();
const hash=p=>p.evaluate(()=>document.getElementById('pdf').toDataURL());
const tap=async(p,id)=>{await p.click(id);await ready(p);};
const open=async(p,buffer)=>{
 await p.setInputFiles('#file',{name:'private <demo>.pdf',mimeType:'application/pdf',buffer});
 if(await p.locator('#replace').count())await p.click('#replace');
 await ready(p);
};
async function fitsPage(p,fits){
 await fits(p);
 a.deepEqual(await p.evaluate(()=>[...document.querySelectorAll('dialog[open],.card')].filter(el=>el.scrollWidth>el.clientWidth+1).map(el=>el.className)),[]);
}
async function drag(p,id,dx,dy){
 await p.locator('#paper').scrollIntoViewIfNeeded();
 const b=await p.locator(id).boundingBox(),x=b.x+b.width/2,y=b.y+b.height/2;
 const c=await p.context().newCDPSession(p);
 const send=(type,touchPoints)=>c.send('Input.dispatchTouchEvent',{type,touchPoints});
 await send('touchStart',[{x,y}]);
 for(let i=1;i<=5;i++)await send('touchMove',[{x:x+dx*i/5,y:y+dy*i/5}]);
 await send('touchEnd',[]);await c.detach();
}
run(async({base,page,offline,fits})=>{
 const slow=await page(390);
 let unblock,requests=0;
 const delayed=new Promise(resolve=>{unblock=resolve;});
 await slow.route('**/folio/vendor/pdfjs.js',async route=>{
   if(++requests===1){await delayed;await route.abort();}
   else await route.continue();
 });
 await slow.goto(base+'flow/',{waitUntil:'domcontentloaded'});await ready(slow);
 await slow.waitForSelector('html[data-parser="loading"]');
 a.equal(await slow.evaluate(()=>typeof PdfBundle),'undefined');
 const cached=await hash(slow);
 await tap(slow,'#caseB');a.equal(await hash(slow),cached);
 const original=await dl(slow,'#example');
 const sampleOrder=await order(slow);
 await slow.setInputFiles('#file',{name:'demo.pdf',mimeType:'application/pdf',buffer:original});
 await slow.waitForSelector('#busy');await slow.click('#cancel');await ready(slow);
 await slow.click('#language');await ready(slow);unblock();
 await slow.waitForSelector('#retry');await fitsPage(slow,fits);
 await slow.click('#retry');await slow.waitForSelector('html[data-parser="ready"]');
 a.equal(requests,2);a.ok(await slow.isHidden('#loading'));
 await slow.context().setOffline(true);
 await open(slow,original);a.deepEqual(await order(slow),sampleOrder);
 a.ok(await slow.isVisible('#paging'));a.ok(await slow.isHidden('#pair'));
 await slow.close();
 const p=await page(1366);p.setDefaultTimeout(16000);
 await p.addInitScript(()=>Object.defineProperty(navigator,'clipboard',{value:{writeText:async s=>{window.copied=s;}}}));
 await p.goto(base+'flow/');await ready(p);await fitsPage(p,fits);
 const shotA=await hash(p),raw=await order(p);
 a.equal(raw.length,29);a.equal(raw[3],'教育经历');a.match(await p.innerText('.summary b'),/23/);
 a.equal((await PDFDocument.load(await dl(p,'#example'))).getPageCount(),1);
 await p.click('#copy');await p.click('#keepOrder');a.equal(await p.evaluate(()=>window.copied),raw.join('\n'));
 await p.click('#copy');await p.click('#byColumn');
 const arranged=await order(p);a.equal(arranged[3],'rui@example.test');
 a.equal(await p.innerText('.summary b'),'换栏 1 次');await p.click('#copy');a.equal(await p.evaluate(()=>window.copied),arranged.join('\n'));
 await p.click('#output');a.equal(String(await dl(p,'#txt')),arranged.join('\n'));
 await tap(p,'#caseB');a.equal(await hash(p),shotA);a.deepEqual(await order(p),arranged);
 await p.click('#visualMode');a.deepEqual(await order(p),raw);
 await tap(p,'#caseA');await p.click('#columnMode');
 await p.click('#check');await p.click('#fillSample');await p.click('#test');
 a.match(await p.innerText('#match'),/回跳 1/);
 await p.click('#check');await p.fill('#pasted',arranged.slice(1).join('\n')+'\n'+arranged[2]);await p.click('#test');
 a.match(await p.innerText('#match'),/未找到 1/);a.match(await p.innerText('#match'),/歧义 1/);
 await p.click('#seeMatch');await p.click('#forget');a.equal(await p.innerText('#match'),'');
 await p.click('#l2');await p.keyboard.press('ArrowDown');a.equal(await p.getAttribute('#l3','aria-current'),'true');
 await p.click('#move');await p.fill('#to','0');await p.click('#go');a.ok(await p.isVisible('#warning'));
 await p.fill('#to','1');await p.click('#go');a.equal((await order(p))[0],arranged[3]);
 await p.click('#undo');a.deepEqual(await order(p),arranged);
 await p.click('#adjust');await p.selectOption('#columns','right');a.equal((await order(p))[2],'教育经历');
 await p.selectOption('#columns','one');a.ok(await p.isHidden('#sliders'));
 await p.click('#auto');a.deepEqual(await order(p),arranged);
 await p.click('#adjust');await p.click('#play');
 await p.waitForFunction(()=>Number(document.querySelector('#step').value)>4,null,{timeout:7000});
 await p.click('#play');await p.click('#hide');a.equal(await p.locator('#map circle').count(),0);
 await p.click('#hide');a.ok(await p.locator('#map circle').count()>0);
 await p.click('#language');await ready(p);a.equal(await p.textContent('h1'),'Résumé Order');
 await open(p,await fixture());
 a.match(await p.innerText('#list'),/<img/);a.equal(await p.locator('#list img').count(),0);
 a.equal(await p.innerText('#pageNo'),'1 / 3');await p.click('#columnMode');
 await p.click('#output');await p.selectOption('#range','all');a.ok(await p.isVisible('#omitted'));
 const all=String(await dl(p,'#txt'));a.match(all,/First/);a.match(all,/Last page/);a.doesNotMatch(all,/sideways|Private title|private <demo>/);
 await tap(p,'#next');a.ok(await p.isVisible('.blank'));a.ok(await p.isDisabled('#copy'));
 await tap(p,'#next');a.ok(await p.isVisible('#issues'));await p.click('#copy');a.ok(await p.isVisible('#omitted'));await p.click('#done');
 await open(p,await fixture(21));a.ok(await p.isVisible('#warning'));await p.click('#done');
 a.equal(await p.innerText('#pageNo'),'3 / 3');
 await open(p,Buffer.from([1,2,3]));a.ok(await p.isVisible('#warning'));await p.click('#done');
 a.equal(await p.innerText('#pageNo'),'3 / 3');await p.close();
 for(const w of [390,320]){
   const q=await page(w);q.setDefaultTimeout(14000);
   await q.context().setOffline(true);
   await q.goto(offline('flow')+(w===390?'?lang=en':''));await ready(q);
   await fitsPage(q,fits);a.ok(await q.isVisible('#loupe'));
   a.equal(await q.innerText('#reading'),(await order(q))[2]);
   await q.click('#plus');a.equal(await q.innerText('#reading'),(await order(q))[3]);
   await q.click('#columnMode');await q.click('#l3');a.equal(await q.innerText('#reading'),'rui@example.test');
   await q.click('#adjust');await fitsPage(q,fits);
   const x=Number(await q.inputValue('#x'));await drag(q,'#gX',32,0);a.ok(Number(await q.inputValue('#x'))>x+8);
   await q.click('#undo');a.equal(Number(await q.inputValue('#x')),x);
   const y=Number(await q.inputValue('#top'));await drag(q,'#gTop',0,51);a.ok(Number(await q.inputValue('#top'))>y+8);
   await q.click('#auto');await q.click('#adjust');await fitsPage(q,fits);
   await q.click('#check');await q.fill('#pasted','private note');await fitsPage(q,fits);await q.click('#test');
   await q.click('#caseB');a.ok(await q.isVisible('#replace'));await q.click('#replace');await ready(q);
   a.equal(await q.textContent('#match'),'');
   await q.click('#output');await fitsPage(q,fits);
   const output=await q.inputValue('#export');a.doesNotMatch(output,/private note/);
   await q.fill('#export','Only for this copy');a.equal(String(await dl(q,'#txt')),'Only for this copy');
   await q.click('#output');a.equal(await q.inputValue('#export'),output);await q.click('#done');
   await q.click('#help');await fitsPage(q,fits);await q.click('#done');
   await open(q,await fixture());await fitsPage(q,fits);await q.close();
 }
 console.log('Résumé Order · identical PDF pixels, changed text order, real touch, paste, corrections, multi-page and offline export passed');
}).catch(e=>{console.error(String(e).slice(0,450));process.exitCode=1;});
