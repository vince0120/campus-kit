'use strict';
const a=require('node:assert/strict'),fs=require('node:fs/promises'),vm=require('node:vm');
const run=require('./browser.cjs'),W=require('../docs/gap/wave'),example=require('../docs/mend/example');
const get=async(p,id)=>{
 const [d]=await Promise.all([p.waitForEvent('download'),p.click(id)]);
 return fs.readFile(await d.path());
};
const sample=(name,pcm,rate=16000)=>({name,mimeType:'audio/wav',
 buffer:Buffer.concat([W.header(rate,1,pcm.length),Buffer.from(pcm.buffer,pcm.byteOffset,pcm.byteLength)])});
const sheet=(data)=>({name:'plan.json',mimeType:'application/json',buffer:Buffer.from(data)});
const bounds=async p=>{
 const bad=await p.evaluate(()=>Array.from(document.querySelectorAll('body,main,.studio,#monitor,#panels,#list,#editor,.body,#content,.points,.pin,#bottom,#modal[open],#challenge,.part,.tabs,.timeline'))
   .filter(e=>e.clientWidth&&e.scrollWidth>e.clientWidth+1).map(e=>e.id||e.className));
 a.deepEqual(bad,[]);
};
const wait=p=>p.waitForSelector('#desk[data-ready=yes]');
const click=async(p,...ids)=>{for(const id of ids)await p.click(id);};
async function preview(p,id){
 await p.click(id);
 await p.waitForFunction(key=>document.querySelector(key).getAttribute('aria-pressed')==='true'&&
   document.querySelector('#preview').readyState>=2&&document.querySelector('#preview').currentTime>0,id);
 const duration=await p.evaluate(()=>{const el=document.querySelector('#preview');el.pause();return el.duration;});
 a.ok(duration>0);
 return duration;
}
run(async({base,page,offline,fits})=>{
 const p=await page(1366),use=(...ids)=>click(p,...ids);
 const src=await fs.readFile(require.resolve('../docs/gap/sample'),'utf8');
 const raw=example(vm.runInNewContext(src+'\nGapExample()',{atob}));
 await p.goto(base+'mend/?listen=1');await wait(p);
 a.equal(await p.locator('.part').count(),2);
 a.match(await p.innerText('#challenge'),/完整周期/);
 a.ok(await p.$eval('#preview',e=>e.paused&&!e.src));
 await use('#choice0');a.match(await p.innerText('#challenge'),/再听/);
 for(const id of ['#listenA','#listenB','#listenMix'])a.ok(Math.abs(await preview(p,id)-6)<.01);
 await use('#choice2');a.match(await p.innerText('#challenge'),/sixteen/);
 await use('#endQuiz','#align');a.equal(await p.locator('tbody tr').count(),3);
 await use('#detail','#a1Play');
 await p.waitForFunction(()=>document.querySelector('#probe').currentTime>0);
 await use('#close','#commit');
 a.match(await p.innerText('#saved'),/1/);
 await use('#export');
 const first=await get(p,'#wav');
 a.equal(first.length,44+2*raw.a.length);a.equal(first.readUInt32LE(24),16000);
 a.equal(first.readUInt32LE(40),2*raw.a.length);
 let changed=0,energy=0;
 for(let i=0;i<raw.a.length;i++){
   const val=first.readInt16LE(44+i*2);
   if(i<24720*16||i>=28120*16){
     if(val!==raw.a[i])throw Error('Outside changed at '+i);
   }else{if(val!==raw.a[i])changed++;energy+=val*val;}
 }
 a.ok(changed>40000&&Math.sqrt(energy/(3400*16))>400);
 const csv=String(await get(p,'#csv'));a.match(csv,/24720,28120,27212,30617/);
 a.equal((await get(p,'#clip')).length,44+2*3400*16);
 await use('#close','#sheet');
 const saved=await get(p,'#save'),doc=JSON.parse(saved);
 a.equal(doc.patches.length,1);
 a.ok(!String(saved).includes('wav'));
 await use('#close','#found','#part0','#commit');
 a.match(await p.innerText('#saved'),/2/);
 await use('#undo');a.match(await p.innerText('#saved'),/1/);
 await use('#sheet');await p.setInputFiles('#json',sheet('{"schema":"broken"}'));
 await use('#restore');await p.waitForSelector('#problem');
 await p.setInputFiles('#json',sheet(saved));await use('#restore');
 await p.waitForSelector('#modal',{state:'hidden'});a.match(await p.innerText('#saved'),/1/);
 await use('#part0','#adjust summary');await p.fill('#gain','14');
 a.ok(await p.isDisabled('#commit'));a.ok(await p.isVisible('#invalid'));
 await p.fill('#gain','-2');await use('#later','#commit');
 await use('#export');
 a.match(String(await get(p,'#csv')),/,10,-2,35,mono/);
 await use('#close','#remove');a.match(await p.innerText('#saved'),/0/);
 await use('#focus');await use('#all');
 await p.locator('#waves').scrollIntoViewIfNeeded();
 const rect=await p.locator('#waves').boundingBox();
 await p.mouse.move(rect.x+rect.width*.3,rect.y+50);await p.mouse.down();
 await p.mouse.move(rect.x+rect.width*.37,rect.y+51,{steps:3});await p.mouse.up();
 const start=await p.inputValue('#start');
 a.match(start,/^00:1[12]\./);
 await p.fill('#end','00:01');a.ok(await p.isDisabled('#commit'));
 await use('#part0','#commit','#open');
 const blank=new Int16Array(8000*6),level=new Int16Array(16000*7).fill(300);
 await p.setInputFiles('#mainFile',sample('<strong>test</strong>.wav',blank,8000));
 await p.setInputFiles('#backupFile',sample('backup.wav',level));
 await use('#read');await p.waitForSelector('#manual');
 a.ok(await p.isDisabled('#export'));
 await use('#help');a.ok((await p.innerText('#content')).includes('test'));a.equal(await p.locator('#content strong').count(),0);
 await use('#close','#manual');
 await p.fill('#a1','0');await p.fill('#b1','0.2');await p.check('#second');
 await p.fill('#a2','4');await p.fill('#b2','5');
 await use('#apply');a.ok(await p.isVisible('#problem'));
 await p.fill('#b2','4.2');await use('#apply');
 await p.waitForSelector('#commit');a.match(await p.innerText('#sync'),/2 对/);
 await use('#commit','#sheet');
 await p.setInputFiles('#json',sheet(saved));await use('#restore');await p.waitForSelector('#problem');
 a.match(await p.innerText('#problem'),/不符/);await use('#close','#export');
 const second=await get(p,'#wav');a.equal(second.length,96044);a.equal(second.readUInt32LE(24),8000);
 a.ok(Math.abs(second.readInt16LE(44+8000*4)-300)<=1);
 await use('#close','#open');await p.setInputFiles('#mainFile',sample('main.wav',raw.a));
 await p.setInputFiles('#backupFile',sample('backup.wav',raw.b));await use('#read');
 await p.waitForSelector('#modal',{state:'hidden'});a.equal(await p.locator('.part').count(),2);
 a.match(await p.innerText('#source'),/本地/);a.ok(!p.url().includes('main.wav'));
 await use('#commit','#export');a.ok((await get(p,'#wav')).equals(first));
 await use('#close','#language');a.equal(await p.innerText('h1'),'Lecture Patch');await fits(p);
 await p.close();
 const q=await page(320),go=(...ids)=>click(q,...ids);
 await q.context().setOffline(true);
 await q.goto(offline('mend')+'?lang=en&listen=1');await wait(q);
 await bounds(q);await go('#choice2','#endQuiz','#open');await bounds(q);await go('#close','#align');
 await q.check('#second');await bounds(q);await go('#close','#adjust summary','#hint');
 await bounds(q);await preview(q,'#listenMix');
 await go('#commit','#export');await bounds(q);
 a.equal((await get(q,'#wav')).length,1280044);
 await go('#close','#sheet');await bounds(q);
 const file=await get(q,'#save');await q.setInputFiles('#json',sheet(file));await go('#restore');
 await q.waitForSelector('#modal',{state:'hidden'});await go('#language');
 a.match(await q.innerText('#saved'),/成品.*1/);
 await bounds(q);await fits(q);
 console.log('Lecture Patch · real plays, saved vs draft, PCM samples, dual clocks, mismatched plan, offline touch and two languages passed');
});
