'use strict';
// Capture actual file:// interaction. Only the demo recording is used.
const {chromium}=require('playwright'),sharp=require('sharp');
const {pathToFileURL}=require('node:url'),fs=require('node:fs/promises'),path=require('node:path');
const assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({channel:process.env.CHANNEL||undefined});
 try{
   for(const en of [false,true]){
     const p=await browser.newPage({viewport:{width:1000,height:520},reducedMotion:'reduce'});
     const failures=[];p.on('pageerror',e=>failures.push(e.message));
     await p.context().setOffline(true);
     await p.goto(pathToFileURL(path.resolve('docs/cue/index.html')).href+(en?'?lang=en':''));
     await p.waitForSelector('.visit',{timeout:25000});
     await p.addStyleTag({content:
       'header,footer,.intro,#chapters,.stats,.disclaimer,.playNav,.pageHead input,#edit{display:none!important}'+
       'main.shell{width:auto;margin:0 16px}body{background:#eef2ec}'+
       '.playHeading,.pageHead{min-height:44px;padding:8px 16px}.player{align-self:start}.topGrid{gap:14px;grid-template-columns:1.37fr 1fr}'+
       '.transport{padding:8px 14px}.subtitle{font-size:14px;min-height:58px;padding:5px 10px}.thumb{width:92px}'+
       '.slide{grid-template-columns:94px minmax(0,1fr);padding:6px;gap:9px}.visits{margin-top:4px}.visit{font-size:14px;padding:3px 9px}'+
       '.slide+.slide{margin-top:1px}.slideTitle{font-size:15px}.slideTitle small{font-size:13px}'+
       '#record{display:flex;align-items:center;justify-content:space-between;height:55px;gap:14px;font-size:20px;font-weight:650}'+
       '#record span{font-size:18px;font-weight:550;color:#1d634c}'+
       '#cursor{position:fixed;z-index:4;width:16px;height:16px;pointer-events:none;border:2px solid #fff;border-radius:100%;background:#e4834f;box-shadow:0 2px 5px #1e483760;transform:translate(-50%,-50%)}'
     });
     await p.evaluate(en=>{
       document.querySelector('main').insertAdjacentHTML('afterbegin','<div id="record">CampusKit · '+(en?'Slide Finder':'课件定位')+'<span></span></div><i id="cursor" hidden></i>');
       document.getElementById('player').controls=false;
     },en);
     await p.evaluate(()=>document.fonts.ready);
     const frames=[],delay=[];
     const caption=(a,b)=>p.evaluate(s=>document.querySelector('#record span').textContent=s,en?b:a);
     const capture=async(ms,name)=>{
       const frame=await p.screenshot({animations:'disabled'});
       if(name&&process.env.PREVIEW_DIR)await fs.writeFile(path.join(process.env.PREVIEW_DIR,'cue-'+(en?'en-':'')+name+'.png'),frame);
       frames.push(frame);delay.push(ms);
     };
     const wait=async t=>{
       await p.waitForFunction(t=>{
         const v=document.getElementById('player');
         return Math.abs(v.currentTime-t)<.15&&!v.seeking&&v.readyState>=2;
       },t);
       await p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
     };
     async function click(selector,time){
       const b=await p.locator(selector).boundingBox();
       assert.ok(b.x>=0&&b.y+b.height<=500);
       const x=b.x+b.width*.77,y=b.y+b.height*.78;
       await p.evaluate(([x,y])=>{
         const pointer=document.getElementById('cursor');
         pointer.hidden=false;pointer.style.left=x+'px';pointer.style.top=y+'px';
       },[x,y]);
       await capture(400);
       await p.mouse.click(x,y);
       await wait(time);
       await p.evaluate(()=>document.getElementById('cursor').hidden=true);
     }
     await wait(6);
     await caption('第 2 页讲过两次。','Slide 2 appears twice.');
     await capture(1540,'first');
     await caption('中间还有一段板书。','A board scene interrupts the slides.');
     await click('#bar [data-jump="3"]',18);
     await capture(1710,'board');
     await caption('点 00:24，回到老师圈出波峰的地方。','Click 00:24 to revisit the circled peak.');
     await click('[data-page="2"] .visit:last-child',24);
     await capture(260);
     for(let i=1;i<=16;i++){
       const time=24+i/8;
       await p.evaluate(t=>document.getElementById('player').currentTime=t,time);
       await wait(time);await capture(i===16?1920:120,i===16?'return':null);
     }
     const buffer=await sharp(frames,{join:{animated:true}}).gif({effort:7,colours:160,dither:0,delay,loop:0}).toBuffer();
     const info=await sharp(buffer,{animated:true}).metadata();
     assert.ok(info.pages>10&&buffer.length<1200000);
     assert.equal(info.delay.reduce((a,b)=>a+b),delay.reduce((a,b)=>a+b));
     assert.deepEqual(failures,[]);
     const file='research/cue-demo'+(en?'-en':'')+'.gif';
     await fs.writeFile(file,buffer);console.log(file,info.pages,buffer.length);
     await p.close();
   }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
