const test=require('node:test'),assert=require('node:assert/strict');
const K=require('../docs/shared/common.js');
const C=require('../docs/shared/calendar.js');
const M=require('../docs/meet/engine.js');
const {at,blank,room,slots}=M;
const r=room('课程展示','2026-12-28',60);
const person=(name,a,b,required=false)=>({name,bits:blank().fill(true,a,b),required});
test('a continuous hour needs the same people across both halves',()=>{
 const a=person('A',0,2), b=person('B',0,1), c=person('C',1,2);
 const out=slots(r,[a,b,c]);
 assert.equal(out.length,1);
 assert.deepEqual(out[0].yes,['A']);
 assert.deepEqual(out[0].no,['B','C']);
 assert.equal(slots(r,[a,{...b,required:true},c]).length,0);
 assert.equal(slots(r,[a,b,c],out[0].start+1).length,0);
});
test('slots do not cross 23:00, a day boundary or a year boundary incorrectly',()=>{
 const m=person('Q',29,31);
 assert.equal(slots(r,[m]).length,0);
 assert.equal(slots({...r,length:30},[m]).length,2);
 assert.equal(M.label(r.start,4),'1/1 周五');
 assert.equal(M.absolute(r.start,4,0),Date.parse('2027-01-01T00:00Z'));
 assert.throws(()=>room('x','2027-02-29',60));
});
test('rank best turnout then earliest and return non-overlapping alternatives',()=>{
 const {r:info,members}=M.sample('2026-12-28');
 const list=M.shortlist(slots(info,members),3);
 assert.deepEqual(list.map(x=>[x.d,x.i,x.yes.length]),[[1,14,5],[2,22,5],[4,18,5]]);
 const best=M.shortlist(slots(r,[person('a',0,10),person('b',1,3)]),3);
 assert.deepEqual(best.map(x=>x.i),[1,3,5]);
});
test('invite and 210-bit mask round trip every position and UTF-8 name',()=>{
 assert.deepEqual(M.join(M.invite(r)),r);
 for (let i=0;i<210;i++) {
   const m=person('小羊 🐑',i,i+1),code=M.reply(r,m);
   assert.deepEqual(M.readReplies(r,'周四可以 '+code+'。'),[m]);
   assert.ok(!code.includes('小羊'));
 }
 assert.throws(()=>M.join('#join=invalid'));
 assert.throws(()=>M.join(M.invite({...r,title:'A\nB'})));
});
test('reject duplicate names, wrong week, stale invite and broken batches',()=>{
 const first=M.reply(r,person('甲',0,2)),second=M.reply(r,person('乙',2,5));
 assert.equal(M.readReplies(r,first+'\n'+second).length,2);
 for(const bad of [first+':'+first,first+' CK1.',first.slice(0,-1),first+'x','']) assert.throws(()=>M.readReplies(r,bad));
 assert.throws(()=>M.readReplies({...r,start:'2027-01-04'},first));
 assert.throws(()=>M.readReplies(room('新约',r.start,60),first));
});
test('busy boundaries are half open and buffer never adds availability',()=>{
 const events=[{start:M.absolute(r.start,0,1),end:M.absolute(r.start,0,2)}];
 assert.deepEqual(M.freeFrom(r,events).slice(0,4),[true,false,true,true]);
 assert.deepEqual(M.freeFrom(r,events,10).slice(0,4),[false,false,false,true]);
 assert.ok(!M.freeFrom(r,events,0,blank()).some(Boolean));
 assert.equal(M.freeFrom(r,[{start:M.absolute(r.start,3,0)-K.DAY,end:M.absolute(r.start,4,2)}]).filter(x=>!x).length,62);
});
test('random small schedules agree with exhaustive independent intersection',()=>{
 let seed=45;
 const next=()=>((seed=(seed*48271)%2147483647)%10);
 for (let t=0;t<70;t++) {
   const people=Array.from({length:1+next()},(_,i)=>({name:String(i),required:next()<2,bits:blank().map(()=>next()<7)}));
   const length=M.lengths[next()%6], k=length/30;
   const out=slots({...r,length},people);
   const ref=[];
   for(let j=0;j<210;j++){
     if((j%30)+k>30)continue;
     const yes=people.filter(m=>m.bits.slice(j,j+k).every(Boolean));
     if (yes.length && people.every(m=>!m.required || yes.includes(m))) ref.push([j,yes.map(m=>m.name)]);
   }
   ref.sort((a,b)=>b[1].length-a[1].length);
   assert.deepEqual(out.map(s=>[at(s.d,s.i),s.yes]),ref);
 }
});
