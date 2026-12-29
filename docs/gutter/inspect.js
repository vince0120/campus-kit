'use strict';
const InkScan=(()=>{
 const B=Binding,{check,requireOk}=BindPress;
 const frame=()=>document.createElement('canvas');
 const clear=can=>{can.width=1;can.height=1;};
 async function render(page,can,quality,signal){
   check(signal);
   const box=page.getViewport({scale:1}),w=box.width/B.mm,h=box.height/B.mm;
   requireOk([w,h].every(a=>Number.isFinite(a)&&a>=B.limits.min&&a<=B.limits.mm),'size');
   const density=Math.min((quality>6?3350:2180)/Math.max(w,h),Math.max(quality,440/Math.max(w,h)));
   const vp=page.getViewport({scale:density/B.mm});
   can.width=Math.max(1,Math.ceil(vp.width));can.height=Math.max(1,Math.ceil(vp.height));
   // Fill the exact pixel rectangle. A viewport rounded up without this
   // correction would introduce a spurious strip on the far and bottom edges.
   const ctx=can.getContext('2d',{alpha:false,willReadFrequently:true});
   const transform=[can.width/vp.width,0,0,can.height/vp.height,0,0];
   const job=page.render({canvasContext:ctx,viewport:vp,intent:'print',annotationMode:0,transform,background:'#fff'});
   const abort=()=>job.cancel();
   signal?.addEventListener('abort',abort,{once:true});
   try{await job.promise;}
   finally{signal?.removeEventListener('abort',abort);check(signal);}
   return {w,h,ctx};
 }
 async function sample(doc,n,can,signal,brief=false){
   const page=await doc.getPage(n);
   try{
     const {w,h,ctx}=await render(page,can,4.5,signal);
     const measured=B.measure(ctx.getImageData(0,0,can.width,can.height),w,h);
     const p={w,h,...measured,rotation:page.rotate,unit:page.userUnit,box:Array.from(page.view)};
     if(!brief){
       BindPress.boxOf(p);
       const notes=await page.getAnnotations({intent:'any'});
       p.links=notes.filter(a=>a.subtype==='Link').length;
       p.notes=notes.length-p.links;
       p.sign=notes.some(a=>a.fieldType==='Sig');
       p.form=notes.some(a=>a.subtype==='Widget');
     }
     return p;
   }finally{page.cleanup();}
 }
 async function open(file,{tick=()=>{},signal}={}){
   requireOk(file?.size>0&&file.size<=B.limits.bytes,'file');
   check(signal);
   const doc=await Reader.open(file);
   const can=frame();
   try{
     check(signal);
     requireOk(doc.numPages<=B.limits.pages&&doc.numPages>=1,'pages');
     const pages=[];
     for(let i=1;i<=doc.numPages;i++){
       check(signal);
       try{pages.push(await sample(doc,i,can,signal));}
       catch(e){e.at=i;throw e;}
       tick(i,doc.numPages);
       if(i%3===0)await new Promise(resolve=>setTimeout(resolve,0));
     }
     check(signal);
     return {doc,pages,file};
   }catch(e){await Reader.close(doc);throw e;}
   finally{clear(can);}
 }
 async function source(doc,n,quality,signal){
   const can=frame(),page=await doc.getPage(n);
   try{await render(page,can,quality,signal);return can;}
   finally{page.cleanup();}
 }
 function draw(ctx,can,r,px){
   const x=r.x*px,y=r.y*px,w=r.w*r.s*px,h=r.h*r.s*px;
   ctx.save();
   if(r.turn===-90){ctx.translate(x,y+h);ctx.rotate(-Math.PI/2);ctx.drawImage(can,0,0,h,w);}
   else if(r.turn===90){ctx.translate(x+w,y);ctx.rotate(Math.PI/2);ctx.drawImage(can,0,0,h,w);}
   else ctx.drawImage(can,x,y,w,h);
   ctx.restore();
 }
 // Reopen all output pages. A geometric check of the rendered extrema is
 // useful for rotation and crop errors, but cannot prove visual identity.
 async function verify(data,list,c,{tick=()=>{},signal}={}){
   const doc=await Reader.open(new Blob([data],{type:'application/pdf'}));
   const can=frame(),audit=[];
   try{
     requireOk(doc.numPages===list.length,'sync');
     for(const [i,r] of list.entries()){
       check(signal);
       const p=await sample(doc,i+1,can,signal,true);
       requireOk(Math.abs(p.w-c.w)<.04&&Math.abs(p.h-c.h)<.04,'sync');
       if(!r.n)requireOk(!p.ink,'sync');
       else{
         const target=r.ink;
         requireOk(!target||p.ink,'content');
         const delta=target&&p.ink?Math.max(...['l','r','t','b'].map(s=>Math.abs(target[s]-p.ink[s]))):p.ink?Infinity:0;
         const fail=B.layout(p,{...c,land:'none',mode:'plain'},r.front).fail;
         const extra=fail.some(k=>!r.fail.includes(k));
         const moved=delta>Math.max(1.2,p.step*2+r.source.step*r.s);
         if(moved||extra)audit.push({n:r.n,delta,fail,extra});
       }
       tick(i+1,list.length);
       if(i%3===0)await new Promise(resolve=>setTimeout(resolve,0));
     }
     check(signal);return audit;
   }finally{clear(can);await Reader.close(doc);}
 }
 return {open,source,draw,clear,verify};
})();
