'use strict';
// Record actual offline actions against the built-in illustrated sample.
const {chromium}=require('playwright'),sharp=require('sharp');
const fs=require('node:fs/promises'),path=require('node:path'),{pathToFileURL}=require('node:url');
const assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({channel:process.env.CHANNEL||undefined});
 try{
   for(const en of [false,true]){
     const p=await browser.newPage({viewport:{width:1000,height:560},reducedMotion:'reduce'});
     const errors=[];p.on('pageerror',e=>errors.push(e.message));
     await p.context().setOffline(true);
     await p.goto(pathToFileURL(path.resolve('docs/burst/index.html')).href+(en?'?lang=en':''));
     await p.waitForSelector('#desk[data-ready="yes"]:not([inert])');
     await p.addStyleTag({content:
       'header,footer,.intro,#tools,#shortlist,.gallery,#boundary,.compareNote,.portion,.strip{display:none!important}'+
       '.shell{width:970px}.workspace{display:block}.table{padding:14px 18px 15px}'+
       '#record{display:flex;align-items:center;justify-content:space-between;height:63px;gap:14px;font-size:20px;font-weight:650}'+
       '#record span{font-size:18px;font-weight:580;color:#146047}'+
       '#cursor{position:fixed;z-index:4;width:17px;height:17px;pointer-events:none;border:2px solid #fff;border-radius:100%;background:#dc5731;box-shadow:0 2px 5px #1e483760;transform:translate(-50%,-50%)}'
     });
     await p.evaluate(en=>document.querySelector('main').insertAdjacentHTML('afterbegin',
       '<div id="record">CampusKit · '+(en?'Burst Desk':'活动选片')+'<span></span></div><i id="cursor" hidden></i>'),en);
     await p.evaluate(()=>document.fonts.ready);
     const frames=[],delay=[];
     const caption=(a,b)=>p.evaluate(s=>document.querySelector('#record span').textContent=s,en?b:a);
     const capture=async(ms,name='')=>{
       const frame=await p.screenshot({animations:'disabled'});
       if(name&&process.env.PREVIEW_DIR)await fs.writeFile(path.join(process.env.PREVIEW_DIR,'burst-'+(en?'en-':'')+name+'.png'),frame);
       frames.push(frame);delay.push(ms);
     };
     async function click(selector){
       const r=await p.locator(selector).boundingBox();
       assert.ok(r.x>=0&&r.y+r.height<=558);
       const x=r.x+r.width*.82,y=r.y+r.height*.74;
       await p.evaluate(([x,y])=>{
         const p=document.querySelector('#cursor');p.hidden=false;p.style.left=x+'px';p.style.top=y+'px';
       },[x,y]);
       await capture(450);await p.mouse.click(x,y);
       await p.evaluate(()=>document.querySelector('#cursor').hidden=true);
       await p.mouse.move(1,1);
     }
     await caption('两张连拍，风筝上的字看得清吗？','Can you read the number on both kites?');await capture(1550,'first');
     await click('#match');await caption('对齐同一处，放到 100%','Match the detail at 100%');await capture(1700,'match');
     const r=await p.locator('#A').boundingBox(),x=r.x+r.width*.54,y=r.y+r.height*.28;
     await p.mouse.move(x,y);await p.mouse.down();
     for(let i=1;i<=6;i++){
       await p.mouse.move(x-2*i,y+11*i);
       await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r()))));
       await capture(i===6?800:90);
     }
     await p.mouse.up();
     await caption('选 B 作封面，原图都保留','Pick B for the cover. Keep both originals.');
     await click('#actionB [data-action=pick]');await capture(1550,'selected');
     await click('[data-action=z0]');await capture(1250);
     const gif=await sharp(frames,{join:{animated:true}}).gif({effort:7,colours:192,dither:0,delay,loop:0}).toBuffer();
     const info=await sharp(gif,{animated:true}).metadata();
     assert.equal(info.delay.reduce((a,b)=>a+b),delay.reduce((a,b)=>a+b));assert.deepEqual(errors,[]);
     const file='research/burst-demo'+(en?'-en':'')+'.gif';
     await fs.writeFile(file,gif);console.log(file,info.pages,gif.length);
     await p.close();
   }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
