'use strict';
const Imposition=(()=>{
 const P=typeof module!=='undefined'?require('./vendor/pdf-lib.js'):PDFLib;
 const H=typeof module!=='undefined'?require('./layout.js'):Handout;
 const {PDFDocument,PDFName,StandardFonts,rgb,degrees}=P;
 const {mm}=H;
 const border=rgb(.72,.78,.81),ink=rgb(.22,.32,.38),rules=rgb(.69,.76,.8);
 function check(signal){
   if(signal?.aborted)throw Error('已取消排版');
 }
 function clip(page){
   const a=page.getMediaBox(),b=page.getCropBox();
   const box={left:Math.max(a.x,b.x),bottom:Math.max(a.y,b.y),
     right:Math.min(a.x+a.width,b.x+b.width),top:Math.min(a.y+a.height,b.y+b.height)};
   if(!(box.right>box.left&&box.top>box.bottom))throw Error('页面裁剪框无效，可改用图像模式');
   return box;
 }
 function frame(out,target){
   out.drawRectangle({x:target.left,y:target.bottom,width:target.w,height:target.h,borderWidth:.5,borderColor:border});
 }
 function mark(out,slot,config,font){
   const {label,writing}=slot;
   if(config.number)out.drawText(slot.tag+' - '+slot.page,{x:label.x,y:label.y,size:8,font,color:ink});
   if(writing&&config.lines){
     const {x,y,w,h}=writing;
     const count=Math.max(2,Math.floor(h/(8*mm)));
     for(let i=0;i<count;i++){
       const at=y+(i+.25)*h/count;
       out.drawLine({start:{x,y:at},end:{x:x+w,y:at},thickness:.43,color:rules});
     }
   }
 }
 async function original(file,source,out,draw,progress,signal){
   const input=await PDFDocument.load(await file.arrayBuffer(),{updateMetadata:false});
   check(signal);
   const info=new Map(),pages=[],boxes=[];
   let annotated=0;
   for(const n of source.pages){
     const src=input.getPage(n-1);
     const box=clip(src),rotation=src.getRotation().angle;
     if(src.node.Annots()?.size())annotated++;
     // Do not copy links, annotations, actions or page-level metadata into the form.
     // The input is a disposable in-memory document. The user's file is unchanged.
     for(const key of src.node.keys()){
       if(!['Type','Parent','Resources','Contents','MediaBox','CropBox','Rotate'].includes(key.decodeText()))src.node.delete(key);
     }
     const at=src.node.Contents()?pages.length:-1;
     info.set(n,{rotation,width:box.right-box.left,height:box.top-box.bottom,at});
     if(at<0)continue;
     pages.push(src);boxes.push(box);
   }
   const refs=await out.embedPages(pages,boxes);
   for(const [i,n] of source.pages.entries()){
     check(signal);
     const match=info.get(n);
     if(match.at>=0){
       const embedded=refs[match.at];
       await embedded.embed();
       draw(n,match,(dest,t)=>dest.drawPage(embedded,{x:t.x,y:t.y,
         xScale:t.factor,yScale:t.factor,rotate:degrees(-t.turn)}));
     }else draw(n,match,()=>{});
     await progress(i);
   }
   return annotated;
 }
 // Raster mode paints only the visible page with annotations disabled.
 async function bitmap(file,source,out,draw,progress,signal,slotFor){
   const input=await Reader.open(file);
   try{
     const canvas=document.createElement('canvas');
     for(const [i,n] of source.pages.entries()){
       check(signal);
       const page=await input.getPage(n);
       try{
         const base=page.getViewport({scale:1}),box=slotFor(n).box;
         const target=H.fit(box,base.width,base.height,0);
         const view=page.getViewport({scale:target.factor*180/72});
         canvas.width=Math.max(1,Math.round(view.width));canvas.height=Math.max(1,Math.round(view.height));
         const ctx=canvas.getContext('2d',{alpha:false});
         const job=page.render({canvasContext:ctx,viewport:view,annotationMode:0,background:'#fff'});
         const cancel=()=>job.cancel();signal?.addEventListener('abort',cancel,{once:true});
         try{await job.promise;}finally{signal?.removeEventListener('abort',cancel);}
         check(signal);
         const raw=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',.95));
         if(!raw)throw Error('图片编码失败，请缩小页数');
         const jpeg=await out.embedJpg(await raw.arrayBuffer());
         await jpeg.embed();
         draw(n,{width:base.width,height:base.height,rotation:0},(dest,t)=>
           dest.drawImage(jpeg,{x:t.left,y:t.bottom,width:t.w,height:t.h}));
       }finally{page.cleanup();canvas.width=canvas.height=1;}
       await progress(i);
     }
   }finally{await Reader.close(input);}
   return 0;
 }
 async function write(document){
   const bytes=await document.save({addDefaultPage:false,objectsPerTick:96});
   if(bytes.length>H.limits.out)throw Error('输出超过 128 MiB，请减少页数或选择保留原页模式');
   return bytes;
 }
 function init(){
   return PDFDocument.create({updateMetadata:false});
 }
 async function compose(files,z,{progress=()=>{},signal}={}){
   check(signal);
   const out=await init();
   const font=await out.embedFont(StandardFonts.Helvetica);
   const {config}=z;
   const bySource=z.sources.map(()=>new Map());
   for(const f of z.faces){
     const {w,h,footer}=f.geometry;
     const dest=out.addPage([w,h]);
     if(f.blank)continue;
     for(const entry of f.entries){
       mark(dest,entry,config,font);
       bySource[entry.source].set(entry.page,{entry,dest});
     }
     if(config.number){
       const text=f.number+' / '+z.faces.length;
       dest.drawText(text,{x:footer.x+footer.width-font.widthOfTextAtSize(text,8),y:footer.y,size:8,font,color:ink});
     }
   }
   let done=0,annotated=0;
   for(const [idx,source] of z.sources.entries()){
     check(signal);
     function draw(n,dim,paint){
       const {entry,dest}=bySource[idx].get(n);
       const t=H.fit(entry.box,dim.width,dim.height,dim.rotation);
       paint(dest,t);
       if(config.border)frame(dest,t);
     }
     const tick=async()=>{
       check(signal);progress(++done,z.selected);
       if(done%5===0)await new Promise(resolve=>setTimeout(resolve,0));
     };
     try{
       const process=config.format==='vector'?original:bitmap;
       annotated+=await process(files[idx],source,out,draw,tick,signal,n=>bySource[idx].get(n).entry);
     }catch(e){
       check(signal);
       const hint=config.format==='vector'?'保留原页失败，请试用图像模式。':'无法绘制部分页面，请检查源文件。';
       throw Error(source.tag+' · '+hint);
     }
   }
   check(signal);
   const bytes=await write(out);check(signal);
   return {bytes,annotated};
 }
 async function split(bytes,z,part){
   if(part==='all')return bytes;
   const sequence=H.subset(z,part);
   const original=await PDFDocument.load(bytes,{updateMetadata:false});
   if(original.getPageCount()!==z.faces.length)throw Error('页数与排版不符，请重新生成');
   const out=await init();
   const copies=await out.copyPages(original,sequence.filter(Boolean).map(n=>n-1));
   let i=0;
   for(const n of sequence){
     if(n)out.addPage(copies[i++]);
     else out.addPage(H.paper[z.config.paper]);
   }
   return write(out);
 }
 return {compose,split,clip};
})();
if(typeof module!=='undefined')module.exports=Imposition;
