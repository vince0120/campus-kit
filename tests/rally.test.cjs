'use strict';
const test=require('node:test'),a=require('node:assert/strict'),Q=require('../docs/rally/core'),D=require('../docs/rally/demo');
const config=(n,mode='mix',courts=2)=>({people:Array.from({length:n},(_,i)=>({name:'P'+(i+1),level:i%3+1})),mode,courts,even:false});
const start=(s,court,at,index=0)=>Q.apply(s,{type:'start',at,court,ids:Q.choices(s)[index].ids});
const end=(s,court,at,rest=[],score=null)=>Q.apply(s,{type:'end',at,court,rest,score});
test('queue guarantees hold for every position of a 48-person line and every possible quartet',()=>{
 const base=Q.make(config(48));
 for(const mode of ['mix','fifo']){
   const worst=[0];
   for(let i=1;i<=48;i++){
     const count=Math.max(4,i);
     // A full window also contains every legal choice for a shorter queue.
     const line={...base,queue:base.queue.slice(0,Math.max(6,count)),mode};
     const picks=Q.choices(line);
     let high=0;
     for(const p of picks){
       const ahead=p.slots.filter(k=>k<i-1).length;
       if(!p.slots.includes(i-1))a.ok(ahead>0);
       high=Math.max(high,p.slots.includes(i-1)?1:1+worst[i-ahead]);
       const remain=line.queue.filter(id=>!p.ids.includes(id));
       for(const skipped of p.passed)a.ok(remain.indexOf(skipped)<2);
     }
     worst.push(high);
     a.equal(high,Q.bound(i,mode));
   }
 }
});
test('court two offers two new partnerships, then places the bypassed people at the front',()=>{
 for(const en of [false,true]){
   const {model,state:s,seconds}=D.example(en);
   a.deepEqual(Q.replay(model),s);a.equal(s.finished.length,8);
   const old=Q.choices({...s,mode:'fifo'})[0],next=Q.choices(s)[0];
   a.deepEqual(old.pair,[1,1]);a.deepEqual(next.ids,[0,4,1,5]);a.deepEqual(next.pair,[0,0]);
   a.deepEqual(next.passed,[2,3]);start(s,1,seconds);
   a.deepEqual(s.queue,[2,3,6,7]);a.ok(s.players[2].passed&&s.players[3].passed);
   end(s,0,seconds+300);
   for(const entry of Q.choices(s))a.ok(entry.ids.includes(2)&&entry.ids.includes(3));
   start(s,0,seconds+310);a.equal(s.players[2].status,'play');a.equal(s.players[2].passed,false);
 }
});
const B=require('../docs/rally/book');
test('on-court, queued and voluntary break seconds partition each visit even when games overlap',()=>{
 const s=Q.make(config(11));
 start(s,0,0);start(s,1,60);
 Q.apply(s,{type:'join',people:[{name:'late',level:3}],at:210});
 Q.apply(s,{type:'pause',id:9,at:224});Q.apply(s,{type:'return',id:9,at:238});
 end(s,1,600,[4],[18,20]);a.equal(s.courts[0].match.start,0);
 a.equal(s.players[4].status,'rest');a.deepEqual(s.queue,[8,10,11,9,5,6,7]);
 start(s,1,609);end(s,0,732);
 a.equal(s.finished[0].number,2);a.equal(s.finished[1].number,1);
 for(const id of s.players.keys()){
   const p=Q.stats(s,id,845);a.equal(p.play+p.wait+p.restTime,845-p.arrival);
 }
 a.equal(Q.stats(s,9,845).restTime,14);a.equal(Q.stats(s,4,845).restTime,245);
 a.equal(Q.stats(s,11,845).wait,399);
});
test('voluntary breaks forfeit places, late arrivals join at the back, idle courts can close and reopen',()=>{
 const s=Q.make(config(5));
 Q.apply(s,{type:'court',court:0,at:2});
 a.throws(()=>start(s,0,3),/occupied/);a.equal(s.at,2);
 Q.apply(s,{type:'pause',at:3,id:1});a.deepEqual(s.queue,[0,2,3,4]);
 start(s,1,5);a.equal(Q.choices(s).length,0);
 a.throws(()=>Q.apply(s,{type:'pause',at:6,id:2}),/live/);
 a.throws(()=>Q.apply(s,{type:'court',at:6,court:1}),/occupied/);
 Q.apply(s,{type:'join',at:6,people:Q.names('Mia\t1\nSawyer')});
 Q.apply(s,{type:'return',id:1,at:7});a.deepEqual(s.queue,[5,6,1]);
 Q.apply(s,{type:'court',court:0,at:8});a.equal(s.courts[0].closed,false);
 Q.apply(s,{type:'extra',at:9});a.equal(s.courts.length,3);
});
test('a live clock never runs backwards, pauses and restores a portable event history',()=>{
 let now=100000;const b=B.open(B.blank(config(6)),true,()=>now);
 b.event({type:'start',ids:Q.choices(b.state)[0].ids,court:0});now+=2100;a.equal(b.time(),2);
 now-=1800;a.equal(b.time(),2);b.pause();now+=8400;a.equal(b.time(),2);
 b.advance(30);a.equal(b.time(),32);b.play();now+=5000;
 b.event({type:'end',court:0,rest:[],score:[4,7]});
 const saved=b.save();a.equal(Q.unpack(saved).seconds,37);
 a.deepEqual(Q.unpack(saved).state,b.state);
 b.undo();a.ok(b.state.courts[0].match);a.equal(b.time(),37);
 b.again();a.equal(b.save(),saved);b.undo();b.event({type:'extra'});
 a.ok(!b.canRedo);a.throws(()=>b.again(),/undo/);
});
test('four people get all three legal partnerships before repeating, in either mode',()=>{
 for(const mode of ['fifo','mix']){
   const s=Q.make(config(4,mode,1));
   for(let i=0;i<3;i++){
     a.equal(Q.choices(s).length,3);a.equal(Q.choices(s)[0].total,0);
     start(s,0,i*600);end(s,0,i*600+580);
   }
   a.equal(Q.choices(s)[0].total,2);
   for(const p of s.players){
     a.equal(Q.stats(s,p.id,1800).partners,3);
     for(const q of s.players)if(p!==q){a.equal(s.partner[p.id][q.id],1);a.equal(s.opponent[p.id][q.id],2);}
   }
 }
});
test('an invalid score or lineup leaves all courts and waiters unchanged',()=>{
 const s=Q.make(config(10));start(s,1,2);
 for(const event of [
   {type:'start',ids:[4,5,6,6],court:0,at:4},
   {type:'start',ids:[5,6,7,8],court:0,at:4},
   {type:'end',court:1,score:[0,-2],rest:[],at:4},
   {type:'end',court:1,score:null,rest:[5],at:4},
   {type:'end',court:1,score:[2,3],rest:[0,0],at:4},
   {type:'join',people:[{name:'p1',level:1}],at:4},
   {type:'pause',id:5,at:1},
   {type:'rule',mode:'bad',even:false,at:4}
 ]){
   const before=JSON.stringify(s);a.throws(()=>Q.apply(s,event));a.equal(JSON.stringify(s),before);
 }
 end(s,1,9,[0],[0,0]);a.equal(s.finished[0].score[0],0);
});
test('the optional balance preference changes a tied lineup without admitting the wrong players',()=>{
 const s=Q.make({people:Q.names('Alice\t1\nBen\t1\nCora\t3\nDion\t3'),mode:'fifo',even:false,courts:1});
 a.equal(Q.choices(s)[0].gap,4);
 Q.apply(s,{type:'rule',mode:'mix',even:true,at:0});
 const q=Q.choices(s)[0];a.equal(q.gap,0);a.deepEqual(q.ids,[0,2,1,3]);
 Q.apply(s,{type:'profile',id:1,person:{name:'Bo',level:2},at:0});
 a.equal(Q.choices(s)[0].gap,1);
});
test('rosters, activity clock and serialized histories are bounded and checked on re-entry',()=>{
 a.throws(()=>Q.make(config(0)),/capacity/);a.throws(()=>Q.make(config(49)),/capacity/);
 a.throws(()=>Q.make(config(1,'mix',7)),/courts/);
 a.throws(()=>Q.names('A\t1\nB\t4'),/level/);
 a.throws(()=>Q.names('A\u202eB'),/name/);a.throws(()=>Q.names('p'.repeat(19)),/name/);
 a.throws(()=>Q.make({...config(5),people:Q.names('Ｐ1\np1')}),/duplicate/);
 const x=D.example(),copy=()=>JSON.parse(Q.pack(x.model,x.seconds));
 for(const change of [
   o=>o.version=0,o=>o.model.log[0].ids[2]=48,o=>o.model.log[0].ids.pop(),
   o=>o.model.log[0].at=-1,o=>o.model.config.people[0].level=10,
   o=>o.seconds=1,o=>o.seconds=Q.END+1,o=>o.model.log.push(o.model.log[0]),
   o=>o.model.log[0].extra='ignored',o=>o.model.log=Array(Q.LIMIT+1).fill(null)
 ]){
   const y=copy();change(y);a.throws(()=>Q.unpack(JSON.stringify(y)));
 }
 const b=B.open(x);b.advance(Q.END-x.seconds);a.throws(()=>b.play(),/time/);
 a.throws(()=>b.advance(1),/time/);a.throws(()=>Q.unpack('x'.repeat(600001)),/state/);
});
test('default board and CSV omit names and self ratings, including after a change of display name',()=>{
 const s=Q.make(config(6));Q.apply(s,{type:'profile',at:0,id:1,person:{name:'=PRIVATE,"abc"',level:1}});
 start(s,0,0);end(s,0,800,[],[7,19]);
 const anon=[B.counts(s,835,true),B.results(s,true),B.board(s,835,true)].join('\n');
 a.doesNotMatch(anon,/PRIVATE|Level|Rating|P2/);a.match(anon,/07|7/);
 a.match(B.counts(s,835,true,true),/"'=PRIVATE,""abc"""/);
 a.match(B.results(s,true,true),/PRIVATE/);a.match(B.board(s,835,true,true),/PRIVATE/);
 a.equal(B.duration(3723),'1:02:03');a.equal(B.duration(12),'00:12');
});
test('mixed arrivals and departures never double-book or strand players across six courts',()=>{
 let seed=361;
 const rand=n=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return (seed>>>5)%n;};
 const pick=a=>a[rand(a.length)],s=Q.make(config(24,'mix',6));
 for(let i=1;i<=900;i++){
   const free=[],busy=[],off=s.players.filter(p=>p.status==='rest');
   s.courts.forEach((c,id)=>(c.match?busy:free).push(id));
   const at=i*27;
   if(i%37===0&&s.players.length<48)Q.apply(s,{type:'join',people:Q.names('new'+i),at});
   else if(i%13===0&&s.queue.length>1)Q.apply(s,{type:'pause',id:pick(s.queue),at});
   else if(off.length&&(i%5===0||(!busy.length&&s.queue.length<4)))Q.apply(s,{type:'return',id:pick(off).id,at});
   else if(free.length&&s.queue.length>=4&&(!busy.length||rand(2))){
     const choices=Q.choices(s);
     for(const option of choices)for(const id of s.queue.filter(id=>s.players[id].passed))a.ok(option.ids.includes(id));
     start(s,pick(free),at,rand(choices.length));
   }else if(busy.length){
     const k=pick(busy);end(s,k,at,rand(3)?[]:[pick(s.courts[k].match.ids)]);
   }else Q.apply(s,{type:'rule',at,mode:rand(2)?'mix':'fifo',even:!!rand(2)});
   const playing=s.courts.flatMap(c=>c.match?.ids||[]);
   const everyone=[...s.queue,...playing,...s.players.filter(p=>p.status==='rest').map(p=>p.id)];
   a.deepEqual(everyone.sort((a,b)=>a-b),s.players.map(p=>p.id));
   a.ok(s.queue.filter(id=>s.players[id].passed).every(id=>s.queue.indexOf(id)<2));
   for(const id of playing)a.equal(s.players[id].status,'play');
   for(const p of s.players){
     const r=Q.stats(s,p.id,at);
     a.equal(r.play+r.wait+r.restTime+r.arrival,at);
   }
 }
 a.ok(s.starts>300);
});
