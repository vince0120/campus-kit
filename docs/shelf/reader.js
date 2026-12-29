'use strict';
// Only read a document when selected or referenced by an in-scope fragment.
// Directory and ZIP entries stay in memory. No file is extracted to disk.
const ShelfReader=((M,P,Z)=>{
 const {check,MAX,parse}=M;
 const MiB=1048576,limit=4*MiB;
 function init(items,type,label){
   check(items.length<=9000,'many');
   const kept=new Map();let skipped=0;
   for(const item of items){
     if(P.avoid.test(item.name)){skipped++;continue;}
     check(P.safe(item.name)&&!kept.has(item.name),'paths');
     kept.set(item.name,item);
   }
   check(Array.from(kept.keys()).some(P.markdown),'nodoc');
   // A GitHub ZIP usually wraps the repository in one directory.
   const roots=[''];let root='';
   if(type==='zip'){
     const dirs=Array.from(kept.keys()).map(p=>p.split('/'));
     for(let i=0;i<12&&dirs.every(a=>i+1<a.length&&a[i]===dirs[0][i]);i++){
       roots.push(roots.at(-1)+dirs[0][i]+'/');
     }
     root=roots[1]||'';
   }
   return {kept,roots,root,type,label,skipped};
 }
 async function archive(file){
   check(file.size<=Z.MAX_FILE,'zipSize');
   const zip=await Z.open(file,{repository:true});
   return init(Array.from(zip.entries.values()).filter(e=>!e.name.endsWith('/')).map(e=>({
     name:e.name,raw:e.raw,read:cap=>zip.read(e.name,cap)
   })),'zip',file.name||'ZIP');
 }
 function folder(files,type='folder',label=''){
   check(files.length>0&&files.length<=9000,'many');
   let prefix='';
   const items=Array.from(files,f=>{
     const raw=f.webkitRelativePath||f.name,at=raw.indexOf('/');
     const first=type==='folder'&&at>=0?raw.slice(0,at+1):'';
     if(!prefix)prefix=first;
     check(prefix===first,'paths');
     return {name:raw.slice(prefix.length),raw:f.size,async read(cap){
       check(f.size<=cap,'size');return new Uint8Array(await f.arrayBuffer());
     }};
   });
   return init(items,type,label||prefix.slice(0,-1)||'Project');
 }
 function select(source,root=source.root){
   check(source.roots.includes(root),'paths');
   const files=new Map();
   for(const [name,f] of source.kept)files.set(P.rootChild(root,name),f);
   const rank=p=>(/^readme\.(md|markdown)$/i.test(P.base(p))?0:1000)+p.split('/').length;
   const docs=Array.from(files.keys()).filter(P.markdown).sort((a,b)=>rank(a)-rank(b)||a.localeCompare(b));
   const tree=P.index(files.keys());
   for(const f of files.keys())check(!tree.dirs.has(f),'paths');
   return {source,root,files,docs,tree};
 }
 async function contents(entry){
   check(entry.raw<=MAX,'size');
   const bytes=await entry.read(MAX);
   const bom=bytes[0]===239&&bytes[1]===187&&bytes[2]===191;
   try{
     const text=new TextDecoder('utf-8',{fatal:true}).decode(bytes);
     return {text,bom};
   }catch{throw Error('encoding');}
 }
 async function read(project,file=project.docs[0]){
   check(project.files.has(file)&&P.markdown(file),'nodoc');
   const {text,bom}=await contents(project.files.get(file)),doc=parse(text),cache=new Map([[file,doc.anchors]]);
   let bytes=project.files.get(file).raw;
   async function anchors(path){
     if(!project.files.has(path)||!P.markdown(path))return null;
     if(cache.has(path))return cache.get(path);
     const item=project.files.get(path);
     if(cache.size>=36||bytes+item.raw>limit)return null;
     let list=null;
     bytes+=item.raw;
     try{list=parse((await contents(item)).text).anchors;}catch{}
     cache.set(path,list);
     return list;
   }
   return {project,file,text,bom,doc,cache,anchors};
 }
 function tracked(text){
   check(text.length<=2*MiB,'tracked');
   const paths=text.replace(/\r\n/g,'\n').split('\n').filter(Boolean);
   check(paths.length>0&&paths.length<=18000&&paths.every(p=>P.safe(p)&&!/^"/.test(p)),'tracked');
   return P.index(paths).all;
 }
 return {init,archive,folder,select,read,tracked};
})(...(typeof module!=='undefined'?[require('./parse'),require('./paths'),require('../deck/package')]:[ShelfParse,ShelfPaths,DeckPackage]));
if(typeof module!=='undefined')module.exports=ShelfReader;
