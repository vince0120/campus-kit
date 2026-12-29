'use strict';
const PosterFiles=(()=>{
 const L=PosterLayout;
 const check=(ok,key)=>{if(!ok)throw Error(key);};
 const alive=signal=>check(!signal?.aborted,'cancel');
 const free=c=>{if(c)c.width=c.height=1;};
 const bytes=async(canvas,mime,quality=.96)=>{
   const blob=await new Promise(resolve=>canvas.toBlob(resolve,mime,quality));
   check(blob&&blob.size<=72*1024*1024,'pixels');
   return new Uint8Array(await blob.arrayBuffer());
 };
 function dimensions(w,h){
   check(Number.isFinite(w)&&Number.isFinite(h)&&w>0&&h>0&&Math.max(w,h)/Math.min(w,h)<=60,'shape');
 }
 function canvas(w,h){
   const c=document.createElement('canvas');
   c.width=Math.max(1,Math.round(w));c.height=Math.max(1,Math.round(h));
   const ctx=c.getContext('2d',{alpha:false});
   check(ctx,'pixels');ctx.fillStyle='#fff';ctx.fillRect(0,0,c.width,c.height);
   return [c,ctx];
 }
 async function render(page,width,height,q,signal){
   alive(signal);
   const base=page.getViewport({scale:1});
   const scale=Math.max(width/(q.w*base.width),height/(q.h*base.height));
   const view=page.getViewport({scale});
   check(view.width*view.height<2800000000&&width*height<=22000000&&Math.max(width,height)<=11000,'pixels');
   const [c,ctx]=canvas(width,height);
   const sx=c.width/(q.w*view.width),sy=c.height/(q.h*view.height);
   const task=page.render({canvasContext:ctx,viewport:view,annotationMode:0,background:'rgb(255,255,255)',
     transform:[sx,0,0,sy,-q.x*view.width*sx,-q.y*view.height*sy]});
   const abort=()=>task.cancel();
   signal?.addEventListener('abort',abort,{once:true});
   try{await task.promise;alive(signal);return c;}
   catch(e){free(c);alive(signal);throw Error('render');}
   finally{signal?.removeEventListener('abort',abort);}
 }
 async function image(file,signal){
   check(file.size<=30*1024*1024,'photo');
   const raw=new Uint8Array(await file.arrayBuffer());
   let meta;
   try{meta=PhotoFields.parse(raw);}catch{throw Error('photo');}
   alive(signal);dimensions(meta.width,meta.height);
   check(meta.width*meta.height<=24000000,'pixels');
   const img=await createImageBitmap(file,{imageOrientation:'from-image'});
   let preview,big;
   try{
     const {width,height}=img;
     const [full,ctx]=canvas(width,height);big=full;
     ctx.drawImage(img,0,0);
     const k=Math.min(1,1600/Math.max(width,height));
     const [small,cx]=canvas(width*k,height*k);preview=small;
     cx.imageSmoothingQuality='high';cx.drawImage(img,0,0,small.width,small.height);
     const lossless=meta.format==='PNG'||(meta.format==='WebP'&&width*height<=6000000);
     const encoded=await bytes(full,lossless?'image/png':'image/jpeg',.975);
     alive(signal);
     return {mode:'image',type:lossless?'png':'jpg',bytes:encoded,preview,
       w:width*25.4/300,h:height*25.4/300,pixels:{width,height},num:1,count:1,name:file.name};
   }catch(e){free(preview);throw e;}
   finally{free(big);img.close();}
 }
 async function select(file,num=1,signal){
   check(file?.size>0,'file');alive(signal);
   const head=new Uint8Array(await file.slice(0,1024).arrayBuffer());
   const pdf=new TextDecoder('latin1').decode(head).includes('%PDF-');
   if(!pdf)return image(file,signal);
   check(file.size<=64*1024*1024,'pdfSize');
   let doc,page,preview;
   try{
     doc=await Reader.open(file);
     check(doc.numPages>=1&&doc.numPages<=500,'pdfSize');
     check(Number.isInteger(num)&&num>0&&num<=doc.numPages,'number');
     page=await doc.getPage(num);alive(signal);
     const {width,height}=page.getViewport({scale:1});
     dimensions(width,height);
     check(Math.max(width,height)<=L.MM*30000&&Math.min(width,height)>=L.MM,'shape');
     const k=1600/Math.max(width,height);
     preview=await render(page,width*k,height*k,{x:0,y:0,w:1,h:1},signal);
     let annotations=false;
     try{annotations=(await page.getAnnotations({intent:'display'})).length>0;}catch{annotations=true;}
     alive(signal);
     return {mode:'vector',file,name:file.name,num,count:doc.numPages,w:width/L.MM,h:height/L.MM,
       annotations,preview};
   }catch(e){
     free(preview);
     if(e.name==='PasswordException')throw Error('password');
     if(['shape','pixels','number','pdfSize','cancel','render'].includes(e.message))throw e;
     throw Error('pdf');
   }finally{page?.cleanup();if(doc)await Reader.close(doc);}
 }
 async function output(src,plan,ids,mode,options={}){
   if(src.mode==='image')return PosterPDF.compose(src,plan,ids,options);
   if(mode==='vector'){
     try{return await PosterPDF.compose(src,plan,ids,options);}
     catch(e){
       if(['output','cancel','blank','selection'].includes(e.message))throw e;
       throw Error('vector');
     }
   }
   check(['150','240','300'].includes(mode),'mode');
   const dpi=Number(mode);
   let doc,page;
   try{
     doc=await Reader.open(src.file);page=await doc.getPage(src.num);
     const paint=async(tile,signal)=>{
       const w=tile.window.w*dpi/25.4,h=tile.window.h*dpi/25.4;
       const c=await render(page,w,h,tile.normalized,signal);
       try{return await bytes(c,'image/jpeg',.97);}
       finally{free(c);}
     };
     return await PosterPDF.compose({mode:'raster',render:paint},plan,ids,options);
   }finally{page?.cleanup();if(doc)await Reader.close(doc);}
 }
 return {select,free,output};
})();
