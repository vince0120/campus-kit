'use strict';
const test=require('node:test'),a=require('node:assert/strict');
const L=require('../docs/hours/line');
const start=(rules={})=>L.fresh({start:14*60,epoch:0,desks:1,...L.defaults,...rules});
const act=(book,key,data={},minute=book.state.now)=>L.command(L.advance(book,minute),{key,...data});
const add=(book,topic='',share=false,minute)=>act(book,'add',{topic,share},minute);
const call=(book,desk=1,minute)=>act(book,'call',{desk,ids:L.next(book.state)},minute);
const finish=(book,desk=1,minute)=>act(book,'done',{desk},minute);
const bad=(f,reason)=>a.throws(f,e=>e.reason===reason);
const ids=(s,mode)=>L.forecast(s,mode).entries.map(r=>r.ids);
const change=(book,rules)=>act(book,'rules',{...book.state.rules,...rules});
test('A return preview shows both paces without editing the log or checking anyone in',()=>{
 const b=L.sample(),raw=L.save(b),s=b.state,before=structuredClone(s),rows=L.returns(s,2);
 a.equal(rows.length,60);a.deepEqual(rows[14],{delay:15,pace:28,slow:null});
 a.deepEqual(L.intervals(rows,'pace'),[[1,16]]);a.deepEqual(L.intervals(rows,'slow'),[[1,12]]);
 a.deepEqual(L.intervals(L.returns(s,4),'slow'),[]);
 a.deepEqual(L.intervals(L.returns(s,2,3),'pace'),[[1,3]]);
 a.deepEqual(L.intervals([1,null,2,3,null,0].map((pace,i)=>({pace,delay:i+1})),'pace'),[[1,1],[3,4],[6,6]]);
 a.deepEqual(L.awayPlan(s,2,null),{pace:null,slow:null});
 bad(()=>L.awayPlan(s,2,0),'eta');bad(()=>L.returns(s,2,61),'eta');
 a.deepEqual(s,before);a.equal(L.save(b),raw);
 const long=add(start({end:720})).state;
 a.equal(L.awayPlan(long,1,712).pace.start,712);a.equal(L.awayPlan(long,1,713).pace,null);
 a.equal(L.awayPlan(long,1,708).slow.end,720);a.equal(L.awayPlan(long,1,709).slow,null);
});
test('Four tickets and 24 minutes. Different durations change who benefits',()=>{
 const b=L.sample(),s=b.state;
 const cmp=L.compare(s,{key:'rules',...s.rules,cap:2});
 a.deepEqual(ids(s),[[2],[3],[4]]);a.deepEqual(ids(s,'slow'),[[2],[3]]);
 a.equal(cmp.pace.after.served,4);a.equal(cmp.slow.after.served,3);
 a.deepEqual(cmp.pace.changes.map(c=>c.effect),['gain','same','earlier','same']);
 a.deepEqual(cmp.slow.changes.map(c=>c.effect),['none','same','earlier','gain']);
 a.equal(L.clock(s,cmp.pace.after.byId.get(1).start),'14:44');
 a.equal(L.clock(s,cmp.pace.after.byId.get(4).start),'14:52');
 a.equal(L.clock(s,cmp.slow.after.byId.get(4).start),'14:48');
 a.equal(s.rules.cap,1);a.equal(s.now,12);
});
test('An expected return is only a scenario. Manual check-in keeps the original priority',()=>{
 let b=add(add(start()),'late');
 b=act(b,'away',{id:1,eta:4},2);
 a.deepEqual(L.next(b.state),[2]);a.deepEqual(ids(b.state),[[2],[1]]);
 b=L.advance(b,4);
 a.deepEqual(L.forecast(b.state).unknown,[1]);a.deepEqual(L.next(b.state),[2]);
 b=act(b,'away',{id:1,eta:null},5);
 a.equal(L.wait(b.state.people[0],5),2);
 b=act(b,'back',{id:1},9);
 a.deepEqual(L.next(b.state),[1]);
 b=call(b,1,12);b=finish(b,1,21);
 const row=L.summary(b.state)[0];a.equal(row.wait,5);a.equal(row.paused,7);a.equal(row.called,12);
 bad(()=>act(b,'back',{id:1}),'person');
});
test('Only consecutive available students with equal keys and explicit permission share a turn',()=>{
 let b=start({cap:4});
 for(const [t,ok] of [['  Ａ  ',true],['a',true],['b',false],['a',true]])b=add(b,t,ok);
 a.deepEqual(L.next(b.state),[1,2]);
 b=act(b,'edit',{id:3,topic:'A',share:false});
 a.deepEqual(L.next(b.state),[1,2]);a.deepEqual(ids(b.state),[[1,2],[3],[4]]);
 b=act(b,'away',{id:3,eta:null});a.deepEqual(L.next(b.state),[1,2,4]);
 bad(()=>add(b,' ',true),'consent');
 bad(()=>act(b,'call',{desk:1,ids:[1,2]}),'line');
 b=call(b);b=finish(b,1,5);
 const c=act(b,'again',{id:1,topic:'A',share:false});
 a.equal(L.person(c.state,1).share,false);a.equal(L.person(c.state,1).visit,2);
 a.equal(L.summary(c.state).length,5);
});
test('Serving before a first visit is configurable, stable within a tier and reset by a new session',()=>{
 let b=finish(call(add(start())),1,8);
 b=act(b,'again',{id:1,topic:'Q',share:true});
 b=add(b,'Q',true,9);
 a.deepEqual(L.next(b.state),[1]);a.deepEqual(L.next(change(b,{cap:2}).state),[1,2]);
 const c=change(b,{first:true,cap:3});a.deepEqual(ids(c.state),[[2],[1]]);
 const report=L.compare(b.state,{key:'rules',...b.state.rules,first:true}).pace;
 a.deepEqual(report.changes.map(c=>c.effect),['later','earlier']);
 bad(()=>act(b,'again',{id:1,topic:'',share:false}),'duplicate');
});
test('Parallel calls respect desk order, completion, pauses, cutoff and recalls',()=>{
 let b=start({desks:2,end:16});
 for(let i=0;i<5;i++)b=add(b);
 const timeline=s=>L.forecast(s).entries.map(c=>[c.desk,c.start,...c.ids]);
 a.deepEqual(timeline(b.state),[[1,0,1],[2,0,2],[1,8,3],[2,8,4]]);
 b=call(b,2);bad(()=>call(b,2),'desk');
 b=act(b,'toggle',{desk:2});a.deepEqual(timeline(b.state),[[1,0,2],[1,8,3]]);
 b=act(b,'recall',{desk:2},1);a.deepEqual(L.next(b.state),[1]);
 bad(()=>call(b,2),'desk');b=call(b,1,8);
 a.deepEqual(ids(b.state),[]);
 b=finish(b,1,14);bad(()=>call(b,1),'time');
 b=change(b,{end:22});b=call(b,1);a.equal(b.state.desks[0].busy.at,14);
});
test('Overdue calls stay active until manually ended and a changed pace only affects new calls',()=>{
 let b=call(add(add(start({end:30}))));
 b=change(b,{pace:3,slow:5});
 a.equal(L.forecast(b.state).byId.get(2).start,8);
 a.equal(L.forecast(b.state,'slow').byId.get(2).start,12);
 b=L.advance(b,14);a.equal(L.forecast(b.state).byId.get(2).start,15);
 a.equal(L.board(b.state).staff[0].ids[0],1);
 b=finish(b);a.equal(L.forecast(b.state).byId.get(2).start,14);
});
test('The last desk can pause. A returning student can enter an otherwise idle plan',()=>{
 let b=act(add(start()),'away',{id:1,eta:16});
 a.deepEqual(L.forecast(b.state).entries,[{desk:1,ids:[1],start:16,end:24}]);
 b=act(b,'toggle',{desk:1});
 a.deepEqual(L.forecast(b.state).unplaced,[1]);a.deepEqual(L.board(b.state).next,[]);
 b=act(b,'extra');a.equal(L.forecast(b.state).byId.get(1).desk,2);
 b=act(b,'leave',{id:1},7);a.equal(L.summary(b.state)[0].paused,7);
 a.equal(L.summary(b.state)[0].wait,0);
 b=act(b,'again',{id:1,topic:'',share:false});a.equal(L.next(b.state)[0],1);
 b=act(b,'intake');bad(()=>add(b),'closed');
});
test('A clock tick cannot recycle a number or undo a real minute. Time labels cross midnight',()=>{
 let b=add(start({start:1435,epoch:100}));b=L.wall(b,108*60000+59999);
 a.equal(L.clock(b.state,b.state.now),'00:03 +1');
 b=L.undo(b);a.equal(b.state.now,8);
 b=add(L.wall(b,0));a.equal(b.state.people[0].id,2);
 a.equal(b.state.now,8);a.equal(L.wall(b,2000000*60000).state.now,L.LIMIT.clock);
 a.deepEqual(L.restore(L.save(b)),b);
 bad(()=>L.advance(b,4),'clock');
});
test('Exports never put private labels on the projection or in the visit CSV',()=>{
 let b=add(add(start(),'<private>&'), '=SUM(1,2)');
 b=call(b);b=act(b,'away',{id:2,eta:40});
 a.doesNotMatch(JSON.stringify(L.board(b.state)),/private|SUM|topic|eta|share/);
 a.doesNotMatch(L.csv(b.state),/private|SUM|=|<|>/);
 a.match(L.save(b),/private/);
 const out=L.board(b.state);out.staff[0].ids[0]=13;
 a.equal(b.state.desks[0].busy.ids[0],1);
 b=finish(b);a.equal(L.summary(b.state)[0].status,'done');
});
test('Replay checks shape, time, issued IDs, group membership and option ranges',()=>{
 const obj=JSON.parse(L.save(L.sample()));
 for(const mutate of [
   d=>d.actions[2].id=1,d=>d.actions[1].ids=[2],d=>d.actions[4].at=-1,
   d=>d.actions[0].extra='ignored',d=>d.setup.end=900,d=>d.setup.slow=5,
   d=>d.actions[0].topic='x'.repeat(300),d=>d.actions[0].share='false',
   d=>d.high=1,d=>d.setup.desks=0,d=>d.format='wrong',d=>d.now=4
 ]){
   const x=structuredClone(obj);mutate(x);a.throws(()=>L.restore(JSON.stringify(x)));
 }
 bad(()=>L.restore('{'),'backup');
 a.deepEqual(L.restore(JSON.stringify(obj)),L.sample());
});
