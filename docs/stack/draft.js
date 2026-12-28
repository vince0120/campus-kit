'use strict';
// An editable copy is a separate opt-in download. Anki packages are never
// opened for editing. Skipped cards and unfinished work remain in a draft.
const StackDraft=(()=>{
 const E=typeof module==='undefined'?ExamSheet:require('../changes/workbook.js');
 const Z=typeof module==='undefined'?Packet:require('../collect/zip.js');
 const S=typeof module==='undefined'?StackTable:require('./table.js');
 const P=typeof module==='undefined'?CardPackage:require('./package.js');
 const format='CampusKit/FlashcardPack',version=1,MiB=1048576;
 const checks=new Set(['cell','anchor','spans','unread','formula','picture','altered','linked','many','twins']);
 function valid(ok){if(!ok)throw Error('draft');}
 function bounded(value,limit=12000){valid(typeof value==='string'&&value.length<=limit);return value;}
 function fields(r){
   valid(r&&r.need&&Array.isArray(r.checks)&&r.checks.length<=14&&r.checks.every(c=>checks.has(c)));
   valid(typeof r.accept==='boolean'&&typeof r.exclude==='boolean');
   valid(r.line===null||Number.isSafeInteger(r.line)&&r.line>0&&r.line<=4000000);
   const row=S.blank();
   for(const k of ['front','back','id','tags','source'])row[k]=bounded(r[k]);
   for(const side of ['front','back']){
     const name=bounded(r[side+'Image'],48);
     valid(!name||/^ck_[0-9a-f]{40}\.jpg$/.test(name));
     row[side+'Image']=name;row.need[side]=bounded(r.need[side]);
   }
   row.line=r.line;row.accept=r.accept;row.exclude=r.exclude;row.checks=[...new Set(r.checks)];
   return row;
 }
 function clean(name,rows){
   valid(Array.isArray(rows)&&rows.length>=1&&rows.length<=2000);
   return {format,version,name:bounded(name,96),rows:rows.map(fields)};
 }
 const linked=items=>new Set(items.flatMap(r=>[r.frontImage,r.backImage]).filter(Boolean));
 async function save(name,rows,media,progress){
   const copy=clean(name,rows),files=[{name:'cards.json',file:new Blob([JSON.stringify(copy)])}];
   valid(files[0].file.size<=14*MiB);
   let size=0;
   for(const name of linked(copy.rows)){
     const file=media.get(name);
     valid(file?.size&&file.size<=14*MiB&&(size+=file.size)<=80*MiB&&files.length<=1900);
     files.push({name,file});
   }
   return Z.archive(files,progress);
 }
 async function read(file,signal,progress){
   try{
     const archive=await E.archive(file,96);
     const data=JSON.parse(await archive.read('cards.json'));
     valid(data.format===format&&data.version===version);
     const {name,rows}=clean(data.name,data.rows);
     const catalog=StackPhotos.pool(),names=linked(rows);
     valid(names.size<=1900);
     let i=0,total=0;
     for(const n of names){
       if(signal?.aborted)throw Error('cancel');
       const bytes=await archive.bytes(n);
       valid((total+=bytes.length)<=80*MiB);
       valid(await P.mediaName(bytes)===n);
       const photo=PhotoFields.parse(bytes);
       valid(photo.format==='JPEG'&&!photo.drop.length&&!photo.fields.length&&!photo.tail&&
         photo.width<=2000&&photo.height<=2000);
       const image=new Blob([bytes],{type:'image/jpeg'});
       const bitmap=await createImageBitmap(image);
       const match=bitmap.width===photo.width&&bitmap.height===photo.height;
       bitmap.close();valid(match);
       // Keep the stored JPEG bytes, including after multiple round trips.
       const index=++i;
       await catalog.add(image,'#'+index,signal);progress?.(index,names.size);
     }
     return {name,rows,catalog};
   }catch(e){if(signal?.aborted)throw Error('cancel');throw Error('draft');}
 }
 return {fields,save,read};
})();
if(typeof module!=='undefined')module.exports=StackDraft;
