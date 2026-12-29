'use strict';
// Copy ordinary PDF page contents and resources into a new page tree.
// This does not remove hidden data in page streams or rasterize text.
const SheetPress=(()=>{
 const P=typeof module==='object'?require('./pair'):SheetPair;
 const lib=()=>typeof module==='object'?require('../handout/vendor/pdf-lib.js'):PDFLib;
 const guard=P.guard;
 const check=signal=>guard(!signal?.aborted,'cancel');
 async function load(bytes){
   const {PDFDocument,PDFName,PDFDict,PDFNumber}=lib(),key=PDFName.of;
   const doc=await PDFDocument.load(bytes,{updateMetadata:false});
   guard(!doc.isEncrypted,'locked');
   guard(!doc.catalog.has(key('Perms')),'signed');
   guard(!doc.catalog.has(key('OCProperties')),'layers');
   const form=doc.catalog.lookupMaybe(key('AcroForm'),PDFDict);
   if(form){
     guard(!form.has(key('XFA'))&&!form.lookupMaybe(key('SigFlags'),PDFNumber)?.asNumber(),'signed');
     guard(!form.lookup(key('Fields'))?.size?.(),'markup');
   }
   for(const [,obj] of doc.context.enumerateIndirectObjects()){
     if(!(obj instanceof PDFDict))continue;
     guard(obj.get(key('Type'))!==key('Sig')&&obj.get(key('FT'))!==key('Sig'),'signed');
   }
   return doc;
 }
 function prepare(p){
   const {PDFName,PDFDict}=lib();
   const annotations=p.node.Annots();
   if(annotations){
     for(let i=0;i<annotations.size();i++){
       const entry=annotations.lookup(i,PDFDict);
       guard(entry?.get(PDFName.of('Subtype'))===PDFName.of('Link'),'markup');
     }
   }
   const keep=['Type','Parent','Resources','Contents','MediaBox','CropBox','TrimBox','BleedBox','ArtBox','Rotate','Group','UserUnit'];
   for(const field of p.node.keys())if(!keep.includes(field.decodeText()))p.node.delete(field);
 }
 function sizeOf(src,turn=0){
   const {w,h}=src;
   guard([w,h].every(v=>Number.isFinite(v)&&v>=9&&v<=4000),'size');
   return turn%180?[h,w]:[w,h];
 }
 function dimensions(plan,row,pages){
   if(row.code)return sizeOf(pages.get(row.code),row.rotation);
   const mate=plan.records[(row.face-1)^1];
   if(mate?.code)return sizeOf(pages.get(mate.code),mate.rotation);
   const other=plan.real[0];return sizeOf(pages.get(other.code),other.rotation);
 }
 async function compose(state,pages,{signal,tick=()=>{},paint}={}){
   const plan=P.analyze(state);guard(plan.ready,'incomplete');check(signal);
   const {PDFDocument,degrees}=lib(),out=await PDFDocument.create({updateMetadata:false});
   const batches=new Map(),copies=new Map();
   const dims=plan.files.map(r=>dimensions(plan,r,pages));
   for(const row of plan.real){
     const page=pages.get(row.code);if(page.kind!=='pdf')continue;
     if(!batches.has(page.file))batches.set(page.file,[]);
     batches.get(page.file).push(page);
   }
   for(const [file,group] of batches){
     check(signal);
     const doc=await load(await file.arrayBuffer());
     for(const p of group){
       guard(doc.getPageCount()===p.count,'mismatch');
       prepare(doc.getPage(p.at-1));
     }
     const copied=await out.copyPages(doc,group.map(p=>p.at-1));
     group.forEach((p,i)=>copies.set(p.id,copied[i]));
   }
   let imageTotal=0;
   for(const [i,row] of plan.files.entries()){
     check(signal);
     if(row.blank)out.addPage(dims[i]);
     else{
       const p=pages.get(row.code);
       if(p.kind==='pdf'){
         const copy=copies.get(row.code);
         const current=P.rotation(copy.getRotation().angle%360);
         guard(current===p.rotation,'mismatch');
         copy.setRotation(degrees((current+row.rotation)%360));out.addPage(copy);
       }else{
         const bytes=await paint(p,signal);
         imageTotal+=bytes.byteLength;
         guard(imageTotal<=P.limits.output,'large');
         check(signal);
         const image=await out.embedJpg(bytes);
         const page=out.addPage(sizeOf(p));
         page.drawImage(image,{x:0,y:0,width:p.w,height:p.h});
         if(row.rotation)page.setRotation(degrees(row.rotation));
       }
     }
     tick(i+1,plan.files.length);
     if(i%4===0)await new Promise(r=>setTimeout(r,0));
   }
   check(signal);
   const data=await out.save({objectsPerTick:60,addDefaultPage:false});
   check(signal);guard(data.length<=P.limits.output,'large');
   return {data,plan,dims};
 }
 return {load,prepare,dimensions,compose,check,sizeOf};
})();
if(typeof module==='object')module.exports=SheetPress;
