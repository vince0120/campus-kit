'use strict';
const test=require('node:test'),a=require('node:assert/strict');
const M=require('../docs/slots/match.js'),F=require('../docs/slots/forms.js');
const first=F.demo().slots[0];
const code=(fn,code)=>a.throws(fn,{code});
test('One seat can help two transfers away. A free seat elsewhere cannot.',()=>{
 const data=F.demo(),p=M.solve(data);
 a.deepEqual(p.waiting,['Q07']);a.equal(p.preferred,11);
 a.deepEqual(p.gap.add.map(item=>[item.slot,item.path.length]),[['A',1],['B',2],['C',3]]);
 a.equal(p.gap.seats,5);a.equal(p.gap.people.length,6);a.equal(p.gap.locked,1);
 const {next,changes}=M.trySeat(p,'C');
 a.deepEqual(changes,[{id:'Q02',from:'A',to:'B'},{id:'Q03',from:'B',to:'C'},{id:'Q07',from:'',to:'A'}]);
 a.equal(next.waiting.length,0);a.equal(next.retained,9);a.equal(next.preferred,9);
 a.equal(next.bookings[0].locked,true);a.equal(p.groups[2].cap,2);
 code(()=>M.trySeat(p,'F'),'noGain');
 const q=M.solve({...data,locks:[...data.locks,{id:'Q02',slot:'A'}]},p.bookings);
 a.deepEqual(q.gap.add.map(t=>t.slot),['A']);
});
test('Room and panel double bookings, invalid dates, choices, missing responses and locks',()=>{
 const data=F.demo();
 code(()=>M.times([first,{...first,id:'B',room:'学生活动中心　101',panel:'G2'}]),'sameRoom');
 code(()=>M.times([first,{...first,id:'B',room:'101'}]),'samePanel');
 a.equal(M.times([first,{...first,id:'B',start:first.end,end:'18:50'}]).length,2);
 code(()=>M.slot({...first,date:'2027-02-29'}),'date');
 code(()=>M.slot({...first,end:'18:00'}),'time');
 code(()=>M.slot({...first,cap:1.5}),'cap');
 code(()=>M.validate({...data,locks:[{id:'Q07',slot:'B'}]}),'lock');
 code(()=>M.validate({...data,slots:data.slots.map(s=>({...s,cap:0}))}),'lockCap');
 code(()=>M.validate({...data,people:data.people.concat({...data.people[0],id:'q01'})}),'duplicate');
 code(()=>M.validate({...data,people:[{id:'Q99',first:['A'],also:['A']}]}),'choices');
 const empty=M.solve({...data,locks:[],people:[{id:'P',first:[],also:[]}]});
 a.deepEqual(empty.gap.missing,['P']);a.equal(empty.gap.add.length,0);
 const paused=M.solve({...data,locks:[],slots:data.slots.map(s=>({...s,cap:0}))});
 a.equal(paused.gap.missing.length,data.people.length);
});
test('Pasted schedule and availability matrix round trips keep preferred and acceptable slots distinct',()=>{
 const data=F.demo();
 for(const en of [true,false]){
   a.deepEqual(F.readTimes(F.writeTimes(data.slots,en)),data.slots);
   a.deepEqual(F.roster(F.writePeople(data.people,en),data.slots),data.people);
 }
 a.deepEqual(F.roster(F.template(data.slots,data.people),data.slots),data.people);
 a.deepEqual(F.roster('ID,A,B,C\nZ01,1,0,2',data.slots),[{id:'Z01',first:['A'],also:['C']}]);
 a.deepEqual(F.roster('ID\tFirst\tAlso\nz01\tA、C\tB D',data.slots),[{id:'z01',first:['A','C'],also:['B','D']}]);
 code(()=>F.roster('ID,A,B,C\nz02,1,maybe,0',data.slots),'mark');
 code(()=>F.roster('ID,A,Z\nz02,1,1',data.slots),'matrix');
 const rows=F.readTimes('A,2027/3/3,9:00,9:30,"East, Hall",5');
 a.equal(rows[0].room,'East, Hall');a.equal(rows[0].start,'09:00');
 const series=F.build({prefix:'M',date:'2028-02-29',start:'10:30',duration:15,gap:2,count:4,room:'F2',cap:2,panel:'B'});
 a.equal(series.at(-1).start,'11:21');a.equal(series.at(-1).end,'11:36');
 code(()=>F.build({prefix:'M',date:'2027-03-15',start:'23:50',duration:15,gap:2,count:2,room:'F2',cap:2,panel:'B'}),'series');
 code(()=>F.changeTimes(data,data.slots.slice(1)),'stale');
 code(()=>F.changeTimes(data,data.slots.map(s=>({...s,start:'17:20'}))),'stale');
});
test('Share a roster-free invitation and accept only replies for active, unchanged slots',()=>{
 const data=F.demo(),ticket=F.invitation(data.slots),slots=F.readInvite(F.link(ticket,true));
 const raw=Buffer.from(ticket.slice(5),'base64url').toString();
 a.doesNotMatch(raw,/Q0\d|G1|G2|seed|locks/);a.equal(slots.length,data.slots.length);
 const p={id:'Q99',first:['B'],also:['A','D']};
 const reply=F.reply(slots,p),other=F.reply(slots,data.people[5]);
 const res=F.replies(data,reply+'\n'+other);
 a.equal(res.count,2);a.deepEqual(res.updated,['Q06']);a.deepEqual(res.data.people.at(-1),p);
 code(()=>F.replies(data,reply+'\n'+reply),'duplicate');
 code(()=>F.replies({...data,slots:data.slots.map(s=>s.id==='B'?{...s,room:'New Hall'}:s)},reply),'closed');
 code(()=>F.replies({...data,slots:data.slots.map(s=>s.id==='B'?{...s,cap:0}:s)},reply),'closed');
 code(()=>F.replies(data,F.reply(slots,{id:'Q01',first:['D'],also:[]})),'lock');
 code(()=>F.readInvite(reply),'ticket');code(()=>F.readInvite('CKS1.zz'),'ticket');
 code(()=>F.reply(slots,{id:'Q18',first:[],also:[]}),'emptyReply');
});
test('Keep drafts private, reject altered assignments and limit CSV to scheduled IDs',()=>{
 const plan=M.solve(F.demo()),text=F.save(plan);
 a.deepEqual(F.restore(text).bookings,plan.bookings);
 const stale=JSON.parse(text);stale.bookings[2].slot='F';code(()=>F.restore(JSON.stringify(stale)),'backup');
 const csv=F.csv(plan);
 a.doesNotMatch(csv,/Q07|first|also|首选|锁定/);
 a.equal(csv.trim().split(/\r\n/).length,12);
 a.match(F.notice(plan.groups[0],'Q01',true),/Q01 · Interview A/);
 a.doesNotMatch(F.notice(plan.groups[0],'Q01',true),/Q02/);
 const x=F.demo();x.slots[0].room='＝A1+1';
 a.match(F.csv(M.solve(x)),/'＝A1\+1/);
});
function exhaustive(data,prior){
 const cap=data.slots.map(s=>s.cap),load=cap.map(()=>0);
 const index=new Map(data.slots.map((s,i)=>[s.id,i]));
 const locked=new Map(data.locks.map(r=>[r.id,r.slot])),prev=new Map(prior.map(r=>[r.id,r.slot]));
 let best;
 function visit(i,seated,kept,pref){
   if(i===data.people.length){
     const score=[seated,kept,pref,-load.reduce((a,n)=>a+n*n,0)];
     if(!best){best=score;return;}
     for(let j=0;j<4;j++)if(score[j]!==best[j]){if(score[j]>best[j])best=score;return;}
     return;
   }
   const p=data.people[i],lock=locked.get(p.id);
   if(!lock)visit(i+1,seated,kept,pref);
   for(const slot of lock?[lock]:p.first.concat(p.also)){
     const j=index.get(slot);
     if(load[j]>=cap[j])continue;
     load[j]++;
     visit(i+1,seated+1,kept+Number(prev.get(p.id)===slot),pref+Number(p.first.includes(slot)));
     load[j]--;
   }
 }
 visit(0,0,0,0);return best;
}
test('1,000 exhaustive comparisons for all objectives and every one-seat capacity change',()=>{
 let x=261228;const random=n=>{x=(Math.imul(x,1664525)+1013904223)>>>0;return Math.floor(n*x/4294967296);};
 for(let i=0;i<1000;i++){
   const slots=F.demo().slots.slice(0,1+random(4)).map(s=>({...s,cap:1+random(2)}));
   const locks=[],avail=slots.map(s=>s.cap);
   const people=Array.from({length:1+random(6)},(_,j)=>{
     const id='P'+j,first=[],also=[];
     for(const [k,s] of slots.entries()){
       const v=random(4);if(v<2)continue;
       (v===2?first:also).push(s.id);
       if(avail[k]&&random(9)===0&&!locks.some(r=>r.id===id)){locks.push({id,slot:s.id});avail[k]--;}
     }
     return {id,first,also};
   });
   const prior=people.filter(()=>random(2)).map(p=>({id:p.id,slot:slots[random(slots.length)].id}));
   const data={people,slots,locks,seed:i+1};
   const p=M.solve(data,prior);
   const check=(q,best)=>a.deepEqual([q.bookings.length,q.retained,q.preferred,-q.spread],best,'trial '+i);
   check(p,exhaustive(data,prior));
   const gains=[];
   for(const s of slots){
     const extra={...data,slots:slots.map(r=>r===s?{...s,cap:s.cap+1}:r)};
     const best=exhaustive(extra,p.bookings);
     if(best[0]>p.bookings.length){
       gains.push(s.id);
       const trial=M.trySeat(p,s.id);
       check(trial.next,best);
       a.equal(trial.changes.length,p.gap.add.find(r=>r.slot===s.id).path.length);
     }
   }
   a.deepEqual(p.gap.add.map(r=>r.slot).sort(),gains.sort());
 }
});
