const run=require('./browser.cjs'),assert=require('node:assert/strict'),fs=require('node:fs');
function silence(){
 const len=8000*5,b=Buffer.alloc(44+len*2);
 b.write('RIFF');b.writeUInt32LE(b.length-8,4);b.write('WAVEfmt ',8);b.writeUInt32LE(16,16);
 b.writeUInt16LE(1,20);b.writeUInt16LE(1,22);b.writeUInt32LE(8000,24);
 b.writeUInt32LE(16000,28);b.writeUInt16LE(2,32);b.writeUInt16LE(16,34);
 b.write('data',36);b.writeUInt32LE(len*2,40);return b;
}
async function get(p,id){
 const [d]=await Promise.all([p.waitForEvent('download'),p.click(id)]);
 return fs.readFileSync(await d.path());
}
run(async({base,page,offline,fits})=>{
 const p=await page(1280);
 await p.goto(base+'replay/');
 await fits(p);
 await p.click('#load');
 const raw='1\n00:00:00,400 --> 00:00:00,850\n队列遵循先\n\n2\n00:00:00,900 --> 00:00:01,400\n进先出原则。\n\n3\n00:00:02,000 --> 00:00:03,000\n<img src=x onerror=alert(1)>';
 await p.setInputFiles('#sourceFile',{name:'计科.srt',mimeType:'text/plain',buffer:Buffer.from(raw)});
 await p.waitForSelector('#dialog',{state:'hidden'});
 assert.equal(await p.innerText('#title'),'计科');
 assert.equal(await p.locator('.hit img').count(),0);
 await p.fill('#query','先进先出');
 assert.equal(await p.locator('.hit').count(),1);
 await p.click('.hit');await p.click('#cloze');
 assert.match(await p.inputValue('#front'),/［　？　］/);
 await p.click('#add');
 await p.setInputFiles('#mediaFile',{name:'private.wav',mimeType:'audio/wav',buffer:silence()});
 await p.waitForFunction(()=>document.querySelector('video').duration===5);
 await p.selectOption('#lead','0');await p.selectOption('#speed','2');
 await p.fill('#shift','0.2');await p.locator('#shift').blur();
 await p.click('#listen');
 await p.waitForFunction(()=>document.querySelector('video').currentTime>0.6);
 await p.waitForFunction(()=>document.querySelector('video').paused);
 const n=await p.locator('video').evaluate(x=>x.currentTime);
 assert.ok(n>1.8&&n<2.7,'stops at source end plus offset and tail '+n);
 await p.check('#loop');await p.click('#listen');
 await p.waitForFunction(()=>document.querySelector('video').currentTime>1.4);
 await p.waitForFunction(()=>document.querySelector('video').currentTime<1.2);
 await p.click('#stopClip');await p.uncheck('#loop');
 await p.click('#practice');assert.equal(await p.isVisible('#reviewSource'),false);
 await p.click('#reveal');await p.click('#wrong');await p.click('#again');
 await p.click('#reveal');await p.click('#right');await p.click('#done');
 await p.click('#save');
 const project=await get(p,'#project'),notes=await get(p,'#notes'),tsv=await get(p,'#anki');
 assert.match(notes.toString(),/00:00.400–00:01.400/);assert.ok(tsv.toString().includes('\t先进先出'));
 assert.ok(!project.toString().includes('private.wav'));
 const q=await page(320);await q.goto(offline('replay'));await fits(q);
 await q.click('#load');
 await q.setInputFiles('#sourceFile',{name:'lesson.json',mimeType:'application/json',buffer:project});
 await q.waitForSelector('#dialog',{state:'hidden'});
 await fits(q);
 assert.equal(await q.innerText('#known'),'掌握 1 张');
 assert.equal(await q.inputValue('#shift'),'0.2');
 assert.equal(await q.isVisible('#player'),false);
 await q.click('[data-edit="0"]');assert.equal(await q.innerText('#excerpt'),'队列遵循先进先出原则。');
 console.log('Replay: SRT, search, cloze, local WAV, rate, offset, loop, quiz, JSON restore, TSV, Markdown, 320px offline passed');
}).catch(e=>{console.error(e);process.exitCode=1;});
