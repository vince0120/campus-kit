'use strict';
const {chromium}=require('playwright'),path=require('node:path'),a=require('node:assert/strict'),fs=require('node:fs'),crypto=require('node:crypto');
const {pathToFileURL}=require('node:url');
const sha=x=>crypto.createHash('sha256').update(x).digest('hex');
(async()=>{
 if(process.argv.length!==4)throw Error('Pass the v0.69.0 folder followed by v0.68.0, each with all assets.');
 const root=ver=>path.resolve(process.argv[ver===69?2:3]);
 for(const ver of [69,68]){
   const entries=fs.readdirSync(root(ver),{withFileTypes:true});
   a.equal(entries.length,ver+2);
   for(const item of entries){
     a.ok(item.isFile()&&/^(?:CampusKit-(?:[a-z0-9-]+\.html|offline\.zip)|SHA256SUMS\.txt)$/.test(item.name));
   }
 }
 const b=await chromium.launch({channel:process.env.CHANNEL||undefined});
 try{
   const p=await b.newPage({offline:true,hasTouch:true,viewport:{width:390,height:840}});
   const failed=[];p.on('pageerror',e=>failed.push(e.message));p.on('request',r=>{if(/^https?:/.test(r.url()))failed.push('network');});
   p.setDefaultTimeout(90000);
   await p.goto(pathToFileURL(path.resolve('dist/CampusKit-copycheck.html')).href);
   async function put(id,ver){
     const n=id.startsWith('list')?path.join(root(ver),'SHA256SUMS.txt'):root(ver);
     await p.setInputFiles('#'+id,n);
     await p.waitForSelector('#modal',{state:'hidden'});
     if(await p.isVisible('#error'))throw Error(await p.innerText('#error'));
     a.ok(await p.evaluate(()=>innerWidth>=document.body.scrollWidth));
   }
   const counts=async()=>p.locator('#statsame b,#statmissing b,#statchanged b,#statextra b').allTextContents().then(a=>a.map(Number));
   await put('listA',69);await put('folderB',69);
   console.log('sums A, folder B',await counts(),await p.innerText('#headline h2'));a.deepEqual(await counts(),[70,0,0,1]);
   await put('folderA',69);a.deepEqual(await counts(),[71,0,0,0]);
   await put('folderB',68);
   const read=ver=>Object.fromEntries(fs.readdirSync(root(ver)).map(n=>[n,sha(fs.readFileSync(path.join(root(ver),n)))]));
   const u=read(69),v=read(68),same=Object.keys(u).filter(k=>u[k]===v[k]),changed=Object.keys(u).filter(k=>v[k]&&v[k]!==u[k]),missing=Object.keys(u).filter(k=>!v[k]),extra=Object.keys(v).filter(k=>!u[k]);
   console.log('folders and Node',await counts(),{same:same.length,changed,missing,extra});a.deepEqual(await counts(),[same.length,missing.length,changed.length,extra.length]);
   await p.click('#patch');await p.click('#all');
   const [d]=await Promise.all([p.waitForEvent('download'),p.click('#download')]);
   const file=fs.readFileSync(await d.path());
   a.deepEqual(missing,['CampusKit-lines.html']);
   a.equal(file.readUInt32LE(0),0x04034b50);
   a.equal(file.readUInt16LE(file.length-12),1);
   const start=30+file.readUInt16LE(26);
   a.equal(file.toString('utf8',30,start),missing[0]);
   a.deepEqual(file.subarray(start,start+file.readUInt32LE(18)),fs.readFileSync(path.join(root(69),missing[0])));
   console.log('ZIP',file.length,sha(file),b.version());a.deepEqual(failed,[]);
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
