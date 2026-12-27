const run=require('./browser.cjs'),a=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
async function download(p,id){
 const [d]=await Promise.all([p.waitForEvent('download'),p.click(id)]);
 return fs.readFileSync(await d.path(),'utf8');
}
const wait=p=>p.waitForSelector('#wait',{state:'hidden'});
const clickAt=async(p,x,y)=>{
 const box=await p.locator('#overlay').boundingBox();
 await p.mouse.click(box.x+box.width*x,box.y+box.height*y);
};
const seek=async(p,us)=>{
 await p.locator('#time').evaluate((el,val)=>{el.value=String(val);el.dispatchEvent(new Event('change'));},us);
 await wait(p);
};
const clip=name=>path.join(__dirname,'fixtures','motion',name+'.webm');
run(async({page,base,offline,fits})=>{
 const p=await page();p.setDefaultTimeout(15000);
 await p.goto(base+'motion/');await p.waitForSelector('#rows tr');await fits(p);
 a.match(await p.innerText('#metrics'),/-9\.826/);a.equal(await p.locator('#rows tr').count(),9);
 await p.uncheck('[data-use="0"]');a.match(await p.innerText('#amount'),/8 \/ 9/);
 await p.click('[data-view="dy"]');a.match(await p.innerText('#quality'),/残差/);
 const svg=await download(p,'#svg');a.match(svg,/模拟数据/);a.doesNotMatch(svg,/NaN|<image/);
 a.equal((await download(p,'#csv')).trim().split('\r\n').length,10);
 await p.click('#undo');await p.selectOption('#degree','1');await p.click('[data-view="x"]');
 a.match(await p.innerText('#metrics'),/2\.6/);
 const json=await download(p,'#save');
 await p.click('#erase');await p.click('#confirm');a.equal(await p.locator('#rows tr').count(),0);
 await p.setInputFiles('#json',{name:'points.json',mimeType:'application/json',buffer:Buffer.from(json)});
 await p.click('#confirm');await wait(p);a.equal(await p.locator('#rows tr').count(),9);
 const clips=['fixed','variable'];
 for(const name of clips){
   await p.setInputFiles('#movie',clip(name));
   if(name==='variable')await p.click('#confirm');
   await p.waitForFunction(()=>document.querySelector('#demo').hidden&&document.querySelector('#rows').childElementCount===0);
   await wait(p);await p.uncheck('#auto');
   await clickAt(p,100/640,300/360);await clickAt(p,300/640,300/360);
   a.match(await p.innerText('#scale'),/mm/);
   for(const [req,vfr,cfr] of [[0,0,0],[50000,33000,50000],[150000,147000,150000],[480000,433000,450000],[1e6,1e6,1e6]]){
     await seek(p,req);
     const actual=name==='fixed'?cfr:vfr;
     const v=await p.innerText('#source');
     if(v.includes('帧时间戳'))a.equal(await p.innerText('#clock'),(actual/1e6).toFixed(4)+' s');
     else a.match(v,/近似定位/);
     const x=70+200*actual/1e6,y=64+40*(actual/1e6)**2;
     const rgb=await p.evaluate(([x,y])=>Array.from(document.querySelector('#image').getContext('2d').getImageData(x,y,1,1).data),[x,y]);
     a.ok(rgb[0]>200&&rgb[2]<100);
     await clickAt(p,x/640,y/360);
   }
   a.equal(await p.locator('#rows tr').count(),5);
   const csv=await download(p,'#csv');a.match(csv,/px_right/);
   a.ok(!csv.includes('.webm'));
   await p.locator('#overlay').focus();await p.keyboard.press('ArrowRight');await p.keyboard.press('Enter');
   a.equal(await p.locator('#rows tr').count(),5);
 }
 const q=await page(320);q.setDefaultTimeout(12000);
 await q.addInitScript(()=>{Object.defineProperty(HTMLVideoElement.prototype,'requestVideoFrameCallback',{value:undefined});});
 await q.goto(offline('motion'));await q.waitForSelector('#rows tr');await fits(q);
 await q.setInputFiles('#movie',clip('variable'));await q.waitForSelector('#demo',{state:'hidden'});await wait(q);
 await q.click('[data-mode="measure"]');await q.uncheck('#auto');await q.locator('#overlay').tap();
 a.match(await q.innerText('#estimate'),/近似/);await fits(q);
 const url=await q.evaluate(()=>{const c=document.createElement('canvas');c.width=240;c.height=160;return c.toDataURL();});
 const items=[10,2,1].map(n=>({name:'sample'+n+'.png',mimeType:'image/png',buffer:Buffer.from(url.split(',')[1],'base64')}));
 await q.setInputFiles('#series',items);await q.fill('#fps','20');
 a.match(await q.innerText('#dialog'),/sample1\.png.*sample10\.png/);
 await q.click('#confirm');await q.waitForFunction(()=>document.querySelector('#source').textContent.includes('帧率'));
 await q.click('[data-mode="origin"]');await q.locator('#overlay').tap();
 await q.click('#next');await wait(q);a.equal(await q.innerText('#clock'),'0.0500 s');
 await q.locator('#overlay').tap();await fits(q);
 await q.setInputFiles('#json',{name:'wrong.json',mimeType:'application/json',buffer:Buffer.from(json)});
 await q.waitForSelector('#problem');a.match(await q.innerText('#problem'),/素材/);a.equal(await q.locator('#rows tr').count(),1);
 console.log('Motion: calibrated fixed and variable video, estimates, frame selection, undo, exports, series and mobile offline passed');
}).catch(e=>{console.error(e);process.exitCode=1;});
