'use strict';
const test=require('node:test'),a=require('node:assert/strict');
const P=require('../docs/meter/account'),L=require('../docs/share/ledger');
const fail=(fn,key)=>a.throws(fn,x=>x.message===key);
const calc=P.evaluate;
const one=()=>P.create('2024-02-28','2024-03-02',['A','B','C'],['Main']);
const funds=(s,amount)=>{
 const m=s.meters[0];
 m.open[0]=amount;m.close=0;return s;
};
test('Money is accounted once. A moving student can owe zero despite a large top-up',()=>{
 const d=P.demo(),s=calc(d),loose=P.endpoints(d);
 a.equal(s.ready,true);a.deepEqual(s.totals,{open:3000,paid:12000,used:9000,close:6000});
 a.deepEqual(s.attendance.nights,[10,10,4,6]);
 a.deepEqual(s.rows.map(r=>r.used),[3000,3000,1000,2000]);
 a.deepEqual(s.rows.map(r=>r.carry),[2000,2000,0,2000]);
 a.deepEqual(s.rows.map(r=>r.net),[6000,-2000,0,-4000]);
 a.deepEqual(loose.rows.map(r=>r.net),[6000,-2000,-200,-3800]);
 a.equal(loose.warnings.filter(r=>r.key==='estimated').length,2);
 a.equal(s.warnings.length,0);
 a.deepEqual(s.reports.map(v=>v.segments.map(w=>w.used)),[[3000,1800],[0,4200]]);
 a.deepEqual(d,P.demo());
});
test('Daily sharing differs from person-nights when the room size changes',()=>{
 const d=funds(one(),1200);
 d.stayed=['111','010','001'];
 const a1=calc(d);
 a.deepEqual(a1.rows.map(v=>v.used),[720,240,240]);
 d.rule='daily';a.deepEqual(calc(d).rows.map(v=>v.used),[800,200,200]);
 d.meters[0].points=[{day:1,amount:900}];
 a.deepEqual(calc(d).rows.map(v=>v.used),[750,225,225]);
});
test('Midnight balance is taken before same-day top-ups, including leap day',()=>{
 const d=one(),m=d.meters[0];
 a.equal(P.when(d.start,1),'2024-02-29');a.equal(P.when(d.start,d.days),'2024-03-02');
 a.equal(P.day(d,'2024-03-01'),2);
 m.topups=[{day:2,by:2,amount:1200},{day:1,by:0,amount:300}];
 m.points=[{day:2,amount:250},{day:1,amount:0}];m.close=0;
 const s=calc(d);
 a.deepEqual(s.reports[0].segments.map(x=>x.used),[0,50,1450]);
 a.equal(s.ready,true);
 a.deepEqual(s.book.meters[0].topups.map(t=>t.by),[0,2]);
 m.topups[0].day=3;fail(()=>calc(d),'outside');
});
test('Impossible growth, missing end readings and unexplained empty periods block settlement',()=>{
 const d=one(),m=d.meters[0];
 a.equal(calc(d).issues[0].key,'missing');
 m.points=[{day:1,amount:720}];m.close=100;const s=calc(d);
 a.equal(s.ready,false);a.equal(s.issues[0].amount,720);
 a.ok(s.rows.every(x=>x.net===null));a.equal(s.transfers.length,0);
 m.points=[];m.close=0;m.open[0]=100;d.stayed=['000','000','000'];
 a.equal(calc(d).issues[0].key,'vacant');
 d.stayed[0]='010';d.rule='daily';const charged=calc(d);
 a.equal(charged.warnings.find(x=>x.key==='empty').empty,2);
 a.deepEqual(charged.rows.map(r=>r.used),[100,0,0]);
 m.open[0]=0;a.equal(calc(d).ready,true);
});
test('A refund belongs to the actual recipient. Pending refunds do not enter a transfer plan',()=>{
 const d=P.demo(true,'refund'),m=d.meters[0];
 a.equal(calc(d).issues[0].key,'pending');
 m.use='refund';m.owners=[1,2];a.equal(calc(d).issues[0].key,'owners');
 m.owners=[1];
 const s=calc(d);
 a.deepEqual(s.rows.map(r=>r.refund),[0,1700,0]);
 a.equal(s.rows[1].net,300-s.rows[1].used-1700);
 a.equal(s.rows[0].net,5300-s.rows[0].used);
 a.ok(s.rows.every(r=>r.carry===0));
});
test('Smallest money unit, repeated deposits and tie rotation',()=>{
 const d=funds(one(),2);d.meters[0].points=[{day:1,amount:1}];
 a.deepEqual(calc(d).rows.map(r=>r.used),[1,1,0]);
 const deposit={day:1,by:0,amount:1};
 d.meters[0].topups=[deposit,{...deposit}];
 d.paid=[{from:1,to:2,amount:10},{from:1,to:2,amount:10}];
 const s=calc(d);
 a.equal(s.totals.used,4);a.ok(s.warnings.some(v=>v.key==='repeat'));
 a.ok(s.warnings.some(v=>v.key==='duplicatePayment'));
 a.equal(s.rows[2].got,20);
});
test('Existing transfers settle exactly once. Next period carries balances but never spent or refunded money',()=>{
 let d=P.demo();
 fail(()=>P.next(d,'2026-09-20'),'unsettled');
 const first=calc(d),t=first.transfers[0];
 d=P.record(first,t);
 a.equal(calc(d).transfers.length,1);
 fail(()=>P.record(calc(d),t),'stale');
 d=P.record(calc(d),calc(d).transfers[0]);
 a.ok(calc(d).rows.every(r=>r.net===0));
 const next=P.next(d,'2026-09-20');
 a.equal(next.days,9);a.equal(next.start,'2026-09-11');a.deepEqual(next.meters[0].open,[1400,1400,0,1400]);
 a.equal(next.stayed[2],'000000000');a.equal(next.paid.length,0);
 a.equal(next.meters[1].topups.length,0);a.equal(next.meters[1].close,null);
 let refund=P.demo(false,'refund');refund.meters[0].use='refund';refund.meters[0].owners=[1];
 while(calc(refund).transfers.length)refund=P.record(calc(refund),calc(refund).transfers[0]);
 a.equal(L.sum(P.next(refund,'2026-07-01').meters[0].open),0);
});
test('Exact conversion from paid kWh with half-cent rounding and strict amounts',()=>{
 a.equal(P.convert('0.01','0.5'),1);
 a.equal(P.convert('104.04','0.573'),5961);
 a.equal(P.convert('１．００４９','１．００'),100);
 a.equal(P.parse('01.09'),109);
 fail(()=>P.convert('12','0'),'rate');fail(()=>P.convert('1.23456','0.5'),'kwh');
 fail(()=>P.convert('0.001','1e3'),'rate');fail(()=>P.convert('999999','100'),'amount');
 for(const x of ['0.009','-1','1e6','1,20','3元',''])fail(()=>P.parse(x),'amount');
});
test('Member edits preserve linked indices and never erase a paid entry',()=>{
 const d=P.addPerson(P.demo(),'Taylor');a.equal(d.people.length,5);
 fail(()=>P.removePerson(d,0),'linked');
 let raw=one();raw.paid=[{from:0,to:2,amount:10}];raw.meters[0].topups=[{day:0,by:2,amount:90}];
 const b=P.removePerson(raw,1);a.deepEqual(b.people,['A','C']);
 a.equal(b.paid[0].to,1);a.equal(b.meters[0].topups[0].by,1);
 a.equal(P.attendance(b,0,0,2,false),'001');
 fail(()=>P.addPerson(b,'Ａ'),'duplicate');
 fail(()=>P.attendance(b,1,1,1,true),'outside');
});
test('Strict JSON and date validation, no implicit cents or duplicate snapshots',()=>{
 for(const d of ['2026-02-29','2026-1-2','2026-09-31','not-a-date'])fail(()=>P.date(d),'date');
 for(const [fn,reason] of [
   [d=>d.stayed[0]='?','stay'],[d=>d.people[1]='\u202eX','name'],[d=>d.meters[0].open[0]=1.5,'amount'],
   [d=>d.meters[0].open[0]=-2,'amount'],[d=>d.meters[0].owners=[1,1],'owners'],
   [d=>d.meters[0].points.push({day:4,amount:15}),'point'],[d=>d.meters[0].owners=[4],'member'],
   [d=>d.rule='eval','rule'],[d=>d.format='other','format']
 ]){const d=P.demo();fn(d);fail(()=>calc(d),reason);}
 const raw=JSON.parse('{"__proto__":{"polluted":true}}');
 a.equal(P.normalize({...P.demo(),...raw}).polluted,undefined);
});
test('A full leap year with twelve occupants keeps integral weights and balanced totals',()=>{
 const people=Array.from({length:12},(_,i)=>'R'+i);
 const s=P.create('2024-01-01','2025-01-01',people,['A','B']);
 s.rule='daily';s.stayed=people.map((_,i)=>Array.from({length:366},(_,j)=>i<=j%12?'1':'0').join(''));
 for(const m of s.meters){m.open[11]=99999999;m.close=1199;m.owners=[1,4,5,6,9];}
 const r=calc(s);a.equal(r.ready,true);a.equal(r.rows.reduce((n,r)=>n+r.net,0),0);
 a.ok(r.reports[0].segments[0].w.every(Number.isSafeInteger));
 a.equal(r.totals.used,199997600);
});

