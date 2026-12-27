'use strict';
// Record an original exercise from the actual CampusKit app, using its model, projections and solver.
// Run at the repository root with Playwright and sharp available.
const {chromium}=require('playwright');
const sharp=require('sharp');
const {pathToFileURL}=require('node:url');
const fs=require('node:fs/promises'),path=require('node:path'),assert=require('node:assert/strict');
(async()=>{
 const en=process.env.LANG_VIEWS==='en';
 const target=process.argv[2]||(en?'research/views-demo-en.gif':'research/views-demo.gif');
 const browser=await chromium.launch({channel:process.env.CHANNEL||undefined});
 try{
   const p=await browser.newPage({viewport:{width:970,height:474},deviceScaleFactor:1,reducedMotion:'reduce'});
   await p.context().setOffline(true);
   const errors=[];
   p.on('pageerror',e=>errors.push(e.message));
   await p.goto(pathToFileURL(path.resolve('docs/views/index.html')).href+(en?'?lang=en':'')+'#TV1-2-22-22-f');
   await p.waitForSelector('#stage polygon');
   await p.addStyleTag({content:
     'header,footer,.intro,.controls,.build,#drawing,.solution,#shelf,.tail,.model .top .actions,#design,.key{display:none!important}'+
     'body{background:#edf4fb} main.shell{width:934px;margin:auto;padding-top:14px} .workspace{grid-template-columns:1fr 1fr;gap:13px}'+
     '.right>.card,.model{height:391px;gap:12px}.right>.card{padding:20px 22px;align-content:start}'+
     '.right>.card h2{font-size:25px}.model .top{padding-top:13px}.model h2{font-size:24px} #amount{font-size:24px;color:white;background:#235ea3;border-radius:9px;padding:9px 16px}'+
     '.tiles{gap:15px;margin-top:14px}.tiles small{font-size:14px}.tiles strong{font-size:17px}#status{font-size:16px;margin-top:12px}'+
     '#record{display:flex;align-items:center;gap:14px;font-size:20px;font-weight:600;padding:13px 5px 0}#record b{color:#1b5189;margin-right:auto}#record i{width:12px;height:12px;background:#2969af;border-radius:50%}'+
     '#record strong{font-size:19px;color:#415e77}#record em{font-size:17px;background:#163f72;color:white;border-radius:18px;padding:5px 15px;font-style:normal}#stage{pointer-events:auto}'+
     '.plane{gap:4px}.plane button{border-radius:8px}'});
   await p.evaluate(en=>{
     document.querySelector('main').insertAdjacentHTML('beforeend','<div id="record"><i></i><b>CampusKit · '+(en?'Three-View Lab':'三视练习台')+'</b><strong></strong><em></em></div>');
   },en);
   await p.evaluate(()=>document.fonts.ready);
   const frames=[],delay=[];
   async function caption(label,step){
     await p.evaluate(([label,step])=>{
       document.querySelector('#record strong').textContent=label;
       document.querySelector('#record em').textContent=step+' / 3';
     },[label,step]);
   }
   async function shot(ms,preview){
     const frame=await p.screenshot({animations:'disabled'});
     frames.push(frame);delay.push(ms);
     if(preview&&process.env.PREVIEW_DIR)await fs.writeFile(path.join(process.env.PREVIEW_DIR,preview+'.png'),frame);
   }
   // Use the same controls as the full page. The recording stylesheet hides non-recorded panels.
   await p.evaluate(()=>document.querySelector('#reveal').click());
   assert.match(await p.textContent('#answer'),en?/7 builds work/:/7 种搭法/);
   async function show(which,n){
     await p.evaluate(which=>document.querySelector('[data-solve="'+which+'"]').click(),which);
     assert.equal(await p.textContent('#amount'),n+(en?' cubes':' 块'));
     assert.match(await p.textContent('#status'),en?/views match/:/吻合/);
   }
   await caption(en?'Six cubes are enough.':'先用最少的方块搭出这三面。',1);
   await show('least',6);await shot(1650,'fewest');
   const heights=await p.innerText('#heights');
   const b=await p.locator('#stage').boundingBox();
   async function spin(dx,dy){
     const x=b.x+b.width*.2,y=b.y+b.height*.15;
     await p.mouse.move(x,y);await p.mouse.down();
     for(let i=1;i<=12;i++){
       const t=.5-.5*Math.cos(Math.PI*i/12);
       await p.mouse.move(x+t*dx,y+t*dy);
       await shot(70);
     }
     await p.mouse.up();await p.mouse.move(1,1);
   }
   await spin(142,41);await shot(660);
   await caption(en?'Move two cubes. The views still match.':'换个位置，仍然只用 6 块。',2);
   await show('other',6);assert.notEqual(await p.innerText('#heights'),heights);
   await shot(1350,'another');
   await spin(-142,-41);await shot(770);
   await caption(en?'Eight cubes. Same three silhouettes.':'加到 8 块，三个轮廓还是一样。',3);
   await show('most',8);await shot(2350,'most');
   assert.deepEqual(errors,[]);
   const gif=await sharp(frames,{join:{animated:true}}).gif({loop:0,delay,dither:0,effort:7,colours:128}).toBuffer();
   const info=await sharp(gif,{animated:true}).metadata();
   assert.ok(info.pages>=20&&gif.length<1_500_000);
   const duration=info.delay.reduce((s,v)=>s+v,0);
   assert.equal(duration,delay.reduce((s,v)=>s+v,0));
   await fs.writeFile(target,gif);
   console.log('Recorded',info.width,info.pageHeight,info.pages,'frames',duration,'ms',gif.length,'bytes');
 }finally{await browser.close();}
})();
