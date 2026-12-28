'use strict';
const run=require('./browser.cjs'),assert=require('node:assert/strict'),fs=require('node:fs/promises');
const T=require('../docs/replay/transcript.js');
async function save(p,id){
 const [file]=await Promise.all([p.waitForEvent('download'),p.click(id)]);
 return fs.readFile(await file.path());
}
async function fitModal(p){
 const bad=await p.evaluate(()=>[...document.querySelectorAll('dialog[open],dialog .body,#content,.pair,.actions,.choices,figure,details[open]')]
   .filter(e=>e.offsetWidth>0&&e.scrollWidth>e.clientWidth+1).map(e=>[e.className||e.tagName,e.scrollWidth,e.clientWidth]));
 assert.deepEqual(bad,[]);
}
async function sources(p,pdf,video,json=null){
 await p.click('#open');await fitModal(p);
 await p.setInputFiles('#pdfFile',{name:'Private.pdf',mimeType:'application/pdf',buffer:pdf});
 await p.setInputFiles('#videoFile',{name:'Private.webm',mimeType:'video/webm',buffer:video});
 await p.waitForSelector('#go:enabled');
 if(json)await p.setInputFiles('#indexFile',{name:'index.json',mimeType:'application/json',buffer:json});
 await fitModal(p);
}
run(async({base,page,offline,fits})=>{
 const p=await page();p.setDefaultTimeout(16000);
 await p.goto(base+'cue/');await p.waitForSelector('.visit');await fits(p);
 const text=s=>p.innerText(s);
 assert.equal(await p.locator('.slide').count(),5);
 assert.equal(await p.locator('.visit').count(),5);
 assert.equal(await p.locator('.segment').count(),6);
 assert.deepEqual(await p.locator('[data-page="2"] .visit').allInnerTexts(),['00:05','00:24']);
 assert.equal(await p.locator('[data-page="5"] .visit').count(),0);
 await p.click('[data-page="2"] .visit:last-child');
 await p.waitForFunction(()=>document.getElementById('player').currentTime===24);
 assert.match(await text('#sub'),/波峰/);
 await p.click('#prev');assert.match(await text('#nowStatus'),/未匹配/);
 await p.selectOption('#speed','1.5');
 assert.equal(await p.evaluate(()=>document.getElementById('player').playbackRate),1.5);
 await p.click('#issues');assert.equal(await p.locator('.segment').count(),1);
 await p.click('[data-review="3"]');await p.waitForSelector('#snapshot[data-ready=yes]');await fitModal(p);
 await p.click('#snapshot');
 await p.selectOption('#mode','board');await p.fill('#note','板书 = 3 → 1 Hz <b>');await p.click('#save');
 assert.match(await text('[data-line="3"]'),/课件外/);assert.equal(await p.locator('[data-line="3"] p b').count(),0);
 await p.click('[data-review="3"]');await p.click('#adjust summary');
 await p.fill('#pivot','99:99');await p.click('#split');assert.ok(await p.isVisible('#error'));
 await p.fill('#pivot','00:20.500');await p.click('#split');
 assert.equal(await p.locator('.segment').count(),7);
 await p.click('[data-review="4"]');await p.fill('#number','4');await p.click('#save');
 assert.equal(await p.locator('[data-page="4"] .visit').count(),2);
 await p.click('[data-review="4"]');await p.click('#adjust summary');await p.fill('#pivot','00:21');await p.click('#shift');
 assert.match(await text('[data-line="4"]'),/00:21/);
 await p.click('[data-review="3"]');await p.click('#adjust summary');await p.click('#join');
 assert.equal(await p.locator('.segment').count(),6);
 await p.click('#undo');assert.equal(await p.locator('.segment').count(),7);
 for(let i=0;i<3;i++)await p.click('#undo');
 assert.match(await text('[data-line="3"]'),/板书 =/);
 await p.fill('#search','板书');assert.equal(await p.locator('.segment').count(),1);
 await p.fill('#search','#4');assert.equal(await p.locator('.slide').count(),1);
 await p.fill('#search','');await p.click('[data-zoom="2"]');await p.click('#after');
 assert.match(await text('#dlgTitle'),/3/);await p.click('#close');
 await p.click('#attach');
 const sub='1\n00:00:00,010 --> 00:00:06,000\nPrivate Lecture A\n\n2\n00:00:25,000 --> 00:00:27,500\nSecret term';
 await p.setInputFiles('#newSub',{name:'lecture.srt',mimeType:'text/plain',buffer:Buffer.from(sub)});
 await p.click('#setSub');
 // File.text() resolves asynchronously. Wait for the same dialog closure
 // a person sees before interacting with the underlying search input.
 await p.waitForSelector('#modal',{state:'hidden'});
 await p.fill('#search','secret term');
 assert.equal(await p.inputValue('#search'),'secret term');
 assert.equal(await p.locator('.segment').count(),1);
 assert.equal(await p.locator('.slide').getAttribute('data-page'),'2');
 await p.click('#export');
 const md=await save(p,'#md');assert.doesNotMatch(md.toString(),/Secret|Private/);
 await p.check('#withText');
 const tsv=await save(p,'#tsv');
 assert.equal(tsv.toString().match(/Private Lecture A/g).length,1);
 assert.match(tsv.toString(),/Secret term/);
 const vtt=await save(p,'#vtt');
 assert.equal(T.parse(vtt.toString()).cues.length,6);
 const json=await save(p,'#json');
 assert.doesNotMatch(json.toString(),/Secret|Private|\.pdf|\.webm|samples per second|base64/);
 const pdf=await save(p,'#examplePDF'),video=await save(p,'#exampleVideo');
 await p.click('#close');
 const replay=await page();
 await replay.goto(base+'replay/');await replay.click('#load');
 await replay.setInputFiles('#sourceFile',{name:'chapters.vtt',mimeType:'text/vtt',buffer:vtt});
 await replay.waitForSelector('#dialog',{state:'hidden'});assert.equal(await replay.innerText('#title'),'chapters');
 await replay.fill('#query','板书');assert.equal(await replay.locator('.hit').count(),1);
 const changed=Buffer.concat([pdf,Buffer.from('\n')]);
 await sources(p,changed,video,json);await p.click('#go');
 await p.waitForSelector('#retry');assert.match(await text('#content'),/不符/);
 await p.click('#close');assert.ok(await p.isVisible('#demo'));
 await sources(p,pdf,video);
 const rect=await p.locator('#region').boundingBox();
 await p.mouse.move(rect.x+10,rect.y+15);await p.mouse.down();
 await p.mouse.move(rect.x+rect.width-15,rect.y+rect.height-10);await p.mouse.up();
 assert.ok(+await p.inputValue('#coord2')<100);
 await p.click('#whole');await p.selectOption('#interval','2000');
 await p.click('#go');await p.click('#cancel');assert.ok(await p.isVisible('#demo'));
 await sources(p,pdf,video);await p.selectOption('#interval','2000');
 await p.click('#go');await p.waitForSelector('#modal',{state:'hidden'});
 assert.equal(await p.locator('.segment').count(),6);assert.ok(!await p.isVisible('#demo'));
 await p.click('#reset');await p.click('#clear');assert.ok(!await p.isVisible('#workspace'));
 assert.equal(await p.locator('video').count(),0);assert.ok(await p.isDisabled('#export'));

 const q=await page(320);q.setDefaultTimeout(16000);
 await q.context().setOffline(true);await q.goto(offline('cue'));await q.waitForSelector('.visit');
 await q.click('#lang');await fits(q);
 assert.equal(await q.innerText('#title'),'Slide Finder');
 await q.click('#help');await fitModal(q);await q.keyboard.press('Escape');
 await q.click('#edit');await q.waitForSelector('#snapshot[data-ready=yes]');await q.click('#adjust summary');await fitModal(q);
 await q.click('#close');
 for(const id of ['#export','#attach','#reset','[data-zoom="1"]']){
   await q.click(id);await fitModal(q);await q.click('#close');
 }
 await sources(q,pdf,video,json);await q.click('#go');await q.waitForSelector('#modal',{state:'hidden'});
 assert.match(await q.innerText('[data-line="3"]'),/Outside deck/);
 assert.match(await q.innerText('[data-line="3"] p'),/板书/);
 assert.equal(await q.locator('[data-page="2"] .visit').count(),2);
 await q.click('[data-page="2"] .visit:last-child');await fits(q);
 assert.equal(await q.evaluate(()=>localStorage.length+sessionStorage.length),0);
 console.log('Slide Finder · real VP8 and PDF, unassigned scene, return, zoom, splits, restore rejection, captions, Replay, offline English at 320 px');
}).catch(e=>{console.error(e);process.exitCode=1;});
