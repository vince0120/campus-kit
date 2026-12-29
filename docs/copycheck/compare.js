'use strict';
const CopyAudit=(()=>{
 const Paths=typeof module==='object'?require('./paths'):CopyPaths;
 const cmp=(a,b)=>a.path<b.path?-1:a.path>b.path?1:0;
 const index=xs=>new Map(xs.map(r=>[r.path,r]));
 function group(rows){
   const groups=new Map();
   for(const row of rows){
     const h=row.sha256;
     if(h===null)continue;
     if(!groups.has(h))groups.set(h,[]);
     groups.get(h).push(row);
   }
   return groups;
 }
 function compare(source,target){
   const left=source.rows.slice().sort(cmp),right=target.rows.slice().sort(cmp);
   const at=index(left),to=index(right);
   const names=Paths.examine([...at.keys(),...to.keys()]);
   const warnings=s=>[...names.get(s).warnings];
   const sizes=new Map(),unknown=new Set();
   for(const row of [...left,...right]){
     if(row.sha256===null||row.size===null)continue;
     if(sizes.has(row.sha256)&&sizes.get(row.sha256)!==row.size)throw Error('conflict');
     sizes.set(row.sha256,row.size);
   }
   for(const row of right)if(!row.sha256)unknown.add(row.size);
   // Reserve every exact path+content match before distributing other
   // candidates. Neither a duplicate nor a renamed file can be used twice.
   const reserved=new Set();
   const rows=left.map(a=>{
     const b=to.get(a.path);
     const status=!b?'missing':a.sha256===null||b.sha256===null?'unread':
       a.sha256===b.sha256?'same':'changed';
     if(status==='same')reserved.add(a.path);
     return {a,b,path:a.path,status,warnings:warnings(a.path)};
   });
   const wanted=group(left),actual=group(right);
   const pools=group(right.filter(r=>!reserved.has(r.path))),cursor=new Map();
   const used=new Map();
   const counts={same:0,changed:0,missing:0,unread:0,extra:0};
   const copies={same:0,elsewhere:0,absent:0,short:0,unknown:0};
   let warningsTotal=0;
   for(const row of rows){
     const {a,status}=row,d=a.sha256;
     const desired=wanted.get(d)||[],found=actual.get(d)||[];
     row.want=desired.length;row.have=found.length;
     if(status==='same'){row.copy='same';row.match=row.b;}
     else if(d===null)row.copy='unknown';
     else{
       const i=cursor.get(d)||0,b=pools.get(d)?.[i];
       if(b){
         row.copy='elsewhere';row.match=b;
         cursor.set(d,i+1);
       }else if(unknown.has(a.size)||a.size===null&&unknown.size>0)row.copy='unknown';
       else row.copy=found.length?'short':'absent';
     }
     if(row.match)used.set(row.match.path,a.path);
     row.canPack=status==='missing'&&d!==null&&!row.warnings.length;
     counts[status]++;copies[row.copy]++;
     if(row.warnings.length)warningsTotal++;
   }
   for(const b of right)if(!at.has(b.path)){
     const w=warnings(b.path);
     rows.push({b,path:b.path,status:'extra',copy:'extra',warnings:w,canPack:false});
     counts.extra++;if(w.length)warningsTotal++;
   }
   for(const row of rows)row.supplies=used.get(row.path);
   const coverage=copies.same+copies.elsewhere;
   const failed=source.failed+target.failed;
   return {rows,counts,copies,coverage,total:left.length,failed,warningsTotal,
     complete:counts.same===left.length&&!failed,
     identical:counts.same===left.length&&!counts.extra&&!failed,
     more:right.length-coverage};
 }
 return {compare};
})();
if(typeof module==='object')module.exports=CopyAudit;
