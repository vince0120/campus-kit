'use strict';
const ShelfPaths=(()=>{
 const fold=x=>x.normalize('NFC').toLowerCase();
 const base=x=>x.split('/').at(-1);
 const rootChild=(dir,name)=>dir?name.slice(dir.length):name;
 const markdown=x=>/\.(md|markdown|mdown|mkdn)$/i.test(x);
 const image=x=>/\.(?:gif|png|jpe?g|webp|svg|avif|bmp|ico)$/i.test(x);
 const safe=x=>typeof x==='string'&&x.length<=768&&!/[\x00-\x1f\x7f\\:\u202a-\u202e\u2066-\u2069]/u.test(x)&&x.split('/').every(p=>p&&p!=='.'&&p!=='..');
 const list=(map,key,v)=>{const a=map.get(key);if(a)a.push(v);else map.set(key,[v]);};
 const avoid=/(^|\/)(?:\.git|\.svn|\.hg|node_modules|__pycache__|__MACOSX|\.venv)(?:\/|$)/i;
 function index(files){
   const folded=new Map(),names=new Map(),dirs=new Set(['']),all=new Set(['']);
   for(const f of files){
     all.add(f);list(names,fold(base(f)),f);
     let p=f;
     while(p.includes('/')){
       p=p.slice(0,p.lastIndexOf('/'));
       if(dirs.has(p))break;
       all.add(p);dirs.add(p);
     }
   }
   for(const f of all)list(folded,fold(f),f);
   return {all,folded,names,dirs};
 }
 function target(file,link){
   if(link.style==='undefined'||link.style==='syntax')return {error:link.style};
   if(link.style==='auto')return {error:'external'};
   const raw=link.value;
   if(!raw.trim())return {error:'empty'};
   if(/^(?:[a-z]:[\\/]|file:|\\\\)/i.test(raw))return {error:'machine'};
   if(/^\s*(?:https?:|mailto:|tel:|\/\/|ftp:)/i.test(raw))return {error:'external'};
   if(/^\s*[a-z][a-z0-9+.-]*:/i.test(raw))return {error:'scheme'};
   const frag=raw.indexOf('#'),left=frag<0?raw:raw.slice(0,frag),q=left.indexOf('?');
   const suffix=q<0?'':left.slice(q),prefix=q<0?left:left.slice(0,q);
   let anchor='',part='';
   try{
     anchor=frag<0?'':decodeURIComponent(raw.slice(frag+1));
     if(/%2f|%5c/i.test(prefix))return {error:'escape'};
     part=decodeURIComponent(prefix).replaceAll('\\','/');
   }catch{return {error:'escape'};}
   if(/[\x00-\x1f\x7f]/u.test(part+suffix+anchor))return {error:'escape'};
   const components=part.startsWith('/')?[]:file.split('/').slice(0,-1);
   if(part)for(const name of part.split('/')){
     if(!name||name==='.')continue;
     if(name==='..'){if(!components.length)return {error:'escapeRoot'};components.pop();}
     else components.push(name);
   }
   const path=part?components.join('/'):file;
   return {path,anchor,suffix,slashes:prefix.includes('\\'),space:link.style==='space',trailing:part.endsWith('/'),same:!part};
 }
 function encode(s){
   // Keep non-ASCII letters readable. Escape spaces, literal #, ?, brackets and parentheses.
   return encodeURIComponent(s).replace(/[!'()*]/g,c=>'%'+c.charCodeAt(0).toString(16).toUpperCase())
     .replace(/(?:%[c-f][\da-f](?:%[89ab][\da-f]){1,3})/ig,v=>decodeURIComponent(v));
 }
 function relative(file,dest){
   const from=file.split('/').slice(0,-1),to=dest?dest.split('/'):[];
   while(from.length&&from[0]===to[0]){from.shift();to.shift();}
   return [...from.map(()=>'..'),...to.map(encode)].join('/')||'.';
 }
 function replacement(file,path,anchor='',suffix=''){
   let address=(path===file&&anchor?'':relative(file,path))+suffix;
   if(anchor)address+='#'+encode(anchor);
   return address;
 }
 return {fold,base,rootChild,markdown,image,safe,avoid,index,target,encode,relative,replacement};
})();
if(typeof module!=='undefined')module.exports=ShelfPaths;
