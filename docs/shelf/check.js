'use strict';
const ShelfCheck=((P,M)=>{
 const {fold,base,markdown,image}=P;
 const outside=new Set(['external','scheme','partial']);
 const broken=new Set(['empty','undefined','syntax','escapeRoot','escape']);
 const kind=key=>key==='ok'?'ok':outside.has(key)?'skip':'check';
 function sameExt(path){
   const name=base(path),i=name.lastIndexOf('.');
   return i<0?'':fold(name.slice(i+1));
 }
 function rankText(value){
   return fold(value).replace(/[\s\p{P}\p{S}]/gu,'');
 }
 function headingRank(list,fragment){
   const want=rankText(fragment);
   return list.filter(r=>rankText(r.id)===want||rankText(r.title)===want).map(r=>r.id);
 }
 function fixtures(tree,target,link){
   if(!target.path)return [];
   const raw=target.path,exact=tree.folded.get(fold(raw))||[],byName=tree.names.get(fold(base(raw)))||[];
   const path=raw.split('/'),nearest=v=>{
     const b=v.split('/');let k=0;
     while(k<Math.min(path.length,b.length)&&fold(path[k])===fold(b[k]))k++;
     return k;
   };
   return Array.from(new Set(exact.concat(byName.slice().sort((a,b)=>nearest(b)-nearest(a))))).filter(v=>link.kind!=='image'||image(v));
 }
 function goodFile(row,p){
   if(!p)return false;
   if(row.link.kind==='image'&&!image(p))return false;
   const ext=sameExt(row.path||'');return !ext||sameExt(p)===ext;
 }
 function labelStatus(row){
   if(row.key!=='ok')return row.key;
   if(row.untracked)return 'untracked';
   return row.partial?'partial':'ok';
 }
 async function one(work,link,tracked){
   const {project:{tree,files},file}=work;
   const loc=P.target(file,link);
   const result={link,...loc,choices:[],suggestions:[],sections:[],key:'ok'};
   if(loc.error){
     result.key=loc.error;
     if(loc.error==='machine'&&!/[?#]/.test(link.value)){
       try{
         const name=base(decodeURIComponent(link.value).replaceAll('\\','/'));
         result.choices=(tree.names.get(fold(name))||[]).filter(f=>link.kind!=='image'||image(f));
         if(result.choices.length===1)result.actual=result.choices[0];
         result.suffix='';result.anchor='';
       }catch{}
     }
     return result;
   }
   const {path,anchor}=loc,found=tree.all.has(path),folder=tree.dirs.has(path);
   let actual=path;
   if(!found){
     result.choices=fixtures(tree,loc,link);
     const matches=result.choices.filter(x=>fold(path)===fold(x));
     result.key=matches.length?'case':result.choices.length?'moved':'missing';
     if(matches.length===1)actual=matches[0];
     else if(!matches.length&&result.choices.length===1)actual=result.choices[0];
     else return result;
   }
   result.actual=actual;
   if(tracked&&!tracked.has(actual))result.untracked=true;
   if(link.kind==='image'&&(!files.has(actual)||!image(actual)))result.key='format';
   else if(found&&loc.trailing&&!folder)result.key='trailing';
   else if(found&&loc.slashes)result.key='slashes';
   else if(found&&loc.space)result.key='space';
   if(anchor){
     const list=await work.anchors(actual);
     if(list){
       result.sections=list;
       const matched=list.filter(x=>x.id===anchor);
       if(matched.length===1)result.section=matched[0];
       else{
         result.suggestions=headingRank(list,anchor);
         if(!result.section&&result.key==='ok')result.key=matched.length?'duplicate':'anchor';
         result.badAnchor=true;
       }
     }else result.partial=true;
   }
   if(loc.suffix&&!/^\?(?:raw|download)=(?:true|1)$/i.test(loc.suffix))result.partial=true;
   result.key=labelStatus(result);
   return result;
 }
 async function report(work,tracked=null){
   const rows=[];
   for(const link of work.doc.targets){
     const r=await one(work,link,tracked);
     r.group=kind(r.key);r.id=rows.length;
     rows.push(r);
   }
   return {work,tracked,rows,noDoc:tracked&&!tracked.has(work.file),counts:counts(rows)};
 }
 function counts(rows){
   const v={check:0,skip:0,ok:0};
   for(const r of rows)v[r.group]++;
   return v;
 }
 function options(report,row,term='',n=32){
   const {files}=report.work.project;
   const q=fold(term.trim()),out=[...row.choices];
   if(row.actual&&files.has(row.actual))out.unshift(row.actual);
   for(const p of files.keys()){
     if(out.length>n+row.choices.length)break;
     if(q?fold(p).includes(q)&&(row.link.kind!=='image'||image(p)):goodFile(row,p))out.push(p);
   }
   return Array.from(new Set(out)).filter(p=>!q||fold(p).includes(q)).slice(0,n);
 }
 function eligible(row){
   return row.group==='check'&&(row.key!=='machine'||row.suffix==='')&&!outside.has(row.key)&&!broken.has(row.key)&&!['untracked','duplicate'].includes(row.key)&&!row.partial;
 }
 function propose(report,row,path,anchor=''){
   const {work}=report;
   if(!eligible(row)||path==null||!work.project.tree.all.has(path))return null;
   if(row.link.kind==='image'&&!image(path))return null;
   if(row.anchor&&(!anchor||work.cache.get(path)?.filter(x=>x.id===anchor).length!==1))return null;
   if(!row.anchor&&anchor)return null;
   const next=P.replacement(work.file,path,anchor,row.suffix);
   if(!next||next===row.link.raw||/[\x00-\x20<>"'\\]/u.test(next))return null;
   return {id:row.id,path,anchor,next,untracked:!!report.tracked&&!report.tracked.has(path)};
 }
 async function suggest(report,row,path){
   if(!eligible(row)||path==null)return {items:[]};
   if(!row.anchor)return {items:[],patch:propose(report,row,path)};
   const items=(await report.work.anchors(path))||[];
   const possible=headingRank(items,row.anchor);
   const anchor=items.some(x=>x.id===row.anchor)?row.anchor:possible.length===1?possible[0]:'';
   return {items,patch:propose(report,row,path,anchor)};
 }
 function edit(report,chosen){
   const {work,rows}=report;
   let out='',offset=0;const checked=[];
   for(const r of rows){
     const selected=chosen.get(r.id);if(!selected)continue;
     const {path,anchor,next}=selected;
     const patch=propose(report,r,path,anchor);
     M.check(patch?.next===next&&r.link.from>=offset,'overlap');
     out+=work.text.slice(offset,r.link.from)+next;offset=r.link.to;
     checked.push({r,next});
   }
   out+=work.text.slice(offset);
   M.check(checked.length===chosen.size,'overlap');
   // Refuse a download if the edited file no longer parses into the same
   // destinations, if a different link changed, or if a heading ID shifted.
   const after=M.parse(out);
   M.check(after.targets.length===rows.length&&
     after.anchors.map(a=>a.id).join('\n')===work.doc.anchors.map(a=>a.id).join('\n'),'overlap');
   for(const r of rows){
     const t=after.targets[r.id],patch=chosen.get(r.id);
     M.check(t.raw===(patch?.next??r.link.raw)&&t.kind===r.link.kind&&t.uses.length===r.link.uses.length,'overlap');
     if(!patch)continue;
     const loc=P.target(work.file,t);
     M.check(!loc.error&&!loc.space&&!loc.slashes&&loc.path===patch.path&&loc.anchor===patch.anchor&&loc.suffix===r.suffix,'overlap');
   }
   const data=(work.bom?'\ufeff':'')+out;
   M.check(new TextEncoder().encode(data).length<=M.MAX,'size');
   return data;
 }
 return {kind,report,counts,options,eligible,propose,suggest,edit};
})(...(typeof module!=='undefined'?[require('./paths'),require('./parse')]:[ShelfPaths,ShelfParse]));
if(typeof module!=='undefined')module.exports=ShelfCheck;
