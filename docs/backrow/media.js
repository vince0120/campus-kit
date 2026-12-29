'use strict';
const RowMedia=(()=>{
 const G=RowGeometry,{guard}=G;
 const caps={pages:200,bytes:64*1024*1024,runs:120000,areas:20};
 const check=signal=>guard(!signal?.aborted,'cancel');
 async function ready(signal){
   check(signal);
   if(!SheetBoot.ready())guard(await SheetBoot.start(),'libs');
   check(signal);
 }
 const canvas=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c;};
 const release=c=>{if(c)c.width=c.height=1;};
 function white(c){
   const g=c.getContext('2d',{alpha:false});
   g.fillStyle='#fff';g.fillRect(0,0,c.width,c.height);g.imageSmoothingQuality='high';
   return g;
 }
 function demo(en,image=false){
   const p=RowDemo.create(en,image);
   if(image){
     const c=canvas(960,540);p.draw(white(c));p.kind='image';p.photo=c;
   }
   return {kind:'demo',pages:[p],image};
 }
 async function dispose(book){
   if(!book)return;
   if(book.doc)await Reader.close(book.doc);
   if(book.photo)book.photo.close();
   if(book.kind==='demo'&&book.image)release(book.pages[0].photo);
 }
 async function load(file,{signal,step=()=>{}}={}){
   check(signal);guard(file?.size>0&&file.size<=caps.bytes,'size');
   const head=new TextDecoder('latin1').decode(await file.slice(0,1024).arrayBuffer());
   if(!head.includes('%PDF-')){
     let photo;
     try{
       PhotoFields.parse(new Uint8Array(await file.arrayBuffer()));
       check(signal);
       photo=await createImageBitmap(file,{imageOrientation:'from-image'});
       check(signal);
       const dims=RowText.dimensions(photo);
       return {kind:'image',photo,pages:[{...dims,kind:'image',photo,runs:[],skipped:0}]};
     }catch(e){
       photo?.close();check(signal);throw Error('image');
     }
   }
   await ready(signal);
   let doc;
   try{doc=await Reader.open(file);}catch{throw Error('pdf');}
   const pages=[];
   try{
     guard(!doc.isPureXfa&&doc.numPages>0&&doc.numPages<=caps.pages,'pages');
     let total=0;
     for(let i=1;i<=doc.numPages;i++){
       check(signal);step(i,doc.numPages);
       const pg=await doc.getPage(i);
       try{
         const view=pg.getViewport({scale:1});
         let info;
         try{info=RowText.page(view,await pg.getTextContent());}
         catch{info={...RowText.dimensions(view),runs:[],skipped:0,unavailable:true};}
         total+=info.runs.length;
         guard(total<=caps.runs,'dense');
         pages.push({...info,kind:'pdf',doc,num:i});
       }finally{pg.cleanup();}
     }
     check(signal);
     return {kind:'pdf',doc,pages};
   }catch(e){await Reader.close(doc);check(signal);throw e;}
 }
 // Render only the requested window. A small PDF crop is painted from
 // its source at the output resolution, not enlarged from a thumbnail.
 async function surface(page,s,area=G.full(),signal){
   check(signal);
   const pos=G.project(page,s,area);
   const c=canvas(Math.max(1,Math.round(pos.w)),Math.max(1,Math.round(pos.h)));
   const g=white(c),dx=-area.x*page.w*pos.scale,dy=-area.y*page.h*pos.scale;
   const matrix=[pos.scale,0,0,pos.scale,dx,dy];
   try{
     if(page.kind==='pdf'){
       const pg=await page.doc.getPage(page.num);
       try{
         guard(c.width*c.height<=4096000,'dimensions');check(signal);
         const work=pg.render({canvasContext:g,viewport:pg.getViewport({scale:1}),transform:matrix,annotationMode:0});
         const stop=()=>work.cancel();
         signal?.addEventListener('abort',stop,{once:true});
         try{await work.promise;}
         finally{signal?.removeEventListener('abort',stop);}
       }finally{pg.cleanup();}
     }else{
       g.save();g.setTransform(...matrix);
       if(page.kind==='demo')page.draw(g);else g.drawImage(page.photo,0,0);
       g.restore();
     }
     check(signal);return c;
   }catch(e){release(c);check(signal);throw Error('render');}
 }
 function frame(c,s,mark){
   const out=canvas(s.w,s.h),g=white(out);
   const offX=Math.floor((s.w-c.width)/2),offY=Math.floor((s.h-c.height)/2);
   g.fillStyle='#10161e';g.fillRect(0,0,s.w,s.h);g.drawImage(c,offX,offY);
   if(mark){
     const x=offX+mark.x*c.width,y=offY+mark.y*c.height,w=mark.w*c.width,h=mark.h*c.height;
     g.lineWidth=Math.max(5,s.h/130);g.strokeStyle='white';g.strokeRect(x,y,w,h);
     g.lineWidth=Math.max(3,s.h/235);g.strokeStyle='#e54428';g.strokeRect(x,y,w,h);
   }
   return out;
 }
 function put(dest,source){
   dest.width=source.width;dest.height=source.height;
   white(dest).drawImage(source,0,0);
 }
 function blob(c,mime='image/png'){
   return new Promise((resolve,reject)=>c.toBlob(v=>v?resolve(v):reject(Error('output')),mime,.94));
 }
 async function png(page,s,area,signal){
   const raw=await surface(page,s,area,signal);
   const c=frame(raw,s);release(raw);
   try{const out=await blob(c);check(signal);return out;}finally{release(c);}
 }
 async function pdf(book,list,s,{signal,step=()=>{}}={}){
   guard(list.length>=1&&list.length<=caps.areas,'areas');
   await ready(signal);
   const out=await PDFLib.PDFDocument.create({updateMetadata:false});
   const w=960,h=w/s.aspect;
   let bytes=0;
   for(const [i,v] of list.entries()){
     for(const overview of [true,false]){
       check(signal);
       const page=book.pages[v.index];guard(page,'page');
       const raw=await surface(page,s,overview?G.full():v.area,signal);
       const c=frame(raw,s,overview?v.area:null);release(raw);
       let img;
       try{
         const data=await blob(c,'image/jpeg');bytes+=data.size;
         guard(bytes<=64*1024*1024,'exportSize');
         img=await out.embedJpg(await data.arrayBuffer());
       }finally{release(c);}
       out.addPage([w,h]).drawImage(img,{x:0,y:0,width:w,height:h});
       step(i*2+(overview?1:2),list.length*2);
     }
   }
   check(signal);
   const data=await out.save({objectsPerTick:12});
   check(signal);
   const verify=await PDFLib.PDFDocument.load(data,{updateMetadata:false});
   guard(verify.getPageCount()===2*list.length&&verify.getPages().every(p=>
     Math.abs(p.getWidth()-w)<1e-4&&Math.abs(p.getHeight()-h)<1e-4),'output');
   check(signal);
   return new Blob([data],{type:'application/pdf'});
 }
 return {canvas,white,release,put,frame,demo,load,dispose,surface,blob,png,pdf,caps,check,ready};
})();
