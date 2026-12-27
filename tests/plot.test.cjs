'use strict';
const test=require('node:test'),a=require('node:assert/strict');
const P=require('../docs/plot/engine.js');
const image={id:'kit-demo',w:1200,h:720};
const quad=[[.083,.13],[.96,.044],[.88,.84],[.19,.96]];
const cal={quad,x:[.05,500,'log'],y:[-20,130,'linear']};
const ref=P.calibrate(cal,image.w,image.h);
const near=(v,w,e=1e-10)=>a.ok(Math.abs(v-w)<=e*Math.max(1,Math.abs(w)),v+' ≈ '+w);
const same=(v,w)=>{near(v[0],w[0]);near(v[1],w[1]);};
const point={p:ref.at(5,60),up:ref.at(5,72),down:ref.at(5,52),series:'A',id:1};
const state={type:'ck-plot-1',image,cal,source:'Figure 1',xlabel:'s',ylabel:'W',meaning:'SD',points:[point],checks:[{p:ref.at(5,55),known:[5,55]}],next:2};
test('the four selected grid intersections map to the stated axis values',()=>{
 for(const [i,xy] of [[.05,130],[500,130],[500,-20],[.05,-20]].entries()){
   same(ref.read(quad[i]),xy);same(ref.at(...xy),quad[i]);
 }
 same(ref.read(ref.project(.5,.5)),[5,55]);
 a.throws(()=>ref.read([.1,.96]),/outside/);
 a.throws(()=>ref.at(0,60),/range/);
 a.throws(()=>ref.at(5,131),/range/);
 for(const x of [[2,2,'linear'],[NaN,2,'log'],[-2,3,'log'],[2,3,'ln'],[2,2+1e-15,'linear']])a.throws(()=>P.axis(x));
 a.throws(()=>P.calibrate({...cal,quad:[...quad].reverse()},1200,720),/corners/);
});
test('top and bottom are visual sides even with two descending log axes',()=>{
 const m=P.calibrate({quad,x:[1e4,.01,'log'],y:[1e3,.1,'log']},320,400);
 const p=m.at(10,10);same(m.read(p),[10,10]);
 const result=m.measure({p,down:m.at(10,13),up:m.at(10,8)});
 near(result.low,8);near(result.high,13);near(result.minus,2);near(result.plus,3);
 const one=m.measure({p,up:m.at(10,8)});
 near(one.low,8);a.equal(one.plus,undefined);a.equal(one.high,undefined);
 a.throws(()=>m.measure({p,up:m.at(10,11)}),/side/);
 a.throws(()=>m.measure({p,up:p}),/side/);
});

