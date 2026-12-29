'use strict';
// Reads private source pairs from stdin. Only row numbers and counts leave
// the process. Full notice text is not embedded in this repository.
const M=require('../docs/notice/align'),fs=require('node:fs'),a=require('node:assert/strict');
const data=JSON.parse(fs.readFileSync(0,'utf8'));
console.log(JSON.stringify(data.map(([old,now])=>{
 const z=M.compare(old,now);
 const result={changed:[],deleted:[],inserted:[],order:[],dates:0};
 for(const row of z.rows){
   const {a:x,b:y}=row;
   if(row.kind==='edit'){
     a.equal(row.spans.map(v=>v.a).join(''),x.value);
     a.equal(row.spans.map(v=>v.b).join(''),y.value);
     result.changed.push([x.n,y.n]);
     result.dates+=Number(row.tags.includes('time'));
   }
   if(row.cross)result.order.push([x.n,y.n]);
   if(row.kind==='drop')result.deleted.push(x.n);
   if(row.kind==='add')result.inserted.push(y.n);
 }
 result.old=z.rows.filter(r=>r.a).map(r=>r.a.n);
 result.now=z.rows.filter(r=>r.b).map(r=>r.b.n);
 return result;
})));
