'use strict';
// Compute ordinary whole-file SHA-256 with the pinned incremental library.
// Only local Blob objects go into the worker. No paths or fetch operations.
const CopyReader=(()=>{
 const implementation=typeof module==='object'?require('./vendor/sha256'):CopyHash;
 const chunk=2*1024*1024;
 async function readAll(files,step,block,keep,hash,signal){
   let completed=0,last=-Infinity;
   const total=files.reduce((n,file)=>n+file.size,0);
   const output=[];
   const cancel=()=>{if(signal?.aborted)throw Error('cancel');};
   function tick(index,done,force=false){
     const now=Date.now();
     if(force||now-last>125){
       last=now;step({total,completed,index,done,count:files.length});
     }
   }
   for(const [index,file] of files.entries()){
     cancel();tick(index,index);
     const h=hash.create(),parts=[];
     let ok=true;
     if(file.size===0){
       try{ok=(await file.arrayBuffer()).byteLength===0;}
       catch{ok=false;}
       cancel();
     }
     for(let start=0;start<file.size;start+=block){
       const end=Math.min(file.size,start+block);
       let data;
       try{data=await file.slice(start,end).arrayBuffer();}
       catch{ok=false;break;}
       cancel();
       if(data.byteLength!==end-start){ok=false;break;}
       const bytes=new Uint8Array(data);
       h.update(bytes);
       if(keep)parts.push(bytes);
       completed+=bytes.length;tick(index,index);
     }
     const value={sha256:ok?h.hex():null};
     if(ok&&keep)value.blob=new Blob(parts);
     output.push(value);tick(index,index+1,index+1===files.length);
   }
   cancel();
   return output;
 }
 function workerMain(read,library){
   self.onmessage=async event=>{
     const {files,block,keep}=event.data;
     try{
       self.postMessage({ready:true});
       const results=await read(files,part=>self.postMessage({part}),block,keep,library());
       self.postMessage({results});
     }catch{self.postMessage({failed:true});}
   };
 }
 async function scan(input,{step=()=>{},signal,keep=false,inline=false}={}){
   if(signal?.aborted)throw Error('cancel');
   const files=input.map(v=>v.file);
   if(!files.length||files.some(f=>!f||!Number.isSafeInteger(f.size)||f.size<0))throw Error('select');
   if(keep&&(files.length>2000||files.reduce((n,f)=>n+f.size,0)>256*1024*1024))throw Error('zipSize');
   const direct=()=>readAll(files,step,chunk,keep,implementation(),signal);
   if(inline||typeof Worker!=='function')return direct();
   const code="'use strict';\n("+workerMain.toString()+')('+readAll.toString()+','+implementation.toString()+');';
   const src=URL.createObjectURL(new Blob([code],{type:'text/javascript'}));
   let worker,abort,running=false;
   try{
     worker=new Worker(src);
     return await new Promise((resolve,reject)=>{
       abort=()=>reject(Error('cancel'));
       signal?.addEventListener('abort',abort,{once:true});
       worker.onmessage=({data})=>{
         if(data.ready)running=true;
         else if(data.part)step(data.part);
         else if(data.results)resolve(data.results);
         else reject(Error('reader'));
       };
       worker.onerror=e=>{e.preventDefault();reject(Error('reader'));};
       worker.onmessageerror=()=>reject(Error('reader'));
       worker.postMessage({files,block:chunk,keep});
     });
   }catch(e){
     if(running||signal?.aborted)throw e;
     return direct();
   }finally{
     if(abort)signal?.removeEventListener('abort',abort);
     worker?.terminate();URL.revokeObjectURL(src);
   }
 }
 return {scan,chunk};
})();
if(typeof module==='object')module.exports=CopyReader;
