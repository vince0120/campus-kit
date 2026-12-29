'use strict';
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),a=require('node:assert/strict');
const {pathToFileURL}=require('node:url'),{crc32}=require('node:zlib'),run=require('./browser.cjs');
const P=require('../docs/kit/pack'),book=require('../docs/kit/catalog.json');
const release=path.resolve('dist/CampusKit-offline.zip');
const lab=['motion','swing','plot','calibrate','uncertainty','pair','cite','bind'];
const hash=list=>'#kit='+list.join(',');
const read=file=>fs.readFileSync(file,'utf8');
function unpack(bytes,dir){
 let at=0;
 const files=new Map();
 while(bytes.readUInt32LE(at)===0x04034b50){
   const n=bytes.readUInt16LE(at+26),size=bytes.readUInt32LE(at+18),crc=bytes.readUInt32LE(at+14);
   const name=bytes.toString('utf8',at+30,at+30+n);
   a.match(name,/^[a-zA-Z0-9-]+\.(html|txt)$/);a.ok(!files.has(name));
   at+=30+n;
   const data=bytes.subarray(at,at+size);at+=size;
   a.equal(crc32(data),crc);
   files.set(name,data.toString());
   if(dir)fs.writeFileSync(path.join(dir,name),data);
 }
 a.equal(bytes.readUInt32LE(at),0x02014b50);
 a.equal(bytes.readUInt32LE(bytes.length-22),0x06054b50);
 a.equal(files.size,bytes.readUInt16LE(bytes.length-12));
 return files;
}
async function download(p){
 await p.waitForSelector('#zipSave',{timeout:15000});
 const [d]=await Promise.all([p.waitForEvent('download'),p.click('#zipSave')]);
 a.match(d.suggestedFilename(),/^CampusKit-[1-8]-tools?\.zip$/);
 return fs.readFileSync(await d.path());
}
async function check(p,fits){
 await fits(p);
 a.deepEqual(await p.evaluate(()=>[...document.querySelectorAll('dialog[open],#zipBody,#zipList,.zipFoot,#setBanner,#actionsSet')]
  .filter(el=>el.clientWidth&&el.scrollWidth>el.clientWidth+1).map(el=>el.id)),[]);
}
run(async({base,page,fits})=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'campus-kit-'));
 try{
   const p=await page(390),requests=[];
   await p.goto(base+'?private=personal'+hash(lab));await check(p,fits);
   a.ok(await p.isHidden('#downloadAll'));
   await p.fill('#find','personal text');await p.click('#zipSet');await p.waitForSelector('#zipStart');
   a.equal(await p.locator('#zipList li').count(),8);
   a.ok(await p.isHidden('#zipSave'));await check(p,fits);
   p.on('request',req=>{if(req.url().startsWith(base))requests.push([req.url().slice(base.length),req.headers().referer]);});
   await p.click('#zipStart');const content=await download(p);
   a.deepEqual(requests.map(r=>r[0]).sort(),P.plan(book,lab).files.map(f=>f.name).sort());
   a.ok(requests.every(r=>!r[1]));
   const files=unpack(content,dir);
   a.deepEqual([...files.keys()],['index.html','START-HERE.txt','LICENSE.txt',...lab.map(P.fileName)]);
   a.equal(files.get('LICENSE.txt'),read('LICENSE').replace(/\r\n/g,'\n'));
   for(const id of lab){
     const name=P.fileName(id),html=files.get(name);
     a.ok(html===P.subset(P.asPart(read('dist/'+name)),lab));
   }
   a.doesNotMatch(files.get('index.html')+files.get('START-HERE.txt'),/private|personal|file:\/\/\//);
   await p.click('#zipClose');a.equal(await p.inputValue('#find'),'personal text');
   await p.click('[data-group=""]');a.ok(await p.isVisible('#downloadAll'));
   const id=pathToFileURL(path.join(dir,'index.html')).href;
   await p.context().setOffline(true);await p.goto(id);await check(p,fits);
   a.equal(await p.locator('ol a:visible').count(),8);
   await p.locator('ol a:visible').nth(1).click();await p.click('#half');
   a.equal(await p.textContent('#clock'),'0.90 s');await p.click('#examples');
   a.equal(await p.getAttribute('#motion','href'),'CampusKit-motion.html');
   await p.click('#done');await p.click('.brand');a.ok(p.url().startsWith(id));
   await p.click('header a:visible');await check(p,fits);
   a.equal(await p.getAttribute('html','lang'),'en');
   await p.locator('ol a:visible').first().click();a.match(p.url(),/CampusKit-motion.html\?directory=en$/);
   a.equal(await p.getAttribute('#swingLink','href'),'CampusKit-swing.html');
   await p.click('.brand');a.equal(await p.getAttribute('html','lang'),'en');
   await p.close();

   const q=await page(320);await q.context().setOffline(true);
   const full=path.join(dir,'full.html');
   fs.writeFileSync(full,require('./pack.cjs')().get('index.html'));
   await q.goto(pathToFileURL(full).href+hash(lab));await q.click('#zipSet');await check(q,fits);
   await q.setInputFiles('#zipSource',{name:'private.zip',mimeType:'application/zip',buffer:Buffer.alloc(40)});
   await q.waitForSelector('#zipStep.error');a.ok(await q.isHidden('#zipSave'));
   await q.setInputFiles('#zipSource',release);const split=await download(q);
   a.ok(split.equals(content),'browser and disconnected ZIP builds must match');
   await q.click('#zipClose');await q.click('#editSet');await q.click('#clearSet');
   a.ok(await q.isDisabled('#saveSet'));
   await q.click('#inventory [data-slug="swing"]');await q.click('#saveSet');await check(q,fits);
   await q.setInputFiles('#zipSource',release);const only=unpack(await download(q));
   a.equal(only.size,4);
   const single=path.join(dir,'single.html');fs.writeFileSync(single,only.get('CampusKit-swing.html'));
   await q.goto(pathToFileURL(single).href);await q.click('#examples');
   a.equal(await q.getAttribute('#motion','href'),'https://vince0120.github.io/campus-kit/motion/');
   await q.close();

   const r=await page(320);
   await r.goto(base+'?lang=en');await r.click('#buildSet');await r.click('#inventory [data-slug="swing"]');
   await r.click('#saveSet');await r.waitForSelector('#zipStart');
   a.equal(await r.innerText('#zipTitle'),'Offline kit');await check(r,fits);
   let injected=false;
   await r.route('**/swing/app.js',async route=>{
     if(injected)return route.continue();
     injected=true;
     const text=read('docs/swing/app.js');
     await route.fulfill({status:200,body:'!'+text.slice(1)});
   });
   await r.click('#zipStart');await r.waitForSelector('#zipStep.error');
   a.match(await r.innerText('#zipStep'),/match/);a.ok(await r.isHidden('#zipSave'));
   await r.click('#zipStart');
   const recovered=unpack(await download(r));
   a.ok(recovered.get('CampusKit-swing.html')===only.get('CampusKit-swing.html'));
   await r.click('#zipClose');a.ok(await r.isVisible('#custom'));await r.click('#closeSet');
   await r.setViewportSize({width:660,height:320});await r.goto(base+'?lang=en'+hash(['flow','apply','folio']));
   await r.click('#zipSet');await r.waitForSelector('#zipStart');await check(r,fits);
   let free;
   const hold=new Promise(resolve=>{free=resolve;});
   await r.route('**/folio/vendor/pdfjs.js',async route=>{await hold;await route.continue().catch(()=>{});},{times:1});
   const pending=r.waitForRequest('**/folio/vendor/pdfjs.js');
   await r.click('#zipStart');await pending;await r.click('#zipStop');free();
   await r.waitForFunction(()=>document.querySelector('#zipStep').textContent.includes('Canceled'));
   a.ok(await r.isHidden('#zipSave'));
   await r.click('#zipStart');const more=unpack(await download(r));
   a.ok(more.has('PDFJS-NOTICES.txt')&&more.has('POSTAL-MIME-NOTICES.txt'));
   a.equal(more.size,8);
   a.ok(more.get('CampusKit-flow.html')===P.subset(P.asPart(read('dist/CampusKit-flow.html')),['flow','apply','folio']));
   await r.goto(base+'?lang=en'+hash(['swing']));
   await r.waitForSelector('#kitZip',{state:'hidden'});
   await r.click('#zipSet');await r.waitForSelector('#zipStart');
   a.equal(await r.locator('#zipList li').count(),1);
   await r.goBack();await r.waitForSelector('#kitZip',{state:'hidden'});
   a.equal(await r.locator('.tile:visible').count(),3);
   await r.close();
   console.log('Selective ZIP · mobile, interrupted transfers, verified retries, exact local rebuild and offline navigation passed');
 }finally{fs.rmSync(dir,{recursive:true,force:true});}
}).catch(e=>{console.error(e.stack.slice(0,850));process.exitCode=1;});
