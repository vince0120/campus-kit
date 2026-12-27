'use strict';
const run=require('./browser.cjs'),assert=require('node:assert/strict'),fs=require('node:fs/promises'),path=require('node:path');
const {parse}=require('../docs/scrub/inspect.js'),{tagged}=require('../docs/scrub/demo.js');
const qa=process.env.BURST_QA_DIR;
const ready=p=>p.waitForSelector('#desk[data-ready=yes]:not([inert]) #strip button');
const image=(name,buffer,mimeType='image/jpeg')=>({name,mimeType,buffer});
async function get(p,key,name){
 const [d]=await Promise.all([p.waitForEvent('download'),p.click(key)]);
 const blob=await fs.readFile(await d.path());
 if(qa&&name)await fs.writeFile(path.join(qa,name),blob);
 return blob;
}
async function modal(p){
 assert.deepEqual(await p.evaluate(()=>[...document.querySelectorAll('dialog[open],dialog .body,#content,.two,.actions,.entry,.voters,.toolbar,.workspace,.buttons')]
   .filter(e=>e.offsetWidth>0&&e.scrollWidth>e.clientWidth+1).map(e=>e.className||e.id)),[]);
}
function entries(zip){
 const out=[];
 for(let i=0;zip.readUInt32LE(i)===0x04034b50;){
   const size=zip.readUInt32LE(i+18),n=zip.readUInt16LE(i+26),name=zip.subarray(i+30,i+30+n).toString();
   i+=30+n+zip.readUInt16LE(i+28);
   out.push({name,bytes:zip.subarray(i,i+size)});i+=size;
 }
 return out;
}
run(async({base,page,offline,fits})=>{
 const p=await page();p.setDefaultTimeout(30000);
 await p.goto(base+'burst/');await ready(p);await fits(p);
 const text=s=>p.innerText(s);
 assert.equal(await p.locator('#groups section').count(),3);
 assert.equal(await p.locator('#strip .thumb').count(),4);
 await p.click('#match');assert.match(await text('#guide'),/已按 A/);
 assert.equal(await p.getAttribute('[data-action="z1"]','aria-pressed'),'true');
 const pixels=()=>p.evaluate(()=>['A','B'].map(id=>document.getElementById(id).toDataURL().slice(-3600)));
 const before=await pixels();
 const r=await p.locator('#A').boundingBox();
 await p.mouse.move(r.x+135,r.y+91);await p.mouse.down();await p.mouse.move(r.x+154,r.y+124,{steps:5});await p.mouse.up();
 await p.waitForFunction(()=>document.getElementById('A').dataset.ready==='yes');
 const changed=await pixels();assert.notEqual(before[0],changed[0]);assert.notEqual(before[1],changed[1]);
 await p.click('[data-action=link]');await p.focus('#B');await p.keyboard.press('Shift+ArrowLeft');
 await p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
 const unlinked=await pixels();
 assert.equal(changed[0],unlinked[0]);assert.notEqual(changed[1],unlinked[1]);
 await p.click('#actionB [data-action=pick]');await p.selectOption('#roleB','moment');
 await p.click('#next');await ready(p);await p.click('#actionB [data-action=pick]');
 await p.click('[data-move=up][data-at="1"]');
 assert.match(await text('.entry:first-child'),/#006/);await p.click('#undo');
 assert.match(await text('.entry:first-child'),/#002/);
 await p.click('#ballot');assert.ok(await p.isDisabled('#ballotFile'));
 await p.check('#confirm');const ballot=await get(p,'#ballotFile','review.html');
 assert.doesNotMatch(ballot.toString(),/Club-\d|https?:|data:image\/png/);
 await get(p,'#proof','proof.pdf');await ready(p);
 const q=await page(320);q.setDefaultTimeout(30000);await q.context().setOffline(true);
 await q.setContent(ballot.toString());await fits(q);
 assert.equal(await q.locator('article').count(),10);
 await q.locator('button[data-image]').first().tap();assert.ok(await q.isVisible('dialog[open]'));await q.tap('#close');
 await q.locator('input').nth(1).check();await q.locator('input').nth(4).check();
 const code=await q.inputValue('#out');assert.match(code,/^BP1:[a-f0-9]{16}:[a-f0-9]{16}:2,5$/);
 await p.click('#responses');await p.fill('#reply',code);await p.click('#accept');
 assert.match(await text('.voters'),/#002/);
 await p.fill('#reply',code);assert.ok(await p.isDisabled('#accept'));
 await q.locator('input').nth(0).check();
 await p.fill('#reply',await q.inputValue('#out'));assert.ok(await p.isDisabled('#accept'));
 await p.check('#replace');await p.click('#accept');
 assert.equal(await p.locator('.voters>div').count(),1);await p.click('#close');
 await p.selectOption('#filter','vote');assert.equal(await p.locator('#groups [data-photo]').count(),3);
 assert.equal(await p.locator('.entry').count(),2);
 const encoded=await p.evaluate(async()=>{
   const c=document.createElement('canvas');c.width=196;c.height=128;
   const g=c.getContext('2d');g.fillStyle='#146367';g.fillRect(0,0,95,111);g.fillStyle='#fba';g.fillRect(39,13,32,76);
   const picture=async mime=>Array.from(new Uint8Array(await (await new Promise(r=>c.toBlob(r,mime))).arrayBuffer()));
   const jpeg=await picture('image/jpeg'),png=await picture('image/png');
   g.fillStyle='#f71';g.fillRect(10,10,120,115);
   return [jpeg,png,await picture('image/webp')];
 });
 const [jpg,png,webp]=encoded.map(a=>Buffer.from(a));
 const taggedFile=Buffer.from(tagged(jpg,6,false));
 const files=[image('=PRIVATE.jpg',taggedFile),image('PRIVATE.png',png,'image/png'),image('Copy.jpg',taggedFile),image('Last.webp',webp,'image/webp')];
 async function load(files,backup){
   await p.click('#open');await p.setInputFiles('#originals',files);
   if(backup)await p.setInputFiles('#restore',{name:'state.json',buffer:backup,mimeType:'application/json'});
   await p.click('#apply');await p.waitForSelector('#modal',{state:'hidden'});
   await p.waitForSelector('#progress',{state:'hidden'});await ready(p);
 }
 await load(files);assert.match(await text('#metaA'),/128 × 196/);
 assert.match(await text('#seriesNav'),/相同文件/);
 assert.doesNotMatch(await text('#groups'),/PRIVATE/);await p.click('#names');assert.match(await text('#groups'),/PRIVATE/);
 await p.click('#actionA [data-action=pick]');await p.click('#actionB [data-action=pick]');
 assert.match(await text('#shortlist'),/完全相同/);
 await p.click('#actionB [data-action=aside]');await p.click('#groups [data-photo="1"]');await ready(p);
 await p.click('#actionB [data-action=pick]');await p.click('#save');
 const csv=(await get(p,'#csv')).toString();assert.doesNotMatch(csv,/PRIVATE/);assert.match(csv,/01-CK001\.jpg/);
 await p.check('#include');assert.match((await get(p,'#csv')).toString(),/"'=PRIVATE\.jpg"/);
 const json=await get(p,'#backupNow');
 assert.doesNotMatch(json.toString(),/PRIVATE|Exif|data:image/);
 const zip=await get(p,'#zip','picks.zip');await ready(p);
 const entriesList=entries(zip);
 assert.deepEqual(entriesList.map(e=>e.name),['01-CK001.jpg','02-CK002.jpg']);
 for(const {bytes} of entriesList){
   assert.deepEqual(parse(bytes).fields,[]);assert.doesNotMatch(bytes.toString('latin1'),/Exif|DEMO-COMMENT|PRIVATE/);
 }
 assert.equal(parse(entriesList[0].bytes).width,128);assert.equal(parse(entriesList[0].bytes).height,196);
 await load(files.slice().reverse(),json);assert.equal(await p.locator('.entry').count(),2);
 assert.match(await text('#metaA'),/128 × 196/);
 await load(files.slice(1),json);assert.match(await text('#notice'),/备份不同/);assert.equal(await p.locator('.entry').count(),2);
 await load([image('bad.jpg',Buffer.from('bad'))]);assert.match(await text('#notice'),/无法读取/);
 await p.click('#ballot');await p.check('#confirm');const sheet=await get(p,'#ballotFile');
 assert.doesNotMatch(sheet.toString(),/alt="#003"/);
 assert.match(sheet.toString(),/alt="#004"/);
 await p.selectOption('#scope','picked');assert.ok(await p.isDisabled('#ballotFile'));await p.check('#confirm');
 const small=await get(p,'#ballotFile');
 assert.equal((small.toString().match(/data:image\/jpeg;base64/g)||[]).length,2);
 assert.doesNotMatch(small.toString(),/alt="#004"/);
 assert.doesNotMatch(sheet.toString(),/PRIVATE|DEMO-COMMENT/);await p.click('#close');
 await load([files[3]]);assert.ok(await p.isHidden('#B'));assert.ok(await p.isDisabled('#match'));
 const m=await page(320);m.setDefaultTimeout(30000);
 await m.context().setOffline(true);await m.goto(offline('burst')+'?lang=en');await ready(m);await fits(m);
 assert.match(await m.innerText('#title'),/burst/);
 await m.tap('#A');await m.tap('#actionA [data-action=pick]');await modal(m);
 for(const id of ['open','save','ballot','responses','help']){await m.tap('#'+id);await modal(m);await m.tap('#close');}
 await m.tap('#lang');assert.match(await m.innerText('#title'),/连拍/);await fits(m);
 console.log('Burst Desk · synchronized zoom, independent panning, vote round trip, ZIP, EXIF, restore and mobile offline passed');
}).catch(err=>{console.error(err);process.exitCode=1;});