test('oblique Y whisker uses nearest pixel on a perspective column',()=>{
 const {w,h}=image;
 const [q1,b]=[ref.at(5,0),ref.at(5,100)];
 const dx=(q1[0]-b[0])*w,dy=(q1[1]-b[1])*h,n=Math.hypot(dx,dy);
 const q=[point.up[0]+5*dy/n/w,point.up[1]-5*dx/n/h];
 const r=ref.measure({...point,up:q});
 near(r.offset,5);near(r.high,72);near(r.low,52);same(r.up.p,point.up);
 near(r.plus,12);near(r.minus,8);
 near(ref.check(point.p,[5,60]).pixels,0);
 near(ref.check(q,[5,72]).pixels,5);
 a.throws(()=>ref.measure({...point,up:[.6,0]}),/tipOutside/);
});
test('±1 pixel picking range stays inside even at sloping chart boundaries',()=>{
 const w=1200,h=720;
 for(const p of [...quad,ref.project(.5,0),ref.project(.0001,.18),ref.project(1,.65),point.p]){
   const ranges=ref.sensitivity(p);
   for(let i=-12;i<=12;i++)for(let j=-12;j<=12;j++){
     const q=[p[0]+i/(12*w),p[1]+j/(12*h)];
     let v;
     try{v=ref.read(q);}catch{continue;}
     for(let k=0;k<2;k++)a.ok(v[k]>=ranges[k][0]-1e-9&&v[k]<=ranges[k][1]+1e-9);
   }
 }
 const m=P.calibrate({quad:[[0,0],[1,0],[1,1],[0,1]],x:[0,1200,'linear'],y:[0,720,'linear']},w,h);
 const [r,t]=m.sensitivity([0,.5]);same(r,[0,1]);same(t,[359,361]);
});
test('narrow single color hits only, no interpolated gaps or averaged branches',()=>{
 const w=200,h=100;
 const m=P.calibrate({quad:[[0,0],[1,0],[1,1],[0,1]],x:[.01,100,'log'],y:[0,100,'linear']},w,h);
 const data=new Uint8ClampedArray(w*h*4).fill(255);
 const color=[182,72,40];
 for(let i=0;i<w;i++)for(let j=0;j<h;j++){
   if(i<25)continue;
   if((j>=38&&j<42)||(i===100&&j===60)||(i===150&&j>=38&&j<=60))data.set([...color,255],(i+j*w)*4);
 }
 const {columns,stats}=P.trace(m,data,color,0,5,12);
 a.deepEqual(stats,{single:2,missing:1,multiple:1,wide:1,clipped:0});
 same(m.read(columns[1].p),[.1,60]);
 a.equal(columns[0].p,null);a.equal(columns[2].p,null);a.equal(columns[3].p,null);
 for(let j=0;j<42;j++)data.set([...color,255],(50+j*w)*4);
 a.equal(P.trace(m,data,color,0,5,53).columns[1].reason,'clipped');
 a.throws(()=>P.trace(m,data,color,0,202),/trace/);
});
test('restore binds raw clicks to one image and CSV defends text fields',()=>{
 const roundtrip=s=>P.restore(JSON.stringify(s),image);
 const s=roundtrip({...state,source:' +CELL(123)',xlabel:'"X,中"',ylabel:'@y',extra:'drop'});
 a.equal(s.extra,undefined);
 a.equal(P.csv(state),P.csv(roundtrip(state)));
 const csv=P.csv(s);
 a.ok(csv.includes('"\' +CELL(123)"'));a.ok(csv.includes('"""X,中"""'));a.ok(csv.includes('"\'@y"'));
 a.ok(csv.includes('"SD"'));a.ok(csv.includes('"manual"'));
 a.throws(()=>roundtrip({...state,image:{...image,id:'other'}}),/mismatch/);
 a.throws(()=>roundtrip({...state,points:[point,point]}),/file/);
 a.throws(()=>roundtrip({...state,points:[{...point,up:[-1,42]}]}),/file/);
 a.throws(()=>roundtrip({...state,cal:{...cal,quad:quad.map(p=>p.map(k=>k*.45))}}),/outside/);
 a.throws(()=>roundtrip({...state,checks:[{p:point.p,known:[5500,100]}]}),/range/);
});

test('two readers can click at the same pixel and disagree on calibration',()=>{
 const {down,...b}=point;
 const second={...state,meaning:'unknown',points:[b],checks:[],cal:{...cal,y:[-10,140,'linear']}};
 const diff=P.compare(state,second);
 a.equal(diff.pairs,1);a.equal(diff.rows[0].click,0);near(diff.rows[0].dy,10);
 a.ok(diff.rows[0].grid>20);a.equal(diff.rows[0].tips,true);
 a.deepEqual(diff.meta,['meaning']);a.match(P.diffCsv(diff),/delta_high/);
 a.throws(()=>P.compare(state,{...second,image:{...image,id:'other'}}),/mismatch/);
});
test('match only mutual singletons, never break ambiguity by order or nearest distance',()=>{
 const b=[{id:1,p:point.p,series:'A'},{id:3,p:ref.at(5,60.2),series:'A'},{id:4,p:point.p,series:'B'}];
 const other={...state,next:5,points:b};
 const d=P.compare(state,other,4);
 a.equal(d.pairs,0);a.deepEqual(d.rows.map(x=>x.kind),['ambiguousA','ambiguousB','ambiguousB','onlyB']);
 const f=P.compare(other,state,4);
 a.equal(f.pairs,0);a.equal(f.rows.filter(r=>r.kind==='onlyA').length,1);
 a.throws(()=>P.compare(other,state,0),/radius/);
});
