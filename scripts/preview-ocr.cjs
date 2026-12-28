'use strict';
// Capture the real Chinese demo, keeping the same image in the English UI.
// A different font rasterizer can give different OCR results. Check before
// producing this particular walkthrough, never modify the OCR responses.
const {chromium}=require('playwright'),sharp=require('sharp'),assert=require('node:assert/strict');
const fs=require('node:fs/promises'),path=require('node:path'),{pathToFileURL}=require('node:url');
(async()=>{
 const b=await chromium.launch({channel:process.env.CHANNEL||undefined});
 try{
   const opts={viewport:{width:1070,height:740},reducedMotion:'reduce'};
   const caption=await b.newPage({viewport:{width:1070,height:64}});
   await caption.setContent('<style>body{background:#193341;padding:0 24px;margin:0;color:white;display:flex;align-items:center;gap:28px;font:600 21px/64px system-ui,sans-serif}strong{color:#d9f58f;font-size:20px}span{white-space:nowrap}</style><strong></strong><span></span>');
   for(const en of [false,true]){
     const page=await b.newPage(opts);
     const errors=[];page.on('pageerror',e=>errors.push(e.message));
     await page.context().setOffline(true);
     await page.goto(pathToFileURL(path.resolve('docs/ocr/index.html')).href);
     await page.waitForSelector('#desk:not([inert]) #paper[aria-busy=false] #original canvas');
     if(en)await page.click('#language');
     await page.addStyleTag({content:
       'header,.intro,footer,.fine{display:none!important}main.shell{width:1038px;margin:0 auto;padding:13px 0}'+
       '#desk>.layout{margin-top:10px}.view,.transcript{height:636px!important;max-height:636px!important}'+
       '#tap{position:fixed;z-index:99;pointer-events:none;border:2px solid white;width:18px;height:18px;transform:translate(-50%,-50%);border-radius:100%;box-shadow:0 3px 6px #102d2855;background:#fb623a}'
     });
     await page.evaluate(()=>{window.scrollTo(0,0);document.body.insertAdjacentHTML('beforeend','<i id="tap" hidden></i>');});
     await caption.locator('strong').evaluate((e,v)=>e.textContent=v,en?'CampusKit · Scan Finder':'CampusKit · 扫页找词');
     const frames=[],delay=[];
     const title=(a,b)=>caption.locator('span').evaluate((e,v)=>e.textContent=v,en?b:a);
     const snap=async(ms,name='')=>{
       await page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done()))));
       const r=await page.locator('#desk .layout').boundingBox();
       assert.ok(r.y>40&&r.y+r.height<=740,r.y+' '+r.height);
       const top=await caption.screenshot({animations:'disabled'});
       const view=await page.screenshot({animations:'disabled'});
       const frame=await sharp(view).extend({top:64}).composite([{input:top,top:0,left:0}]).png().toBuffer();
       if(name&&process.env.PREVIEW_DIR)
         await fs.writeFile(path.join(process.env.PREVIEW_DIR,'ocr-'+(en?'en-':'')+name+'.png'),frame);
       frames.push(frame);delay.push(ms);
     };
     const click=async id=>{
       const loc=page.locator(id);
       const r=await loc.boundingBox();const x=r.x+r.width*.72,y=r.y+r.height*.61;
       assert.ok(x>0&&x<1070&&y>0&&y<740);
       await page.evaluate(([x,y])=>{
         const t=document.querySelector('#tap');(document.querySelector('dialog[open]')||document.body).append(t);
         t.hidden=false;t.style.left=x+'px';t.style.top=y+'px';
       },[x,y]);
       await snap(410);await page.mouse.click(x,y);
       await page.evaluate(()=>document.querySelector('#tap').hidden=true);await page.mouse.move(0,0);
     };
     await page.mouse.move(1,1);
     assert.equal(await page.inputValue('#query'),'焦距');
     await title('在两张照片里搜「焦距」，点一下看原图','Find a term in two photos of optics notes.');
     await snap(1730,'start');await click('[data-value=check]');
     assert.match(await page.innerText('#list'),/号透镜/);
     await title('打开待核行。照片里的「凸」被读成了「号」','One flagged line reads 号 where the photo says 凸.');
     await page.locator('.snippet').first().click();await page.mouse.move(0,0);
     await snap(2110,'review');await click('#proof');
     await title('只重读这一行，试试单独用中文','Try just the Chinese model on that one line.');
     await snap(1530);await click('#cnAgain');await page.waitForSelector('#take',{timeout:9000});
     assert.match(await page.innerText('#candidate'),/凸透镜/);
     await title('对照照片核完字，再决定是否采用','Compare the suggestion with the original before accepting.');
     await snap(2150,'suggest');await click('#take');
     await snap(800);await click('[data-do=saveLine]');
     await page.fill('#query','凸透镜');await page.press('#query','Enter');await page.mouse.move(1,1);
     await page.waitForSelector('#list .selected mark');assert.equal(await page.innerText('#list mark'),'凸透镜');
     await title('现在能搜到「凸透镜」了，照片保持原样','Search now finds 凸透镜. The original photo stays intact.');
     await snap(2400,'after');assert.deepEqual(errors,[]);
     const gif=await sharp(frames,{join:{animated:true}}).gif({delay,colours:216,effort:7,dither:0,loop:0}).toBuffer();
     const info=await sharp(gif,{animated:true}).metadata();
     assert.equal(info.pages,frames.length);assert.equal(info.pageHeight,804);
     const dest='research/ocr-demo'+(en?'-en':'')+'.gif';
     await fs.writeFile(dest,gif);console.log(dest,info.pages,gif.length);await page.close();
   }
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
