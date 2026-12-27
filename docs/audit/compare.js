'use strict';
const AuditCompare=((A,K,C,S)=>{
 const {key,check,trim,fail}=A,{date,DAY,midnight}=K;
 function aliases(text){
   check(typeof text==='string'&&text.length<=8000,'alias');
   const result=new Map();
   for(const [i,row] of text.split(/\r?\n/).entries()){
     if(!row.trim())continue;
     const pair=row.split(/[|｜\t]/).map(trim);
     check(pair.length===2&&pair.every(x=>x&&x.length<=128)&&!result.has(key(pair[0])),'alias',i+1);
     result.set(key(pair[0]),key(pair[1]));
   }
   return result;
 }
 function calendar(text,cfg){
   let data;
   try{data=C.readCalendar(text,cfg.first,cfg.stop,{details:true});}catch{fail('calendar');}
   check(data.events.length<=A.LIMIT,'many');
   const events=[];
   let excluded=0,missingName=0;
   for(const e of data.events){
     const base=midnight(date(e.start));
     if(e.allDay||e.start<cfg.first||e.end>base+DAY){excluded++;continue;}
     if(!e.title.trim())missingName++;
     events.push(e);
   }
   return {events,skipped:data.skipped,warnings:data.warnings.length,excluded,missingName};
 }
 const order=(a,b)=>a.start-b.start||a.end-b.end||a.seq-b.seq;
 const tuple=(...values)=>JSON.stringify(values);
 const slot=e=>tuple(e.start,e.end);
 const same=(e,n)=>tuple(e.start,e.end,n);
 const full=(e,n)=>tuple(e.start,e.end,n,key(e.location));
 function decorate(events,mapped){
   check(events.length<=A.LIMIT,'many');
   const list=events.map((item,seq)=>{
     const title=key(item.title);
     return {...item,seq,name:mapped?.get(title)||title,date:date(item.start)};
   }).sort(order);
   const seen=new Map();
   let longest;
   for(const item of list){
     const id=full(item,item.name);
     if(seen.has(id)){item.duplicate=true;seen.get(id).duplicate=true;}
     seen.set(id,item);
     if(longest&&item.start<longest.end){
       item.clash=longest.seq;
       longest.clash??=item.seq;
     }
     if(!longest||item.end>longest.end)longest=item;
   }
   return list;
 }
 // Index the interval with the latest end in each sorted prefix. A missing
 // class that overlaps *any* calendar event is not safe for an add-only file.
 function intervalIndex(list){
   const max=[];let top;
   for(const e of list){
     if(!top||e.end>top.end)top=e;
     max.push(top);
   }
   return e=>{
     let lo=0,hi=list.length;
     while(lo<hi){
       const i=(lo+hi)>>1;
       if(list[i].start<e.end)lo=i+1;else hi=i;
     }
     if(lo&&max[lo-1].end>e.start)return max[lo-1];
   };
 }
 function compare(left,right,cfg,renames=new Map(),loaded=true){
   const expected=decorate(left),actual=decorate(right,renames);
   const links=new Map(),used=new Set(),intersect=intervalIndex(actual);
   const group=(list,fn,seen)=>{
     const groups=new Map();
     for(const e of list)if(!seen.has(e)){
       const id=fn(e,e.name);
       if(id==null)continue;
       if(!groups.has(id))groups.set(id,[]);
       groups.get(id).push(e);
     }
     return groups;
   };
   const pair=(kind,signature,other=signature,many=false)=>{
     const a=group(expected,signature,links),b=group(actual,other,used);
     for(const [id,leftSet] of a){
       const rightSet=b.get(id);
       if(!rightSet||!many&&(leftSet.length!==1||rightSet.length!==1))continue;
       for(let i=0;i<Math.min(leftSet.length,rightSet.length);i++){
         const l=leftSet[i],r=rightSet[i];
         if(!l.name&&kind!=='title')continue;
         links.set(l,{kind,r});used.add(r);
       }
     }
   };
   // Consume equal instances first, respecting multiplicity. Remaining
   // comparisons only link one-to-one groups. No fuzzy title matching.
   pair('same',full,full,true);
   pair('room',same);
   pair('moved',(e,n)=>e.original?full(e.original,n):null,full);
   pair('time',(e,n)=>tuple(e.date,n));
   pair('title',slot);
   const rows=expected.map(l=>{
     const hit=links.get(l),kind=hit?.kind||(loaded?'missing':'plan');
     return {kind,l,r:hit?.r,collision:kind==='missing'?intersect(l):undefined};
   });
   for(const r of actual)if(!used.has(r))rows.push({kind:'extra',r});
   rows.sort((a,b)=>order(a.l||a.r,b.l||b.r));
   rows.forEach((row,i)=>{
     row.id=i;
     const e=row.l||row.r;
     row.week=Math.floor((e.start-cfg.first)/(7*DAY))+1;
     row.flag=!!row.collision||[row.l,row.r].some(v=>v&&(v.clash!==undefined||v.duplicate));
     row.diff=!['same','plan'].includes(row.kind)||row.flag;
     row.safe=row.kind==='missing'&&!row.flag&&!!e.name;
   });
   return {expected,actual,rows};
 }
 function analyze(source,calendarText,input,edits=new Map()){
   const cfg=A.term(input),names=aliases(input.alias||'');
   const raw=source.ics!==undefined?calendar(source.ics,cfg):S.compile(source,edits,cfg);
   const loaded=calendarText!==null;
   const other=loaded?calendar(calendarText,cfg):{events:[]};
   const shifted=A.adjust(raw.events,cfg);
   const diff=compare(shifted.events,other.events,cfg,names,loaded);
   const usedTitles=new Set(other.events.map(e=>key(e.title)));
   const titleSet=new Set(shifted.events.map(e=>key(e.title)));
   const unused=Array.from(names).filter(([a,b])=>!usedTitles.has(a)||!titleSet.has(b));
   const partial=data=>!!(data.skipped||data.warnings||data.excluded||data.pending||data.missingName);
   const partialSource=partial(raw)||!!shifted.unmatched.length;
   const partialOther=partial(other)||!!unused.length;
   const unfit=partialSource||!diff.expected.length||diff.expected.some(e=>e.duplicate||e.clash!==undefined);
   const patchBlocked=partialSource||partialOther||!loaded||!other.events.length;
   const counts={};
   for(const r of diff.rows)counts[r.kind]=(counts[r.kind]||0)+1;
   return {...diff,cfg,raw,other,loaded,names,unused,changed:shifted.changes,unmatched:shifted.unmatched,
     counts,partialSource,partialOther,unfit,patchBlocked};
 }
 const quote=raw=>{
   let s=String(raw??'').replace(/[\u0000-\u001f\u007f]/g,' ');
   if(/^[=+\-@]/.test(trim(s)))s="'"+s;
   return '"'+s.replaceAll('"','""')+'"';
 };
 function report(data,labels){
   const headers=labels.fields;
   const values=e=>e?[date(e.start),A.label(e),e.title,e.location,e.source]:['','','','',''];
   const body=data.rows.map(row=>[labels[row.kind],row.flag?labels.warn:'',...values(row.l),...values(row.r),
     row.l?.original?date(row.l.original.start)+' '+A.label(row.l.original):'']);
   return '\ufeff'+[headers,...body].map(row=>row.map(quote).join(',')).join('\r\n')+'\r\n';
 }
 function exportICS(data,selection=null){
   check(selection===null?!data.unfit:!data.patchBlocked,'blocked');
   let list=data.expected;
   if(selection!==null){
     check(selection instanceof Set&&selection.size,'blocked');
     list=data.rows.filter(r=>selection.has(r.id)&&r.safe).map(r=>r.l);
     check(list.length===selection.size,'blocked');
   }
   return C.calendar(list.map(e=>({start:e.start,end:e.end,title:e.title,location:e.location})));
 }
 return {aliases,calendar,compare,analyze,report,exportICS};
})(typeof module!=='undefined'?require('./rules.js'):AuditRules,typeof module!=='undefined'?require('../shared/common.js'):Kit,
 typeof module!=='undefined'?require('../shared/calendar.js'):Calendar,typeof module!=='undefined'?require('./sheet.js'):AuditSheet);
if(typeof module!=='undefined')module.exports=AuditCompare;
