'use strict';
const {test}=require('node:test'),a=require('node:assert/strict');
const R=require('../docs/shuttle/routes.js'),B=require('../docs/shuttle/records.js'),S=require('../docs/shuttle/sample.js');
const K=require('../docs/shared/common.js'),X=require('../docs/changes/workbook.js');
const sample=S.initial(false),table=R.table(sample.rows,sample.meta);
const run=(opts={},t=table)=>R.plan(t,{...sample.trip,...opts});
const key=d=>d?.a.id+','+(d?.b?.id||'-');
const bad=(fn,code)=>a.throws(fn,e=>e.code===code,code);
const line=(tag,from,to,times,ride,days='*')=>({tag,from,to,times,ride,days,add:'',omit:''});
const custom=(rows,opts={})=>run({from:'A',to:'C',walk:0,last:0,change:0,queue:0,early:0,...opts},R.table(rows));
test('Shuttle · the five minute delay misses a connection by one minute',()=>{
 const result=run(),{q,baseline,stress}=result;
 const p=baseline.last;
 a.equal(p.leave,486);a.equal(p.a.dep,495);a.equal(p.firstArrival,507);a.equal(p.b.dep,518);
 a.equal(p.spare,4);a.equal(p.arrive,538);a.equal(p.extra,0);a.equal(p.margin,2);
 const late=result.delayed.get(p.a.id);a.equal(late.b.dep,545);a.equal(late.arrive,565);a.equal(late.margin,-25);
 a.equal(R.describe(p,late),'changed');
 a.equal(stress.last.leave,476);a.equal(stress.last.a.tag,'C3');a.equal(stress.last.arrive,527);
 a.equal(baseline.first.a.tag,'C3');a.equal(baseline.first.a.dep,460);
 a.equal(R.next(result,p).first.a.dep,512);a.equal(R.next(result,p).last,null);
 a.equal(run({delay:4}).stress.last.leave,486);
 a.equal(run({direct:true}).baseline.last.a.tag,'C3');
 a.equal(run({after:'08:07'}).missed.a.dep,p.a.dep);
 a.equal(q.queue,3);
});
test('Shuttle · overtaking, the boarding cutoff and tight connections',()=>{
 const rows=[line('F','A','B','07:32',10),line('local','B','C','07:46',40),line('express','B','C','07:51',12)];
 const r=custom(rows,{queue:2,change:2,delay:5});
 a.equal(r.baseline.last.b.tag,'express');a.equal(r.baseline.last.arrive,483);
 a.equal(r.stress.last.b.tag,'express');a.equal(r.stress.last.spare,0);
 a.equal(custom(rows,{queue:2,change:2,delay:6}).stress.first,null);
 a.equal(custom(rows,{queue:3}).baseline.first,null);
 a.equal(custom(rows,{direct:true}).baseline.first,null);
 a.equal(custom([rows[0],line('X','B2','C','08:15',5)]).baseline.first,null);
 const late=custom([line('long','A','C','12:45',16)]);
 a.equal(late.baseline.first.arrive,781);a.equal(late.baseline.last,null);
});
test('Shuttle · weekly service, weekday exception, add and omit dates',()=>{
 const school=R.table([line('E','A','C','21:20',55,'周一至周四')]);
 const next=date=>custom(school.items.map(r=>line(r.tag,r.from,r.to,'21:20',r.ride,'1-4')),{date,after:'20:00',before:'22:30'}).baseline.last;
 a.ok(next('2027-03-11'));a.equal(next('2027-03-12'),null);
 a.equal(run({date:'2027-03-10'}).baseline.last,null);
 a.equal(run({date:'2027-03-13'}).baseline.last.a.tag,'A1');
 a.equal(run({date:'2027-03-14'}).baseline.last.a.tag,'S5');
 const t={...line('P','A','C','07:55',25,'-'),add:'2028-02-29'};
 a.ok(custom([t],{date:'2028-02-29'}).baseline.last);
 bad(()=>custom([{...t,omit:'2028-02-29'}]),'contradiction');
 bad(()=>run({},R.table(sample.rows,{start:'2027-03-09'})),'stale');
 bad(()=>R.table(sample.rows,{start:'2028-02-29',end:'2027-12-12'}),'bounds');
});
test('Shuttle · cross-midnight connections use the new service day, including exceptions',()=>{
 const rows=[line('Night','A','B','23:40',20,'1'),line('Loop','B','C','00:05',10,'2')];
 const opts={tomorrow:true,after:'23:00',before:'00:15',change:5};
 const p=custom(rows,opts).baseline.last;a.equal(p.arrive,1455);
 a.equal(B.clock(p.arrive,false),'次日 00:15');
 a.equal(custom([rows[0],{...rows[1],omit:'2027-03-09'}],opts).baseline.first,null);
 bad(()=>custom(rows,{...opts,tomorrow:false}),'window');
 bad(()=>custom(rows,{tomorrow:true}),'window');
 a.equal(custom(rows,{after:'22:00',before:'23:59'}).baseline.first,null);
});
test('Shuttle · strict inputs, no guessing an irregular last departure',()=>{
 a.deepEqual(R.departures('7：05、08:05，09:00-10:00/30'),[425,485,540,570,600]);
 a.equal(R.weekdays('周三、周四、周六'),'346');a.equal(R.weekdays('星期一至星期五'),'12345');
 bad(()=>R.departures('09:00-10:13/20'),'range');bad(()=>R.departures('08:30-09:00/0'),'range');
 bad(()=>R.departures('09:00 09:00'),'duplicateTime');bad(()=>R.departures('24:11'),'clock');
 bad(()=>R.weekdays('放假'),'days');bad(()=>R.iso('2027-02-29'),'date');
 bad(()=>run({walk:-1}),'buffer');bad(()=>run({after:'07:0'}),'clock');
 bad(()=>R.line(line('@Bad','A','B','00:00',5)),'name');
 bad(()=>R.line(line('F','A','A','00:00',5)),'same');
 bad(()=>custom([line('A','A','C','12:00',5),line('A','A','C','12:00',15)]),'duplicate');
 const s=custom([line('A','A','C','12:00',5,'1'),line('A','A','C','12:00',15,'67')]);
 a.equal(s.services,1);
});

