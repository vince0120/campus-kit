'use strict';
const test=require('node:test'),a=require('node:assert/strict');
const L=require('../docs/swing/ingest'),M=require('../docs/swing/meter'),S=require('../docs/swing/demo');
const motion=require('../docs/motion/kinematics');
const near=(x,y,e=1e-7)=>a.ok(Math.abs(x-y)<=e,x+' vs '+y);
const read=text=>{const tab=L.parse(text);return L.timed(tab,M.choose(tab,L));};
const report=(d,key='A',dir=1)=>M.measure(L.segment(d,key),dir);
const clean=read(S.source(false,true)),gappy=read(S.source(true,false));
const log=(fn,n=2000,dt=.01)=>Array.from({length:n},(_,i)=>[i*dt,fn(i*dt,i)].join(',')).join('\n');

test('The same swing yields two different repeat intervals without changing the clock',()=>{
 for(const sense of [1,-1]){
   const x=report(clean,'A',sense),b=report(clean,'B',sense);
   a.ok(x.overall.ok&&b.overall.ok);
   near(x.overall.period,1.8);near(b.overall.period,.9);
   a.equal(M.compare(x.overall,b.overall).kind,'double');
   a.equal(M.compare(b.overall,x.overall).kind,'half');
   for(const v of x.intervals){
     a.ok(clean.t[v.a.index]<=v.a.at&&clean.t[v.a.index+1]>=v.a.at);
     a.equal(v.a.row1,v.a.index+2);a.equal(v.a.row2,v.a.row1+1);
     const r=x.runs[0],i=v.a.index;
     const u=(v.a.at-clean.t[i])/(clean.t[i+1]-clean.t[i]);
     for(const field of [r.baseline,r.filtered])near(field[i]*(1-u)+field[i+1]*u,v.a.baseline,1e-9);
   }
 }
 near(S.angle(0),S.angle(S.T));near(S.angle(0),-S.angle(S.T/2));
 a.equal(report(clean).overall.n,8);
});
test('A partial first row is not silently swallowed as a header',()=>{
 const tab=L.parse('0,\n1,1\n2,2\n3,3');
 a.equal(tab.hasHeader,false);a.equal(tab.rows[0],1);
 a.ok(Number.isNaN(tab.cols[1][0]));
 a.throws(()=>read(',3\n1,1\n2,2\n3,3'),e=>e.message==='time'&&e.row===1);
});
test('A dropout and a pulse flag different problems',()=>{
 a.equal(gappy.gaps.length,1);near(gappy.gaps[0].span,2.7);
 const m=report(gappy);a.equal(m.runs.length,2);a.equal(m.overall.n,19);
 a.deepEqual(m.intervals.filter(x=>x.reason).map(x=>x.reason),['short','short']);
 a.ok(m.intervals.every(x=>x.a.group===x.b.group));
 for(const it of m.intervals)a.ok(it.b.at<=11.4||it.a.at>=14.1);
 near(m.overall.period,1.8,.002);
 const good=m.overall.keep[0].id;
 a.equal(M.stats(m.intervals,new Set([good])).n,18);
 a.equal(M.stats(m.intervals,new Set(m.intervals.map(x=>x.id))).ok,false);
 const guess=M.steady(L.segment(gappy));
 a.ok(guess.n>=5);
 a.ok(guess.to<=11.4||guess.from>=14.1);
});
test('Motion Lab round trip uses elapsed time, calibrated coordinates and unchecked points',()=>{
 const tab=L.parse(S.video(motion)),cfg=M.choose(tab,L),d=L.timed(tab,cfg);
 a.deepEqual(cfg,{a:7,b:8,time:0,unit:'s',skip:true});
 a.equal(d.dropped,1);a.ok(Number.isNaN(d.A[240]));a.equal(d.rows[240],242);
 a.equal(d.t.length,480);a.equal(L.segment(d).groups.length,2);
 a.ok(Number.isFinite(L.timed(tab,{...cfg,skip:false}).A[240]));
 const x=report(d),y=report(d,'B');
 near(x.overall.period,2.4);near(y.overall.period,1.2);
 a.ok(x.intervals.every(it=>it.b.at<12||it.a.at>12));
 a.equal(M.compare(x.overall,y.overall).kind,'double');
 a.equal(L.parse(S.video(motion).replace(',series,',',seek,')).estimated,1);
});
test('Comma decimals, a quoted header, exponents, blank lines and millisecond clocks',()=>{
 const tab=L.parse('\ufeff"Time (ms)";"value; X";"value ""Y"""\r\n0;-1,20;2\r\n10;0,1;1\r\n\r\n20;1,3e+1;0');
 a.deepEqual(tab.names,['Time (ms)','value; X','value "Y"']);
 a.deepEqual(tab.rows,[2,3,5]);
 a.equal(tab.cols[1][2],13);
 const d=L.timed(tab,L.suggest(tab));near(d.dt,.01);
 a.deepEqual(d.B,[1.2,.1,13]);
 const pasted=read('0\t-2\n.01\t3\n.02\t4\n');
 a.equal(pasted.A[0],-2);a.equal(pasted.rows[0],1);
 a.ok(Number.isNaN(L.number('=1+1',false)));
 a.ok(Number.isNaN(L.number('1.5 ms',false)));
});
test('Timestamps and malformed or ambiguous inputs fail explicitly',()=>{
 a.throws(()=>read('Time (s),Y\n1,4\n1,3\n2,5'),e=>e.message==='order'&&e.row===3);
 a.throws(()=>read('0,1\n2,3\n1,5'),/order/);
 a.throws(()=>read('t,v\n1,1\n,5\n3,4\n4,5'),/time/);
 a.throws(()=>read('t,v\n1,1\n2,3,4\n3,5'),/columns/);
 a.throws(()=>read('t,v\n1,1\n2,"3\n3,5'),/quote/);
 a.throws(()=>read('PK\u0003\u0004'),/encoding/);
 a.throws(()=>read('abc'),/format/);
 a.throws(()=>read('Time,X\n1,hi\n2,there\n3,.'),/data/);
 const tab=L.parse(S.source(false,true)),cfg=L.suggest(tab);
 a.throws(()=>L.timed(tab,{...cfg,a:0}),/source/);
 a.throws(()=>L.timed(tab,{...cfg,b:1}),/compare/);
 a.throws(()=>L.timed(tab,{...cfg,unit:'auto'}),/unit/);
 a.throws(()=>L.segment(clean,'A',1,1),/range/);
 a.throws(()=>report(clean,'A',0),/sense/);
});
test('Nanosecond timestamps keep small elapsed times. Missing cells split just the affected channel',()=>{
 const d=read('Time (ns),angle,angular_velocity\n'+
   Array.from({length:1700},(_,i)=>[1700000000000000000n+10000000n*BigInt(i),i===854?'':Math.sin(i*.05),Math.cos(i*.05)].join(',')).join('\n'));
 near(d.dt,.01,1e-6);near(d.t[1699],16.99,1e-6);a.equal(d.t[0],0);
 a.equal(L.segment(d).missing,1);a.equal(L.segment(d,'B').missing,0);
 a.equal(L.segment(d).groups.length,2);
 a.ok(report(d).intervals.every(x=>x.b.at<8.54||x.a.at>8.54));
 near(report(d).overall.period,Math.PI*.4,.002);
});
test('Flat, ramp, isolated transient and two cycles do not return stable timing',()=>{
 for(const fn of [()=>3,t=>2*t-4,t=>t>4?1:0,t=>Math.sin(t*Math.PI/5),(_,i)=>i===12?1:0]){
   const d=read(log(fn));a.ok(!report(d).overall.ok);a.equal(M.steady(L.segment(d)),null);
 }
 a.ok(!report(read(log(Math.sin,35))).overall.ok);
});
test('Changing the window never bridges missing data or creates a signal outside it',()=>{
 a.equal(M.measure(L.segment(clean,'A',1,2)).overall.ok,false);
 // At 7.30 s the last crossing lacks the right half of the smoothing
 // window. Only two complete intervals remain.
 a.equal(M.measure(L.segment(clean,'A',0,7.3)).overall.ok,false);
 const left=L.segment(clean,'A',0,8.8),right=L.segment(clean,'A',9.1,18);
 const x=M.measure(left).overall,y=M.measure(right).overall;
 a.ok(x.ok&&y.ok);a.equal(M.compare(x,y).kind,'coverage');
 const bad=M.measure(L.segment(clean,'B',0,1)).overall;
 a.equal(M.compare(x,bad).kind,'unknown');
});
test('Time-weighted local averages integrate linear traces on an irregular grid',()=>{
 const x=[0,.003,.1,.23,.78,1,1.34,2.56],avg=M.integral(x,x.map(v=>7*v-2));
 for(let k=0;k<50;k++){const b=k/50;near(avg(b,b+1.4),7*(b+.7)-2);}
});
test('A strong periodic axis can be smaller than the other raw axes',()=>{
 const src='Time (s),Gyroscope x (rad/s),Gyroscope y (rad/s),Gyroscope z (rad/s),Absolute (rad/s)\n'+
   Array.from({length:2400},(_,i)=>[i/80,Math.sin(i*1.183)*3,Math.sin(i*Math.PI/60),Math.sin(i*1.73)*6,Math.abs(Math.sin(i*Math.PI/60))].join(',')).join('\n');
 const data=read(src);a.equal(data.a,2);a.equal(data.b,4);near(report(data).overall.period,1.5);
});
test('An early and late shift is shown instead of silently dropping cycles',()=>{
 const entries=[...Array(9).fill(1.8),...Array(9).fill(1.6)].map((span,id)=>({span,id}));
 const stat=M.stats(entries);
 a.equal(stat.n,18);a.ok(stat.shifting);near(stat.change,1.6/1.8-1);
 a.equal(M.stats(entries.slice(0,6)).change,null);
});

test('Alternation flags describe consecutive intervals and never count through an omission',()=>{
 const items=Array.from({length:12},(_,i)=>({span:i%2 ? .94 : .86,group:0,id:i,a:{at:i},b:{at:i+1}}));
 a.deepEqual(M.stats(items).alternation,{n:12,id:0,short:.86,long:.94});
 a.equal(M.stats(items,new Set([6])).alternation,null);
 a.equal(M.stats(items.map((v,i)=>({...v,group:i<6?0:1}))).alternation,null);
 a.equal(M.stats(items.map((v,i)=>({...v,span:.88+i*.01}))).alternation,null);
});

test('A long 100 Hz recording keeps both the signed and faster folded repeats',()=>{
 const t=Array.from({length:160000},(_,i)=>i/100);
 const y=t.map(v=>Math.sin(2*Math.PI*v/1.6));
 const tab={cols:[t,y],names:['Time (s)','Angle'],valid:[0,1],rows:t.map((_,i)=>i+2)};
 const d=L.timed(tab,L.suggest(tab));
 near(report(d).overall.period,1.6,1e-4);
 near(report(d,'B').overall.period,.8,1e-4);
});
