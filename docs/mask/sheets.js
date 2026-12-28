'use strict';
const Sheets=(()=>{
 const R=Recall,C=R.LIMITS;
 const canvas=(width,height)=>{
   const c=document.createElement('canvas');
   c.width=width;c.height=height;
   return c;
 };
 function check(signal){if(signal?.aborted)throw Error('cancel');}
 async function sha256(buffer){
   if(!globalThis.crypto?.subtle)return null;
   const digest=new Uint8Array(await crypto.subtle.digest('SHA-256',buffer));
   return Array.from(digest,b=>b.toString(16).padStart(2,'0')).join('');
 }
 async function annotations(doc,signal,progress){
   // PDF.js AnnotationType.HIGHLIGHT = 9. One worker request also gives the
   // zero-based page index. Loading page viewports only where needed matters
   // for long sets of notes that contain just a handful of highlights.
   const list=await doc.getAnnotationsByType(new Set([9]),new Set());
   const marks=[],views=new Map();
   let skipped=0,total=0;
   for(let j=0;j<list.length;j++){
     check(signal);
     const item=list[j],n=item.pageIndex+1;
     if(!Number.isInteger(n)||n<1||n>doc.numPages){skipped++;continue;}
     if(!views.has(n)){
       const page=await doc.getPage(n);
       try{views.set(n,page.getViewport({scale:1}));}
       finally{page.cleanup();}
       progress?.(j+1,list.length);
     }
     const mark=R.fromAnnotation(item,views.get(n),n);
     if(!mark){skipped++;continue;}
     marks.push(mark);total+=mark.boxes.length;
     if(total>C.boxes||marks.length>C.marks)throw Error('limit');
   }
   R.limits(marks,doc.numPages);
   // The worker can finish the last page before page two. Preserve the
   // annotation order within a page, but make the saved layout page-ordered.
   marks.sort((a,b)=>a.page-b.page);
   return {marks,skipped};
 }
 async function open(file,signal,progress){
   if(!file?.size||file.size>C.bytes)throw Error('size');
   check(signal);
   const raw=new Uint8Array(await file.arrayBuffer());
   const key=await sha256(raw);
   check(signal);
   if(new TextDecoder('latin1').decode(raw.subarray(0,1024)).includes('%PDF-')){
     const doc=await Reader.open(file);
     try{
       if(doc.numPages>C.pages)throw Error('pages');
       check(signal);
       const {marks,skipped}=await annotations(doc,signal,progress);
       check(signal);
       return {doc,key,pages:doc.numPages,marks,skipped,close:()=>Reader.close(doc)};
     }catch(e){await Reader.close(doc);throw e;}
   }
   let info;
   try{info=PhotoFields.parse(raw);}catch{throw Error('picture');}
   if(!['JPEG','PNG','WebP'].includes(info.format))throw Error('picture');
   const picture=await createImageBitmap(file,{imageOrientation:'from-image'});
   if(signal?.aborted){picture.close();throw Error('cancel');}
   return {picture,key,pages:1,marks:[],skipped:0,close:()=>picture.close()};
 }
 async function render(source,n,signal){
   check(signal);
   const image=source.picture,page=image?null:await source.doc.getPage(n);
   try{
     const {width:w,height:h}=image||page.getViewport({scale:1});
     if(!(Math.min(w,h)>0&&Math.max(w/h,h/w)<=10))throw Error('ratio');
     const scale=Math.min(image?1:Infinity,2400/Math.max(w,h),Math.sqrt(4400000/(w*h)));
     const view=page?.getViewport({scale});
     const w1=Math.ceil(view?.width??(w*scale)),h1=Math.ceil(view?.height??(h*scale));
     if(Math.min(w1,h1)<24)throw Error('ratio');
     const result=canvas(w1,h1),ctx=result.getContext('2d',{alpha:false});
     ctx.fillStyle='#fff';ctx.fillRect(0,0,w1,h1);
     if(page){
       // Keep comments, links and PDF annotation appearances off the page.
       const task=page.render({canvasContext:ctx,viewport:view,annotationMode:0,
         transform:[w1/view.width,0,0,h1/view.height,0,0],background:'#ffffff'});
       const abort=()=>task.cancel();
       signal?.addEventListener('abort',abort,{once:true});
       try{await task.promise;}finally{signal?.removeEventListener('abort',abort);}
     }else{
       ctx.imageSmoothingQuality='high';
       ctx.drawImage(image,0,0,w1,h1);
     }
     check(signal);
     return result;
   }finally{page?.cleanup();}
 }
 function paint(base,cards,{mode='quiz',active=0,show=false}={}){
   // Composite entirely off the page. In quiz mode, the visible canvas only
   // ever receives the finished pixels. A div hiding selectable text would
   // still leave that text searchable and available to the clipboard.
   const {width:w,height:h}=base;
   const result=canvas(w,h),c=result.getContext('2d',{alpha:false});
   c.drawImage(base,0,0);
   const px=Math.max(1,Math.round(Math.min(w,h)*.0022));
   const key=mode==='key',paper=mode==='paper';
   function boxes(card){
     return card.boxes.map(b=>R.pixelRect(b,w,h));
   }
   const visible=card=>key||(show&&active===card.number);
   // Paint revealed areas first, so no border or number can punch through
   // a neighbouring, still-hidden answer.
   for(const card of cards.filter(visible)){
     for(const [x,y,bw,bh] of boxes(card)){
       c.fillStyle='#43caa524';c.fillRect(x,y,bw,bh);
       c.strokeStyle='#067458';c.lineWidth=px;c.strokeRect(x,y,bw,bh);
       if(key){
         const s=Math.min(26,Math.floor(Math.min(w,h)/50),Math.floor(bh*.86));
         if(s<9)continue;
         const tw=Math.ceil(s*(.8+String(card.number).length*.6));
         // The key is a reading copy. Do not print a label over another
         // answer or a preceding word in dense lecture notes.
         const left=[x-tw-2,x+bw+2].find(l=>{
           if(l<0||l+tw>w||y+s+2>h)return false;
           if(cards.some(other=>boxes(other).some(([a,b,d,e])=>a<l+tw&&a+d>l&&b<y+s+2&&b+e>y)))return false;
           const data=c.getImageData(l,y,tw,s+2).data;
           for(let i=0;i<data.length;i+=4)if(Math.min(data[i],data[i+1],data[i+2])<200)return false;
           return true;
         });
         if(left===undefined)continue;
         c.fillStyle='#075748';c.fillRect(left,y,tw,s+2);
         c.font='bold '+Math.floor(s*.81)+'px sans-serif';c.textAlign='center';c.textBaseline='middle';
         c.fillStyle='white';c.fillText(card.number,left+tw/2,y+s/2+2,tw);
       }
     }
   }
   for(const card of cards.filter(card=>!visible(card))){
     const focus=card.number===active;
     for(const [x,y,bw,bh] of boxes(card)){
       c.fillStyle=paper?'#ffffff':focus?'#145e51':'#e3e8eb';
       c.fillRect(x,y,bw,bh);
       const lw=Math.min(px,Math.floor(Math.min(bw,bh)/3));
       if(lw>0){
         c.strokeStyle=paper?'#42585c':focus?'#064e39':'#99aeb6';
         c.lineWidth=lw;c.strokeRect(x+lw/2,y+lw/2,bw-lw,bh-lw);
       }
       const s=Math.floor(Math.min(bh*(paper ? .46 : .65),bw/Math.max(1,String(card.number).length*.86),Math.min(w,h)/30));
       if(s<6)continue;
       c.font='bold '+s+'px sans-serif';c.textAlign=paper?'left':'center';c.textBaseline='middle';
       c.fillStyle=paper?'#456061':focus?'#efffc7':'#3f535f';
       c.fillText(card.number,paper?x+2*lw:x+bw/2,y+bh/2,Math.max(1,bw-4*lw));
     }
   }
   return result;
 }
 async function jpeg(c,quality=.95){
   const data=await new Promise(resolve=>c.toBlob(resolve,'image/jpeg',quality));
   if(!data)throw Error('export');
   return new Uint8Array(await data.arrayBuffer());
 }
 async function worksheet(source,cards,key,signal,progress){
   const {PDFDocument,StandardFonts,rgb}=PDFLib;
   const out=await PDFDocument.create();
   const font=await out.embedFont(StandardFonts.HelveticaBold);
   const pages=[...new Set(cards.map(card=>card.page))].sort((a,b)=>a-b);
   if(!pages.length||pages.length>80)throw Error('sheetLimit');
   let bytes=0;
   for(const [i,n] of pages.entries()){
     check(signal);
     progress?.(i+1,pages.length);
     const base=await render(source,n,signal);
     const clean=paint(base,cards.filter(c=>c.page===n),{mode:key?'key':'paper'});
     base.width=1;
     const wide=clean.width>clean.height;
     const [w,h]=wide?[842,595]:[595,842];
     const blob=await jpeg(clean);clean.width=1;
     bytes+=blob.length;
     check(signal);
     if(bytes>60*1024*1024)throw Error('sheetLimit');
     const image=await out.embedJpg(blob);
     const {width,height}=image.scaleToFit(w-44,h-68);
     const page=out.addPage([w,h]);
     const title='Recall Sheet    /    '+(key?'Answer key':'Practice')+'    /    p. '+n;
     page.drawText(title,{font,size:10,x:22,y:h-26,color:rgb(.09,.29,.25)});
     page.drawImage(image,{x:(w-width)/2,y:18+(h-68-height)/2,width,height});
     await new Promise(resolve=>setTimeout(resolve,0));
   }
   const data=await out.save({useObjectStreams:true});
   check(signal);
   return data;
 }
 return {open,render,paint,worksheet,jpeg,canvas,sha256};
})();
