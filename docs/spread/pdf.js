'use strict';
const SpreadPdf=(()=>{
 const {check,sizeOK,gray,analyze}=SplitPlan;
 const {PDFDocument,degrees}=PDFLib;
 const MAX_SIZE=48*1024*1024,MAX_PAGES=240;
 const active=signal=>check(!signal?.aborted,'cancel');
 const free=canvas=>{if(canvas)canvas.width=canvas.height=1;};
 const next=()=>new Promise(resolve=>setTimeout(resolve,0));
 function upright(page,turn){
   const rotation=(page.rotate+turn+360)%360;
   const {width:w,height:h}=page.getViewport({scale:1,rotation});
   check(sizeOK(w,h)&&[0,90,180,270].includes(rotation),'dimensions');
   return {rotation,w,h};
 }
 // Rendering a single visible panel avoids double resolution costs for
 // narrow columns. Keep a strict bound on both scale and total pixels.
 async function paint(page,turn,box,long,signal,dpi=0){
   active(signal);
   const {rotation,w,h}=upright(page,turn);
   const {left=0,top=0,width=w,height=h}=box||{};
   const scale=Math.min(long/Math.max(width,height),Math.sqrt(7800000/(width*height)),
     dpi?dpi/72:Infinity,12000/Math.max(w,h));
   const viewport=page.getViewport({scale,rotation});
   const canvas=document.createElement('canvas');
   canvas.width=Math.max(1,Math.round(width*scale));canvas.height=Math.max(1,Math.round(height*scale));
   const context=canvas.getContext('2d',{alpha:false,willReadFrequently:true});
   const task=page.render({canvasContext:context,viewport,annotationMode:0,background:'rgb(255,255,255)',
     transform:[1,0,0,1,-left*scale,-top*scale]});
   const cancel=()=>task.cancel();
   signal?.addEventListener('abort',cancel,{once:true});
   try{await task.promise;active(signal);}
   catch(e){free(canvas);active(signal);throw e;}
   finally{signal?.removeEventListener('abort',cancel);}
   return {canvas,context};
 }
 const pixels=({canvas,context})=>gray(context.getImageData(0,0,canvas.width,canvas.height).data,canvas.width,canvas.height);
 async function inspect(doc,index,turn,signal){
   active(signal);
   const page=await doc.getPage(index+1);
   let render;
   try{
     const {w,h}=upright(page,turn);
     render=await paint(page,turn,null,800,signal);
     const {canvas}=render;
     const hint=analyze(pixels(render),canvas.width,canvas.height);
     const unit=page.userUnit,rotation=page.rotate;
     const thumb=document.createElement('canvas');
     const scale=146/Math.max(canvas.width,canvas.height);
     thumb.width=Math.max(1,Math.round(canvas.width*scale));
     thumb.height=Math.max(1,Math.round(canvas.height*scale));
     thumb.getContext('2d').drawImage(canvas,0,0,thumb.width,thumb.height);
     const url=thumb.toDataURL('image/jpeg',.75);free(thumb);
     return {turn,w,h,unit,rotation,url,hint,...hint};
   }finally{free(render?.canvas);page.cleanup();}
 }
 async function open(file,update,signal){
   check(file.size>0&&file.size<=MAX_SIZE,'size');
   check(/\.pdf$/i.test(file.name),'file');
   let doc;
   try{
     doc=await Reader.open(file);active(signal);
     check(doc.numPages>=1&&doc.numPages<=MAX_PAGES,'pages');
     const rows=[];
     for(let i=0;i<doc.numPages;i++){
       active(signal);update(i+1,doc.numPages);
       rows.push(await inspect(doc,i,0,signal));
       if(i%4===0)await next();
     }
     active(signal);
     return {doc,file,rows};
   }catch(e){
     if(doc)await Reader.close(doc);
     if(e?.name==='PasswordException')throw {code:'password'};
     throw e;
   }
 }
 async function show(doc,index,turn,box,long,signal){
   const page=await doc.getPage(index+1);
   try{return (await paint(page,turn,box,long,signal)).canvas;}
   finally{page.cleanup();}
 }

 // The original form is embedded once per source page. A narrower physical
 // output page and translation clip it. Data outside that page can survive.
 async function original(book,parts,out,progress,signal){
   const src=await PDFDocument.load(await book.file.arrayBuffer(),{updateMetadata:false});
   active(signal);
   const list=[],areas=[],map=new Map();
   for(const {source:i} of parts){
     if(map.has(i))continue;
     const page=src.getPage(i),row=book.rows[i];
     const m=page.getMediaBox(),b=page.getCropBox();
     const box={left:Math.max(m.x,b.x),bottom:Math.max(m.y,b.y),
       right:Math.min(m.x+m.width,b.x+b.width),top:Math.min(m.y+m.height,b.y+b.height)};
     const rotation=(row.rotation+row.turn+360)%360;
     const x=(box.right-box.left)*row.unit,y=(box.top-box.bottom)*row.unit;
     const swap=rotation%180!==0;
     check(Math.abs((swap?y:x)-row.w)<.02&&Math.abs((swap?x:y)-row.h)<.02,'vector');
     for(const k of page.node.keys())if(!['Type','Parent','Resources','Contents','MediaBox','CropBox','Rotate'].includes(k.decodeText()))page.node.delete(k);
     const idx=page.node.Contents()?list.length:-1;
     if(idx>=0){areas.push(box);list.push(page);}
     map.set(i,{idx,rotation,unit:row.unit});
   }
   const embedded=list.length?await out.embedPages(list,areas):[];
   for(let j=0;j<parts.length;j++){
     active(signal);progress('write',j+1,parts.length);
     const part=parts[j],i=part.source,row=book.rows[i];
     const dest=out.addPage([part.width,part.height]);
     const {idx,rotation,unit}=map.get(i);
     if(idx>=0){
       const form=embedded[idx];
       await form.embed();
       dest.drawPage(form,{x:([180,270].includes(rotation)?row.w:0)-part.left,
         y:([90,180].includes(rotation)?row.h:0)-(row.h-part.height-part.top),
         rotate:degrees(-rotation),xScale:unit,yScale:unit});
     }
     if(j%6===0)await next();
   }
 }
 async function raster(book,parts,out,progress,signal){
   let size=0;
   for(const part of parts){
     active(signal);progress('write',part.n,parts.length);
     const page=await book.doc.getPage(part.source+1);
     let canvas;
     try{
       const render=await paint(page,part.turn,part,2900,signal,185);
       canvas=render.canvas;
       const blob=await new Promise(done=>canvas.toBlob(done,'image/jpeg',.93));
       check(blob&&blob.type==='image/jpeg','image');
       size+=blob.size;check(size<=148*1024*1024,'output');
       const jpg=await out.embedJpg(await blob.arrayBuffer());
       out.addPage([part.width,part.height]).drawImage(jpg,{x:0,y:0,width:part.width,height:part.height});
     }finally{free(canvas);page.cleanup();}
   }
 }
 async function write(book,parts,bitmap,progress,signal){
   check(parts.length,'none');active(signal);
   const out=await PDFDocument.create();
   out.setTitle('CampusKit | Spread Reader');out.setCreator('CampusKit');
   if(bitmap)await raster(book,parts,out,progress,signal);
   else try{await original(book,parts,out,progress,signal);}
   catch(e){active(signal);throw {code:'vector'};}
   active(signal);progress('save',0,0);
   const data=await out.save({objectsPerTick:45,addDefaultPage:false});
   active(signal);check(data.byteLength<=160*1024*1024,'output');
   const blob=new Blob([data],{type:'application/pdf'});
   // Reopen with another library and verify each physical page size. A
   // successful file check is not a guarantee of correct visual splitting.
   let doc;
   try{
     doc=await Reader.open(blob);
     check(doc.numPages===parts.length,'verify');
     for(const part of parts){
       active(signal);progress('verify',part.n,parts.length);
       const page=await doc.getPage(part.n);
       const {width,height}=page.getViewport({scale:1});
       check(Math.abs(width-part.width)<.03&&Math.abs(height-part.height)<.03,'verify');
       page.cleanup();
     }
   }finally{if(doc)await Reader.close(doc);}
   return blob;
 }
 return {MAX_SIZE,MAX_PAGES,inspect,open,show,free,write};
})();
