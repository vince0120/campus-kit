'use strict';
// Only fixed project paths from the generated catalog. No analytics,
// credentials, current query, fragment, pasted text, or local filenames.
const KitFetch=(()=>{
 const catalog='kit/catalog.json';
 function url(path){
   if(!/^(?:[a-z][a-z0-9-]*\/){0,2}[a-zA-Z0-9][a-zA-Z0-9_.-]*\.(?:html|css|svg|js|txt)$/.test(path)&&path!==catalog)throw Error('format');
   return new URL(path,new URL('./',location.href)).href;
 }
 function canceled(s){if(s.aborted)throw Error('abort');}
 async function text(path,max,signal,progress=()=>{},fresh=false){
   canceled(signal);
   const controller=new AbortController(),abort=()=>controller.abort();
   signal.addEventListener('abort',abort,{once:true});
   let timeout;
   function reset(){clearTimeout(timeout);timeout=setTimeout(abort,55000);}
   reset();
   try{
     const response=await fetch(url(path),{
       credentials:'omit',redirect:'error',mode:'same-origin',referrerPolicy:'no-referrer',
       cache:fresh?'reload':'default',signal:controller.signal
     });
     if(!response.ok||!response.body)throw Error('network');
     const reader=response.body.getReader(),chunks=[];
     let size=0;
     while(true){
       const {done,value}=await reader.read();
       if(done)break;
       reset();size+=value.length;
       if(size>max){abort();throw Error('version');}
       chunks.push(value);progress(size);
     }
     const bytes=await new Blob(chunks).arrayBuffer();
     canceled(signal);
     return new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(bytes).replace(/\r\n/g,'\n');
   }catch(e){
     canceled(signal);
     throw Error(e.message==='version'?'version':'network');
   }finally{
     clearTimeout(timeout);signal.removeEventListener('abort',abort);
   }
 }
 async function manifest(signal){
   const raw=await text(catalog,1024*1024,signal,undefined,true);
   try{return JSON.parse(raw);}catch{throw Error('version');}
 }
 async function collect(recipe,cache,signal,progress,retry=false){
   const remaining=recipe.files.filter(file=>!cache.has(file.hash)).sort((a,b)=>b.size-a.size);
   const loaded=new Map();
   const present=recipe.total-remaining.reduce((n,f)=>n+f.size,0);
   let next=0,completed=recipe.files.length-remaining.length,reason;
   const controller=new AbortController(),abort=()=>controller.abort();
   signal.addEventListener('abort',abort,{once:true});
   const notify=()=>{
     const n=[...loaded.values()].reduce((n,x)=>n+x,present);
     progress(n,recipe.total,completed,recipe.files.length);
   };
   async function lane(){
     while(next<remaining.length&&!controller.signal.aborted){
       const item=remaining[next++];
       const show=size=>{loaded.set(item.name,Math.min(size,item.size));notify();};
       try{
         const data=await text(item.name,Math.ceil(item.size*1.2)+1024,controller.signal,show,retry);
         await KitPack.verify(data,item);
         if(controller.signal.aborted)return;
         cache.set(item.hash,data);completed++;show(item.size);
       }catch(e){
         if(!controller.signal.aborted){reason=e;abort();}
         return;
       }
     }
   }
   try{
     canceled(signal);notify();
     await Promise.all(Array.from({length:Math.min(5,remaining.length)},lane));
     canceled(signal);
     if(reason)throw reason;
     return new Map(recipe.files.map(file=>[file.name,cache.get(file.hash)]));
   }finally{signal.removeEventListener('abort',abort);}
 }
 return {manifest,collect};
})();
