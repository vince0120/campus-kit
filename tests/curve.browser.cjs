'use strict';
const run=require('./browser.cjs'),assert=require('node:assert/strict'),fs=require('node:fs/promises');
const file=(name,data)=>({name,buffer:Buffer.from(data),mimeType:'application/octet-stream'});
const wait=p=>p.waitForSelector('#busy',{state:'hidden'});
async function save(p,button,name){
 const [download]=await Promise.all([p.waitForEvent('download'),p.click(button)]);
 assert.equal(download.suggestedFilename(),name);
 return fs.readFile(await download.path());
}
function unpack(b){
 let i=0;const entries={};
 while(b.readUInt32LE(i)===0x04034b50){
   const count=b.readUInt32LE(i+18),n=b.readUInt16LE(i+26),extra=b.readUInt16LE(i+28),pos=i+30+n+extra;
   entries[b.subarray(i+30,i+30+n).toString()]=b.subarray(pos,pos+count).toString();
   i=pos+count;
 }
 return entries;
}
const modalFit=async p=>assert.ok(await p.locator('#modal').evaluate(n=>n.scrollWidth<=n.clientWidth+1),'modal width');
async function load(p,items){
 await p.click('#open');if(await p.locator('#addMode').count())await p.selectOption('#addMode','replace');
 await p.setInputFiles('#file',items);await wait(p);
}
async function recipe(p,book){
 await p.setInputFiles('#recipe',file('joins.json',book));await wait(p);
}
run(async({base,page,offline,fits})=>{
 const p=await page();
 await p.goto(base+'curve/');
 assert.match(await p.innerText('#best'),/95.28%/);
 await p.click('#raw');assert.match(await p.innerText('#step'),/340/);
 await p.click('#evidence');assert.match(await p.innerText('#panel'),/由第 2 段替换/);
 await p.click('#done');await p.click('#best');
 assert.equal(await p.locator('#probeRows span').count(),3);
 await p.locator('#plot').focus();await p.keyboard.press('ArrowRight');
 assert.match(await p.innerText('#step'),/200/);
 await p.click('#range');await p.fill('#from','250');await p.fill('#to','150');await p.click('#crop');
 assert(await p.isVisible('#warning'));await p.fill('#from','120');await p.click('#crop');
 await p.click('#whole');await p.click('#ghost');assert.equal(await p.getAttribute('#ghost','aria-pressed'),'false');
 await p.click('#practice');assert(await p.isDisabled('#output'));
 await p.click('#practice');await p.click('#output');
 const pack=unpack(await save(p,'#zip','CampusKit-curves.zip'));
 assert.deepEqual(Object.keys(pack).sort(),['README.txt','audit.csv','curve.svg','joins.json','retained.csv']);
 assert.equal(pack['audit.csv'].trim().split('\r\n').length,154);assert.equal(pack['retained.csv'].trim().split('\r\n').length,76);
 assert.match(pack['curve.svg'],/val\/accuracy/);assert.doesNotMatch(pack['curve.svg'],/NaN|Infinity/);
 await p.click('#practice');await recipe(p,pack['joins.json']);assert(await p.isEnabled('#output'));
 await p.click('#language');assert.match(await p.innerText('#best'),/Kept high/);
 const first=file('private <notes>.csv','step,m,z\n0,2,8\n5,1,9\n10,3,10\n20,0,11');
 const last=file('do-not-print-name.json','{"log_history":[{"step":0,"m":2},{"step":5,"m":1}]}');
 await load(p,[first,last]);await p.click('#pending');await p.selectOption('#join','after');
 await p.fill('#cut','5');await p.fill('#shift','5');await p.click('#apply');
 assert.match(await p.innerText('#summary'),/5 kept out of 10/);
 await p.click('#output');const book=await save(p,'#book','joins.json');
 assert.doesNotMatch(book.toString(),/private|do-not-print-name/);
 await load(p,[last,first]);await recipe(p,book);assert.match(await p.innerText('#warning'),/order changed/);await p.click('#done');
 await load(p,[first,last]);await recipe(p,book);assert.match(await p.innerText('#summary'),/5 kept/);
 await p.click('#part0');await p.click('#manual summary');await p.fill('#splitAt','4');await p.click('#split');
 assert.equal(await p.locator('.segment').count(),3);await p.click('#undo');assert.equal(await p.locator('.segment').count(),2);
 await p.click('#part0');await p.click('#down');assert.match(await p.innerText('#part0'),/do-not-print-name/);await p.click('#undo');
 await p.click('#open');await p.fill('#paste','step,other\n1,3\n3,2');await p.click('#readPaste');await wait(p);
 await p.click('#pending');await p.selectOption('#join','mix');await p.click('#apply');
 assert.match(await p.innerText('#summary'),/7 kept out of 12/);
 await load(p,[file('bad.csv','step,x\n0,false')]);
 assert.match(await p.innerText('#warning'),/Record 2/);await p.click('#done');assert.match(await p.innerText('#summary'),/7 kept/);
 await fits(p);await p.close();
 for(const [w,lang] of [[390,''],[320,'?lang=en']]){
   const q=await page(w);await q.goto(offline('curve')+lang);await q.context().setOffline(true);
   await fits(q);await q.click('#help');await modalFit(q);await q.click('#done');
   await q.click('#practice');await q.click('#pending');await q.selectOption('#join','from');await modalFit(q);
   await q.click('#apply');await q.click('#pending');await q.fill('#shift','180');
   await q.selectOption('#join','after');await q.fill('#cut','180');await q.click('#apply');assert(await q.isEnabled('#output'));
   await q.click('#output');await modalFit(q);const data=await save(q,'#csv','retained.csv');
   assert.equal(data.toString().trim().split('\r\n').length,76);
   await load(q,[file('local','1000 1 0\n2000 2 0\n3000 4 5\n4000 3 5')]);
   assert(await q.isDisabled('#output'));await q.click('#resolve');await modalFit(q);
   await q.check('input[value="A-2"]');await q.click('#pick');await q.selectOption('#policy','first');await q.click('#applyPolicy');
   await q.click('#output');const csv=String(await save(q,'#csv','retained.csv'));
   assert.match(csv,/0,"value",2,2/);assert.match(csv,/5,"value",4,3/);
   await load(q,[file('a.csv','step,"><img src=x>",z\n1,NaN,3\n5,0,1')]);
   assert(await q.isDisabled('#output'));await modalFit(q);await q.click('#accept');
   assert.equal(await q.locator('img').count(),0);await q.click('#output');
   const svg=String(await save(q,'#svg','curve.svg'));assert.doesNotMatch(svg,/<img/);assert.match(svg,/&lt;img/);
   await fits(q);await q.close();
 }
}).catch(e=>{console.error(e);process.exitCode=1;});
