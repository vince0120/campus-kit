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
 // Ranges are a recovery path. Normal downloads use one request per file.
 // The browser exposes decoded bytes. Accept range data only with an exact
 // uncompressed Content-Range. A server that ignores Range can return 200.
 const PART=512*1024,MIN=256*1024;
 const decode=blob=>blob.arrayBuffer().then(bytes=>
   new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(bytes).replace(/\r\n/g,'\n'));
 async function receive(path,max,signal,progress=()=>{},fresh=false,range=null,keep=()=>{}){
   canceled(signal);
   const controller=new AbortController(),abort=()=>controller.abort();
   signal.addEventListener('abort',abort,{once:true});
   let timeout,reader,buffer=[],prior=0,total=0,want=0;
   function reset(){clearTimeout(timeout);timeout=setTimeout(abort,55000);}
   reset();
   try{
     const headers=range?{Range:'bytes='+range.start+'-'+range.end}:{};
     const response=await fetch(url(path),{
       credentials:'omit',redirect:'error',mode:'same-origin',referrerPolicy:'no-referrer',
       headers,cache:fresh?'reload':'default',signal:controller.signal
     });
     if(range&&response.status===206){
       const interval='bytes '+range.start+'-'+range.end+'/'+range.size;
       const encoding=(response.headers.get('content-encoding')||'identity').toLowerCase();
       if(response.headers.get('content-range')!==interval||encoding!=='identity')throw Error('range');
       if(range.prefix)buffer.push(range.prefix);
       total=prior=range.start;want=range.end+1;
     }else if(response.status!==200){
       if(range&&[400,405,412,416,501].includes(response.status))throw Error('range');
       throw Error('network');
     }
     if(!response.body)throw Error('network');
     reader=response.body.getReader();
     progress(total);
     while(true){
       const {done,value}=await reader.read();
       if(done)break;
       reset();
       if(want&&total+value.length>want)throw Error('range');
       if(total+value.length>max)throw Error('version');
       total+=value.length;buffer.push(value);progress(total);
     }
     canceled(signal);
     if(want&&total!==want)throw Error('range');
     const blob=new Blob(buffer);
     return {blob,partial:!!want&&want<range.size};
   }catch(e){
     abort();
     // A prefix is never eligible for assembly. Keep its raw bytes only
     // in the active dialog so a retry can even split a UTF-8 sequence.
     if(reader&&total>prior&&e.message!=='range'&&e.message!=='version')keep(new Blob(buffer));
     canceled(signal);
     throw Error(['version','range'].includes(e.message)?e.message:'network');
   }finally{
     clearTimeout(timeout);signal.removeEventListener('abort',abort);
   }
 }
 async function manifest(signal){
   const {blob}=await receive(catalog,1024*1024,signal,undefined,true);
   try{return JSON.parse(await decode(blob));}catch{throw Error('version');}
 }
 async function fileText(file,signal,progress,retry,parts){
   const {name,size,hash}=file,max=Math.ceil(size*1.2)+1024;
   const forget=()=>parts.delete(name);
   const keep=blob=>{
     if(size>=MIN&&blob.size>0&&blob.size<size&&blob.size>(parts.get(name)?.blob.size||0))
       parts.set(name,{hash,blob});
   };
   if(parts.get(name)?.hash!==hash)forget();
   async function read(resume){
     let prefix=resume?parts.get(name)?.blob:null;
     while(true){
       const start=prefix?.size||0,end=Math.min(start+PART,size)-1;
       const range=resume?{prefix,start,end,size}:null;
       const {blob,partial}=await receive(name,max,signal,progress,retry,range,keep);
       if(partial){keep(blob);prefix=blob;continue;}
       let data;
       try{data=await decode(blob);}catch{throw Error('version');}
       canceled(signal);
       await KitPack.verify(data,file);
       forget();
       return data;
     }
   }
   const resume=retry&&size>=MIN&&(parts.has(name)||size>PART);
   try{return await read(resume);}
   catch(e){
     if(!['range','version'].includes(e.message))throw e;
     forget();
     if(!resume)throw e;
     // A mismatched range or stale prefix permits one verified full read.
     canceled(signal);
     return read(false);
   }
 }
 async function collect(recipe,cache,signal,progress,retry=false,parts=new Map()){
   const expected=new Map(recipe.files.map(file=>[file.name,file.hash]));
   const hashes=new Set(expected.values());
   for(const k of cache.keys())if(!hashes.has(k))cache.delete(k);
   for(const [name,p] of parts)if(expected.get(name)!==p.hash)parts.delete(name);
   const remaining=recipe.files.filter(file=>!cache.has(file.hash)).sort((a,b)=>b.size-a.size);
   const loaded=new Map(remaining.map(f=>[f.name,parts.get(f.name)?.blob.size||0]));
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
         const data=await fileText(item,controller.signal,show,retry,parts);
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
