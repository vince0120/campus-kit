'use strict';
const CopyOut=(()=>{
 const Reader=typeof module==='object'?require('./reader'):CopyReader;
 const Zip=typeof module==='object'?require('../collect/zip'):Packet;
 const Lists=typeof module==='object'?require('./manifest'):CopyList;
 function cell(v){
   let x=Lists.visible(String(v??''));
   if(/^[\s\u200b]*[=+\-@]/u.test(x.normalize('NFKC')))x="'"+x;
   return '"'+x.replaceAll('"','""')+'"';
 }
 function csv(report){
   const header=['relative_path','path_status','content_status','source_bytes','destination_bytes',
     'content_found_at','supplies_source_path','source_count','destination_count','path_notes'];
   const rows=report.rows.map(r=>[r.path,r.status,r.copy,r.a?.size,r.b?.size,
     r.match?.path,r.supplies,r.a?.sha256?r.want:'',r.a?.sha256?r.have:'',r.warnings.join(' ')]);
   return [header,...rows].map(cells=>cells.map(cell).join(',')).join('\r\n')+'\r\n';
 }
 function selection(report,source,ids){
   if(!ids.size)throw Error('none');
   const byPath=new Map(source.map(r=>[r.path,r]));
   const wanted=report.rows.filter(r=>ids.has(r.path));
   if(wanted.length!==ids.size)throw Error('selection');
   const rows=wanted.map(r=>{
     if(!r.canPack||r.b||!r.a?.sha256||r.a.size===null)throw Error('selection');
     const x=byPath.get(r.path);
     if(!x?.file||x.file.size!==r.a.size)throw Error('source');
     return {path:r.path,file:x.file,sha256:r.a.sha256,size:r.a.size};
   });
   if(rows.length>2000||rows.reduce((n,f)=>n+f.size,0)>256*1024*1024)throw Error('zipSize');
   return rows;
 }
 // Keep the verified bytes in detached Blobs so a later source-side edit
 // cannot slip into the archive between the recheck and packet creation.
 async function archive(report,source,ids,{signal,step=()=>{}}={}){
   const list=selection(report,source,ids);
   const data=await Reader.scan(list,{signal,keep:true,step:v=>step('read',v)});
   if(signal?.aborted)throw Error('cancel');
   const entries=list.map((r,i)=>{
     const copy=data[i];
     if(copy.sha256!==r.sha256||copy.blob?.size!==r.size)throw Error('changed');
     return {name:r.path,file:copy.blob};
   });
   try{
     const zip=await Zip.tree(entries,(done,count)=>{
       if(signal?.aborted)throw Error('cancel');
       step('pack',{done,count});
     });
     if(signal?.aborted)throw Error('cancel');
     return zip;
   }catch(e){if(signal?.aborted)throw Error('cancel');throw Error('zip');}
 }
 return {csv,selection,archive};
})();
if(typeof module==='object')module.exports=CopyOut;
