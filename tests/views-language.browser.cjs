'use strict';
const run=require('./browser.cjs'),a=require('node:assert/strict'),path=require('node:path');
run(async({base,page,offline,fits})=>{
 const p=await page(1366),id='TV1-2-22-22-f';
 const noChinese=async root=>{
   const text=await root.evaluate(el=>[el.innerText,...Array.from(el.querySelectorAll('[aria-label]'),item=>item.getAttribute('aria-label'))].join(' '));
   a.doesNotMatch(text,/\p{Script=Han}/u);
 };
 await p.goto(base+'views/?lang=en#'+id);await fits(p);
 await p.evaluate(()=>Object.defineProperty(navigator,'clipboard',{value:{writeText:async t=>window.copied=t},configurable:true}));
 a.equal(await p.getAttribute('html','lang'),'en');
 await noChinese(p.locator('main'));await noChinese(p.locator('footer'));
 a.equal(await p.innerText('#amount'),'4 cubes');a.ok(await p.isDisabled('#remember'));
 await p.click('#code');await p.fill('#inputCode','bad');await p.click('#accept');
 a.match(await p.innerText('#err'),/code/);await noChinese(p.locator('dialog'));await p.click('#close');
 await p.click('#help');await noChinese(p.locator('dialog'));await p.click('#accept');
 const choose=async heights=>{
   for(const [i,v] of heights.entries()){
     await p.click('[data-pick="'+i+'"]');await p.click('[data-level="'+v+'"]');
   }
 };
 // Enumerate all 2-by-2 grids independently of the solver and its suggested builds.
 const good=[];
 for(let mask=0;mask<16;mask++){
   const h=Array.from({length:4},(_,i)=>1+((mask>>i)&1));
   const [x,y,z,w]=h;
   if([x+y,z+w,x+z,y+w].every(n=>n>=3))good.push(h);
 }
 a.equal(good.length,7);
 for(const [i,heights] of good.entries()){
   await choose(heights);a.ok(await p.isEnabled('#remember'));
   await p.click('#remember');await p.click('[data-yaw="30"]');a.ok(await p.isDisabled('#remember'));
   a.equal(await p.locator('[data-recall]').count(),i+1);
 }
 a.ok(await p.isVisible('#finish'));a.equal(await p.innerText('#found'),'All 7 collected!');
 a.deepEqual((await p.locator('[data-recall]').allTextContents()).map(x=>x.slice(-7)).sort(),
   ['6 cubes','6 cubes','7 cubes','7 cubes','7 cubes','7 cubes','8 cubes']);
 await p.click('[data-recall="2"]');const heights=await p.innerHTML('#heights');
 const model=await p.locator('#stage polygon').first().getAttribute('points');
 await p.click('#language');a.equal(await p.getAttribute('html','lang'),'zh-CN');
 a.equal(new URL(p.url()).hash,'#'+id);a.equal(new URL(p.url()).search,'');
 a.equal(await p.innerText('#found'),'已集齐 7 种搭法！');
 await p.click('#language');a.equal(await p.innerHTML('#heights'),heights);
 a.equal(await p.locator('#stage polygon').first().getAttribute('points'),model);
 a.equal(await p.locator('[data-recall]').count(),7);
 await p.click('#challenge');await p.click('#copyLink');
 a.equal(await p.evaluate(()=>window.copied),'https://vince0120.github.io/campus-kit/views/?lang=en#'+id);
 await p.click('[data-forget="2"]');a.ok(await p.isHidden('#finish'));a.ok(await p.isEnabled('#remember'));
 await p.click('#remember');a.ok(await p.isVisible('#finish'));
 await p.click('#reveal');await noChinese(p.locator('main'));
 if(process.env.VIEWS_LANG_QA)await p.screenshot({path:path.join(process.env.VIEWS_LANG_QA,'collection.png'),fullPage:true});
 await p.click('#design');await p.click('#empty');await p.click('[data-view=top][data-u="1"][data-v="1"]');
 a.match(await p.innerText('#status'),/No solution/);await noChinese(p.locator('main'));
 a.equal(await p.locator('[data-recall]').count(),0);
 await p.click('#example');await p.evaluate(()=>{window.print=()=>{};});
 for(const [lang,width] of [['en',1280],['zh',390]]){
   if(lang==='zh')await p.click('#language');
   await p.setViewportSize({width,height:820});await p.click('#print');await p.check('#withKey');await p.click('#accept');
   const sheet=await p.textContent('#sheet');
   if(lang==='en'){a.match(sheet,/Answer key/);a.doesNotMatch(sheet,/\p{Script=Han}/u);}
   else a.match(sheet,/参考答案/);
   if(process.env.VIEWS_LANG_QA)await p.pdf({format:'A4',printBackground:true,margin:{left:'14mm',right:'14mm',top:'15mm',bottom:'15mm'},path:path.join(process.env.VIEWS_LANG_QA,lang+'.pdf')});
 }
 const q=await page(320);await q.context().setOffline(true);await q.goto(offline('views')+'#'+id);
 await q.click('#language');await q.click('#reveal');await q.click('[data-solve="least"]');await q.click('#remember');await fits(q);
 a.equal(await q.innerText('#amount'),'6 cubes');await noChinese(q.locator('main'));
 a.ok((await q.locator('#shelf').boundingBox()).y>(await q.locator('.build').boundingBox()).y);
 await q.click('#code');await q.fill('#inputCode','https://vince0120.github.io/campus-kit/views/?lang=en#'+id);await q.click('#accept');
 a.equal(await q.locator('[data-recall]').count(),1);
 await q.selectOption('#size','6');await q.click('#reveal');await fits(q);await noChinese(q.locator('main'));
 a.equal(await q.locator('[data-recall]').count(),0);
 await q.click('#design');await fits(q);
 console.log('Three-View Lab: all seven heights, bilingual UI, share URL, collection and worksheets passed');
}).catch(e=>{console.error(e);process.exitCode=1;});
