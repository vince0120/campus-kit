'use strict';
// The model, renderer, sizing check and controls are the real offline app.
// Crop the frame to the workspace, then add only captions and a tap marker.
const {chromium}=require('playwright'),sharp=require('sharp'),assert=require('node:assert/strict');
const fs=require('node:fs/promises'),path=require('node:path'),{pathToFileURL}=require('node:url');
(async()=>{
 const b=await chromium.launch({channel:process.env.CHANNEL||undefined});
 try{
   for(const en of [false,true]){
     const page=await b.newPage({viewport:{width:1060,height:602},reducedMotion:'reduce'});
     const errors=[];page.on('pageerror',e=>errors.push(e.message));
     await page.context().setOffline(true);
     await page.goto(pathToFileURL(path.resolve('docs/fit/index.html')).href+(en?'?lang=en':''));
     await page.addStyleTag({content:
       'header,footer,.intro,.machine,.checks,.fine{display:none!important}'+
       'main.shell{width:1028px;padding:0;margin:0 auto}'+
       '#cap{height:66px;display:flex;gap:20px;align-items:center;justify-content:space-between;font:700 23px/1.5 system-ui,sans-serif}'+
       '#cap span{color:#126759;font-size:19px;font-weight:620}'+
       '#tap{position:fixed;z-index:10;pointer-events:none;border:2px solid white;width:16px;height:16px;transform:translate(-50%,-50%);border-radius:100%;box-shadow:0 3px 6px #102d2855;background:#fb623a}'
     });
     await page.evaluate(en=>document.querySelector('main').insertAdjacentHTML('afterbegin',
        '<div id="cap">CampusKit · '+(en?'Bed Fit':'送印试摆')+'<span></span></div><i id="tap" hidden></i>'),en);
     await page.evaluate(()=>document.fonts.ready);
     const frames=[],delay=[];
     const caption=(a,b)=>page.evaluate(text=>document.querySelector('#cap span').textContent=text,en?b:a);
     const snap=async(ms,name='')=>{
       await page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done()))));
       const r=await page.locator('.workspace').boundingBox();
       assert.ok(r.y>=60&&r.y+r.height<=600,r.y+' '+r.height);
       const frame=await page.screenshot({animations:'disabled'});
       if(name&&process.env.PREVIEW_DIR)
         await fs.writeFile(path.join(process.env.PREVIEW_DIR,'fit-'+(en?'en-':'')+name+'.png'),frame);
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
     await caption('长 246 mm，平台只剩 210 mm 可用','246 mm long. Only 210 mm of usable width.');
     await snap(1600,'before');await click('#top');
     await caption('两头都超了，试试 45°','Both ends stick out. Try 45°.');
     await snap(1100);await click('#rotate');
     assert.equal(await page.inputValue('#yaw'),'45');
     assert.match(await page.innerText('#badge'),/Fits bounds|尺寸可放下/);
     await caption('原尺寸放下了，两个方向各余 9.2 mm','Full size. 9.2 mm to spare on each axis.');
     await snap(1750,'top');await click('#home');
     await caption('另存 STL，再到切片软件核对','Save the STL and check it in a slicer.');
     await snap(1700,'after');
     assert.deepEqual(errors,[]);
     const gif=await sharp(frames,{join:{animated:true}}).gif({delay,colours:220,effort:7,dither:0,loop:0}).toBuffer();
     const info=await sharp(gif,{animated:true}).metadata();
     assert.equal(info.pages,frames.length);
     const dest='research/fit-demo'+(en?'-en':'')+'.gif';
     await fs.writeFile(dest,gif);console.log(dest,info.pages,gif.length);
     await page.close();
   }
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
