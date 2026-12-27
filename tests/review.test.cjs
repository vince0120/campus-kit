'use strict';
const test=require('node:test'),a=require('node:assert/strict');
const K=require('../docs/shared/common.js'),Cal=require('../docs/shared/calendar.js');
const C=require('../docs/review/clock.js'),F=require('../docs/review/flow.js');
const start='2027-01-04',date=n=>K.addDay(start,n);
const chapter=(id,exam,rounds,priority=2)=>({id,course:'课',label:id,exam:date(exam),rounds,priority,skip:[],done:[]});
const plan=(topics,changes={})=>({...C.create(start),topics,...changes});
const windows=s=>Array(7).fill(s);

test('review sessions respect ordered windows, a break across small gaps, midnight, and a moving cutoff',()=>{
 a.deepEqual(C.ranges('8：00 至 9：05， 19:00 — 21:20；23:15-24:00'),[[480,545],[1140,1280],[1395,1440]]);
 a.deepEqual(C.ranges('13:00-14:00 12:00-13:00'),[[720,840]]);
 a.deepEqual(C.packing([[300,340],[342,390],[400,420]],40,10),[[300,340],[350,390]]);
 a.deepEqual(C.subtract([[0,100],[200,320]],[[31,44],[80,206],[300,302]]),[[0,31],[44,80],[206,300],[302,320]]);
 for(const input of ['24:00-24:00','19:59-19:10','9:00-10:00 09:50-11:00','08:60-09:23','9:00'])a.throws(()=>C.ranges(input));
 const p=plan([chapter('A',4,3)],{from:date(1),after:'20:03',custom:{[date(2)]:''}});
 const z=F.solve(p);
 a.deepEqual(z.stats[0].days,[1,3]);
 a.equal(z.days[1].sessions[0].begin,1203);
 a.equal(z.short,1);
 a.deepEqual(z.bottleneck.opportunities,[2]);
});

test('review validates project files, boundaries and overlapping completion records',()=>{
 const t=chapter('A',12,2);
 for(const changes of [{start:'2027-02-30'},{from:date(-1)},{cap:0},{after:'24:00'},{duration:-1},{week:[]},{busy:[[-2,100]]},
   {topics:[t,t]},{topics:[chapter('A',57,2)]},{topics:[{...t,rounds:10}]},{topics:[{...t,course:'\nmalformed'}]}]){
   a.throws(()=>F.solve(plan([t],changes)));
 }
 const done=[{date:start,begin:100,end:110}];
 a.throws(()=>F.solve(plan([{...t,done},{...chapter('B',2,1),done}])),/重叠/);
 const p=F.solve(plan([chapter('A',56,1)]));a.equal(p.days.length,56);
 a.equal(F.solve(C.create(start)).total,0);
});

test('review keeps same chapter on separate days, respects exam buffers and reserves other exam days',()=>{
 const p=plan([chapter('A',3,3),chapter('B',6,6)],{buffer:1,cap:2});
 const z=F.solve(p);
 a.deepEqual(z.stats[0].days,[0,1]);a.deepEqual(z.stats[1].days,[0,1,2,4]);a.ok(z.days[3].closed);
 a.equal(z.short,3);
 const w=F.solve({...p,allExams:false});a.equal(w.short,2);
 a.ok(w.stats[1].days.includes(3));
 a.ok(w.days.every(d=>new Set(d.sessions.map(x=>x.id)).size===d.sessions.length));
});

test('review busy imports merge adjacent intervals, handle overnight events, recurring rules and exclusions without event names',()=>{
 const raw=['BEGIN:VCALENDAR','VERSION:2.0','BEGIN:VEVENT','UID:x','DTSTART;TZID=Asia/Shanghai:20270104T190000',
  'DTEND;TZID=Asia/Shanghai:20270104T194500','RRULE:FREQ=DAILY;COUNT=3','EXDATE:20270105T190000','SUMMARY:Private room','END:VEVENT',
  'BEGIN:VEVENT','DTSTART:20270104T114530Z','DTEND:20270104T120001Z','END:VEVENT',
  'BEGIN:VEVENT','DTSTART:20270104T235900','DTEND:20270105T002000','END:VEVENT',
  'BEGIN:VEVENT','DTSTART:20270105T193000','DTEND:20270105T210000','TRANSP:TRANSPARENT','END:VEVENT',
  'BEGIN:VEVENT','DTSTART:20270106T180000','DTEND:20270106T190000','RRULE:FREQ=MONTHLY;COUNT=2','END:VEVENT',
  'END:VCALENDAR'].join('\r\n');
 const x=C.importICS(raw,start);
 a.equal(x.count,4);a.equal(x.skipped,1);
 a.deepEqual(x.busy,[[1140,1201],[1439,1460],[4020,4065]]);
 const z=F.solve(plan([chapter('A',3,3)],{busy:x.busy,partial:true}));
 a.equal(z.days[0].sessions[0].begin,1201);a.equal(z.days[1].slots.length,2);
 a.equal(z.days[2].sessions[0].begin,1185);
 a.doesNotMatch(JSON.stringify(z.p),/Private room/);a.ok(z.p.partial);
});

