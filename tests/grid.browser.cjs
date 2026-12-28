'use strict';
const run=require('./browser.cjs'),assert=require('node:assert/strict'),fs=require('node:fs/promises');
const K=require('../docs/shared/common.js'),C=require('../docs/shared/calendar.js');
const X=require('../docs/changes/workbook.js'),A=require('../docs/audit/sheet.js'),R=require('../docs/audit/rules.js');
const ready=p=>p.waitForSelector('#desk[aria-busy=false]:not([inert]) #original canvas');
const button=(p,key)=>p.locator('[data-do="'+key+'"]');
const tab=(p,i)=>p.click('#steps button[data-value="'+i+'"]');
async function screen(p,name){
 if(process.env.GRID_QA_DIR)await p.screenshot({path:process.env.GRID_QA_DIR+'/'+name+'.png',fullPage:true});
}
async function grab(p,key){
 const [file]=await Promise.all([p.waitForEvent('download'),button(p,key).click()]);
 return fs.readFile(await file.path(),'utf8');
}
async function fitDialog(p){
 await p.waitForSelector('#box[open]');
 assert.ok(await p.evaluate(()=>document.querySelector('#box').scrollWidth<=document.querySelector('#box').clientWidth+2),
   await p.innerText('#boxTitle'));
}
async function draw(p){
 const r=await p.locator('#paper').boundingBox();
 await p.mouse.move(r.x+.095*r.width,r.y+.19*r.height);await p.mouse.down();
 await p.mouse.move(r.x+.27*r.width,r.y+.38*r.height,{steps:5});await p.mouse.up();
 await ready(p);
}
run(async({base,page,offline,fits})=>{
 const p=await page(1366);p.setDefaultTimeout(16000);
 await p.goto(base+'grid/');await ready(p);await fits(p);
 const source=await p.locator('#original canvas').evaluate(c=>c.toDataURL('image/png').split(',')[1]);
 const file={name:'<img onerror=alert()>.png',mimeType:'image/png',buffer:Buffer.from(source,'base64')};
 assert.equal(await p.locator('.target').count(),9);
 assert.equal(await p.inputValue('#title'),'光学实验');
 assert.equal(await p.inputValue('#day'),'1');
 await p.click('#map');await fitDialog(p);
 await p.fill('#reffirst','2');await p.fill('#reflast','3');
 assert.match(await p.innerText('#estimates'),/2-3/);await p.click('#close');
 await p.click('.target[data-value="5"]');await p.click('#map');await p.check('#fromHere');
 assert.equal(await p.locator('#estimates > div').count(),4);
 await p.fill('#reffirst','6');await p.fill('#reflast','7');await button(p,'applyMap').click();
 assert.equal(await p.inputValue('#first'),'6');
 await p.click('.target[data-value="0"]');assert.equal(await p.inputValue('#first'),'1');
 await p.click('.target[data-value="7"]');assert.equal(await p.inputValue('#first'),'8');
 await p.click('.target[data-value="0"]');await p.click('#map');await button(p,'applyMap').click();
 await p.click('.target[data-value="7"]');assert.equal(await p.inputValue('#first'),'7');
 await p.click('.target[data-value="0"]');
 await p.click('#plain');assert.ok(!await p.isVisible('#targets'));await p.click('#plain');
 await p.click('#crop');await fitDialog(p);await p.click('#close');
 await tab(p,2);assert.ok(await button(p,'ics').isDisabled());await tab(p,0);
 await p.click('#verifyClass');assert.equal(await p.inputValue('#title'),'线性代数');
 await screen(p,'second');
 if(await button(p,'alternate').isVisible())await button(p,'alternate').click();
 await p.fill('#room','A103');
 await p.click('#verifyClass');
 for(let i=2;i<9;i++){
   if((await p.inputValue('#title'))==='大学英语')await p.fill('#room','C402');
   await p.click('#verifyClass');
 }
 assert.equal(await p.inputValue('#start'),'2027-03-15');
 await p.fill('#start','2027-03-16');await button(p,'setTime').click();
 assert.match(await p.innerText('#error'),/星期一/);
 await p.fill('#start','2027-03-15');await screen(p,'bells');
 await button(p,'readBells').click();await fitDialog(p);
 await p.click('#readColumn');await p.waitForSelector('#from0');
 await screen(p,'clockRows');
 assert.equal(await p.inputValue('#from0'),'08:00');
 assert.equal(await p.inputValue('#to7'),'17:40');
 await p.fill('#to2','14:15');await p.check('#reviewClock');
 assert.ok(await p.isDisabled('#applyTimes'));assert.match(await p.innerText('#times2'),/重叠/);
 await p.fill('#to2','10:45');assert.ok(!await p.isChecked('#reviewClock'));
 await p.check('#reviewClock');await p.click('#applyTimes');
 assert.ok(await p.isHidden('#box'));
 await button(p,'template').click();await fitDialog(p);await p.fill('#runs','08:15 4 45 10\n14:05 4 45 10');
 await button(p,'generate').click();
 const bells=await p.inputValue('#bells');assert.match(bells,/^08:15-09:00/);
 await p.click('#movePanel summary');
 const changes='2027-03-15 | 2027-03-20 | 光学实验 | 1-2 | A 601';
 await p.fill('#moves',changes);await button(p,'setTime').click();
 assert.equal(await p.locator('.occasion').count(),9);
 assert.match(await p.innerText('.agenda'),/03-20/);await screen(p,'preview');
 await p.selectOption('#reminder','15');
 const text=await grab(p,'ics');
 assert.match(text,/LOCATION:A 601/);assert.match(text,/LOCATION:A103/);
 assert.match(text,/DTSTART:20270320T001500Z/);
 assert.equal((text.match(/TRIGGER:-PT15M/g)||[]).length,9);
 assert.ok(!/base64|<img|\\.png|Al103/.test(text));
 const csv=await grab(p,'csv');
 const cfg=R.term({start:'2027-03-15',bells,moves:changes,weeks:1});
 const sheet=A.records(X.delimited(csv),0);
 const converted=A.compile(sheet,new Map(),cfg);
 assert.equal(converted.pending,0);assert.equal(converted.events.length,9);
 const compared=R.adjust(converted.events,cfg).events;
 const actual=C.readCalendar(text,cfg.first,cfg.stop,{details:true}).events;
 const key=a=>[a.start,a.end,a.title,a.location].join('/');
 assert.deepEqual(actual.map(key).sort(),compared.map(key).sort());
 // A duplicate class may be intentional. Require a fresh overlap review.
 await tab(p,0);await button(p,'duplicate').click();await p.click('#verifyClass');
 assert.ok(await p.isVisible('#allow'));assert.ok(await button(p,'ics').isDisabled());
 await p.check('#allow');assert.ok(await button(p,'ics').isEnabled());
 await p.click('#manual');await p.fill('#title','<img src=x>');await button(p,'confirm').click();assert.ok(await p.isVisible('#error'));
 await button(p,'skip').click();await p.click('#allCards');await fitDialog(p);assert.equal(await p.locator('#box img').count(),0);
 await p.click('#close');
 await p.setInputFiles('#file',file);
 await p.click('#replace');await ready(p);await p.waitForSelector('#title');
 assert.ok(await p.isHidden('#demo'));assert.equal(await p.locator('.target').count(),9);
 await p.click('#addBox');await draw(p);
 assert.equal(await p.locator('.target').count(),10);
 await p.fill('#title','保留新课名');await button(p,'redraw').click();await draw(p);
 assert.equal(await p.inputValue('#title'),'保留新课名');
 await p.setInputFiles('#file',{name:'oops.pdf',mimeType:'application/pdf',buffer:Buffer.from('bad pdf')});await p.click('#replace');
 await ready(p);assert.ok(await p.isVisible('#error'));assert.equal(await p.inputValue('#title'),'保留新课名');
 assert.equal(new URL(p.url()).search,'');assert.equal(new URL(p.url()).hash,'');
 // Add a blank lunch band to the generated image. Auto rows should skip
 // the gap for both the course positions and the clock OCR, while a changed
 // row count returns to uniform user-selected rows.
 const gap=await p.locator('#original canvas').evaluate(c=>{
   const v=document.createElement('canvas');v.width=c.width;v.height=c.height+110;
   const g=v.getContext('2d');g.fillStyle='white';g.fillRect(0,0,v.width,v.height);
   g.drawImage(c,0,0,c.width,704,0,0,c.width,704);
   g.drawImage(c,0,704,c.width,c.height-704,0,814,c.width,c.height-704);
   return v.toDataURL().split(',')[1];
 });
 await p.click('#rescan');await p.selectOption('#ocrLang','off');await p.click('#applyLang');
 await p.setInputFiles('#file',{...file,buffer:Buffer.from(gap,'base64')});await p.click('#replace');await ready(p);
 await p.click('.target[data-value="5"]');assert.equal(await p.inputValue('#first'),'5');
 await tab(p,1);await button(p,'readBells').click();await fitDialog(p);
 assert.equal(await p.locator('#clockBox i').count(),8);
 await p.fill('#rowCount','7');assert.equal(await p.locator('#clockBox i').count(),0);
 await p.click('#clockReset');assert.equal(await p.locator('#clockBox i').count(),8);
 await screen(p,'gap');
 await p.click('#readColumn');await p.waitForSelector('#from0');
 assert.equal(await p.inputValue('#from4'),'14:00');assert.equal(await p.inputValue('#to7'),'17:40');
 assert.ok(await p.isHidden('#timeSelect'));await p.click('#again');
 assert.equal(await p.locator('#clockBox i').count(),8);assert.ok(await p.isVisible('#timeSelect'));
 await p.close();
 const q=await page(320);q.setDefaultTimeout(16000);await q.context().setOffline(true);
 await q.goto(offline('grid')+'?lang=en');await ready(q);await fits(q);
 assert.equal(await q.innerText('#name'),'Timetable Lens');
 assert.equal(await q.locator('.target').count(),9);
 for(const id of ['#help','#allCards','#map','#crop','#rescan']){
   await q.click(id);await fitDialog(q);await q.click('#close');
 }
 await tab(q,1);await q.click('[data-do="mode"][data-value="term"]');
 await button(q,'readBells').click();await fitDialog(q);await q.click('#readColumn');
 await q.waitForSelector('#from0');await fitDialog(q);await screen(q,'mobileBells');await q.click('#close');
 await q.fill('#count','6');await button(q,'bulk').click();await fitDialog(q);
 await q.fill('#batchWeeks','1-6(odd),6');await button(q,'writeWeeks').click();await fits(q);
 await button(q,'setTime').click();assert.equal(await q.inputValue('#weeks'),'1-6(odd),6');
 for(let i=0;i<9;i++)await q.click('#verifyClass');
 assert.match(await q.innerText('.summaryLine'),/36 classes/);
 await button(q,'weekNext').click();assert.equal(await q.locator('.occasion').count(),0);
 await q.selectOption('#weekList','6');assert.equal(await q.locator('.occasion').count(),9);await fits(q);
 const week6=await grab(q,'ics');assert.equal((week6.match(/BEGIN:VEVENT/g)||[]).length,36);
 await q.click('#language');assert.match(await q.innerText('.summaryLine'),/36 次课/);
 await q.click('#sample');await fitDialog(q);await q.click('#close');
 assert.equal(await q.evaluate(()=>localStorage.length+sessionStorage.length),0);
 console.log('Timetable Lens • image OCR, date corrections, clock generator, CSV + ICS agreement, clashes, manual cards, offline terms and mobile passed');
}).catch(e=>{console.error(e);process.exitCode=1;});
