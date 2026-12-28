'use strict';
const ScanFiles=(()=>{
 const I=ScanIndex,G=ScanGeometry,{check}=I;
 const active=signal=>check(!signal?.aborted,'cancel');
 const free=c=>{if(c)c.width=c.height=1;};
 const make=(w,h)=>{
   const canvas=Object.assign(document.createElement('canvas'),{width:w,height:h});
   const ctx=canvas.getContext('2d',{alpha:false,willReadFrequently:true});
   check(ctx,'image');ctx.fillStyle='white';ctx.fillRect(0,0,w,h);ctx.imageSmoothingQuality='high';
   return {canvas,ctx};
 };
 async function close(book){
   if(book)await Promise.allSettled(book.docs.map(d=>Reader.close(d)));
 }
 async function open(files,signal){
   check(files.length>=1&&files.length<=20,'count');
   check(files.reduce((n,f)=>n+f.size,0)<=64*1024*1024,'total');
   const docs=[],rows=[];
   try{
     for(const [fileIndex,file] of files.entries()){
       active(signal);
       const pdf=/\.pdf$/iu.test(file.name);
       check(file.size>0&&file.size<=(pdf?48:24)*1024*1024,'size');
       let doc=null,meta=null;
       if(pdf){
         check(docs.length<4,'count');
         try{doc=await Reader.open(file);}catch(e){throw {code:e?.name==='PasswordException'?'password':'pdf'};}
         docs.push(doc);
       }else{
         try{meta=PhotoFields.parse(await file.arrayBuffer(),true);}
         catch{throw {code:'format'};}
       }
       const n=doc?doc.numPages:1;
       check(n>0&&rows.length+n<=200,'pages');
       for(let number=1;number<=n;number++)rows.push({fileIndex,file,doc,meta,number,settings:G.defaults(),result:null});
     }
     active(signal);return {docs,rows,demo:false};
   }catch(e){await close({docs});throw e;}
 }
 function dimensions(w,h,pdf){
   check(Number.isFinite(w+h)&&Math.min(w,h)>=(pdf?12:28)&&Math.max(w,h)<=14400&&Math.max(w/h,h/w)<=12,'dimensions');
   const edge=3200;
   const ratio=Math.min(edge/Math.max(w,h),Math.sqrt(7400000/(w*h)),pdf?4:1);
   return {w:Math.round(w*ratio),h:Math.round(h*ratio),ratio};
 }
 async function original(row,turn,signal){
   active(signal);
   if(row.doc){
     const page=await row.doc.getPage(row.number);
     let work;
     try{
       active(signal);
       const rotation=(page.rotate+turn+360)%360;
       const raw=page.getViewport({scale:1,rotation});
       const {w,h,ratio}=dimensions(raw.width,raw.height,true);
       work=make(w,h);
       const item=page.render({canvasContext:work.ctx,viewport:page.getViewport({scale:ratio,rotation}),
         annotationMode:0,background:'rgb(255,255,255)'});
       const stop=()=>item.cancel();
       try{signal?.addEventListener('abort',stop,{once:true});await item.promise;active(signal);}
       finally{signal?.removeEventListener('abort',stop);}
       return {canvas:work.canvas,unit:1/ratio};
     }catch(e){free(work?.canvas);active(signal);throw e?.code?e:{code:'pdf'};}
     finally{page.cleanup();}
   }
   let img;
   try{
     const info=row.meta;
     const sw=info.orientation>=5;
     const width=sw?info.height:info.width,height=sw?info.width:info.height;
     const swap=turn%180!==0;
     const {w,h,ratio}=dimensions(swap?height:width,swap?width:height,false);
     const a=swap?h:w,b=swap?w:h;
     const opts={imageOrientation:'from-image'};
     if(a<width||b<height)Object.assign(opts,{resizeWidth:a,resizeHeight:b,resizeQuality:'high'});
     img=await createImageBitmap(row.file,opts);active(signal);
     check(img.width===a&&img.height===b,'format');
     const {canvas,ctx}=make(w,h);
     ctx.translate(w/2,h/2);ctx.rotate(turn*Math.PI/180);
     ctx.drawImage(img,-a/2,-b/2,a,b);
     return {canvas,unit:72/160/ratio};
   }catch(e){active(signal);throw e?.code?e:{code:'image'};}
   finally{img?.close();}
 }
 function correction(canvas){
   const k=Math.min(1,1080/Math.max(canvas.width,canvas.height));
   const w=Math.round(canvas.width*k),h=Math.round(canvas.height*k);
   const {canvas:c,ctx}=make(w,h);
   try{ctx.drawImage(canvas,0,0,w,h);return G.angle(ctx.getImageData(0,0,w,h).data,w,h);}
   finally{free(c);}
 }
 function turnImage(src,angle){
   if(!angle)return src;
   const a=src.canvas,[w,h]=G.size(a.width,a.height,angle);
   const {canvas,ctx}=make(w,h);
   ctx.translate(w/2,h/2);ctx.rotate(angle*Math.PI/180);
   ctx.drawImage(a,-a.width/2,-a.height/2);free(a);
   return {canvas,unit:src.unit};
 }
 async function show(row,settings,signal){
   G.validate(settings);
   const src=await original(row,settings.turn,signal);
   return turnImage(src,settings.tilt);
 }
 async function recognize(row,opts,engine,signal,tick=()=>{}){
   const settings={...opts,zone:opts.zone.slice()};
   G.validate(settings);active(signal);
   const src=await show(row,settings,signal);
   let canvas=src.canvas;
   try{
     const w=canvas.width,h=canvas.height;
     const rects=G.rectangles(settings,w,h);
     const lines=[];
     const psm={auto:3,block:6,dual:6,line:7,sparse:11}[settings.layout];
     active(signal);await engine.boot(settings.lang);active(signal);
     for(const rect of rects){
       active(signal);tick(rect.column+1,rects.length);
       const pad=16,sw=Math.min(rect.w,740);
       const {canvas:test,ctx:probe}=make(sw,rect.h);
       probe.drawImage(canvas,rect.x,rect.y,rect.w,rect.h,0,0,sw,rect.h);
       const ink=G.lineHeight(probe.getImageData(0,0,sw,rect.h).data,sw,rect.h);
       free(test);
       const ratio=G.scale(ink,rect.w,rect.h);
       const rw=Math.round(rect.w*ratio),rh=Math.round(rect.h*ratio);
       const {canvas:part,ctx}=make(rw+2*pad,rh+2*pad);
       try{
         ctx.drawImage(canvas,rect.x,rect.y,rect.w,rect.h,pad,pad,rw,rh);
         const tsv=await engine.read(part,psm);
         active(signal);
         for(const l of I.parse(tsv,{w:rw,h:rh,pad,column:rect.column})){
           const b=l.box;
           l.box={x:(rect.x+rect.w*b.x)/w,y:(rect.y+rect.h*b.y)/h,w:b.w*rect.w/w,h:b.h*rect.h/h};
           lines.push(l);
         }
       }finally{free(part);}
     }
     check(lines.length<=1200&&lines.reduce((n,l)=>n+l.text.length,0)<=65000,'tooMany');
     active(signal);return {settings,result:{width:w,height:h,lines}};
   }finally{free(canvas);}
 }
 return {free,make,active,close,open,original,show,correction,recognize};
})();
