'use strict';
const SheetIO=(()=>{
 const P=SheetPair,{check,sizeOf}=SheetPress,{limits,guard}=P;
 const tickFrame=()=>new Promise(r=>setTimeout(r,0));
 function canvas(w=1,h=1){
   const c=document.createElement('canvas');c.width=w;c.height=h;return c;
 }
 const free=c=>{if(c)c.width=c.height=1;};
 const pixels=c=>c.getContext('2d',{willReadFrequently:true}).getImageData(0,0,c.width,c.height);
 const fit=(w,h,long)=>[w,h].map(v=>Math.max(1,Math.round(v*long/Math.max(w,h))));
 function white(c){
   const g=c.getContext('2d',{alpha:false,willReadFrequently:true});
   g.fillStyle='white';g.fillRect(0,0,c.width,c.height);
   g.imageSmoothingQuality='high';return g;
 }
 function scaled(img,edge){
   const c=canvas(...fit(img.width,img.height,edge));
   white(c).drawImage(img,0,0,c.width,c.height);return c;
 }
 function rotated(img,angle){
   const dim=[img.width,img.height];
   const c=canvas(...(angle%180?dim.reverse():dim));
   const ctx=white(c);
   ctx.translate(c.width/2,c.height/2);
   ctx.rotate(angle*Math.PI/180);
   ctx.drawImage(img,-img.width/2,-img.height/2);
   return c;
 }
 const ready=async signal=>{
   check(signal);
   if(!SheetBoot.ready()){
     const loaded=SheetBoot.start();
     const wait=new Promise((resolve,reject)=>{
       const abort=()=>reject(Object.assign(Error('cancel'),{reason:'cancel'}));
       signal?.addEventListener('abort',abort,{once:true});
       loaded.finally(()=>signal?.removeEventListener('abort',abort));
     });
     guard(await Promise.race([loaded,wait]),'lib');
   }
   check(signal);
 };
 async function open(file){
   try{return await Reader.open(file);}
   catch(e){guard(false,e?.name==='PasswordException'?'locked':'pdf');}
 }
 async function drawPdf(page,edge,signal,details=false){
   check(signal);
   const box=page.getViewport({scale:1}),w=box.width,h=box.height;
   sizeOf({w,h});
   const vp=page.getViewport({scale:edge/Math.max(w,h)});
   const c=canvas(...fit(w,h,edge));
   let keep=false;
   try{
     const ctx=white(c);
     const work=page.render({canvasContext:ctx,viewport:vp,intent:'print',annotationMode:0,
       transform:[c.width/vp.width,0,0,c.height/vp.height,0,0],background:'#fff'});
     const stop=()=>work.cancel();
     signal?.addEventListener('abort',stop,{once:true});
     try{await work.promise;}
     finally{signal?.removeEventListener('abort',stop);check(signal);}
     let number=null;
     if(details){
       const notes=await page.getAnnotations({intent:'any'});
       guard(!notes.some(a=>a.fieldType==='Sig'),'signed');
       guard(notes.every(a=>a.subtype==='Link'),'markup');
       try{
         const content=await page.getTextContent();
         const items=content.items.filter(t=>t.str&&t.transform).slice(0,5000);
         const hint=frame=>SheetScan.footer(items.map(t=>{
           const [x,y]=frame.convertToViewportPoint(t.transform[4],t.transform[5]);
           return {x:x/frame.width,y:y/frame.height,text:t.str.slice(0,50)};
         }));
         number=hint(box);
         if(page.rotate%180){
           const original=hint(page.getViewport({scale:1,rotation:0}));
           if(original!==null)number=number===null||original===number?original:null;
         }
       }catch{/* A text layer is optional. */}
     }
     check(signal);keep=true;
     return {c,w,h,rotation:page.rotate,number};
   }finally{page.cleanup();if(!keep)free(c);}
 }
 function info(p,c){
   const sm=scaled(c,270);
   try{
     p.ink=SheetScan.describe(pixels(sm));
     p.thumb=c.toDataURL('image/jpeg',.88);
     guard(p.thumb.startsWith('data:image/jpeg;'),'render');
     return p;
   }finally{free(sm);free(c);}
 }
 function sample(p){
   const c=canvas(...fit(p.w,p.h,520));
   SheetDemo.paint(p,c);return info(p,c);
 }
 async function photo(file,edge,signal){
   check(signal);
   let img;
   try{
     img=await createImageBitmap(file,{imageOrientation:'from-image'});
     check(signal);guard(img.width*img.height<=limits.pixels,'image');
     return scaled(img,Math.min(edge,Math.max(img.width,img.height)));
   }catch(e){if(e.reason)throw e;guard(false,'image');}
   finally{img?.close();}
 }
 function validate(files){
   guard(files.length>0&&files.length<=limits.source,'source');
   guard(files.every(f=>f&&f.size>0&&f.size<=limits.file)&&files.reduce((s,f)=>s+f.size,0)<=limits.bytes,'file');
 }
 async function read(files,{limit=limits.source,tick=()=>{},signal}={}){
   validate(files);check(signal);
   const pages=[];
   for(const [part,file] of files.entries()){
     check(signal);
     const head=new Uint8Array(await file.slice(0,1024).arrayBuffer());
     if(new TextDecoder('latin1').decode(head).includes('%PDF-')){
       await ready(signal);
       const doc=await open(file);
       try{
         guard(doc.numPages>0&&pages.length+doc.numPages<=limit,'source');
         guard(!doc.isPureXfa,'markup');
         for(let at=1;at<=doc.numPages;at++){
           check(signal);
           const {c,w,h,number,rotation}=await drawPdf(await doc.getPage(at),520,signal,true);
           const p={kind:'pdf',part:part+1,file,at,count:doc.numPages,w,h,number,rotation};
           pages.push(info(p,c));tick(part+1,files.length,at,doc.numPages);
           if(at%3===0)await tickFrame();
         }
       }finally{await Reader.close(doc);}
     }else{
       guard(pages.length<limit,'source');
       let meta;
       try{meta=PhotoFields.parse(await file.arrayBuffer());}
       catch{guard(false,'image');}
       guard(meta.width*meta.height<=limits.pixels,'image');
       const c=await photo(file,520,signal);
       const scale=841.89/Math.max(c.width,c.height);
       const p={kind:'image',part:part+1,file,at:1,count:1,w:c.width*scale,h:c.height*scale,number:null,rotation:0};
       sizeOf(p);pages.push(info(p,c));tick(part+1,files.length,1,1);await tickFrame();
     }
   }
   check(signal);return pages;
 }
 async function source(p,edge,signal){
   check(signal);
   if(p.kind==='sample'){
     const c=canvas(...fit(p.w,p.h,edge));SheetDemo.paint(p,c);return c;
   }
   if(p.kind==='image')return photo(p.file,edge,signal);
   const doc=await open(p.file);
   try{return (await drawPdf(await doc.getPage(p.at),edge,signal)).c;}
   finally{await Reader.close(doc);}
 }
 async function paint(p,signal){
   const c=await source(p,p.kind==='sample'?1440:3300,signal);
   try{
     const blob=await new Promise(r=>c.toBlob(r,'image/jpeg',.96));
     guard(blob,'image');check(signal);
     return PhotoFields.finishCanvas(await blob.arrayBuffer(),'JPEG',c.width,c.height).output;
   }finally{free(c);}
 }
 async function thumbnail(p,angle=0,edge=270){
   const img=new Image();img.src=p.thumb;await img.decode();
   const c=scaled(img,edge);
   if(!angle)return c;
   const out=rotated(c,angle);free(c);return out;
 }
 // Compare at low resolution after export, correcting for the requested turn.
 // Uniform pages may match each other. This cannot establish scan completeness.
 async function verify(result,pages,{signal,tick=()=>{}}={}){
   const {data,plan,dims}=result;
   const doc=await open(new Blob([data],{type:'application/pdf'}));
   let largest=0;
   try{
     guard(doc.numPages===plan.files.length,'mismatch');
     for(const [i,row] of plan.files.entries()){
       check(signal);
       const {c,w,h}=await drawPdf(await doc.getPage(i+1),270,signal);
       let target;
       try{
         guard(Math.abs(w-dims[i][0])<.06&&Math.abs(h-dims[i][1])<.06,'mismatch',{at:i+1});
         const actual=pixels(c);
         if(!row.code)guard(SheetScan.describe(actual).amount===0,'mismatch',{at:i+1});
         else{
           target=await thumbnail(pages.get(row.code),row.rotation);
           const aligned=canvas(c.width,c.height);white(aligned).drawImage(target,0,0,c.width,c.height);
           const truth=pixels(aligned);free(aligned);
           const delta=SheetScan.difference(truth,actual);
           guard(delta<=.055,'mismatch',{at:i+1});
           largest=Math.max(largest,delta);
         }
       }finally{free(c);free(target);}
       tick(i+1,doc.numPages);
       if(i%4===0)await tickFrame();
     }
     check(signal);return {checked:doc.numPages,largest};
   }finally{await Reader.close(doc);}
 }
 return {read,ready,sample,source,paint,thumbnail,rotated,free,verify,validate};
})();
