'use strict';
const a=require('node:assert/strict'),run=require('./browser.cjs'),{entries}=require('../docs/tour/examples.js');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),{pathToFileURL}=require('node:url');
const wait=p=>p.waitForSelector('#viewer[aria-busy=false] #frame:not([hidden])');
const slugs=entries.map(v=>v.slug);
async function mock(p){
 await p.evaluate(()=>Object.defineProperty(navigator,'clipboard',{value:{writeText:async value=>window.copied=value},configurable:true}));
}
run(async({page,base,fits})=>{
 const p=await page(1280);
 const files=new Set();
 p.on('request',r=>{if(r.url().endsWith('.webp'))files.add(r.url());});
 await p.goto(base);
 a.equal(await p.getAttribute('#tourLink','href'),'tour.html');
 await p.click('#tourLink');await wait(p);await fits(p);
 a.equal(await p.innerText('#tool'),'板书接力');
 a.equal(await p.locator('#menu button').count(),entries.length);
 a.equal(files.size,entries.length+2);
 a.equal(await p.inputValue('#wipe'),'75');
 const r=await p.locator('#frame').boundingBox();
 const y=r.y+r.height*.5;
 await p.mouse.move(r.x+r.width*.75,y);await p.mouse.down();
 await p.mouse.move(r.x+r.width*.2,y,{steps:6});await p.mouse.up();
 a.ok(Math.abs(Number(await p.inputValue('#wipe'))-20)<2);
 await p.press('#wipe','End');a.equal(await p.inputValue('#wipe'),'100');
 await p.press('#wipe','Home');a.equal(await p.inputValue('#wipe'),'0');
 await p.click('#zoom');await p.waitForSelector('dialog[open] #viewer');
 a.ok((await p.locator('#frame').boundingBox()).width>r.width);
 await p.keyboard.press('Escape');await p.waitForSelector('#display #viewer');
 await p.press('[data-step="3"]','ArrowLeft');await wait(p);
 a.equal(new URL(p.url()).hash,'#board/3');a.ok(await p.isHidden('#wipe'));
 await p.click('#next');await wait(p);
 a.equal(new URL(p.url()).hash,'#grid');a.equal(await p.locator('#choices button').count(),3);
 await p.click('#prev');await wait(p);await p.click('#prev');await wait(p);
 a.equal(new URL(p.url()).hash,'#'+slugs.at(-1));
 const details=[];
 for(const en of [false,true]){
   if(en)await p.click('#langTour');
   await p.setViewportSize({width:en?320:390,height:810});
   for(const [j,slug] of slugs.entries()){
     const entry=entries[j];
     await p.click('#menu [data-slug="'+slug+'"]');await wait(p);
     a.equal(await p.innerText('#tool'),entry.labels[Number(en)]);
     a.equal(await p.getAttribute('#openTool','href'),slug+'/'+(en?'?lang=en':'')+(entry.hash||''));
     for(let i=0;i<(entry.pair?4:3);i++){
       await p.click('[data-step="'+i+'"]');await wait(p);await fits(p);
       a.ok(await p.isVisible('#wipe')===(i===3));
       const info=await p.evaluate(()=>({
        w:document.querySelector('#frame').offsetWidth,
        overflow:Array.from(document.querySelectorAll('#choices button,#openTool,#copyTour,#menu button')).some(b=>b.scrollWidth>b.clientWidth+1)
       }));
       a.ok(info.w>142&&!info.overflow,JSON.stringify({slug,i,en,info}));
       details.push(await p.innerText('#story'));
     }
   }
 }
 a.equal(new Set(details).size,details.length);
 await p.goto(base+'tour.html?lang=en&name=private#views/compare');await wait(p);await mock(p);
 await p.click('#copyTour');a.equal(await p.evaluate(()=>window.copied),'https://vince0120.github.io/campus-kit/tour.html?lang=en#views/compare');
 await p.click('#openTool');await p.waitForURL(base+'views/?lang=en#TV1-2-22-22-f');
 await p.close();
 const q=await page(320);await q.goto(base+'?lang=en');await fits(q);await q.tap('#tourLink');await wait(q);
 a.equal(await q.getAttribute('html','lang'),'en');
 const touch=await q.locator('#wipe').boundingBox();
 await q.touchscreen.tap(touch.x+touch.width*.23,touch.y+touch.height*.56);
 a.ok(Math.abs(+await q.inputValue('#wipe')-23)<3,await q.inputValue('#wipe'));
 await q.tap('#zoom');await q.tap('dialog #zoom');await q.waitForSelector('#display #frame');
 await q.close();
 const quiz=await page(390);
 await quiz.goto(base+'tour.html?student=private#quiz');await wait(quiz);await fits(quiz);await mock(quiz);
 a.equal(await quiz.locator('[data-pick]').count(),3);a.ok(!await quiz.isVisible('#normal'));
 await quiz.click('[data-quiz-copy]');a.equal(await quiz.evaluate(()=>window.copied),'https://vince0120.github.io/campus-kit/tour.html#quiz');
 for(const [j,k] of [1,0,0,1].entries()){
   await quiz.setViewportSize({width:j%2?320:390,height:745});
   await wait(quiz);await fits(quiz);a.match(await quiz.textContent('#tool'),new RegExp((j+1)+' / 4'));
   if(j===1){
     await quiz.click('#zoom');await quiz.keyboard.press('Escape');await quiz.waitForSelector('#display #viewer');
   }
   await quiz.tap('[data-pick="'+k+'"]');await wait(quiz);
   a.equal(await quiz.locator('[data-pick]:disabled').count(),3);
   a.equal(await quiz.locator('[data-pick].yes').count(),1);
   if(j===1){
     await quiz.click('#langTour');await wait(quiz);a.equal(await quiz.getAttribute('html','lang'),'en');
     a.match(await quiz.textContent('#why'),/dendrites/);a.ok(!quiz.url().includes('private'));
   }
   await fits(quiz);await quiz.click('#continueQuiz');
 }
 a.match(await quiz.innerText('#resultTitle'),/3 \/ 4/);await fits(quiz);
 a.equal(await quiz.locator('#answers a').count(),4);
 a.equal(await quiz.getAttribute('#answers .no','href'),'mask/?lang=en');
 await quiz.tap('#report [data-quiz-copy]');a.equal(await quiz.evaluate(()=>window.copied),'https://vince0120.github.io/campus-kit/tour.html?lang=en#quiz');
 await quiz.tap('#againMiss');await wait(quiz);a.match(await quiz.textContent('#tool'),/1 \/ 1/);
 await quiz.focus('[data-pick="2"]');await quiz.keyboard.press('Enter');await quiz.click('#continueQuiz');
 a.match(await quiz.textContent('#resultTitle'),/1 \/ 1/);a.equal(await quiz.locator('#againMiss').count(),0);
 await quiz.click('#againAll');await wait(quiz);a.match(await quiz.textContent('#tool'),/1 \/ 4/);
 await quiz.tap('#quit');await wait(quiz);a.ok(await quiz.isVisible('#playQuiz'));
 await quiz.tap('#playQuiz');await wait(quiz);a.equal(new URL(quiz.url()).hash,'#quiz');
 await quiz.tap('[data-pick="0"]');await quiz.reload();await wait(quiz);a.ok(await quiz.isEnabled('[data-pick="0"]'));
 await quiz.click('#menu [data-slug="duo"]');await wait(quiz);a.equal(new URL(quiz.url()).hash,'#duo');
 await quiz.close();
 const packed=require('./pack.cjs')();
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'campuskit-examples-'));
 const local=await page(375);
 try{
   for(const name of ['index.html','tour.html','CampusKit-views.html'])fs.writeFileSync(path.join(dir,name),packed.get(name),{flag:'wx'});
   await local.context().setOffline(true);
   await local.goto(pathToFileURL(path.join(dir,'index.html')).href+'?lang=en');
   await local.tap('#tourLink');await wait(local);
   a.match(await local.getAttribute('#after','src'),/^data:image\/webp;base64,/);
   await local.tap('#playQuiz');await wait(local);await local.tap('[data-pick="1"]');await wait(local);
   a.equal(await local.getAttribute('#exercise a','href'),'CampusKit-notes.html?lang=en');
   await local.tap('#menu [data-slug="views"]');await wait(local);
   a.equal(await local.getAttribute('#openTool','href'),'CampusKit-views.html?lang=en#TV1-2-22-22-f');
   await local.tap('#openTool');await local.waitForSelector('#stage');await fits(local);
   a.equal(await local.getAttribute('html','lang'),'en');
 }finally{
   await local.close();
   for(const name of ['index.html','tour.html','CampusKit-views.html']){
     const file=path.join(dir,name);if(fs.existsSync(file))fs.unlinkSync(file);
   }
   fs.rmdirSync(dir);
 }
 console.log('Examples: '+details.length+' steps across both languages, media loading, keyboard, touch, share privacy, offline navigation passed');
}).catch(e=>{console.error(e);process.exitCode=1;});
