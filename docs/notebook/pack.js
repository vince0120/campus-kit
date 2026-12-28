'use strict';
const BookPack=((P,D,Z,A)=>{
 const {check}=P;
 function plan(doc){
   const files=new Map(),manual=[];
   for(const r of doc.readers){
     if(!['move','relative','parent'].includes(r.kind)){manual.push(r);continue;}
     const normalized=r.kind==='move'?r.value:P.local(r.value);
     const id=r.kind+'\0'+normalized;
     if(!files.has(id))files.set(id,{key:'f'+files.size,source:r.value,name:P.bare(r.value),mode:r.kind,
       path:null,uses:[]});
     if(r.candidate)files.get(id).confirm=true;
     files.get(id).uses.push(r);
   }
   const rows=[...files.values()];
   // Recreate enough parent folders to leave paths like "../data" in the
   // source untouched. No archive member ever contains a parent traversal.
   const depth=Math.max(0,...rows.filter(r=>r.mode==='parent').map(r=>P.parents(r.source).up));
   const dirs=Array.from({length:depth},(_,i)=>i?'part'+(i+1):'work');
   const inside=(name,up=0)=>[...dirs.slice(0,depth-up),name].join('/');
   const notebook=P.safe(inside(doc.filename))&&!doc.filename.includes('/')?inside(doc.filename):inside('coursework.ipynb');
   const used=new Set([P.canon(notebook)]);
   for(const item of rows){
     if(item.mode==='move')continue;
     const {up,tail}=P.parents(item.source);
     item.path=inside(tail,up);
     if(!P.safe(item.path)||P.conflict(item.path,used)){
       item.block='conflict';continue;
     }
     used.add(P.canon(item.path));
   }
   for(const item of rows){
     if(item.mode!=='move')continue;
     for(let j=0;j<1100;j++){
       const target=(j===0?'data':'data-'+(j+1))+'/'+item.name;
       const dest=inside(target);
       if(!P.safe(dest))break;
       if(P.conflict(dest,used))continue;
       item.path=dest;item.target=target;used.add(P.canon(dest));break;
     }
     if(!item.path)item.block='conflict';
   }
   return {notebook,depth,rows,manual};
 }
 function validate(item,file){
   check(item&&!item.block&&item.path&&P.safe(item.path),'conflict');
   check(file instanceof Blob&&typeof file.name==='string'&&P.extMatches(file.name,item.path),'format');
   check(file.size>0&&file.size<=P.MAX_DATA,'dataSize');
 }
 function suggest(plan,files,chosen=new Map()){
   check(files.length<=P.MAX_FILES,'many');
   const byName=new Map(),needed=new Map(),matches=new Map();
   let ambiguous=0;
   for(const file of files){
     const key=P.canon(file.name);
     if(!byName.has(key))byName.set(key,[]);
     byName.get(key).push(file);
   }
   for(const item of plan.rows){
     const key=P.canon(item.name);
     needed.set(key,(needed.get(key)||0)+1);
   }
   for(const item of plan.rows){
     if(item.block||chosen.has(item.key))continue;
     const key=P.canon(item.name),candidates=byName.get(key);
     if(!candidates)continue;
     if(item.confirm||needed.get(key)!==1||candidates.length!==1){ambiguous++;continue;}
     validate(item,candidates[0]);matches.set(item.key,candidates[0]);
   }
   return {matches,ambiguous,skipped:files.length-matches.size};
 }
 function preview(doc,plan,chosen){
   const moves=[],parts=[],unmatched=[];
   let size=0;
   const used=new Set([P.canon(plan.notebook)]);
   for(const row of plan.rows){
     if(!chosen.has(row.key)){unmatched.push(row);continue;}
     const file=chosen.get(row.key);
     validate(row,file);check(!P.conflict(row.path,used),'conflict');
     used.add(P.canon(row.path));
     size+=file.size;
     if(row.mode==='move')for(const read of row.uses)moves.push({read,path:row.target});
     parts.push({path:row.path,file});
   }
   check(size<=P.MAX_DATA,'dataSize');
   check(parts.length<=P.MAX_FILES&&parts.length===chosen.size,'many');
   const manual=plan.manual.length+doc.notices.filter(v=>v.kind!=='inline').length;
   return {size,parts,moves,unmatched,manual,open:manual+unmatched.length};
 }
 async function build(doc,plan,chosen,clear,progress=()=>{}){
   const {moves,parts,open}=preview(doc,plan,chosen);
   const raw=D.rewrite(doc,moves,clear);
   const book=new Blob([raw],{type:'application/x-ipynb+json'});
   const zip=await A.tree([{name:plan.notebook,file:book},...parts.map(p=>({name:p.path,file:p.file}))],progress);
   const output=await Z.open(zip);
   check(output.entries.size===parts.length+1,'verify');
   const saved=new TextDecoder('utf-8',{fatal:true}).decode(await output.read(plan.notebook,P.MAX_BOOK));
   check(saved===raw,'verify');
   for(const {path,file} of parts){
     const part=await output.stored(path);check(part.size===file.size,'verify');
     for(let n=0;n<file.size;n+=524288){
       const [a,b]=await Promise.all([file,part].map(v=>Z.bytes(v.slice(n,n+524288))));
       check(a.length===b.length,'verify');
       for(let j=0;j<a.length;j++)if(a[j]!==b[j])P.fail('verify');
     }
   }
   return {zip,book,open,added:parts.length,changed:moves.length,clear};
 }
 return {plan,validate,suggest,preview,build};
})(...(typeof module!=='undefined'?[require('./paths.js'),require('./document.js'),require('../deck/package.js'),require('../collect/zip.js')]:[BookPaths,BookDocument,DeckPackage,Packet]));
if(typeof module!=='undefined')module.exports=BookPack;
