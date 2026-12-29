'use strict';
const a=require('node:assert/strict'),fs=require('node:fs/promises'),run=require('./browser.cjs');
const S=require('../docs/swing/demo'),motion=require('../docs/motion/kinematics');
const load=async(p,src,name='private recording.csv')=>{
 await p.setInputFiles('#file',{name,mimeType:'text/csv',buffer:Buffer.from(src)});
 await p.waitForSelector('dialog[open]');
};
const read=async(p,id)=>{
 const [d]=await Promise.all([p.waitForEvent('download'),p.click(id)]);
 a.doesNotMatch(d.suggestedFilename(),/private|confidential/);
 return fs.readFile(await d.path(),'utf8');
};
const head=p=>p.innerText('#metrics');
const period=async p=>{const text=await head(p);a.match(text,/1\.800/);a.match(text,/0\.900/);};
const tap=async(p,...list)=>{for(const id of list)await p.click('#'+id)};
async function checkFit(p,fits){
 await fits(p);
 const bad=await p.evaluate(()=>[...document.querySelectorAll('dialog[open],.card,#panel,.metric,#challenge,.band,.actions,.record,.timePair,.label,#readout,#stats')]
   .filter(e=>e.clientWidth&&e.scrollWidth>e.clientWidth+2).map(e=>[e.id,e.className,e.clientWidth,e.scrollWidth]));
 a.deepEqual(bad,[]);
}
async function touch(p,id,move){
 await p.locator(id).scrollIntoViewIfNeeded();
 const box=await p.locator(id).boundingBox();
 const [x,y]=[box.x+box.width/2,box.y+box.height/2];
 const c=await p.context().newCDPSession(p);
 const send=(type,touchPoints)=>c.send('Input.dispatchTouchEvent',{type,touchPoints});
 await send('touchStart',[{x,y}]);
 for(let i=1;i<=5;i++)await send('touchMove',[{x:x+move*i/5,y}]);
 await send('touchEnd',[]);await c.detach();
}
run(async({page,base,offline,fits})=>{
 const p=await page(1366);
 await p.addInitScript(()=>Object.defineProperty(navigator,'clipboard',{value:{writeText:async v=>{window.copied=v;}}}));
 await p.goto(base+'swing/');await checkFit(p,fits);await period(p);
 const first=await p.getAttribute('#pendulum','transform');
 await tap(p,'half');a.match(await p.textContent('#answer'),/右端/);a.equal(await p.innerText('#clock'),'0.90 s');
 a.notEqual(await p.getAttribute('#pendulum','transform'),first);
 await tap(p,'full');a.equal(await p.getAttribute('#pendulum','transform'),first);
 await p.click('#play');await p.waitForFunction(()=>+document.getElementById('cursor').value>20);await p.click('#play');
 await tap(p,'reset','rows');a.equal(await p.locator('#panel tbody tr td:nth-child(1)').count(),4);
 await tap(p,'goWave','next','exclude');
 a.match(await p.innerText('#readout'),/手动剔除/);
 await tap(p,'save');const exported=await read(p,'#csv');
 a.equal(exported.trim().split(/\n/).length,28);
 a.equal(exported.trim().split(/\n/).filter(row=>row.trim().endsWith('manual')).length,1);
 await tap(p,'exclude','prev','save');const svg=await read(p,'#chart');
 a.ok(await p.evaluate(s=>{
   const doc=new DOMParser().parseFromString(s,'image/svg+xml');
   return doc.querySelector('svg')&&!doc.querySelector('parsererror')&&doc.querySelectorAll('path').length>=2;
 },svg));a.doesNotMatch(svg,/NaN|Infinity|id="ruler"/);
 await tap(p,'chooseB');a.ok(await p.isHidden('#challenge'));
 await tap(p,'all');a.equal(await p.locator('.record').count(),19);await p.click('.record:nth-child(4)');
 a.match(await p.innerText('#readout'),/4 \/ 19/);
 await tap(p,'chooseA','sense');a.match(await p.innerText('#sense'),/下/);await period(p);
 await tap(p,'examples','gaps');a.match(await p.innerText('#legend'),/自动搁置 2/);
 a.match(await p.innerText('#cautions'),/中断/);a.ok(await p.isHidden('#exclude'));
 await p.click('#guide');a.equal(await p.getAttribute('#guide','aria-pressed'),'true');
 a.ok(await p.isVisible('#guideInfo'));a.equal(await p.locator('#wave path').count(),4);
 await tap(p,'save');const guided=await read(p,'#chart');
 a.match(guided,/虚线为局部均值/);a.match(guided,/stroke-dasharray="5 4"/);
 a.ok(await p.evaluate(s=>!new DOMParser().parseFromString(s,'image/svg+xml').querySelector('parsererror'),guided));
 a.doesNotMatch(await p.innerHTML('#wave'),/NaN|Infinity/);
 await p.click('#guide');a.ok(await p.isHidden('#guideInfo'));
 await tap(p,'propose');a.ok(await p.isVisible('#proposal'));await p.click('#applyRange');
 // This sample has drift and an extra pulse. Its unsigned intervals
 // alternate around the ideal value, unlike the noiseless example.
 a.match(await head(p),/1\.800/);a.match(await head(p),/0\.875/);a.match(await p.innerText('#relation'),/两次/);
 a.match(await p.innerText('#cautions'),/B 有长短交替/);await p.click('#chooseB');
 a.match(await p.innerText('#cautions'),/两组中位数/);await p.click('#chooseA');
 await tap(p,'window');await p.fill('#from','11');await p.fill('#to','9');await p.click('#applyRange');
 a.ok(await p.isVisible('#warning'));await tap(p,'resetWindow','applyRange');
 await tap(p,'examples');const csv=await read(p,'#downloadVideo');
 const nodes=S.video(motion).split(/[,\r\n]/),browser=csv.split(/[,\r\n]/);
 a.equal(nodes.length,browser.length);
 for(let k=0;k<nodes.length;k++){
   if(nodes[k]===browser[k])continue;
   a.ok(nodes[k]&&browser[k]&&Math.abs(Number(nodes[k])-Number(browser[k]))<1e-11,'numeric interchange at field '+k);
 }
 await tap(p,'tracker');a.match(await head(p),/2\.400/);a.match(await head(p),/1\.200/);
 a.match(await p.innerText('#cautions'),/1 个未选点/);
 await tap(p,'language');a.equal(await p.innerText('h1'),'Swing Check');
 await load(p,csv);a.equal(await p.inputValue('#colA'),'7');a.equal(await p.inputValue('#colB'),'8');
 a.ok(await p.isChecked('#skip'));await p.click('#use');a.match(await head(p),/2\.400/);
 const injection='=confidential<img src=x onerror=bad()>';
 const data=S.source(false,true).replace('Angular velocity (rad/s)',injection);
 await load(p,data);await p.click('#use');
 a.equal(await p.locator('#labels img').count(),0);a.match(await p.innerText('#labels'),/confidential/);
 await tap(p,'save','copy');a.doesNotMatch(await p.evaluate(()=>window.copied),/confidential|recording/);
 for(const id of ['#text','#csv','#chart']){
   await p.click('#save');a.doesNotMatch(await read(p,id),/private|confidential|recording\.csv/);
 }
 await load(p,'t,x\n0,1\n0,2\n.05,4');a.ok(await p.isDisabled('#use'));a.match(await p.innerText('#warning'),/Row 3/);
 await p.click('#done');await period(p);await load(p,'t,x\n1,2\n3,,4\n4,6');a.match(await p.innerText('#warning'),/Column count/);
 await p.click('#done');await period(p);await load(p,'ZIP','test.zip');a.match(await p.innerText('#warning'),/Extract/);await p.click('#done');
 const dense=Array.from({length:48000},(_,i)=>[i*.02,Math.sin(i*2*Math.PI/16).toFixed(7)].join(',')).join('\n');
 await load(p,dense);await p.click('#use');
 a.match(await head(p),/0\.320/);
 a.ok(await p.locator('#periods path').count()>0);
 a.ok(await p.locator('#periods *').count()<20);
 a.ok((await p.getAttribute('#periods path','d')).split('M').length>2900);
 await p.click('#periods');a.match(await p.innerText('#readout'),/1[34]\d\d \/ 29\d\d/);
 await p.close();
 for(const w of [390,320]){
   const q=await page(w);
   await q.context().setOffline(true);await q.goto(offline('swing')+(w===390?'':'?lang=en'));
   await checkFit(q,fits);await period(q);
   await q.tap('#half');a.equal(await q.innerText('#clock'),'0.90 s');
   a.ok(await q.evaluate(()=>document.querySelector('#challenge').getBoundingClientRect().bottom-document.querySelector('#zoom').getBoundingClientRect().top<innerHeight));
   await q.tap('#window');await checkFit(q,fits);await touch(q,'#gripfrom',49);
   a.ok(+await q.inputValue('#from')>1.5);
   const x=+await q.inputValue('#to');await q.focus('#gripto');await q.keyboard.press('ArrowLeft');
   a.ok(+await q.inputValue('#to')<x);await q.tap('#applyRange');await checkFit(q,fits);await period(q);
   await tap(q,'all');await checkFit(q,fits);await tap(q,'done','save');await checkFit(q,fits);await q.click('#done');
   await tap(q,'paste');
   await q.fill('#pasted',data.replaceAll(',','\t'));await q.click('#read');await checkFit(q,fits);await q.selectOption('#colB','none');
   await q.click('#use');a.ok(await q.isHidden('#channels'));a.match(await head(q),/1\.800/);
   await checkFit(q,fits);
   await tap(q,'fields');await q.selectOption('#colB','abs');await q.click('#use');await period(q);
   await tap(q,'examples');
   q.once('dialog',async d=>d.dismiss());await q.click('#gaps');a.ok(await q.isVisible('#gaps'));
   q.once('dialog',async d=>d.accept());await tap(q,'gaps','all');await checkFit(q,fits);
   await q.click('#newer');a.equal(await q.locator('.record').count(),1);
   await q.click('.record');await tap(q,'save');const text=await read(q,'#csv');
   const records=text.trim().split(/\r?\n/).slice(1).map(s=>s.split(','));
   a.equal(records.length,64);
   for(const [name,count,used] of [['A',21,19],['B',43,39]]){
     const events=records.filter(r=>r[6]===name);a.equal(events.length,count);
     a.equal(events.filter(r=>r.at(-1)==='kept').length,used);
     a.ok(events.every(r=>Number(r[12])<=11.4||Number(r[11])>=14.1));
   }
   await tap(q,'help');await checkFit(q,fits);await tap(q,'done','examples','ideal');await period(q);await q.close();
 }
 console.log('Swing Check · mobile drag, period controls, breaks, tracker interchange, offline exports and privacy passed');
}).catch(e=>{console.error(e.stack.slice(0,620));process.exitCode=1;});
