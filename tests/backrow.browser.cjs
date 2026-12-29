'use strict';
const a=require('node:assert/strict'),fs=require('node:fs/promises'),run=require('./browser.cjs');
const {PDFDocument,StandardFonts,rgb,degrees}=require('../docs/handout/vendor/pdf-lib.js');
const hit=async(p,...ids)=>{for(const id of ids)await p.click('#'+id);};
const file=(name,buffer,mimeType='application/pdf')=>({name,mimeType,buffer:Buffer.from(buffer)});
async function grab(p,id){
 const [d]=await Promise.all([p.waitForEvent('download'),p.click('#'+id)]);
 return fs.readFile(await d.path());
}
const fit=async p=>{
 const list=await p.evaluate(()=>Array.from(document.querySelectorAll('body,main,#work,#quiz,#side,#edit,#bar,#theatre,#progress,#runs,.run,.body,#modal[open],#content,#bottom,#jump,#saved,.cols,.option,.scales,#ratio'))
     .filter(e=>e.clientWidth&&e.scrollWidth>e.clientWidth+2).map(e=>e.id||e.className));
 a.deepEqual(list,[]);
};
async function source(){
 const d=await PDFDocument.create(),font=await d.embedFont(StandardFonts.Helvetica);
 for(const angle of [0,90,180,270,0]){
   const p=d.addPage([1000,620]);p.setCropBox(20,40,960,540);
   if(d.getPageCount()===5){p.drawRectangle({x:150,y:220,width:235,height:120,color:rgb(.2,.6,.46)});continue;}
   p.setRotation(degrees(angle));
   p.drawRectangle({x:415,y:387,width:136,height:28,color:rgb(.98,.12,.12)});
   p.drawText('PRIVATE diagram A',{x:430,y:396,size:11,font});
   p.drawText('<img src=x onerror=bad>',{x:310,y:250,size:14,font});
   p.drawText('Details',{x:150,y:520,size:35,font});
 }
 return Buffer.from(await d.save());
}
async function slide(p){
 await p.waitForSelector('#work[data-ready=yes]');await p.waitForSelector('#modal',{state:'hidden'});
 await p.waitForSelector('#theatre:not([aria-busy])');
}
run(async({base,page,fits,offline})=>{
 const p=await page(1366),go=(...ids)=>hit(p,...ids),txt=id=>p.innerText('#'+id);
 p.setDefaultTimeout(12000);await p.goto(base+'backrow/');await slide(p);
 a.match(await txt('metric'),/25 段文字，17/);a.equal(await p.locator('#runs button').count(),5);
 await go('busA');a.match(await txt('quiz'),/再看一眼/);
 await go('again','busB');a.match(await txt('quiz'),/答对/);
 a.equal(await p.getAttribute('#detail','aria-pressed'),'true');await go('whole','read');
 a.equal(await p.getAttribute('#read','aria-pressed'),'true');
 await p.click('button[data-seat="18"]');a.equal(await p.getAttribute('#read','aria-pressed'),'false');
 await p.click('button[data-seat="12"]');a.equal(await p.getAttribute('#read','aria-pressed'),'true');
 await go('room');await fit(p);await go('defaults');
 await p.fill('#pscreen','3');await p.fill('#pseat','12');await p.fill('#pdesk','50');
 await p.locator('#prule').evaluate(el=>{el.value='120';el.dispatchEvent(new Event('input'));});
 await p.check('#pcalibrated');
 a.match(await txt('plan'),/12.5/);await go('applyRoom');
 a.equal((await p.locator('#projection').boundingBox()).width,500);
 await go('trial');await p.waitForSelector('#trialImage');await fit(p);
 a.equal((await p.locator('#trialImage').boundingBox()).width,500);
 await go('flip','back','precise');await p.fill('#boxw','97');await go('applyBox');
 a.match(await txt('problem'),/选框/);
 await go('resetBox','applyBox');a.match(await txt('gain'),/× 1$/);
 const map=await p.locator('#map').boundingBox();
 await p.mouse.move(map.x+.56*map.width,map.y+.3*map.height);
 await p.mouse.down();await p.mouse.move(map.x+.92*map.width,map.y+.73*map.height,{steps:6});await p.mouse.up();
 a.ok(parseFloat((await txt('gain')).split(' ')[1])>2);
 const pos=(await p.locator('#area').boundingBox()).x;
 await p.locator('#map').focus();await p.keyboard.press('ArrowLeft');
 a.ok((await p.locator('#area').boundingBox()).x<pos);
 await go('later');a.match(await txt('offset'),/6–10/);
 await go('earlier');await p.locator('.run').first().click();a.match(await txt('runs'),/放大后/);
 await go('store','store','export');a.equal(await p.locator('[data-drop]').count(),1);
 const png=await grab(p,'png');a.equal(png.readUInt32BE(16),1920);a.equal(png.readUInt32BE(20),1080);
 await go('practice','demoImage','clear');await slide(p);a.match(await txt('metric'),/没有可测/);
 await go('language');a.match(await txt('metric'),/No measurable/);
 await p.setInputFiles('#source',file('bad.pdf','%PDF-1.5\nbad'));await p.waitForSelector('#error');
 a.match(await txt('error'),/PDF/);a.match(await txt('badge'),/Bus exercise/);
 const bytes=await source();
 await p.setInputFiles('#source',file('do-not-copy-name.pdf',bytes));
 await p.waitForFunction(()=>document.getElementById('pages').innerText.includes('1 / 5'));await slide(p);
 a.match(await txt('metric'),/2 of 3/);a.equal(await p.locator('#runs img').count(),0);
 a.match(await txt('runs'),/PRIVATE/);await go('run0');await slide(p);
 await go('store','read','next');await p.waitForFunction(()=>document.getElementById('pages').innerText.includes('2 / 5'));
 await go('run0');await slide(p);await go('store','revise','pages');await fit(p);
 await p.selectOption('#kind','manual');a.equal(await p.locator('#jump button').count(),1);
 await p.locator('#jump button').click();await slide(p);a.match(await txt('metric'),/No measurable/);
 const csv=(await grab(p,'report')).toString();a.doesNotMatch(csv,/PRIVATE|do-not-copy-name/);
 a.match(csv,/,read\r\n/);a.match(csv,/,revise\r\n/);a.match(csv,/,manual\r\n/);
 await go('export');a.equal(await p.locator('[data-drop]').count(),2);
 const buf=await grab(p,'pdf'),d=await PDFDocument.load(buf);
 a.equal(d.getPageCount(),4);a.doesNotMatch(buf.toString('latin1'),/PRIVATE|do-not-copy-name/);
 await go('export');await p.click('[data-drop="1"]');await p.click('[data-jump="0"]');await slide(p);
 a.match(await txt('pages'),/Slide 1/);
 await go('room');await p.selectOption('#pformat','768');await go('applyRoom');await slide(p);
 a.match(await txt('ratio'),/1024 × 768/);
 await go('export');const view=await grab(p,'png');a.equal(view.readUInt32BE(16),1024);a.equal(view.readUInt32BE(20),768);
 await go('leave','clear');await slide(p);await fit(p);await fits(p);
 const q=await page(320),use=(...ids)=>hit(q,...ids);
 await q.context().setOffline(true);q.setDefaultTimeout(10000);
 await q.goto(offline('backrow')+'?lang=en');await slide(q);await fit(q);
 await use('trial');await fit(q);await use('fitMode');
 const large=await q.locator('#large').evaluate(el=>[el.clientWidth,el.scrollWidth,el.scrollLeft]);
 a.ok(large[1]>large[0]&&large[2]>0,JSON.stringify(large));await fit(q);
 await use('flip','fitMode','back','room');await fit(q);
 await q.fill('#pseat','0');await use('applyRoom');a.ok(await q.isVisible('#pseat'));
 await use('close','help');await fit(q);await use('got','closer','store','export');await fit(q);
 const pair=await PDFDocument.load(await grab(q,'pdf'));a.equal(pair.getPageCount(),2);
 await q.setInputFiles('#source',file('meeting.png',png,'image/png'));await use('clear');
 await q.waitForFunction(()=>document.getElementById('badge').innerText.includes('Image'));await slide(q);
 await use('precise');await fit(q);await use('close','detail','export');await fit(q);await use('close','language');
 await q.setInputFiles('#source',file('small.pdf',bytes));
 await q.waitForFunction(()=>document.getElementById('pages').innerText.includes('第 1 页 / 5'));await slide(q);
 await fit(q);await fits(q);await use('pages');await fit(q);await use('close','run0');
 await slide(q);await fit(q);await use('room');await fit(q);await use('close','trial');await fit(q);
 console.log('Back Row · calibrated geometry, mobile pan, projection changes, rotated PDFs, box controls, privacy and offline handout passed');
});
