'use strict';
const fs=require('node:fs'),path=require('node:path'),url=require('node:url'),a=require('node:assert/strict'),crypto=require('node:crypto');
const {chromium}=require('playwright');
// Optional end-to-end replay. The first argument is a directory populated by
// eval-notice.py. Supply extracted v0.68.0 and v0.69.0 file directories to
// exercise attachment comparison as well. Run scripts/offline.cjs first.
const cases=require('./notice-cases.json');
const kit=path.resolve(__dirname,'..');
const [fixtures,earlier,later]=process.argv.slice(2);
const release=n=>n===68?earlier:later;
if(!fixtures)throw Error('Pass the directory of 30 checked Markdown fixtures.');
const hashes=x=>crypto.createHash('sha256').update(fs.readFileSync(x)).digest('hex');
(async()=>{
 const b=await chromium.launch({channel:process.env.CHANNEL||undefined});
 try{
   const p=await b.newPage({offline:true,viewport:{width:390,height:844},hasTouch:true,locale:'en-US'}),errors=[];
   p.on('pageerror',err=>errors.push(err.message));p.on('request',r=>{if(/^https?:/i.test(r.url()))errors.push(r.url());});
   await p.goto(url.pathToFileURL(kit+'/dist/CampusKit-notice.html').href+'?lang=en');
   p.setDefaultTimeout(8500);
   const click=async id=>p.click('#'+id);
   const open=async(i,which,item)=>{
     const f=path.resolve(fixtures,item[i]+'-'+path.basename(item.path));
     a.equal(hashes(f),item.hash[i]);await p.setInputFiles('#file'+which,f);
     const text=fs.readFileSync(f,'utf8').replace(/\r\n/g,'\n');
     await p.waitForFunction(([key,value])=>document.getElementById(key).value===value,[which,text]);
   };
   let flags=0;
   for(const record of cases){
     await click('open');await open('base','old',record);await open('head','now',record);await click('compare');
     await p.waitForSelector('#modal',{state:'hidden'});await p.waitForSelector('.change.edit');
     const stats=await p.evaluate(()=>({wide:document.body.scrollWidth>innerWidth+1,all:document.querySelector('#counts').textContent,clipped:Array.from(document.querySelectorAll('.phrase')).filter(e=>e.scrollWidth>e.clientWidth+2).length}));
     a.equal(stats.clipped,0);a.equal(stats.wide,false);
     a.equal(Number(stats.all.match(/Edited (\d+)/)[1]),record.links.length);flags+=record.links.length;
   }
   console.log('All 15 revisions,',flags,'edits via file input on offline 390px');
   if(!earlier&&!later){a.deepEqual(errors,[]);return;}
   a.ok(earlier&&later,'Pass both release directories');
   await click('attachments');
   let counts={same:0,size:0,different:0};
   for(const name of fs.readdirSync(release(68)).filter(f=>/^CampusKit-[a-z0-9]+\.html$/.test(f))){
     const old=path.join(release(68),name),now=path.join(release(69),name);
     const expect=fs.statSync(old).size!==fs.statSync(now).size?'size':hashes(old)===hashes(now)?'same':'different';
     await p.setInputFiles('#bag0',old);await p.setInputFiles('#bag1',now);await click('checkFiles');await p.waitForSelector('#result b');
     const msg=await p.innerText('#result b');
     const got=msg.includes('match')?'same':msg.includes('sizes')?'size':'different';
     a.equal(got,expect);counts[got]++;
   }
   a.deepEqual(counts,{same:67,size:1,different:0});
   const first=fs.readFileSync(path.join(release(69),'CampusKit-mend.html'));
   for(const n of [0,524287,524288,first.length-1]){
     const second=Buffer.from(first);second[n]^=1;
     const f=buffer=>({name:'Course notes.html',mimeType:'text/html',buffer});
     await p.setInputFiles('#bag0',f(first));await p.setInputFiles('#bag1',f(second));await click('checkFiles');await p.waitForSelector('#result b');
     const q=await p.innerText('#result');
     a.ok(q.includes('byte '+(n+1).toLocaleString('en-US')),q);
   }
   console.log(counts,'4 single-byte mutations',first.length,'bytes');a.deepEqual(errors,[]);
 }finally{await b.close();}
})().catch(e=>{console.error(e.message.slice(0,360));process.exitCode=1;});
