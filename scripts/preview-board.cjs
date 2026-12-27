'use strict';
// Record the actual merge, source overlay and paper filter with the bundled drawings.
const {chromium}=require('playwright'),sharp=require('sharp');
const path=require('node:path'),fs=require('node:fs/promises'),{pathToFileURL}=require('node:url');
const assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({channel:process.env.CHANNEL||undefined});
 try{
  for(const en of [false,true]){
   const p=await browser.newPage({viewport:{width:1056,height:415},deviceScaleFactor:1,reducedMotion:'reduce'});
   const errors=[];p.on('pageerror',e=>errors.push(e.message));await p.context().setOffline(true);
   await p.goto(pathToFileURL(path.resolve('docs/board/index.html')).href+(en?'?lang=en':''));
   await p.addStyleTag({content:
     'body{background:#edf3ef}header,footer,.intro,.strip,#settings,#check,#privacy,#tip,#editTools,#credits,#result .between:last-child,#status,#error{display:none!important}'+
     'main.shell{width:auto;margin:0 16px}.workspace{gap:14px}.panel{padding:12px;gap:10px;height:336px}.stage{height:242px}.top{height:52px}#desk{display:block}'+
     '.top h2{font-size:22px}.seg button{font-size:15px;border-radius:8px}.card{border-color:#dce4df}'+
     '#record{display:flex;gap:12px;align-items:center;height:62px;color:#163936;font-size:20px;font-weight:600}'+
     '#record i{display:grid;place-items:center;font-style:normal;font-size:15px;font-weight:700;color:#fcffed;background:#11674e;width:55px;height:30px;border-radius:20px}'+
     '#record b{color:#126752;margin-right:auto;letter-spacing:-.3px}#record span{color:#364e4b}#record small{font-size:15px;color:#63786b}'+
     '#tipPoint{position:fixed;pointer-events:none;border-radius:50%;width:20px;height:20px;transform:translate(-50%,-50%);border:3px solid white;box-shadow:0 1px 7px #0008;background:#e45632;z-index:5}'
   });
   await p.evaluate(en=>{
     document.querySelector('main').insertAdjacentHTML('afterbegin','<div id="record"><b>CampusKit · '+(en?'Board Merge':'板书接力')+'</b><small>'+(en?'Sample photos':'模拟照片')+'</small><span></span><i></i></div><div id="tipPoint" hidden></div>');
   },en);
   await p.evaluate(()=>document.fonts.ready);
   const frames=[],delay=[];
   const caption=(step,cn,eg)=>p.evaluate(([step,value])=>{
     document.querySelector('#record span').textContent=value;
     document.querySelector('#record i').textContent=step+' / 4';
   },[step,en?eg:cn]);
   const shot=async(ms,label)=>{
     const frame=await p.screenshot({animations:'disabled'});frames.push(frame);delay.push(ms);
     if(label&&process.env.PREVIEW_DIR)await fs.writeFile(path.join(process.env.PREVIEW_DIR,'board-'+(en?'en-':'')+label+'.png'),frame);
   };
   await p.evaluate(()=>document.querySelector('#clear').click());
   await caption(1,'A 图的公式被挡住了。','Photo A is missing part of the formula.');
   await shot(1350,'start');
   await caption(2,'拖动框出遮挡。','Drag over the obstruction.');
   const rect=await p.locator('#sourceCanvas').boundingBox();
   async function move(x,y){
     const px=rect.x+x*rect.width,py=rect.y+y*rect.height;
     await p.mouse.move(px,py);
     await p.evaluate(([x,y])=>{
       const mark=document.querySelector('#tipPoint');
       mark.hidden=false;mark.style.left=x+'px';mark.style.top=y+'px';
     },[px,py]);
   }
   await move(.56,.23);await p.mouse.down();await shot(300);
   for(let j=1;j<=12;j++){
     const t=.5-.5*Math.cos(j*Math.PI/12);
     await move(.56+.27*t,.23+.78*t);await shot(80);
   }
   await p.mouse.up();await p.mouse.move(0,0);
   await p.evaluate(()=>{document.querySelector('#tipPoint').hidden=true;});
   assert.match(await p.innerText('#credits'),/B/);
   await caption(3,'从 B 图取回这块板书。','The missing notes come from photo B.');
   await shot(1550,'complete');
   await p.click('#origin');await p.mouse.move(0,0);
   await caption(3,'蓝色标出 B 图贡献的部分。','Blue shows what came from photo B.');
   await shot(1550,'sources');
   await p.evaluate(()=>{const el=document.querySelector('#mode');el.value='chalk';el.dispatchEvent(new Event('change'));});
   await caption(4,'切换成白底，检查后再打印。','Check the paper view before printing.');
   await shot(1930,'paper');
   assert.deepEqual(errors,[]);
   const gif=await sharp(frames,{join:{animated:true}}).gif({effort:7,colours:128,delay,loop:0,dither:0}).toBuffer();
   const info=await sharp(gif,{animated:true}).metadata();
   assert.ok(info.pages>=12&&gif.length<1600000);
   assert.equal(info.delay.reduce((a,b)=>a+b),delay.reduce((a,b)=>a+b));
   const file='research/board-demo'+(en?'-en':'')+'.gif';await fs.writeFile(file,gif);
   console.log(file,info.width,info.pageHeight,info.pages,gif.length);
   await p.close();
  }
 }finally{await browser.close();}
})();
