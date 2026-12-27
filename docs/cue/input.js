'use strict';
const CueInput=(()=>{
 const M=SlideMatch,MiB=1024*1024;
 const fail=(code,where='')=>{throw Object.assign(new Error(code),{code,where});};
 function check(signal){if(signal?.aborted)fail('cancel');}
 const tick=()=>new Promise(r=>setTimeout(r,0));
 function canvas(w,h){
   const c=document.createElement('canvas');
   c.width=w;c.height=h;
   return c;
 }
 function sampler(mask='none'){
   const c=canvas(M.width,M.height);
   const g=c.getContext('2d',{alpha:false,willReadFrequently:true});
   g.imageSmoothingEnabled=true;g.imageSmoothingQuality='medium';
   return (image,x,y,w,h)=>{
     g.drawImage(image,x,y,w,h,0,0,c.width,c.height);
     return M.describe(g.getImageData(0,0,c.width,c.height).data,mask);
   };
 }
 const bytes=b64=>Uint8Array.from(atob(b64),s=>s.charCodeAt(0));
 function demo(){
   return {
     pdf:new File([bytes(CueSample.pdf)],'signals.pdf',{type:'application/pdf'}),
     video:new File([bytes(CueSample.video)],'signals.webm',{type:'video/webm'})
   };
 }
 function drop(pages){
   for(const p of pages||[])if(p.src?.startsWith('blob:'))URL.revokeObjectURL(p.src);
 }
 async function deck(file,signal,progress=()=>{},mask='none'){
   if(!file?.size||file.size>48*MiB||!/\.pdf$/i.test(file.name))fail('pdf');
   const read=sampler(mask),pages=[],shapes=new Map();
   let doc,total=0;
   try{
     check(signal);
     doc=await Reader.open(file);
     check(signal);
     if(!Number.isInteger(doc.numPages)||doc.numPages<1||doc.numPages>240)fail('pages');
     for(let i=1;i<=doc.numPages;i++){
       check(signal);progress(i-1,doc.numPages);
       const page=await doc.getPage(i);
       let c;
       try{
         check(signal);
         const {width,height}=page.getViewport({scale:1}),ratio=width/height;
         if(!Number.isFinite(width+height)||Math.min(width,height)<1||ratio<.3||ratio>4)fail('shape',i);
         const view=page.getViewport({scale:960/Math.max(width,height)});
         c=canvas(Math.round(view.width),Math.round(view.height));
         const g=c.getContext('2d',{alpha:false,willReadFrequently:true});
         const task=page.render({canvasContext:g,viewport:view,background:'rgb(255,255,255)',annotationMode:0});
         const abort=()=>task.cancel();
         signal?.addEventListener('abort',abort,{once:true});
         try{await task.promise;}finally{signal?.removeEventListener('abort',abort);}
         check(signal);
         const vector=read(c,0,0,c.width,c.height);
         let text='',limited=false;
         try{
           const body=await page.getTextContent();
           text=Reader.text(body.items).replace(/\s+/g,' ').trim();
           if(text.length>12000){text=text.slice(0,12000);limited=true;}
         }catch{limited=true;}
         const blob=await new Promise(resolve=>c.toBlob(resolve,'image/jpeg',.88));
         check(signal);
         if(!blob||(total+=blob.size)>80*MiB)fail('preview',i);
         const shape=Math.round(ratio*100);
         shapes.set(shape,(shapes.get(shape)||0)+1);
         pages.push({n:i,vector,ratio,text,limited,src:URL.createObjectURL(blob)});
       }finally{
         page.cleanup();
         if(c)c.width=c.height=1;
       }
       if(i%5===0)await tick();
     }
     check(signal);
     const shape=[...shapes.keys()].sort((a,b)=>shapes.get(b)-shapes.get(a))[0];
     const aspect=pages.find(p=>Math.round(p.ratio*100)===shape).ratio;
     return {pages,aspect,mask,mixed:pages.some(p=>Math.abs(p.ratio/aspect-1)>.03)};
   }catch(e){
     drop(pages);check(signal);
     if(typeof e.code==='string'&&['pages','shape','preview'].includes(e.code))throw e;
     fail('read',doc?pages.length+1:'');
   }finally{if(doc)await Reader.close(doc).catch(()=>{});}
 }
 function event(v,name,signal,run){
   return new Promise((resolve,reject)=>{
     let timer;
     const abort=()=>done('cancel'),ready=()=>done(),err=()=>done('codec');
     function done(code){
       clearTimeout(timer);
       v.removeEventListener('error',err);v.removeEventListener(name,ready);
       signal?.removeEventListener('abort',abort);
       if(code)reject(Object.assign(new Error(code),{code}));else resolve();
     }
     if(signal?.aborted){abort();return;}
     v.addEventListener(name,ready,{once:true});
     v.addEventListener('error',err,{once:true});
     signal?.addEventListener('abort',abort,{once:true});
     timer=setTimeout(()=>done('timeout'),20000);
     try{run();}catch{err();}
   });
 }
 async function movie(file,signal){
   if(!file?.size||file.size>6*1024*MiB||!/\.(webm|mp4|mov|m4v|ogv|mkv)$/i.test(file.name))fail('movie');
   const v=document.createElement('video');
   const url=URL.createObjectURL(file);
   v.preload='auto';v.playsInline=true;v.muted=true;
   const dispose=()=>{v.pause();v.removeAttribute('src');v.load();URL.revokeObjectURL(url);v.remove();};
   try{
     await event(v,'loadeddata',signal,()=>{v.src=url;});
     const width=v.videoWidth,height=v.videoHeight,duration=Math.round(v.duration*1000);
     if(!Number.isSafeInteger(duration)||duration<1000||duration>8*3600000)fail('duration');
     if(!width||!height||width*height>34e6)fail('size');
     // Times are requested playhead positions after seeked, not frame PTS.
     async function seek(ms,signal){
       check(signal);v.pause();
       const t=Math.max(0,Math.min(duration-1,ms))/1000;
       if(v.seeking||v.readyState<2||Math.abs(v.currentTime-t)>.0004){
         await event(v,'seeked',signal,()=>{v.currentTime=t;});
       }
       check(signal);
       if(v.videoWidth!==width||v.videoHeight!==height)fail('resize');
       if(v.readyState<2||Math.abs(v.currentTime-t)>.25)fail('seek');
       return v;
     }
     return {v,width,height,duration,seek,dispose};
   }catch(e){dispose();throw e;}
 }
 function reader(source,slides,crop,fit){
   const rect=M.area(crop,source.width,source.height,slides.aspect,fit);
   const read=sampler(slides.mask),vectors=slides.pages.map(p=>p.vector);
   return async (ms,signal)=>{
     const frame=await source.seek(ms,signal);
     return M.match(read(frame,...rect),vectors);
   };
 }
 async function captions(file){
   if(!file)return null;
   if(!file.size||file.size>3000000||!/\.(srt|vtt|txt)$/i.test(file.name))fail('caption');
   try{return Transcript.parse(new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer()));}
   catch{fail('caption');}
 }
 // Pair a private index with exact local sources one 8 MiB block at a time.
 // File names, pictures, subtitles and PDF content are not in the index.
 async function identify(files,signal,progress=()=>{}){
   if(!globalThis.crypto?.subtle)fail('digest');
   const parts=[],sum=files.pdf.size+files.video.size;
   let done=0;
   for(const source of [files.pdf,files.video]){
     const stamps=[];
     for(let offset=0;offset<source.size;offset+=8*MiB){
       check(signal);progress(done,sum);
       const data=await source.slice(offset,offset+8*MiB).arrayBuffer();
       const digest=new Uint8Array(await crypto.subtle.digest('SHA-256',data));
       stamps.push(Array.from(digest,b=>b.toString(16).padStart(2,'0')).join(''));
       done+=data.byteLength;check(signal);
     }
     parts.push({size:source.size,stamps});
   }
   return parts;
 }
 return {check,fail,canvas,sampler,demo,drop,deck,movie,reader,captions,identify};
})();
