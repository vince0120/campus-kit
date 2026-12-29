'use strict';
const BindPress=(()=>{
 const B=typeof module!=='undefined'?require('./engine.js'):Binding;
 const P=typeof module!=='undefined'?require('../handout/vendor/pdf-lib.js'):PDFLib;
 const {PDFDocument,PDFName,degrees}=P;
 function requireOk(ok,key){
   if(!ok)throw Object.assign(Error(key),{reason:key});
 }
 function check(signal){requireOk(!signal?.aborted,'cancel');}
 function boxOf(p){
   const [left,bottom,right,top]=p.box;
   requireOk([left,bottom,right,top].every(Number.isFinite)&&right>left&&top>bottom,'box');
   const [w,h]=p.rotation%180?[top-bottom,right-left]:[right-left,top-bottom];
   requireOk(Number.isFinite(p.unit)&&p.unit>0&&Math.abs(w*p.unit/B.mm-p.w)<.01&&Math.abs(h*p.unit/B.mm-p.h)<.01,'box');
   return {left,bottom,right,top};
 }
 // Recreate a print-only page tree. Resources embedded in a form can
 // still include material outside its visible bounding box. This is
 // never a redaction procedure, nor a way of signing a new document.
 async function compose(bytes,z,n=0,{signal,tick=()=>{}}={}){
   const list=n?B.sheet(z,n):z.faces;
   check(signal);
   const src=await PDFDocument.load(bytes,{updateMetadata:false});
   requireOk(!src.isEncrypted,'protected');
   requireOk(!src.catalog.has(PDFName.of('Perms')),'signed');
   requireOk(!src.catalog.has(PDFName.of('OCProperties')),'layered');
   const form=src.catalog.lookupMaybe(PDFName.of('AcroForm'),P.PDFDict);
   if(form)requireOk(!form.has(PDFName.of('XFA'))&&!form.lookupMaybe(PDFName.of('SigFlags'),P.PDFNumber)?.asNumber(),'signed');
   for(const [,obj] of src.context.enumerateIndirectObjects()){
     if(!(obj instanceof P.PDFDict))continue;
     if(obj.get(PDFName.of('Type'))===PDFName.of('Sig')||obj.get(PDFName.of('FT'))===PDFName.of('Sig'))requireOk(false,'signed');
   }
   requireOk(src.getPageCount()===z.rows.length,'sync');
   const out=await PDFDocument.create({updateMetadata:false});
   const entries=[],boxes=[],srcPages=[];
   const {w,h}=z.c;
   for(const row of list){
     check(signal);
     const page=out.addPage([w*B.mm,h*B.mm]);
     if(!row.n)continue;
     const from=src.getPage(row.n-1),media=boxOf(row.source);
     // Only mutate the temporary parse. Discard links, annotations and
     // page actions before copying any content streams into form XObjects.
     for(const key of from.node.keys()){
       if(!['Type','Parent','Resources','Contents','MediaBox','CropBox','Rotate','Group'].includes(key.decodeText()))from.node.delete(key);
     }
     const content=from.node.Contents();
     if(!content||content instanceof P.PDFArray&&!content.size()){
       requireOk(!row.source.ink,'content');continue;
     }
     srcPages.push(from);boxes.push(media);entries.push({page,row});
   }
   check(signal);
   const forms=await out.embedPages(srcPages,boxes);
   for(const [i,{page,row}] of entries.entries()){
     check(signal);
     const {turn,x,down,factor}=B.origin(row.source,row);
     await forms[i].embed();
     page.drawPage(forms[i],{x:x*B.mm,y:(h-down)*B.mm,xScale:factor,yScale:factor,rotate:degrees(-turn)});
     tick(i+1,entries.length);
     if(i%4===0)await new Promise(resolve=>setTimeout(resolve,0));
   }
   check(signal);
   const data=await out.save({addDefaultPage:false,objectsPerTick:80});
   check(signal);
   requireOk(data.length<=B.limits.output,'large');
   return {data,list};
 }
 return {requireOk,check,boxOf,compose};
})();
if(typeof module!=='undefined')module.exports=BindPress;
