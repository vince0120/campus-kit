'use strict';
const assert=require('node:assert/strict'),run=require('./browser.cjs'),fs=require('node:fs/promises');
const D=require('../docs/dorm/engine'),demo=require('../docs/dorm/demo');
async function download(p,sel,filename){
 const [file]=await Promise.all([p.waitForEvent('download'),p.click(sel)]);
 assert.equal(file.suggestedFilename(),filename);
 return fs.readFile(await file.path());
}
async function read(p){
 await p.click('#output');
 return JSON.parse(await download(p,'#json','CampusKit-room.json'));
}
async function open(p,book){
 await p.setInputFiles('#file',{name:'private.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(book))});
}
async function dialog(p){assert.ok(await p.locator('#modal').evaluate(n=>n.scrollWidth<=n.clientWidth+1));}
const width=p=>p.locator('.meter b').last().innerText();
async function touch(p,from,to){
 const client=await p.context().newCDPSession(p);
 const fire=(type,touchPoints)=>client.send('Input.dispatchTouchEvent',{type,touchPoints});
 await p.locator('#floor').scrollIntoViewIfNeeded();
 const [a,b]=await p.locator('#floor svg').evaluate((el,pts)=>pts.map(([x,y])=>{
   const q=new DOMPoint(x,y).matrixTransform(el.getScreenCTM());
   return {x:q.x,y:q.y};
 }),[from,to]);
 await fire('touchStart',[a]);
 for(let i=1;i<=5;i++)await fire('touchMove',[{x:a.x+(b.x-a.x)*i/5,y:a.y+(b.y-a.y)*i/5}]);
 await fire('touchEnd',[]);await client.detach();
}
run(async({base,page,offline,fits})=>{
 const p=await page();
 await p.goto(base+'dorm/');
 assert.match(await width(p),/^46/);
 await p.click('#rotate');assert.match(await p.innerText('#verdict'),/410 cm/);
 assert(await p.isDisabled('#output'));await p.click('#cancel');
 assert.deepEqual((await read(p)).room,demo());
 await p.click('#move0');assert.match(await width(p),/^54/);
 await p.click('#play');await p.waitForFunction(()=>Number(document.getElementById('progress').value)>0);
 await p.click('#play');
 await p.locator('#progress').evaluate(el=>{el.value='222';el.dispatchEvent(new Event('input'));});
 assert.equal(await p.locator('#floor [data-item="-1"]').last().getAttribute('transform'),'translate(201 223)');
 await p.click('#apply');const moved=await read(p);
 assert.deepEqual(moved.room,D.shift(demo(),8,-8,0));
 await p.click('#compare');await dialog(p);assert.equal(await p.locator('.floorCard').count(),2);
 await p.click('#done');
 await p.click('#breakdown');assert.equal(await p.locator('tbody tr').count(),5);await p.click('#done');
 await p.click('#output');const csv=String(await download(p,'#csv','CampusKit-route.csv'));
 assert.match(csv,/5,152,67,427,54,32,2/);
 await p.click('#undo');assert.match(await width(p),/^46/);await p.click('#redo');assert.match(await width(p),/^54/);
 await p.locator('#floor').focus();await p.keyboard.press('ArrowRight');assert.match(await width(p),/^53/);
 await p.keyboard.press('Control+z');assert.match(await width(p),/^54/);
 await p.click('#select0');assert(await p.isDisabled('#remove'));assert(await p.isDisabled('#x'));
 await p.uncheck('#locked');await p.fill('#x','50');await p.click('#saveItem');assert(await p.isVisible('#warning'));await p.click('#done');
 await p.click('#room');await p.fill('#offset','301');await p.click('#saveRoom');assert(await p.isVisible('#warning'));await p.click('#done');
 await p.click('#fresh');await p.selectOption('#side','W');await p.selectOption('#hinge','end');await p.click('#saveRoom');
 assert.equal((await read(p)).room.items.length,0);
 await p.click('#add');await p.selectOption('#kind','desk');await p.fill('#name','<img onerror=abc> & "a"');await p.click('#turn');
 await p.click('#saveItem');const added=await read(p);assert.equal(added.room.items[0].d,100);
 assert.equal(added.room.items[0].name,'<img onerror=abc> & "a"');
 assert.equal(await p.locator('#items img').count(),0);
 await p.click('#output');const svg=String(await download(p,'#svg','CampusKit-room.svg'));
 assert.match(svg,/&lt;img/);assert.doesNotMatch(svg,/<img|NaN|Infinity/);
 const parsed=await p.evaluate(text=>{
   const d=new DOMParser().parseFromString(text,'image/svg+xml');
   return [d.querySelectorAll('parsererror').length,d.querySelectorAll('[data-item="0"]').length];
 },svg);
 assert.deepEqual(parsed,[0,1]);
 await p.click('#select0');await p.click('#remove');await p.click('#undo');
 assert.deepEqual(await read(p),added);
 await open(p,{...moved,room:{...moved.room,bag:{...moved.room.bag,w:-1}}});
 await p.waitForSelector('#warning');await p.click('#done');assert.deepEqual(await read(p),added);
 await open(p,moved);await p.click('#confirmLoad');assert.deepEqual(await read(p),moved);
 await p.click('#bag');await p.fill('#pad','3');await p.click('#saveBag');assert.match(await width(p),/^52/);
 await p.click('#target');await p.locator('#floor svg').click({position:{x:346,y:215}});
 assert(await p.isEnabled('#output'));
 await p.click('#language');assert.equal(await p.textContent('h1'),'Dorm Layout');await fits(p);await p.close();
 for(const [w,en] of [[320,true],[390,false]]){
   const q=await page(w);
   await q.addInitScript(()=>Object.defineProperty(navigator,'clipboard',{value:{writeText:async s=>{window.shared=s;}}}));
   await q.goto(offline('dorm')+'?challenge=1'+(en?'&lang=en':'')+'&secret=private');
   await q.context().setOffline(true);
   await fits(q);assert(await q.isDisabled('#output'));
   await q.click('#guess6');assert(await q.isVisible('#guess8'));
   await q.click('#guess10');assert(await q.isVisible('#guess8'));await q.click('#guess8');
   assert.match(await q.innerText('#verdict'),/427 cm/);assert(await q.isEnabled('#play'));
   await q.click('#share');assert.equal(await q.evaluate(()=>window.shared),'https://vince0120.github.io/campus-kit/dorm/?challenge=1'+(en?'&lang=en':''));
   await q.click('#leave');await q.evaluate(()=>scrollTo(0,140));
   await touch(q,[140,180],[140,80]);
   assert.match(await q.innerText('#selected'),/100, 55/);await q.click('#undo');
   await touch(q,[140,180],[131,180]);assert.match(await q.innerText('#selected'),/91, 155/);
   await q.click('#undo');await touch(q,[140,180],[70,180]);
   assert.deepEqual((await read(q)).room,demo(),'reject an overlap without committing');
   await q.click('#move0');await q.click('#apply');await q.evaluate(()=>scrollTo(0,150));
   await touch(q,[176,419],[144,102]);
   const plan=await read(q);
   assert.deepEqual(plan.room.bag,{...demo().bag,x:144,y:102});
   await q.click('#puzzle');await q.click('#guess8');await q.click('#leave');
   assert.deepEqual(await read(q),plan,'challenge keeps personal plan intact');
   await q.click('#zones');await q.click('#names');await q.click('#output');
   const png=await download(q,'#png','CampusKit-room.png');
   assert.equal(png.readUInt32BE(20),2000);
   await q.click('#undo');await q.click('#output');await dialog(q);
   await q.click('#done');await q.click('#add');await dialog(q);await q.click('#done');
   await q.click('#room');await dialog(q);await q.click('#done');await fits(q);await q.close();
 }
 console.log('Dorm Layout · two orientation choices, locks, exact drag, exports, restore and private challenge passed');
}).catch(e=>{console.error(e);process.exitCode=1;});
