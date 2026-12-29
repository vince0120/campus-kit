'use strict';
// Standalone manifests contain relative paths, lengths and SHA-256 values.
// Root names, timestamps, platform paths and file contents are not serialized.
const CopyList=(()=>{
 const maxFiles=20000,bytes=16*1024*1024,chars=3000000;
 const schema='CampusKit-Copy/1';
 const check=(ok,key='format',at=0)=>{if(!ok){const e=Error(key);e.at=at;throw e;}};
 const sha=v=>typeof v==='string'&&/^[a-f0-9]{64}$/i.test(v);
 function name(raw,i=0){
   check(typeof raw==='string'&&raw.length>0&&raw.length<=1500,'path',i);
   check(!/^[a-z]:/i.test(raw)&&!/[\\\u0000-\u001f\u007f-\u009f\u2028\u2029\ud800-\udfff]/u.test(raw),'path',i);
   check(raw.split('/').length<=64&&!raw.split('/').some(v=>!v||v==='.'||v==='..'),'path',i);
   return raw;
 }
 function names(rows){
   check(Array.isArray(rows)&&rows.length>0,'empty');check(rows.length<=maxFiles,'many');
   const paths=new Set();
   let size=0,known=0;
   for(const [i,r] of rows.entries()){
     check(r&&typeof r==='object','format',i+1);
     const key=name(r.path,i+1);
     check(!paths.has(key),'duplicate',i+1);paths.add(key);
     check((size+=key.length)<=chars,'long',i+1);
     check(r.size===null||Number.isSafeInteger(r.size)&&r.size>=0,'length',i+1);
     if(r.size!==null)check(Number.isSafeInteger(known+=r.size),'length',i+1);
   }
   for(const [i,r] of rows.entries()){
     let end=r.path.indexOf('/');
     while(end!==-1){
       check(!paths.has(r.path.slice(0,end)),'nested',i+1);
       end=r.path.indexOf('/',end+1);
     }
   }
   return rows;
 }
 function choose(list,folder){
   check(list.length<=maxFiles,'many');
   let root;
   const rows=Array.from(list,(file,i)=>{
     let path=file.name;
     if(folder){
       const full=file.webkitRelativePath;
       check(typeof full==='string'&&full.includes('/'),'folder',i+1);
       const slash=full.indexOf('/');
       root??=full.slice(0,slash);
       check(root&&root===full.slice(0,slash)&&full.endsWith('/'+file.name),'folder',i+1);
       path=full.slice(slash+1);
     }
     check(!file.name.includes('/')&&Number.isSafeInteger(file.size),'folder',i+1);
     return {path,size:file.size,file};
   });
   return names(rows);
 }
 function make(records){
   names(records);
   const sizes=new Map();
   let size=0,unknown=0,failed=0;
   const rows=records.map(({path,size:len,sha256},i)=>{
     check(sha256===null&&len!==null||sha(sha256),'digest',i+1);
     const hash=sha256===null?null:sha256.toLowerCase();
     if(hash===null)failed++;
     if(len===null)unknown++;else size+=len;
     if(hash!==null&&len!==null){
       check(!sizes.has(hash)||sizes.get(hash)===len,'conflict',i+1);sizes.set(hash,len);
     }
     return {path,size:len,sha256:hash};
   });
   return {rows,failed,size,unknown};
 }
 function json(list){
   return JSON.stringify({schema,algorithm:'SHA-256',files:list.rows.map(({path,size,sha256})=>({path,size,sha256}))},null,1);
 }
 function sums(list){
   check(!list.failed,'partial');
   return list.rows.map(r=>r.sha256+'  '+r.path+'\n').join('');
 }
 function parse(raw){
   check(typeof raw==='string'&&raw.length<=bytes,'limit');
   const text=raw.replace(/^\uFEFF/,'');
   check(text.trim().length>0,'empty');
   if(text.trimStart()[0]==='{'){
     let data;
     try{data=JSON.parse(text);}catch{throw Error('format');}
     check(data?.schema===schema&&data.algorithm==='SHA-256'&&Array.isArray(data.files),'format');
     return make(data.files);
   }
   const rows=[];
   // Empty lines are allowed, but never materialize an array of millions
   // of blank entries from an imported file.
   let start=0,i=-1;
   while(start<text.length){
     i++;
     const end=text.indexOf('\n',start);
     const line=text.slice(start,end===-1?text.length:end).replace(/\r$/,'');
     start=end===-1?text.length:end+1;
     if(!line)continue;
     const match=line.match(/^([0-9a-fA-F]{64}) [ *](.+)$/);
     check(match,'sumLine',i+1);
     const path=name(match[2].replace(/^\.\//,''),i+1);
     check(rows.length<maxFiles,'many');
     rows.push({path,size:null,sha256:match[1]});
   }
   return make(rows);
 }
 async function file(f){
   check(f&&f.size!==0,'empty');check(f.size<=bytes,'limit');
   let raw;
   try{raw=new TextDecoder('utf-8',{fatal:true}).decode(await f.arrayBuffer());}
   catch{throw Error('format');}
   return parse(raw);
 }
 const visible=s=>s.replace(/[\u200b\u200e\u200f\u202a-\u202e\u2066-\u2069\ufeff]/gu,
   c=>'⟦U+'+c.codePointAt(0).toString(16).toUpperCase()+'⟧');
 return {choose,make,json,sums,parse,file,name,visible,maxFiles,bytes,chars};
})();
if(typeof module==='object')module.exports=CopyList;
