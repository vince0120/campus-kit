'use strict';
// Integer-minute study windows are half-open. Unknown windows do not
// establish access. Only the intersection of permission and reported free
// time can be used, after subtracting explicit closures.
const StudyRoutes=(()=>{
 const limit=Object.freeze({rooms:160,zones:18,stops:4,intervals:32});
 const fmt=t=>String(Math.floor(t/60)).padStart(2,'0')+':'+String(t%60).padStart(2,'0');
 const norm=s=>String(s??'').normalize('NFKC').trim().replace(/\s+/g,' ');
 const key=s=>norm(s).toLowerCase();
 const fail=(code,where='')=>{throw Object.assign(Error(code),{code,where:String(where)});};
 const check=(ok,code,where)=>{if(!ok)fail(code,where);};
 function text(s,max,required=false){
   check(typeof s==='string'&&s.length<=max&&!/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/.test(s)&&(!required||s.trim()),'name');
   return s.trim();
 }
 function clock(v,end=false){
   const m=/^(\d{1,2}):([0-5]\d)$/.exec(norm(v));
   check(m&&(+m[1]<24||end&&m[1]==='24'&&m[2]==='00'),'clock');
   return +m[1]*60+(+m[2]);
 }
 function span(v){
   const p=norm(v).split(/\s*(?:[-–—~至]|to)\s*/i);
   check(p.length===2,'span');
   const a=clock(p[0]),b=clock(p[1],true);
   check(a<b,'span');
   return [a,b];
 }
 function union(list){
   const sorted=list.map(v=>v.slice()).sort((a,b)=>a[0]-b[0]||a[1]-b[1]),out=[];
   for(const [a,b] of sorted){
     const last=out.at(-1);
     if(last&&a<=last[1])last[1]=Math.max(last[1],b);
     else out.push([a,b]);
   }
   return out;
 }
 function ranges(raw){
   check(typeof raw==='string'&&raw.length<=1080,'ranges');
   const value=key(raw);
   if(['','?','-','—','未知','unknown','none','closed','关闭','无','x'].includes(value))return [];
   if(['全天','all','all day','*'].includes(value))return [[0,1440]];
   const pieces=raw.normalize('NFKC').trim().split(/\s*[,;、\r\n]+\s*|(?<=\d)\s+(?=\d{1,2}:)/g);
   check(pieces.length<=limit.intervals,'ranges');
   return union(pieces.map(span));
 }
 const joined=pairs=>pairs.map(([a,b])=>fmt(a)+'-'+fmt(b)).join(', ');
 function intersection(a,b){
   const out=[];
   let i=0,j=0;
   while(i<a.length&&j<b.length){
     const start=Math.max(a[i][0],b[j][0]),stop=Math.min(a[i][1],b[j][1]);
     if(start<stop)out.push([start,stop]);
     if(a[i][1]<=b[j][1])i++;else j++;
   }
   return out;
 }
 function subtract(open,busy){
   const out=[];
   for(const [a,b] of open){
     let left=a;
     for(const [p,q] of busy){
       if(p>=b)break;
       if(q<=left)continue;
       if(p>left)out.push([left,p]);
       left=Math.max(q,left);
       if(left>=b)break;
     }
     if(left<b)out.push([left,b]);
   }
   return out;
 }
 function walkMap(raw){
   check(typeof raw==='string'&&raw.length<=12000,'walks');
   const times=new Map();
   for(const [i,line] of raw.split(/\r?\n/).entries()){
     if(!line.trim())continue;
     const parts=line.split(/[|\t｜]/).map(key);
     const [a,b,minutes]=parts;
     check(parts.length===3&&a&&b&&a!==b&&a.length<=48&&b.length<=48&&
       (/^\d{1,3}$/.test(minutes)&&+minutes<=240||minutes==='x'),'walks',i+1);
     for(const k of [JSON.stringify([a,b]),JSON.stringify([b,a])]){
       check(!times.has(k),'duplicateWalk',i+1);
       times.set(k,minutes==='x'?Infinity:+minutes);
     }
   }
   return times;
 }
 function validDate(v){
   if(typeof v!=='string'||!/^(?:19|20|21)\d{2}-\d\d-\d\d$/.test(v))return false;
   const d=Date.parse(v+'T00:00:00Z');
   return Number.isFinite(d)&&new Date(d).toISOString().startsWith(v);
 }
 function prepare(raw){
   check(raw&&validDate(raw.date),'date');
   check(typeof raw.start==='string'&&typeof raw.end==='string'&&raw.start.length<=5&&raw.end.length<=5,'clock');
   const start=clock(raw.start),end=clock(raw.end,true);
   check(start<end,'duration');
   const {min,pack,early,reserve,local,walk,power,kind}=raw;
   for(const [n,a,b] of [[min,1,360],[pack,0,60],[early,0,120],[reserve,0,60],[local,0,90]]){
     check(Number.isInteger(n)&&n>=a&&n<=b,'numbers');
   }
   check(walk===null||Number.isInteger(walk)&&walk>=0&&walk<=240,'numbers');
   check(typeof power==='boolean'&&['quiet','talk','either'].includes(kind),'options');
   const custom=walkMap(raw.times);
   const from=text(raw.from,48),to=text(raw.to,48),pin=key(text(raw.pin,64));
   const zones=[],zoneIndex=new Map();
   function zone(value){
     const k=key(value);
     if(!k)return -1;
     if(!zoneIndex.has(k)){
       check(zones.length<limit.zones,'zones');
       zoneIndex.set(k,zones.length);zones.push(value);
     }
     return zoneIndex.get(k);
   }
   const origin=zone(from),destination=zone(to);
   check(Array.isArray(raw.rooms)&&raw.rooms.length<=limit.rooms,'rooms');
   const ids=new Set();
   const rooms=raw.rooms.map((r,i)=>{
     try{
       check(r&&typeof r==='object','name');
       const name=text(r.name,64,true),area=text(r.area,48,true),id=key(name);
       check(!ids.has(id),'duplicate');ids.add(id);
       check(typeof r.power==='boolean'&&typeof r.skip==='boolean'&&['quiet','talk','both'].includes(r.kind),'options');
       check(typeof r.seen==='string'&&r.seen.length<=5,'clock');
       const observed=r.seen?clock(r.seen):null;
       const open=ranges(r.open),free=ranges(r.free),busy=ranges(r.busy);
       const allowed=intersection(open,free);
       const available=subtract(allowed,busy);
       const windows=available.map(([a,b])=>[Math.max(start,a),Math.min(end,b-pack-reserve),b])
         .filter(([a,b])=>b-a>=min);
       const why=r.skip?'skip':kind!=='either'&&r.kind!=='both'&&kind!==r.kind?'mode':
         power&&!r.power?'outlet':!open.length?'closed':!free.length?'unknown':!allowed.length?'separate':
         !available.length?'occupied':!windows.length?'short':'';
       return {name,area,id,index:i,zone:zone(area),open,free,busy,available,windows,why,observed,
         power:r.power,kind:r.kind,skip:r.skip};
     }catch(e){fail(e.code||'name',(i+1)+' · '+String(r?.name||'').slice(0,60));}
   });
   check(!pin||ids.has(pin),'pin');
   const distances=zones.map((a,i)=>zones.map((b,j)=>i===j?local:
     (custom.get(JSON.stringify([key(a),key(b)]))??walk??Infinity)));
   const distance=(a,b)=>a===-1||b===-1?0:distances[a][b];
   const pinRoom=pin?rooms.find(r=>r.id===pin):null;
   return {date:raw.date,start,end,min,pack,early,reserve,local,walk,power,kind,from,to,origin,destination,
     pin:pinRoom,zones,rooms,distance};
 }
 // Order by study minutes, number of stops, walking time, then earlier end.
 // The prefix index keeps the best finished path to each area by each minute.
 // New state at end t uses max(previous.minutes - start) over legal starts
 // in a single uninterrupted window. Future legs depend only on area and time.
 function better(a,b){
   return !b||a.minutes>b.minutes||a.minutes===b.minutes&&(
     a.steps<b.steps||a.steps===b.steps&&(a.walk<b.walk||a.walk===b.walk&&(
       a.end<b.end||a.end===b.end&&a.first<b.first)));
 }
 function solve(cfg,max=limit.stops,exclude=''){
   check(Number.isInteger(max)&&max>=1&&max<=limit.stops,'stops');
   const {start,end,early,pack,min,zones,distance,pin}=cfg;
   const options=cfg.rooms.filter(r=>!r.why&&r.id!==exclude);
   const n=end-start,blank=()=>zones.map(()=>new Array(n+1));
   let previous=null,best=null;
   const plans=[];
   for(let step=1;step<=max;step++){
     const at=blank(),finished=blank();
     if(step>1){
       for(let z=0;z<zones.length;z++)for(let from=0;from<zones.length;from++){
         const leg=distance(from,z),offset=pack+leg;
         if(!Number.isFinite(offset))continue;
         for(let t=offset;t<=n;t++){
           const prev=previous[from][t-offset];
           if(!prev)continue;
           const slot=at[z][t],walk=prev.walk+leg;
           if(!slot||prev.minutes>slot.prev.minutes||prev.minutes===slot.prev.minutes&&
             (walk<slot.walk||walk===slot.walk&&prev.first<slot.prev.first)){
             at[z][t]={prev,walk,leg};
           }
         }
       }
     }
     let found=false;
     for(const room of options){
       if(step===1&&pin&&room!==pin)continue;
       const z=room.zone,firstLeg=pin?0:distance(cfg.origin,z);
       const finalLeg=distance(z,cfg.destination);
       for(const [lo,hi,close] of room.windows){
         if(step===1&&pin&&lo!==start)continue;
         let candidate;
         for(let t=lo+min;t<=hi;t++){
           const s=t-min;
           let incoming;
           if(step===1){
             if(s>=start+firstLeg&&(!pin||s===start))incoming={prev:null,walk:firstLeg,leg:firstLeg};
           }else incoming=at[z][s-start];
           if(incoming){
             const gain=(incoming.prev?.minutes||0)-s,first=incoming.prev?.first??s;
             if(!candidate||gain>candidate.gain||gain===candidate.gain&&
               (incoming.walk<candidate.walk||incoming.walk===candidate.walk&&first<candidate.first)){
               candidate={...incoming,gain,first,s};
             }
           }
           if(!candidate)continue;
           const {prev,walk,leg,gain,first,s:begin}=candidate;
           const state={minutes:gain+t,steps:step,walk,first,prev,room,leg,start:begin,end:t,close};
           if(!better(state,finished[z][t-start]))continue;
           found=true;finished[z][t-start]=state;
           if(t+pack+finalLeg+early<=end){
             const complete={minutes:state.minutes,steps:step,walk:walk+finalLeg,end:t+pack+finalLeg,first,state,finalLeg};
             if(better(complete,best))best=complete;
           }
         }
       }
     }
     plans.push(best?describe(cfg,best):null);
     if(!found){while(plans.length<max)plans.push(plans.at(-1));break;}
     for(const row of finished)for(let t=1;t<=n;t++)if(row[t-1]&&(!row[t]||better(row[t-1],row[t])))row[t]=row[t-1];
     previous=finished;
   }
   return plans;
 }
 function describe(cfg,best){
   const stops=[];
   for(let current=best.state;current;current=current.prev){
     const {room,start,end,leg,prev,close}=current;
     const depart=prev?prev.end+cfg.pack:cfg.start;
     stops.push({id:room.id,index:room.index,name:room.name,area:room.area,start,end,
       leave:end+cfg.pack,depart,leg,wait:start-depart-leg,close,minutes:end-start});
   }
   stops.reverse();
   const {minutes,walk,finalLeg,end}=best;
   return {stops,minutes,walk,finalLeg,arrival:end,slack:cfg.end-end,
     wait:stops.reduce((n,s)=>n+s.wait,0),packing:stops.length*cfg.pack};
 }
 return {limit,fmt,norm,key,check,fail,clock,span,union,ranges,joined,intersection,subtract,validDate,prepare,solve};
})();
if(typeof module!=='undefined')module.exports=StudyRoutes;
