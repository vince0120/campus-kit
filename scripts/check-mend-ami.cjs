'use strict';
// Optional end-to-end check, after node scripts/offline.cjs. Supply the
// directory containing the AMI WAVs described in research/mend-study.md.
// Browser scripts receive only the first 190 seconds, never full meetings.
const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path');
const {pathToFileURL}=require('node:url'),a=require('node:assert/strict');
const source=pathToFileURL(path.resolve(__dirname,'../dist/CampusKit-mend.html')).href;
const rate=16000,n=rate*180;
function clip(id,kind,start,main){
 const fd=fs.openSync(path.join(process.argv[2],id+'.'+kind+'.wav'),'r');
 const buffer=Buffer.alloc(44+2*n);
 try{
   a.equal(fs.readSync(fd,buffer,0,44,0),44);
   a.equal(buffer.readUInt32LE(24),rate);a.equal(buffer.readUInt16LE(22),1);
   a.equal(buffer.readUInt16LE(34),16);a.equal(buffer.toString('ascii',36,40),'data');
   a.equal(fs.readSync(fd,buffer,44,2*n,44+start*rate*2),2*n);
 }finally{fs.closeSync(fd);}
 buffer.writeUInt32LE(36+2*n,4);buffer.writeUInt32LE(2*n,40);
 if(main)for(const t of [40,80,120])buffer.fill(0,44+2*t*rate,44+2*(t+3)*rate);
 return {name:main?'A.wav':'B.wav',buffer,mimeType:'audio/wav'};
}
async function save(p,id){
 const [d]=await Promise.all([p.waitForEvent('download'),p.click(id)]);
 const data=fs.readFileSync(await d.path());await d.delete();return data;
}
async function test(ctx,id,reverse){
 const p=await ctx.newPage(),errors=[];
 p.on('pageerror',e=>errors.push(e.message));p.on('request',r=>{if(/^https?:/i.test(r.url()))errors.push('network');});
 const types=['Mix-Headset','Array1-01'];if(reverse)types.reverse();
 const main=clip(id,types[0],10,true),backup=clip(id,types[1],3,false);
 await p.setViewportSize({width:reverse?390:1280,height:880});
 await p.goto(source);await p.waitForSelector('#desk[data-ready=yes]');
 await p.click('#open');await p.setInputFiles('#mainFile',main);await p.setInputFiles('#backupFile',backup);
 await p.click('#read');await p.waitForSelector('#modal',{state:'hidden'});
 a.match(await p.innerText('#sync'),/吻合/);
 let count=0;
 await p.click('#found');
 while(await p.locator('.part').count()){
   a.ok(count<20);
   await p.click('#part0');await p.click('#commit');count++;
   await p.click('#found');
 }
 a.ok(count>0);
 await p.click('#export');
 const rows=(await save(p,'#csv')).toString().trim().split(/\r?\n/).slice(1).map(s=>s.split(','));
 a.equal(count,rows.length);
 const result=await save(p,'#wav');
 a.equal(result.length,main.buffer.length);
 a.equal(result.readUInt32LE(24),rate);a.equal(result.readUInt32LE(40),2*n);
 let first=0,inside=0,changed=0;
 for(const row of rows){
   const u=Number(row[0])*16,v=Number(row[1])*16;
   a.equal(+row[9],u);a.equal(+row[10],v);
   a.ok(u>=first&&u<v&&v<=n);
   a.ok(result.subarray(44+2*first,44+2*u).equals(main.buffer.subarray(44+2*first,44+2*u)));
   inside+=v-u;
   let nonzero=0;
   for(let i=u;i<v;i++){
     const v=result.readInt16LE(44+i*2);
     a.equal(main.buffer.readInt16LE(44+i*2),0);
     if(v!==0)nonzero++;
   }
   a.ok(nonzero>0);changed+=nonzero;
   first=v;
 }
 a.ok(result.subarray(44+2*first).equals(main.buffer.subarray(44+2*first)));
 a.deepEqual(errors,[]);
 console.log(JSON.stringify({id,main:types[0],patches:count,untouched:n-inside,nonzero:changed}));
 await p.close();
}
(async()=>{
 const browser=await chromium.launch({channel:process.env.CHANNEL||undefined});
 try{
   const ctx=await browser.newContext({offline:true,hasTouch:true});
   for(const id of ['ES2005a','ES2012a','IS1005a','IS1008a','TS3005a','TS3010a']){
     for(const reverse of [false,true])await test(ctx,id,reverse);
   }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