test('Shuttle · independent enumeration checks every first bus against all possible connections',()=>{
 let seed=384;
 const random=n=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed%n;};
 for(let z=0;z<240;z++){
   const rows=[];
   for(let i=0;i<34;i++){
     const [from,to]=[['A','C'],['A','B'],['B','C'],['A','D'],['D','C']][random(5)];
     rows.push(line('L'+i,from,to,K.time(365+random(220)),1+random(84)));
   }
   const d=custom(rows,{walk:random(12),last:random(10),queue:random(5),change:random(8),early:random(10),direct:random(5)===0,delay:random(40)});
   const {q}=d;
   for(const delay of [0,q.delay]){
     const brute=[];
     for(const x of rows){
       const dep=R.minute(x.times),leave=dep-q.walk-q.queue,arr=dep+x.ride+delay;
       if(x.from!=='A'||leave<q.after)continue;
       if(x.to==='C')brute.push({leave,arrive:arr+q.last});
       else if(!q.direct)for(const y of rows){
         if(y.from!==x.to||y.to!=='C')continue;
         const board=R.minute(y.times);
         if(board>=arr+q.queue+q.change)brute.push({leave,arrive:board+y.ride+q.last});
       }
     }
     const expectLast=brute.filter(p=>p.arrive<=q.before-q.early).sort((x,y)=>y.leave-x.leave||x.arrive-y.arrive)[0];
     const expectFirst=brute.sort((x,y)=>x.arrive-y.arrive||y.leave-x.leave)[0];
     const proj=p=>p?[p.leave,p.arrive]:null,actual=delay?d.stress:d.baseline;
     a.deepEqual(proj(actual.last),proj(expectLast),'last '+z);
     a.deepEqual(proj(actual.first),proj(expectFirst),'first '+z);
   }
 }
});
test('Shuttle · TSV, reordered headers, hidden and formula review and schedule-only files',()=>{
 for(const english of [true,false]){
   const edited=B.text(B.tsv(sample.rows,english));
   a.equal(edited.schedule.count,table.count);
   a.equal(key(run({},edited.schedule).baseline.last),key(run().baseline.last));
 }
 const src='班车,起点,到达站,分钟,运行日,发车时间,其他\nC1,A,B,18,1-5,"8:10,8:40",123';
 const raw=X.delimited(src);
 a.equal(B.parse(raw).ignored,1);a.equal(B.text(src).schedule.count,2);
 raw.notes.formulas=1;bad(()=>B.parse(raw),'formula');
 bad(()=>B.text('bad,head\na,b'),'header');
 const share=B.serialize(sample,false),full=B.serialize(sample,true);
 a.ok(!share.includes('"trip"')&&!share.includes('"after"'));a.ok(!B.restore(share).trip);
 a.deepEqual(B.restore(full).trip,sample.trip);
 a.deepEqual(B.restore(full).rows,sample.rows);
 bad(()=>B.restore(full.replace('"direct": false','"direct": "false"')),'backup');
 bad(()=>B.restore('{"format":"other"}'),'backup');
 bad(()=>B.restore(full.replace('07:45','25:60')),'clock');
});
test('Shuttle · event starts at the door and includes only the selected scheduled itinerary',()=>{
 const result=run(),p=result.baseline.last;
 const cal=B.calendar(p,result.q,true,true,7);
 a.match(cal,/DTSTART:20270308T000600Z/);a.match(cal,/DTEND:20270308T005800Z/);
 a.match(cal,/TRIGGER:-PT7M/);a.match(cal,/\[Sample\]/);a.doesNotMatch(cal,/C3|S5/);
 bad(()=>B.calendar(result.stress.last,result.q,false,true,5),'calendar');
 const near=run({after:'08:31'});bad(()=>B.calendar(near.baseline.choice,near.q,false,false,0),'calendar');
});

test('Shuttle · an earlier pickup preserves terminal arrivals and service exceptions',()=>{
 const service=R.line({...line('N','Campus A','Campus B','07:00 12:30 21:20',52,'1-4'),omit:'2027-04-01'});
 const shifted=R.line(R.boardingPoint(service,'Hall',-10));
 a.deepEqual(shifted.times,[410,740,1270]);
 a.equal(shifted.ride,62);a.equal(shifted.days,'1234');a.deepEqual(shifted.omit,service.omit);
 a.deepEqual(shifted.times.map(m=>m+shifted.ride),service.times.map(m=>m+service.ride));
 a.equal(R.line(R.boardingPoint(shifted,'Other',15)).ride,47);
 bad(()=>R.boardingPoint(service,'Campus B',1),'newStop');
 bad(()=>R.boardingPoint(service,'Lab',52),'pointDuration');
 bad(()=>R.boardingPoint(R.line(line('N','A','B','00:04',25)),'Hall',-5),'pointDay');
});
