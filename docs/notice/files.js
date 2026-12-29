'use strict';
// A local byte comparison. We never interpret document contents or save
// the file name to a comparison project. A byte difference may be metadata.
const NoticeFiles=(()=>{
 const limit=256*1024*1024,block=512*1024;
 function valid(f){return f&&Number.isSafeInteger(f.size)&&f.size>=0&&typeof f.slice==='function';}
 async function compare(a,b,progress=()=>{},signal){
   if(!valid(a)||!valid(b))throw Error('files');
   const initial={oldSize:a.size,newSize:b.size};
   if(signal?.aborted)throw Error('cancel');
   if(a.size!==b.size)return {...initial,equal:false,reason:'size',read:0};
   if(a.size>limit)throw Error('huge');
   for(let start=0;start<a.size;start+=block){
     const end=Math.min(start+block,a.size);
     const pair=await Promise.all([a,b].map(f=>f.slice(start,end).arrayBuffer()));
     if(signal?.aborted)throw Error('cancel');
     const [left,right]=pair.map(v=>new Uint8Array(v));
     if(left.length!==end-start||right.length!==end-start)throw Error('truncated');
     for(let i=0;i<left.length;i++)if(left[i]!==right[i])
       return {...initial,equal:false,reason:'different',read:start+i+1};
     progress(end,a.size);
     if(signal?.aborted)throw Error('cancel');
   }
   return {...initial,equal:true,reason:a.size?'equal':'emptyFiles',read:a.size};
 }
 return {compare,limit,block};
})();
if(typeof module==='object')module.exports=NoticeFiles;