const report=require('../docs/meter/report');
test('Summaries and CSV hide both labels by default, keep amounts auditable and mark sample data',()=>{
 const b=P.demo();b.people[0]='=A1+4';b.people[1]='He said "yes"';b.meters[0].name='＠Example';
 const r=calc(b),csv=report.csv(r,true,true,true),plain=report.summary(r,true,true,true);
 for(const t of [plain,csv]){
   a.doesNotMatch(t,/A1|He said|Example|小乔|小苗|空调/);
   a.match(t,/Roommate 1/);a.match(t,/Meter 1/);a.match(t,/60\.00/);a.match(t,/sample/i);
 }
 a.equal(csv.split('\r\n').filter(x=>x.includes('"portion"')).length,16);
 a.match(csv,/,-20\.00,/);
 a.match(plain,/Roommate 3 · 4 nights · Even/);
 const named=report.csv(r,false);
 a.ok(named.includes('"\u0027=A1+4"'));a.ok(named.includes('"\u0027＠Example"'));
 a.ok(named.includes('"He said ""yes"""'));
 fail(()=>report.summary(calc(one())),'blocked');fail(()=>report.csv(calc(one())),'blocked');
});
test('Tabular rows append as one batch, preserve blanks and do not overwrite a reading or re-add a deposit',()=>{
 const b=one();b.people[0]='An Bo';
 const c=P.batch(b,0,'2024/2/28\tAn Bo\t１２．０９\r\n2024-03-1,C,0.01','topups');
 a.equal(c.list.length,2);a.equal(c.list[0].amount,1209);
 a.equal(b.meters[0].topups.length,0);
 const d=P.batch(c.book,0,'2024/2/29,2\n2024/3/1\t0','points');
 d.book.meters[0].close=0;
 a.deepEqual(calc(d.book).reports[0].segments.map(x=>x.used),[1009,200,1]);
 const check=(line,kind,key,row=1)=>a.throws(()=>P.batch(c.book,0,line,kind),e=>e.message===key&&e.row===row);
 check('2024-2-29,0\n\n2024/3/1,','points','columns',3);
 check('2024-02-29\t1\n2024/2/29\t3','points','point',2);
 check('2024/2/28\tan bo\t12.09','topups','twice');
 check('2024-02-29\tB\t4\n2024/2/29,b,4.00','topups','twice',2);
 check('2024/3/2\t0','points','outside');check('2024/2/28\t0','points','outside');
 check('2024/3/1\t\t2','topups','columns');check('2024/3/1\tD\t2','topups','payer');
 check('3/2/2024\tB\t10','topups','pasteDate');check('2024/3/1\tC\t0','topups','positive');
 fail(()=>P.batch(b,0,' '.repeat(65537),'points'),'pasteSize');
 a.deepEqual(c.book.meters[0].points,[]);
});
test('A large erroneous reading pauses settlement without breaking editing. Cross-meter transfers can exceed one-meter funds',()=>{
 const b=one(),m=b.meters[0];
 m.points=[{day:1,amount:99999999}];m.topups=[{day:2,by:0,amount:99999999}];m.close=0;
 const r=calc(b);a.equal(r.ready,false);a.deepEqual(r.issues.map(x=>x.key),['rise','funds']);
 m.points=[];b.meters.push({...m,name:'AC'});
 const s=calc(b);
 a.ok(s.rows[0].net>99999999);
 b.stayed=['000','111','000'];
 const v=calc(b);a.equal(v.transfers[0].amount,P.transferAmount('1999999.98'));
 a.deepEqual(calc(P.record(v,v.transfers[0])).transfers,[]);
 fail(()=>P.transferAmount('999999999.999'),'transferLimit');
 fail(()=>P.transferAmount('00'),'positive');
});
test('Unassigned closing balances do not retain stale references to a roommate',()=>{
 const b=one();b.meters[0].owners=[1,2];
 const c=P.removePerson(b,1);a.deepEqual(c.meters[0].owners,[1]);
});
