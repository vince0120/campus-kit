'use strict';
const fs=require('node:fs/promises'),a=require('node:assert/strict'),run=require('./browser.cjs');
const Q=require('../docs/rally/core');
async function go(p,...ids){for(const id of ids)await p.click('#'+id);}
const seats=p=>p.locator('.player b').allTextContents();
async function fit(p){
 const list=await p.evaluate(()=>[...document.querySelectorAll('body,#work,#clockbar,#bench,#courts,#queue,.players,#details,#lineup,#bottomBar,#tabs,.queueEntry,#modal[open],#content,#bottom,.body,.actions,.two,.profileStats,#bigList,.bigRow,.choice,.segments,.stats,.games,.restOpt')]
   .filter(e=>e.clientWidth&&e.scrollWidth>e.clientWidth+2).map(e=>[e.id||e.className,e.clientWidth,e.scrollWidth]));
 a.deepEqual(list,[]);
}
async function download(p,key,name){
 const [d]=await Promise.all([p.waitForEvent('download'),p.click('#'+key)]);
 a.equal(d.suggestedFilename(),name);
 return fs.readFile(await d.path());
}
run(async({base,page,offline,fits})=>{
 const p=await page(1366),click=(...k)=>go(p,...k);
 p.setDefaultTimeout(11000);await p.goto(base+'rally/');await p.waitForSelector('#start');
 a.deepEqual(await seats(p),['01','05','02','06']);
 await click('why');a.equal(await p.locator('#picks button').count(),18);
 await click('pick1');a.ok((await p.innerText('#court')).includes('自选'));
 await click('rules');await p.check('input[value=fifo]');await click('rulesOk');
 a.deepEqual(await seats(p),['01','02','03','04']);
 await click('why');a.equal(await p.locator('#picks button').count(),3);await click('cancel','undo');
 a.deepEqual(await seats(p),['01','05','02','06']);await click('start');
 a.match(await p.innerText('#queue'),/优先/);
 a.equal(await p.locator('.queueEntry').first().getAttribute('id'),'person2');
 await click('advance','court0','end');
 await p.fill('#leftScore','21');await click('finish');await p.waitForSelector('#problem');
 await p.fill('#rightScore','17');await p.check('#rest8');await click('finish');
 const playing=await seats(p);a.ok(playing.includes('03')&&playing.includes('04')&&!playing.includes('09'));
 await click('tabrest','person8');a.match(await p.innerText('.profileStats'),/00:00/);await click('status');
 a.equal(await p.locator('.queueEntry').last().getAttribute('id'),'person8');
 await click('add');await p.fill('#names','阿禾');await click('join');await p.waitForSelector('#problem');
 await p.fill('#names','PRIVATE\t1\n<em>code</em>\t3');await click('join');a.equal(await p.locator('#queue em').count(),0);
 await click('person12','status','summary','byGame');a.match(await p.innerText('#statsList'),/21 – 17/);
 await click('export');
 const results=(await download(p,'games','CampusKit-games.csv')).toString('utf8');
 const stats=(await download(p,'csv','CampusKit-players.csv')).toString('utf8');
 a.match(results,/"21","17"/);a.doesNotMatch(stats+results,/阿禾|PRIVATE/);
 await p.check('#full');a.match((await download(p,'csv','CampusKit-players.csv')).toString('utf8'),/PRIVATE/);
 const backup=await download(p,'backup','CampusKit-rally.json'),parsed=Q.unpack(backup.toString('utf8'));
 a.equal(parsed.state.players.length,14);a.equal(parsed.seconds,57*60);a.equal(parsed.state.courts[1].match.start,52*60);
 a.equal(await p.evaluate(()=>localStorage.getItem('CampusKit.rally.v1')),null);
 await click('keep','back');a.ok(await p.evaluate(()=>!!localStorage.getItem('CampusKit.rally.v1')));
 await p.reload();await p.waitForSelector('#recovery');await click('local','restore','tabrest');
 a.match(await p.innerText('#queue'),/PRIVATE/);
 a.match(await p.innerText('#clockbar'),/57:00/);
 await click('save','forgetCopy','remove');
 a.equal(await p.evaluate(()=>localStorage.getItem('CampusKit.rally.v1')),null);
 await click('big');a.doesNotMatch(await p.innerText('#bigList'),/小乔|<em>/);
 await p.check('#namesOnBoard');a.match(await p.innerText('#bigList'),/小乔/);
 a.equal(await p.locator('#bigList em').count(),0);
 const image=await download(p,'image','CampusKit-courts.png');a.equal(image.readUInt32BE(16),1320);
 a.ok(image.length>25000);
 await click('close','create','number');a.equal((await p.inputValue('#names')).split('\n').length,12);
 await p.fill('#names','Blue\nGreen\nRed');await p.selectOption('#courtsCount','1');await click('begin');
 a.equal(await p.locator('#start').count(),0);
 await click('extraPlayers');await p.fill('#names','Yellow');await click('join','start');
 await click('manage','extra');a.equal(await p.locator('#tabs button').count(),2);
 await click('manage','use1','court1');await p.waitForSelector('#reopen');await click('reopen');
 await click('time');a.match(await p.innerText('#time'),/继续/);await fit(p);await fits(p);
 await click('save');
 const bad={name:'broken.json',mimeType:'application/json',buffer:Buffer.from('{"version":1}')};
 await p.setInputFiles('#import',bad);await p.waitForSelector('#problem');await click('close');a.equal(await p.locator('#tabs button').count(),2);
 await click('save');await p.setInputFiles('#import',{name:'rally.json',mimeType:'application/json',buffer:backup});
 await click('restore','language');a.match(await p.innerText('#clockbar'),/57:00/);await click('court1');a.ok(await p.isVisible('#end'));
 // A language switch must not silently adopt a newer local snapshot from a second tab.
 await click('save','keep','back');
 const savedKey='CampusKit.rally.v1';
 await p.evaluate(k=>localStorage.setItem(k,'another session'),savedKey);
 await click('language','undo');
 await p.waitForSelector('#error');
 a.match(await p.innerText('#error'),/其他页面/);
 a.equal(await p.evaluate(k=>localStorage.getItem(k),savedKey),'another session');
 await p.evaluate(k=>localStorage.removeItem(k),savedKey);
 for(const en of [false,true]){
   const q=await page(320),tap=(...k)=>go(q,...k),watch=[];
   q.setDefaultTimeout(10500);q.on('request',r=>{if(/^https?:/.test(r.url()))watch.push(r.url());});
   await q.context().setOffline(true);await q.goto(offline('rally')+(en?'?lang=en':''));
   await q.waitForSelector('#start');await fit(q);await tap('why');await fit(q);await tap('cancel');
   await q.tap('#start');await tap('advance','court0','end');await fit(q);await tap('finish','undo');
   await q.tap('#redo');await tap('big');await fit(q);await q.check('#namesOnBoard');await fit(q);await tap('close');
   await tap('create');await fit(q);
   await q.selectOption('#courtsCount','6');
   const names=Array.from({length:48},(_,i)=>'ABC中文123456789_'+String(i).padStart(2,'0'));
   await q.fill('#names',names.join('\n'));await q.check('#even');await tap('begin');await fit(q);
   await tap('start','end');await fit(q);await tap('finish','why');await fit(q);
   await tap('cancel','person4');await fit(q);await tap('cancel','big');await q.check('#namesOnBoard');await fit(q);
   await tap('close','summary');await fit(q);await tap('byGame');await fit(q);await tap('export');await fit(q);
   await tap('back','help');await fit(q);await tap('ok');await fits(q);
   // Even at the maximum duration, never break the court number or a timestamp across lines.
   const limit=JSON.parse(backup.toString('utf8'));limit.seconds=Q.END;
   await tap('save');await q.setInputFiles('#import',{name:'end.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(limit))});
   await tap('restore');a.ok(await q.isDisabled('#time'));
   for(const width of [320,390,768,1366]){
     await q.setViewportSize({width,height:840});await fit(q);
     const broken=await q.evaluate(()=>[...document.querySelectorAll('#tabs button span, time')].filter(e=>{
       const r=document.createRange();r.selectNodeContents(e.lastChild);
       const ys=Array.from(r.getClientRects(),x=>x.top);
       return Math.max(...ys)-Math.min(...ys)>4||e.clientWidth&&e.scrollWidth>e.clientWidth+1;
     }).map(e=>e.textContent));
     a.deepEqual(broken,[]);
   }
   a.deepEqual(watch,[]);await q.close();
 }
 console.log('Doubles Queue: two courts, re-entry, undo, opt-in recovery, scoreboard, scores, 48 players and offline mobile passed');
}).catch(e=>{console.error(e);process.exitCode=1;});
