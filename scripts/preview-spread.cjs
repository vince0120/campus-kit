'use strict';
// Capture the actual offline tool and its generated PDF. Limit the view to
// the workspace and add captions and a tap marker. No external media.
const {chromium}=require('playwright'),sharp=require('sharp'),assert=require('node:assert/strict');
const fs=require('node:fs/promises'),path=require('node:path'),{pathToFileURL}=require('node:url');
(async()=>{
 const b=await chromium.launch({channel:process.env.CHANNEL||undefined});
 try{
   for(const en of [false,true]){
     const page=await b.newPage({viewport:{width:1060,height:694},reducedMotion:'reduce'});
     const errors=[];page.on('pageerror',e=>errors.push(e.message));
     await page.context().setOffline(true);
     await page.goto(pathToFileURL(path.resolve('docs/spread/index.html')).href+(en?'?lang=en':''));

     await page.waitForSelector('#desk:not([inert]) #original canvas');
     await page.addStyleTag({content:
       'header,footer,.intro>div:not(#headActions):not(#cap),#sample,#output,#language,#choose,#strip,.fine{display:none!important}'+
       'main.shell{width:1030px;padding:0;margin:0 auto}'+
       '.intro{height:65px;margin:0;padding:0;display:flex;align-items:center;justify-content:space-between}'+
       '#cap{display:flex;gap:23px;align-items:center;font:700 22px/1.5 system-ui,sans-serif}'+
       '#cap span,#reader .head span{color:#126759;font-size:20px;font-weight:620}'+
       '#reader .head span{color:#ddf68b}'+
       '#tap{position:fixed;z-index:10;pointer-events:none;border:2px solid white;width:17px;height:17px;transform:translate(-50%,-50%);border-radius:100%;box-shadow:0 3px 6px #102d2855;background:#fb623a}'
     });
     await page.evaluate(en=>{
       document.querySelector('.intro').insertAdjacentHTML('afterbegin','<div id="cap">CampusKit · '+(en?'Spread Reader':'分开读')+'<span></span></div><i id="tap" hidden></i>');
       document.querySelector('#bookTitle').insertAdjacentHTML('afterend','<span></span>');
     },en);
     await page.evaluate(()=>document.fonts.ready);
     const frames=[],delay=[];
     const caption=(a,b)=>page.evaluate(text=>{
       const head=document.querySelector('#reader[open] .head')||document.querySelector('#cap');
       head.querySelector('span').textContent=text;head.append(document.querySelector('#tap'));
     },en?b:a);
     const snap=async(ms,name='')=>{
       await page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done()))));
       const r=await page.locator('#desk').boundingBox();
       assert.ok(r.y>=60&&r.y+r.height<=690,r.y+' '+r.height);
       const frame=await page.screenshot({animations:'disabled'});
       if(name&&process.env.PREVIEW_DIR)
         await fs.writeFile(path.join(process.env.PREVIEW_DIR,'spread-'+(en?'en-':'')+name+'.png'),frame);
       frames.push(frame);delay.push(ms);
     };
     const click=async id=>{
       const r=await page.locator(id).boundingBox();
       const x=r.x+r.width*.8,y=r.y+r.height*.73;
       await page.evaluate(([x,y])=>{
         const t=document.querySelector('#tap');t.hidden=false;t.style.left=x+'px';t.style.top=y+'px';
       },[x,y]);
       await snap(480);
       await page.mouse.click(x,y);await page.evaluate(()=>document.querySelector('#tap').hidden=true);
       await page.mouse.move(1,1);
     };

     await page.click('#center');await page.mouse.move(2,2);
     await caption('书脊偏右，正中间会切到左页','The binding is just right of the center line.');
     await snap(1700,'before');await click('#detected');
     assert.ok(Number(await page.inputValue('#percent'))>52);
     await caption('按书脊拆开，左边是等高线，右边是剖面','Split at the crease to separate the two diagrams.');
     await snap(1700,'align');await click('#read');await page.waitForSelector('#sheet canvas');
     await caption('先看等高线图','Read the contour map first.');
     await snap(1400,'left');await click('#ahead');await page.waitForSelector('#sheet canvas');
     assert.equal(await page.inputValue('#jump'),'3');
     await caption('翻一页，检查这条路线的最高点','Turn the page. How high is the summit?');
     await snap(1850,'right');await click('#exit');await page.waitForSelector('#original canvas');
     await page.click('#review');await page.waitForSelector('#original canvas');await page.mouse.move(2,2);
     await caption('跨页的全景图留作一整页','Keep the panorama intact.');
     await snap(1150);await click('[data-do=mode][data-value=whole]');
     assert.match(await page.innerText('#stats'),/4.*6/);
     await caption('4 张扫描图变成 6 页，封面也保留了','4 scans, 6 pages. The cover stays whole, too.');
     await snap(1600,'after');
     assert.deepEqual(errors,[]);
     const gif=await sharp(frames,{join:{animated:true}}).gif({delay,colours:220,effort:7,dither:0,loop:0}).toBuffer();
     const info=await sharp(gif,{animated:true}).metadata();
     assert.equal(info.pages,frames.length);
     const dest='research/spread-demo'+(en?'-en':'')+'.gif';
     await fs.writeFile(dest,gif);console.log(dest,info.pages,gif.length);
     await page.close();
   }
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
