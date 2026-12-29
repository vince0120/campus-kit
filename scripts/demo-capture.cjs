'use strict';
// Reproducible walkthroughs from real DOM controls. Only built-in examples.
// Capture in an offline context. Caption and pointer are presentation aids.
const {chromium}=require('playwright'),sharp=require('sharp'),assert=require('node:assert/strict');
const fs=require('node:fs/promises'),path=require('node:path'),{pathToFileURL}=require('node:url');
module.exports=async function capture({slug,labels,css,ready,width=1120,height=780,walk}){
 const browser=await chromium.launch({channel:process.env.CHANNEL||undefined});
 try{
   const bar=64;
   const caption=await browser.newPage({viewport:{width,height:bar}});
   await caption.context().setOffline(true);
   await caption.setContent('<style>body{background:#173543;padding:0 24px;margin:0;color:white;display:flex;align-items:center;gap:28px;white-space:nowrap;font:600 21px/'+bar+'px system-ui,sans-serif}strong{color:#d9f58f;font-size:20px}</style><strong></strong><span></span>');
   for(const en of [false,true]){
     const p=await browser.newPage({viewport:{width,height},reducedMotion:'reduce'});
     const errors=[];p.on('pageerror',e=>errors.push(e.message));
     p.on('request',r=>{if(/^https?:/i.test(r.url()))errors.push(r.url());});
     await p.context().setOffline(true);
     const url=pathToFileURL(path.resolve('docs',slug,'index.html'));
     if(en)url.searchParams.set('lang','en');
     await p.goto(url.href);await p.waitForSelector(ready);
     await p.addStyleTag({content:css+
       '#tap{position:fixed;z-index:9999;pointer-events:none;border:2px solid white;width:19px;height:19px;transform:translate(-50%,-50%);border-radius:100%;box-shadow:0 2px 6px #11272866;background:#fb623a}'
     });
     await p.evaluate(()=>{window.scrollTo(0,0);document.body.insertAdjacentHTML('beforeend','<i id="tap" hidden></i>');});
     const t=(zh,english)=>en?english:zh;
     await caption.locator('strong').evaluate((e,v)=>e.textContent=v,'CampusKit · '+t(...labels));
     const frames=[],delay=[];
     const title=(a,b)=>caption.locator('span').evaluate((e,v)=>e.textContent=v,t(a,b));
     const snap=async(ms,name='',animations='disabled')=>{
       await p.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done()))));
       assert.ok(await p.evaluate(()=>document.body.scrollWidth<=innerWidth+1),'horizontal overflow');
       assert.ok(await caption.evaluate(()=>document.body.scrollWidth<=innerWidth),'long caption');
       const top=await caption.screenshot({animations:'disabled'});
       const view=await p.screenshot({animations});
       const frame=await sharp(view).extend({top:bar}).composite([{input:top,top:0,left:0}]).png().toBuffer();
       if(name&&process.env.PREVIEW_DIR)
         await fs.writeFile(path.join(process.env.PREVIEW_DIR,slug+'-'+(en?'en-':'')+name+'.png'),frame);
       frames.push(frame);delay.push(ms);
     };
     const point=async(id,ms=380)=>{
       const loc=p.locator(id);
       await loc.waitFor({state:'visible'});
       const r=await loc.boundingBox(),x=r.x+r.width*.78,y=r.y+r.height*.57;
       assert.ok(x>0&&x<width&&y>0&&y<height,id+' outside viewport '+x+' '+y);
       assert.ok(await loc.evaluate((el,[x,y])=>el.contains(document.elementFromPoint(x,y)),[x,y]),id+' covered');
       await p.evaluate(([x,y])=>{
         const node=document.querySelector('#tap');(document.querySelector('dialog[open]')||document.body).append(node);
         node.hidden=false;node.style.left=x+'px';node.style.top=y+'px';
       },[x,y]);
       await p.mouse.move(x,y);await snap(ms);
       await p.evaluate(()=>{const t=document.querySelector('#tap');document.body.append(t);t.hidden=true;});
       return {x,y};
     };
     const click=async(id,ms)=>{
       const {x,y}=await point(id,ms);
       await p.mouse.click(x,y);await p.mouse.move(0,0);
     };
     await walk({p,en,t,title,snap,point,click});
     assert.deepEqual(errors,[]);
     const gif=await sharp(frames,{join:{animated:true}}).gif({delay,colours:216,effort:7,dither:0,loop:0}).toBuffer();
     const info=await sharp(gif,{animated:true}).metadata();
     assert.equal(info.pages,frames.length);assert.equal(info.pageHeight,height+bar);
     const dest='research/'+slug+'-demo'+(en?'-en':'')+'.gif';
     await fs.writeFile(dest,gif);console.log(dest,info.pages,gif.length);await p.close();
   }
 }finally{await browser.close();}
};
