'use strict';
// Exhaustive three-name comparison with counts independent of the UI.
// Two different two-byte values, an empty file, no file and a failed read.
const M=require('../docs/copycheck/manifest'),A=require('../docs/copycheck/compare');
const a=require('node:assert/strict'),{createHash}=require('node:crypto');
const data=[undefined,'AB','BA','',null];
const digest=v=>v===null?null:createHash('sha256').update(v).digest('hex');
const lists=[];
for(let n=1;n<125;n++){
 const raw=[0,1,2].map(i=>data[Math.floor(n/5**i)%5]);
 const rows=raw.flatMap((v,i)=>v===undefined?[]:[{path:['a.txt','b.txt','dir/c.txt'][i],size:v===null?2:v.length,sha256:digest(v)}]);
 lists.push({raw,records:M.make(rows)});
}
function maximum(a,b,i=0,used=0){
 if(i===a.length)return 0;
 let m=maximum(a,b,i+1,used);
 if(typeof a[i]==='string'){
   for(let j=0;j<b.length;j++)if(!(used&(1<<j))&&b[j]===a[i])
     m=Math.max(m,1+maximum(a,b,i+1,used|(1<<j)));
 }
 return m;
}
let reports=0,readErrors=0,allPaths=0,coverageOnly=0;
for(const l of lists)for(const r of lists){
 const audit=A.compare(l.records,r.records);
 const counts={same:0,changed:0,unread:0,missing:0,extra:0};
 for(let i=0;i<l.raw.length;i++){
   const x=l.raw[i],y=r.raw[i];
   if(x===undefined&&y===undefined)continue;
   const k=x===undefined?'extra':y===undefined?'missing':x===null||y===null?'unread':x===y?'same':'changed';
   counts[k]++;
 }
 const links=audit.rows.filter(row=>row.match);
 a.deepEqual(audit.counts,counts);
 a.equal(audit.coverage,maximum(l.raw,r.raw));
 a.equal(links.length,audit.coverage);
 a.equal(new Set(links.map(row=>row.match.path)).size,links.length);
 for(const row of links){
   a.ok(row.a.sha256);a.equal(row.a.sha256,row.match.sha256);
   if(row.status==='same')a.equal(row.path,row.match.path);
 }
 const incomplete=[...l.raw,...r.raw].includes(null);
 if(incomplete)readErrors++;
 a.equal(audit.complete,!incomplete&&counts.same===l.records.rows.length);
 a.equal(audit.identical,!incomplete&&l.raw.every((v,i)=>r.raw[i]===v));
 if(audit.complete)allPaths++;
 if(!incomplete&&!audit.complete&&audit.coverage===l.records.rows.length)coverageOnly++;
 for(const row of audit.rows){
   if(row.canPack)a.ok(row.a?.sha256&&!row.b);
   if(row.copy==='short')a.ok(row.have>0&&row.want>row.have);
   if(row.copy==='unknown')a.ok(incomplete);
 }
 reports++;
}
console.log({reports,readErrors,allPaths,coverageOnly});
