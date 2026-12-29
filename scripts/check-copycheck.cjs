'use strict';
const path=require('node:path'),fs=require('node:fs'),{chromium}=require('playwright'),crypto=require('node:crypto'),a=require('node:assert/strict');
(async()=>{
 const b=await chromium.launch({channel:process.env.CHANNEL||undefined});
 const dir=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'copycheck-'));
 try{
   const p=await b.newPage({offline:true}),errors=[];
   p.on('pageerror',e=>errors.push(e.message));
   p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push('network');});
   let workers=0;p.on('worker',()=>workers++);
   await p.goto(require('node:url').pathToFileURL(path.resolve('dist/CampusKit-copycheck.html')).href);
   await p.waitForSelector('#work[data-ready=yes]');
   await p.evaluate(()=>{const el=document.createElement('input');el.id='f';el.type='file';document.body.append(el);});
   const N=300,step=1<<20;
   const files=await p.evaluate(async N=>{
     const sample=Uint8Array.from({length:1<<20},(_,i)=>(37*i+13)&255);
     const file=new Blob([...Array(N).fill(sample),new Uint8Array([2,7,16])]);
     let first=0,cycles=0,updates=0;
     const timer=setInterval(()=>cycles++,20);
     const start=performance.now();
     const [x]=await CopyReader.scan([{file}],{step:v=>{updates++;first=v.completed;}});
     clearInterval(timer);
     const controller=new AbortController();
     let cancelled=false;
     try{await CopyReader.scan([{file}],{step:v=>{if(v.completed>0)controller.abort();},signal:controller.signal});}
     catch(e){cancelled=e.message==='cancel';}
     return {size:file.size,ms:Math.round(performance.now()-start),updates,first,cycles,cancelled,sha:x.sha256};
   },N);
   const source=Uint8Array.from({length:step},(_,i)=>(37*i+13)&255);
   const h=crypto.createHash('sha256');for(let i=0;i<N;i++)h.update(source);h.update(Buffer.from([2,7,16]));
   a.equal(h.digest('hex'),files.sha);a.ok(files.cancelled);a.equal(files.size,files.first);
   a.ok(files.cycles>1);a.ok(workers>=2);
   console.log(b.version(),files,workers);
   const sample=path.join(dir,'sample.txt');fs.writeFileSync(sample,'before');
   await p.setInputFiles('#f',sample);
   const size=await p.evaluate(()=>document.getElementById('f').files[0].size);
   fs.writeFileSync(sample,'independent changed size');
   const check=await p.evaluate(async()=>await CopyReader.scan([{file:document.getElementById('f').files[0]}]));
   console.log('Concurrent change',size,check);a.equal(check[0].sha256,null);
   fs.writeFileSync(sample,'');await p.setInputFiles('#f',sample);
   const empty=await p.evaluate(async()=>{
     window.emptyFile=document.getElementById('f').files[0];
     return (await CopyReader.scan([{file:window.emptyFile}]))[0].sha256;
   });
   a.equal(empty,crypto.createHash('sha256').digest('hex'));
   fs.writeFileSync(sample,'file no longer empty');
   const stale=await p.evaluate(async()=>(await CopyReader.scan([{file:window.emptyFile}]))[0].sha256);
   console.log('Zero-byte file after external edit',stale);
   a.equal(stale,null);a.deepEqual(errors,[]);
 }finally{
   await b.close();
   fs.rmSync(path.join(dir,'sample.txt'),{force:true});fs.rmdirSync(dir);
 }
})().catch(e=>{console.error(e.stack.slice(0,360));process.exitCode=1;});
