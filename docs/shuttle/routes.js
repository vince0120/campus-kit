'use strict';
/* One transfer at the same named stop. Times are service-day minutes.
   The delay experiment affects the first ride after boarding, never its gate. */
const ShuttleRoutes=((K)=>{
 const fail=(code,row=0,data='')=>{throw Object.assign(new Error(code),{code,row,data});};
 const check=(ok,...args)=>{if(!ok)fail(...args);};
 const clean=s=>String(s??'').normalize('NFKC').trim();
 function name(s,row){
   check(typeof s==='string','name',row);
   const v=clean(s).replace(/[ \u3000]+/g,' ');
   check(v.length>=1&&v.length<=44&&!/[\0-\x1f\x7f\u202a-\u202e\u2066-\u2069]/.test(v)&&!/^[=+@-]/.test(v),'name',row);
   return v;
 }
 function number(value,lo,hi,code,row){
   const s=clean(value);
   check(/^\d{1,4}$/.test(s)&&+s>=lo&&+s<=hi,code,row);
   return +s;
 }
 function minute(raw,row){
   const m=/^(\d{1,2}):(\d{2})(?::00)?$/.exec(clean(raw));
   check(m&&+m[1]<24&&+m[2]<60,'clock',row,raw);
   return +m[1]*60+ +m[2];
 }
 function iso(raw,row){
   check(typeof raw==='string'&&/^(?:19|20|21)\d\d-\d\d-\d\d$/.test(raw),'date',row);
   try{K.midnight(raw);}catch{fail('date',row);}
   return raw;
 }
 const tokens=s=>s.split(/[\s,;、]+/).filter(Boolean);
 const sorted=n=>n.sort((a,b)=>a-b);
 function departures(input,row){
   const s=clean(input);
   check(s.length>0&&s.length<=3200,'depart',row);
   const set=new Set();
   function add(m){
     check(!set.has(m),'duplicateTime',row,K.time(m));
     set.add(m);check(set.size<=240,'manyTimes',row);
   }
   for(const token of tokens(s.replace(/\s*[-–—~至]\s*/g,'-').replace(/\s*\/\s*/g,'/'))){
     const range=/^([0-9:]+)-([0-9:]+)\/(\d{1,3})$/.exec(token);
     if(!range){add(minute(token,row));continue;}
     const from=minute(range[1],row),end=minute(range[2],row),step=+range[3];
     check(end>from&&step>=1&&step<=240&&(end-from)%step===0,'range',row);
     for(let i=from;i<=end;i+=step)add(i);
   }
   check(set.size>0,'depart',row);
   return sorted([...set]);
 }
 function weekdays(input,row){
   const s=clean(input).toLowerCase();
   if(['-','仅加开','only','none'].includes(s))return '';
   if(['*','每天','每日','all','daily'].includes(s))return '1234567';
   if(['平日','工作日','周一至周五','weekdays','mon-fri'].includes(s))return '12345';
   if(['周末','weekends','sat-sun'].includes(s))return '67';
   const digits=s.replace(/周|星期|礼拜/g,'').replace(/[一二三四五六日天]/g,v=>String(Math.min(7,'一二三四五六日天'.indexOf(v)+1)))
     .replace(/\s*[-–—至~]\s*/g,'-').replace(/[\s,;、]/g,'');
   check(digits.length<=25&&/^(?:[1-7](?:-[1-7])?)+$/.test(digits),'days',row);
   const found=new Set();
   for(const p of digits.match(/[1-7](?:-[1-7])?/g)){
     const from=+p[0],to=+(p[2]||p[0]);check(from<=to,'days',row);
     for(let i=from;i<=to;i++)found.add(i);
   }
   return sorted([...found]).join('');
 }
 function dates(s,row){
   const items=tokens(clean(s));
   check(items.length<=80,'dates',row);
   return [...new Set(items.map(d=>iso(d,row)))].sort();
 }
 function line(raw,i){
   check(raw&&typeof raw==='object'&&!Array.isArray(raw),'source',i);
   const from=name(raw.from,i),to=name(raw.to,i),tag=name(raw.tag,i);
   check(from!==to,'same',i);
   const days=weekdays(raw.days,i),omit=dates(raw.omit,i),add=dates(raw.add,i);
   check(days||add.length,'days',i);
   check(!omit.some(x=>add.includes(x)),'contradiction',i);
   const times=departures(raw.times,i),ride=number(raw.ride,1,300,'ride',i);
   return {tag,from,to,days,omit,add,times,ride,row:i};
 }
 // A second boarding point on the same run keeps the arrival fixed.
 // Never silently shift an exception to a different service date.
 function boardingPoint(row,origin,delta){
   const from=name(origin);
   check(from!==row.from&&from!==row.to,'newStop');
   const s=clean(delta);
   check(/^[+-]?\d{1,3}$/.test(s)&&Math.abs(+s)<=120,'offset');
   const ride=row.ride-Number(s);
   check(ride>=1&&ride<=300,'pointDuration');
   const times=row.times.map(m=>m+Number(s));
   check(times.every(x=>x>=0&&x<1440),'pointDay');
   return {tag:row.tag,from,to:row.to,times:times.map(K.time).join(' '),ride:String(ride),
     days:row.days||'-',omit:row.omit.join(' '),add:row.add.join(' ')};
 }
 function table(rows,meta={}){
   check(Array.isArray(rows)&&rows.length>0&&rows.length<=160,'rows');
   const items=rows.map((raw,i)=>line(raw,i+1)),nodes=new Set();
   const source=clean(meta.source),start=clean(meta.start),end=clean(meta.end);
   check(source.length<=160&&!/[\x00-\x1f\u202a-\u202e\u2066-\u2069]/.test(source),'source');
   if(start)iso(start);if(end)iso(end);
   check(!start||!end||start<=end,'bounds');
   let count=0;
   for(const v of items){
     nodes.add(v.from);nodes.add(v.to);count+=v.times.length;
   }
   check(count<=6000,'many');
   return {items,nodes:[...nodes],count,meta:{source,start,end}};
 }
 function options(raw,schedule){
   const date=iso(raw.date);
   const {from,to}=raw;
   check(schedule.nodes.includes(from)&&schedule.nodes.includes(to),'stop');
   check(from!==to,'tripSame');
   const after=minute(raw.after),before=minute(raw.before)+(raw.tomorrow?1440:0);
   check(before>after&&before-after<=1440,'window');
   if(raw.tomorrow)iso(K.addDay(date,1));
   const v={date,from,to,after,before,tomorrow:!!raw.tomorrow,direct:!!raw.direct};
   for(const field of ['walk','last','queue','change','early','delay'])
     v[field]=number(raw[field],0,field==='delay'?45:120,'buffer');
   return v;
 }
 function available(item,date){
   if(item.omit.includes(date))return false;
   return item.add.includes(date)||item.days.includes(String(K.weekday(date)||7));
 }
 // A trip can have two rows with the same clock and line name only when
 // their service dates do not overlap. Ambiguous active duplicates are errors.
 function trips(schedule,q){
   const rides=[],{start,end}=schedule.meta;
   const seen=new Map(),active=new Set();
   for(let d=0;d<=Number(q.tomorrow);d++){
     const date=K.addDay(q.date,d);
     if((start&&date<start)||(end&&date>end))fail('stale',0,date);
     for(const r of schedule.items){
       if(!available(r,date))continue;
       active.add(r.row);
       for(const at of r.times){
         const dep=at+d*1440,arr=dep+r.ride;
         const id=r.row+':'+dep,key=JSON.stringify([r.from,r.to,r.tag,dep]);
         if(seen.has(key))fail('duplicate',r.row,seen.get(key));
         seen.set(key,r.row);
         rides.push({id,tag:r.tag,from:r.from,to:r.to,dep,arr,row:r.row});
       }
     }
   }
   rides.sort((a,b)=>a.dep-b.dep||a.arr-b.arr||a.row-b.row);
   return {rides,active:[...active]};
 }

 // A later express may beat the first connecting bus. For each transfer
 // stop keep the best arrival among departures at or after index i.
 function connections(rides,to){
   const map=new Map();
   for(let i=rides.length-1;i>=0;i--){
     const b=rides[i];if(b.to!==to)continue;
     if(!map.has(b.from))map.set(b.from,[]);
     const list=map.get(b.from),prior=list.at(-1)?.best;
     const best=prior&&(prior.arr<b.arr||prior.arr===b.arr&&prior.dep>b.dep)?prior:b;
     list.push({at:b.dep,best});
   }
   for(const list of map.values())list.reverse();
   return (stop,ready)=>{
     const list=map.get(stop);if(!list)return null;
     let lo=0,hi=list.length;
     while(lo<hi){
       const mid=lo+((hi-lo)>>1);
       if(list[mid].at<ready)lo=mid+1;else hi=mid;
     }
     return list[lo]?.best||null;
   };
 }
 function route(a,q,lookup,delay=0){
   const leave=a.dep-q.walk-q.queue;
   if(a.from!==q.from||leave<q.after)return null;
   const firstArrival=a.arr+delay;
   const ready=firstArrival+q.change+q.queue;
   let b=null;
   if(a.to!==q.to){
     if(q.direct)return null;
     b=lookup(a.to,ready);if(!b)return null;
   }
   const arrive=(b?b.arr:firstArrival)+q.last;
   const margin=q.before-arrive,extra=margin-q.early;
   return {a,b,leave,arrive,firstArrival,margin,extra,delay,ok:extra>=0,
     spare:b?b.dep-ready:null,wait:b?b.dep-firstArrival:null};
 }
 const tie=(x,y)=>Number(!!x.b)-Number(!!y.b)||(y.spare||0)-(x.spare||0)||x.a.row-y.a.row;
 const latest=(x,y)=>y.leave-x.leave||x.arrive-y.arrive||tie(x,y);
 const soonest=(x,y)=>x.arrive-y.arrive||y.leave-x.leave||tie(x,y);
 function pick(list){
   let last=null,first=null;
   for(const p of list){
     if(!p)continue;
     if(!first||soonest(p,first)<0)first=p;
     if(p.ok&&(!last||latest(p,last)<0))last=p;
   }
   return {first,last,choice:last||first};
 }
 function plan(schedule,raw){
   const q=options(raw,schedule),{rides,active}=trips(schedule,q),lookup=connections(rides,q.to);
   const starts=rides.filter(r=>r.from===q.from);
   const all=[],delayed=new Map(),missed=[];
   let blocked=0;
   for(const a of starts){
     if(a.dep<q.after+q.walk+q.queue){
       const p=route(a,{...q,after:-400},lookup);
       if(p&&p.ok)missed.push(p);
       continue;
     }
     const p=route(a,q,lookup);
     if(!p){blocked++;continue;}
     all.push(p);delayed.set(a.id,route(a,q,lookup,q.delay));
   }
   const baseline=pick(all),stress=pick(delayed.values());
   return {q,all,baseline,stress,delayed,blocked,missed:pick(missed).last,
     active,departures:starts.length,services:rides.length};
 }
 // Once the first bus is gone, assume the student is already at that
 // stop. Keep the boarding buffer, and never offer another bus that left
 // at the exact same minute.
 function next(plan,selected){
   const q=plan.q;
   return pick(plan.all.filter(p=>p.a.dep>=selected.a.dep+Math.max(1,q.queue)));
 }
 function describe(p,delayResult){
   if(!delayResult)return 'lost';
   if(!p.b)return 'direct';
   if(p.b.id===delayResult.b.id)return 'held';
   return 'changed';
 }
 return {fail,check,clean,minute,departures,weekdays,dates,line,boardingPoint,table,iso,options,available,trips,connections,route,latest,soonest,plan,describe,next};
})(typeof module!=='undefined'?require('../shared/common.js'):Kit);
if(typeof module!=='undefined')module.exports=ShuttleRoutes;
