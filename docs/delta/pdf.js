'use strict';
const DeltaPdf=(()=>{
 const cap=240,limit=40*1024*1024;
 const fail=message=>{throw Error(message);};
 const check=signal=>{if(signal?.aborted)fail('cancel');};
 async function digest(data){
   if(!globalThis.crypto?.subtle)fail('browser');
   const buf=new Uint8Array(await crypto.subtle.digest('SHA-256',data));
   return Array.from(buf,x=>x.toString(16).padStart(2,'0')).join('');
 }
 async function paint(page,size,signal){
   const base=page.getViewport({scale:1});
   const {width,height}=base;
   if(!Number.isFinite(width+height)||Math.min(width,height)<1||Math.max(width/height,height/width)>20)fail('dimensions');
   const view=page.getViewport({scale:size/Math.max(width,height)});
   const canvas=document.createElement('canvas');
   canvas.width=Math.max(1,Math.round(view.width));canvas.height=Math.max(1,Math.round(view.height));
   const context=canvas.getContext('2d',{willReadFrequently:true,alpha:false});
   const task=page.render({canvasContext:context,viewport:view,annotationMode:0,background:'rgb(255,255,255)'});
   const cancel=()=>task.cancel();
   signal?.addEventListener('abort',cancel,{once:true});
   try{await task.promise;}
   finally{signal?.removeEventListener('abort',cancel);}
   return {canvas,width,height,context};
 }
 async function draw(doc,k,size=1080,signal){
   check(signal);
   const page=await doc.getPage(k+1);
   try{
     check(signal);
     const render=await paint(page,size,signal);
     check(signal);return render;
   }finally{page.cleanup();}
 }
 async function fingerprint(doc,k,signal){
   const page=await doc.getPage(k+1);
   let canvas;
   try{
     check(signal);
     const render=await paint(page,1080,signal);
     canvas=render.canvas;
     const w=canvas.width,h=canvas.height;
     const {data}=render.context.getImageData(0,0,w,h);
     const ink=DeltaMatch.image(data,w,h);
     const stamp=w+'x'+h+'-'+await digest(data);
     check(signal);
     let text='',warning='';
     try{
       const body=await page.getTextContent();
       text=Reader.text(body.items);
       if(text.length>30000){
         warning='trimmed';text=text.slice(0,30000);
       }
     }catch{warning='text';}
     check(signal);
     return {...ink,width:render.width,height:render.height,digest:stamp,text,warning};
   }finally{page.cleanup();if(canvas)canvas.width=canvas.height=1;}
 }
 async function inspect(file,onProgress,signal){
   if(!file?.size||file.size>limit)fail('size');
   const hash=await digest(await file.arrayBuffer());check(signal);
   const doc=await Reader.open(file);
   try{
     if(doc.numPages<1||doc.numPages>cap)fail('count');
     const pages=[];
     for(let k=0;k<doc.numPages;k++){
       check(signal);
       onProgress(k,doc.numPages);
       try{pages.push(await fingerprint(doc,k,signal));}
       catch(e){e.page=k+1;throw e;}
       if(k%4===0)await new Promise(resolve=>setTimeout(resolve,0));
     }
     check(signal);
     return {name:file.name,doc,digest:hash,pages};
   }catch(e){await Reader.close(doc);throw e;}
 }
 async function release(files){
   await Promise.allSettled(files.map(x=>Reader.close(x.doc)));
 }
 async function load(input,progress,signal){
   const files=[];
   try{
     for(let i=0;i<2;i++){
       try{
         const next=await inspect(input[i],(k,n)=>progress(i,k,n),signal);
         files.push(next);
       }catch(e){e.file=i;throw e;}
     }
     check(signal);
     progress(2);
     await new Promise(resolve=>setTimeout(resolve,10));
     check(signal);
     const data=DeltaMatch.measure(files[0].pages,files[1].pages);
     return {files,data};
   }catch(e){await release(files);throw e;}
 }
 async function samples(files,row,signal){
   const out=[];
   for(const [index,id] of [row.i,row.j].entries()){
     if(id<0){out.push(null);continue;}
     const render=await draw(files[index].doc,id,1080,signal);
     const {width:w,height:h}=render.canvas;
     const data=render.context.getImageData(0,0,w,h).data;
     const hash=w+'x'+h+'-'+await digest(data);
     if(hash!==files[index].pages[id].digest)fail('unstable');
     out.push({canvas:render.canvas,w,h,data});
   }
   return out;
 }
 // A raster patch contains only selected visible pages. No original actions,
 // attachment streams, form data or source annotations are copied into it.
 async function patch(file,ids,progress,signal){
   if(!ids.length||ids.length>60)fail('patch');
   const result=await PDFLib.PDFDocument.create();
   result.setTitle('CampusKit - Selected pages');
   let size=0;
   for(let k=0;k<ids.length;k++){
     const id=ids[k];
     if(!Number.isInteger(id)||id<0||id>=file.pages.length)fail('range');
     check(signal);progress(k,ids.length);
     const {canvas,width,height}=await draw(file.doc,id,1900,signal);
     const blob=await new Promise(r=>canvas.toBlob(r,'image/jpeg',.95));
     canvas.width=canvas.height=1;
     if(!blob||(size+=blob.size)>64*1024*1024)fail('patch');
     const image=await result.embedJpg(await blob.arrayBuffer());
     const factor=Math.min(1,14400/Math.max(width,height));
     const w=width*factor,h=height*factor;
     const page=result.addPage([w,h]);
     page.drawImage(image,{x:0,y:0,width:w,height:h});
   }
   check(signal);return result.save({useObjectStreams:true});
 }
 return {load,release,samples,patch,cap,limit,draw};
})();
