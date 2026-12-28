'use strict';
// Read only PDF page text and render the visible page area to an opaque
// image on demand. Never copy attachments, actions or invisible PDF text.
const SlidePages=(()=>{
 const check=(ok,key)=>{if(!ok)throw Error(key);};
 async function open(file,progress=()=>{},signal){
   check(file&&file.size<=100*1048576,'pdfSize');
   let doc;
   try{
     doc=await Reader.open(file);
     check(doc.numPages>0&&doc.numPages<=320,'pdfSize');
     const pages=[];
     let budget=0;
     for(let i=0;i<doc.numPages;i++){
       signal?.throwIfAborted();
       const page=await doc.getPage(i+1);
       try{
         const v=page.getViewport({scale:1}),width=v.width,height=v.height;
         check(Number.isFinite(width+height)&&Math.min(width,height)>0&&Math.max(width/height,height/width)<12,'dimensions');
         let text='',warning=false;
         try{text=Reader.text((await page.getTextContent()).items).slice(0,24000);}
         catch{warning=true;}
         check((budget+=text.length)<3600000,'pdfSize');
         pages.push({width,height,text,warning});
       }finally{page.cleanup();}
       progress(i+1,doc.numPages);
     }
     return {doc,pages};
   }catch(e){
     if(doc)await Reader.close(doc);
     if(e.name==='PasswordException')throw Error('password');
     if(['pdfSize','dimensions'].includes(e.message)||signal?.aborted)throw e;
     throw Error('pdf');
   }
 }
 async function picture(source,j,side=1080,signal){
   const {width,height}=source.pages[j];
   const page=await source.doc.getPage(j+1);
   const canvas=document.createElement('canvas');
   try{
     signal?.throwIfAborted();
     const viewport=page.getViewport({scale:side/Math.max(width,height)});
     canvas.width=Math.ceil(viewport.width);canvas.height=Math.ceil(viewport.height);
     const canvasContext=canvas.getContext('2d',{alpha:false});
     const job=page.render({canvasContext,viewport,annotationMode:0,background:'rgb(255,255,255)'});
     const cancel=()=>job.cancel();
     signal?.addEventListener('abort',cancel,{once:true});
     try{await job.promise;}finally{signal?.removeEventListener('abort',cancel);}
     signal?.throwIfAborted();
     const file=await new Promise(r=>canvas.toBlob(r,'image/jpeg',.94));
     check(file?.size,'image');
     return {file,width:canvas.width,height:canvas.height};
   }finally{
     canvas.width=canvas.height=1;
     page.cleanup();
   }
 }
 return {open,picture};
})();
