'use strict';
const LoopSet=(()=>{
 const R=typeof module==='object'?require('./route'):LoopRoute;
 const {invalid:assert}=R;
 const max={title:42,q:180,a:36,why:220};
 const control=/[\p{Cc}\p{Cs}\u00ad\u061c\u200b-\u200f\u2028-\u202e\u2060-\u206f\ufeff]/u;
 const mark='CampusKit-Loop/1';
 function clean(value,key,at=0){
   assert(typeof value==='string'&&!control.test(value),'control',at);
   const s=value.trim().normalize('NFC').replace(/\s+/gu,' ');
   assert((s||key==='why')&&Array.from(s).length<=max[key],key,at);
   return s;
 }
 const flat=s=>s.normalize('NFKC').replace(/\s+/gu,'').toLowerCase();
 // Only plain finite decimals, percentages and integer fractions. No
 // evaluation of expressions or inference about words, units or variables.
 function number(value){
   const s=flat(value).replace(/^−/,'-');
   const m=s.match(/^([+-]?)(?:(\d+)\/(\d+)|(\d*)(?:\.(\d*))?)(%)?$/);
   if(!m||s.length>72||!(m[2]||m[4]||m[5]))return null;
   const den=m[3]?BigInt(m[3]):10n**BigInt(m[5]?.length||0);
   if(!den)return null;
   const top=BigInt(m[2]||((m[4]||'')+(m[5]||'')));
   return {n:m[1]==='-'?-top:top,d:den*(m[6]?100n:1n)};
 }
 function alike(x,y){
   if(flat(x)===flat(y))return 'looks';
   const a=number(x),b=number(y);
   return a&&b&&a.n*b.d===b.n*a.d?'numeric':'';
 }
 function make(title,rows,order,round=1){
   const header=clean(title,'title');
   assert(Array.isArray(rows)&&rows.length>=3&&rows.length<=24,'count');
   const items=rows.map((r,i)=>{
     assert(r&&typeof r==='object','format',i+1);
     const out={q:clean(r.q,'q',i+1),a:clean(r.a,'a',i+1),why:clean(r.why??'','why',i+1)};
     return out;
   });
   const warnings=[];
   for(let i=1;i<items.length;i++)for(let j=0;j<i;j++){
     const x=items[j],y=items[i];
     if(x.a===y.a||x.q===y.q){
       const e=Error(x.a===y.a?'repeatAnswer':'repeatQuestion');e.at=i+1;e.first=j+1;throw e;
     }
     const k=alike(x.a,y.a);
     if(k)warnings.push({i,j,k});
   }
   const n=items.length,route=order??R.shuffle(n,round);
   R.validate(route,n);
   const path=R.rotate(route,0),heads=R.head(path),next=R.examine(heads).next;
   return {title:header,items,order:path,heads,next,warnings};
 }
 function parse(title,raw,round=1){
   assert(typeof raw==='string'&&raw.length<=65536,'limit');
   const lines=raw.replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n').replace(/\n+$/,'').split('\n');
   const rows=lines.map((line,i)=>{
     const cols=line.split('\t');
     assert(cols.length===2||cols.length===3,'cols',i+1);
     return {q:cols[0],a:cols[1],why:cols[2]};
   });
   return make(title,rows,null,round);
 }
 function tsv(deck){
   return deck.items.map(v=>[v.q,v.a,v.why].join('\t')).join('\n');
 }
 function json(deck){
   return JSON.stringify({schema:mark,title:deck.title,items:deck.items.map(({q,a,why})=>({q,a,why})),order:deck.order.map(i=>i+1)},null,1);
 }
 function restore(raw){
   assert(typeof raw==='string'&&raw.length<=65536,'limit');
   let v;
   try{v=JSON.parse(raw.replace(/^\uFEFF/,''));}catch{throw Error('format');}
   assert(v?.schema===mark&&Array.isArray(v.order)&&v.order.every(Number.isInteger),'format');
   return make(v.title,v.items,v.order.map(n=>n-1));
 }
 function headings(deck,heads=deck.heads){
   return heads.map(i=>deck.items[i].a).join('\n');
 }
 function examine(deck,raw){
   assert(typeof raw==='string'&&raw.length<=65536,'limit');
   const answers=raw.replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n').replace(/\n+$/,'').split('\n');
   assert(answers.length===deck.items.length,'labels');
   const map=new Map(deck.items.map((item,i)=>[item.a,i]));
   const heads=answers.map((s,i)=>{
     const key=clean(s,'a',i+1);
     assert(map.has(key),'unknown',i+1);return map.get(key);
   });
   const seen=new Map();
   for(const [i,k] of heads.entries()){
     if(seen.has(k)){const e=Error('duplicate');e.at=i+1;e.first=seen.get(k)+1;throw e;}
     seen.set(k,i);
   }
   const report=R.examine(heads);
   const changed=R.ids(heads.length).filter(i=>heads[i]!==deck.heads[i]);
   return {...report,heads,changed};
 }
 return {max,mark,clean,number,alike,make,parse,json,tsv,restore,headings,examine};
})();
if(typeof module==='object')module.exports=LoopSet;