test('review progress reserves time, keeps original inputs, and cannot silently advance over earlier work',()=>{
 const z=F.solve(plan([chapter('A',5,4),chapter('B',5,4)]));
 const task=z.p.topics[0],dates=z.stats[0].days;
 a.throws(()=>F.record(z,task.id,date(dates[1])),/依次/);
 const done=F.record(z,'A',date(dates[0]));
 a.equal(z.done,0);a.equal(done.done,1);a.equal(done.assigned,7);
 a.ok(done.stats[0].days.every(d=>d>dates[0]));
 const day=done.days[dates[0]],r=day.recorded[0];
 for(const s of day.sessions)a.ok(s.end+z.p.rest<=r.begin||s.begin>=r.end+z.p.rest);
 const changed=structuredClone(done.p);changed.from=date(3);
 const after=F.solve(changed);
 a.equal(after.done,1);a.equal(after.short,3);a.equal(after.p.topics[0].done[0].date,date(dates[0]));
});

test('review cost favors first passes and explicit priority over a repeat on scarce days',()=>{
 const p=plan([chapter('A',2,2,3),chapter('B',2,1,1),chapter('C',2,1,2)],{cap:1});
 const z=F.solve(p);
 a.deepEqual(z.stats.map(v=>v.planned),[1,0,1]);
 a.equal(z.bottleneck.demand,4);a.equal(z.bottleneck.capacity,2);
 a.deepEqual(z.bottleneck.opportunities,[0,1]);
 for(const d of z.bottleneck.opportunities){
   const next=F.solve({...p,cap:2,custom:{[date(1-d)]:'19:00-19:40'}});
   a.equal(next.assigned,z.assigned+1);
 }
});

test('500 small review calendars agree with exhaustive subsets, including shortage certificates and single-day remedies',()=>{
 let state=286378;
 const pick=m=>((state=(Math.imul(state,1664525)+1013904223)>>>0)>>>7)%m;
 const ranges=['','08:00-08:30','08:00-09:00','08:00-09:30'];
 for(let trial=0;trial<500;trial++){
   const n=1+pick(4),m=1+pick(4),caps=Array.from({length:n},()=>pick(3));
   const topics=Array.from({length:m},(_,i)=>{
     const t=chapter('T'+i,i===0?n:1+pick(n),1+pick(3),1+pick(3));
     for(let j=0;j<n;j++)if(pick(5)===0)t.skip.push(date(j));
     return t;
   });
   const settings=values=>plan(topics,{duration:30,rest:0,cap:3,allExams:false,
      custom:Object.fromEntries(values.map((k,i)=>[date(i),ranges[k]]))});
   const z=F.solve(settings(caps)),left=[...caps];
   const options=topics.map(t=>{
     const rows=[],h=K.midnight(t.exam)-K.midnight(start),N=h/K.DAY;
     for(let bits=0;bits<(1<<N);bits++){
       const dates=[];
       for(let d=0;d<N;d++)if(bits&(1<<d))dates.push(d);
       if(dates.length>t.rounds||dates.some(d=>t.skip.includes(date(d))))continue;
       let cost=0;
       dates.forEach((d,i)=>{
         const target=Math.round(N*(i+.5)/t.rounds-.5);
         cost+=(3*i+3-t.priority)*1e7+4*(d-target)**2;
       });
       rows.push({dates,cost});
     }
     return rows;
   });
   let best=-1,bestCost=Infinity;
   function visit(at,n,cost){
     if(at===m){
       const c=cost+left.reduce((v,x,i)=>v+(caps[i]-x)**2,0);
       if(n>best||n===best&&c<bestCost){best=n;bestCost=c;}
       return;
     }
     for(const row of options[at]){
       if(row.dates.some(d=>left[d]===0))continue;
       for(const d of row.dates)left[d]--;
       visit(at+1,n+row.dates.length,cost+row.cost);
       for(const d of row.dates)left[d]++;
     }
   }
   visit(0,0,0);a.equal(z.assigned,best);a.equal(z.cost,bestCost);
   if(z.short){
     const b=z.bottleneck;
     a.equal(b.demand-b.capacity,z.short);
     for(let d=0;d<n;d++){
       const more=caps.slice();more[d]++;
       const change=F.solve(settings(more)).assigned-best;
       a.equal(change,b.opportunities.includes(d)?1:0);
     }
   }
 }
});

test('review demo is one slot short and restoring Wednesday fills it. Calendar is private by default',()=>{
 const O=require('../docs/review/output.js');
 const p=O.example();p.topics[0].id='SECRET';p.topics[0].label='SENSITIVE';
 const z=F.solve(p);a.equal(z.short,1);a.ok(z.bottleneck.opportunities.includes(2));
 const all=F.solve({...p,custom:{[date(2)]:'19:00-21:00'}});
 a.equal(all.short,0);a.equal(all.assigned,11);
 const ics=O.calendar(all,false,10);a.doesNotMatch(ics,/大学英语|操作系统|SECRET|SENSITIVE/);
 a.match(ics,/TRIGGER:-PT10M/);
 const events=Cal.readCalendar(ics,K.midnight(start),K.midnight(date(11)));
 a.equal(events.events.length,11);a.equal(events.skipped,0);
 a.match(O.calendar(all,true),/SENSITIVE/);a.match(O.report(all),/大学英语/);
 const first=all.days[0].sessions[0],next=F.record(all,first.id,first.date);
 a.equal((O.calendar(next).match(/BEGIN:VEVENT/g)||[]).length,10);
});
