'use strict';
const test=require('node:test'),a=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const L=require('../docs/mend/align'),M=require('../docs/mend/mix'),R=require('../docs/mend/report');
const W=require('../docs/gap/wave'),G=require('../docs/gap/plan'),P=require('../docs/mend/project');
const example=require('../docs/mend/example');
const flat={offset:0,speed:1};
const frames=(n,x=0)=>Int16Array.from({length:n},(_,i)=>typeof x==='function'?x(i):x);
const source=env=>({env,duration:env.length*10,stats:G.levels(env)});
const track=(n=16000,x=0)=>W.int16(frames(n,x));
const rms=x=>Math.sqrt(x.reduce((s,v)=>s+v*v,0)/x.length);
function lesson(){
 const script=fs.readFileSync(require.resolve('../docs/gap/sample'),'utf8');
 const pcm=vm.runInNewContext(script+'\nGapExample()',{atob});
 const data=example(pcm);
 return Promise.all([data.a,data.b].map(x=>W.inspect(W.int16(x))));
}
const pair=lesson();
test('two recorders, uneven levels and clock drift leave two uncommitted suggestions',async()=>{
 const [x,y]=await pair;
 const result=L.fit(x,y);
 a.equal(result.anchors.filter(p=>p.used).length,3);
 for(const t of [0,40000]){
   a.ok(Math.abs(L.toB(result.map,t)-(2460+1.00135*t))<5);
   a.ok(Math.abs(L.toA(result.map,L.toB(result.map,t))-t)<1e-6);
 }
 const s=P.create(x,y,result);
 a.deepEqual(s.candidates.map(p=>[p.start,p.end]),[[24720,28120],[9600,11300]]);
 a.equal(s.saved.length,0);
 a.equal(s.patch.start,24720);
 const progress=[];
 a.deepEqual(await L.match(x,y,{progress:n=>progress.push(n)}),result);
 a.equal(progress.at(-1),1);
});
test('do not force a match for silence, periodic sounds or a jump',()=>{
 const periodic=source(Float32Array.from({length:7000},(_,i)=>i%151>70?-14:-88));
 a.equal(L.fit(periodic,periodic).map,null);
 a.equal(L.fit(periodic,source(new Float32Array(15000))).why,'quiet');
 const points=Array.from({length:7},(_,i)=>({a:7000+i*11000,b:9000+i*11000+(i>=4?900:0),r:.91,margin:.2,clear:true}));
 a.equal(L.consensus(points,90000,93000).why,'broken');
 const narrow=points.slice(0,4);
 a.equal(L.consensus(narrow,90000,93000,true).why,'short');
 a.equal(L.consensus(narrow,90000,93000).map,null);
});
test('distinctive weaker sounds need distributed support and no contradictory jump',()=>{
 const points=[12,23,41,49,62,72,85].map(k=>({a:k*1000,b:k*1000+750,r:k<40?.44:.52,margin:.15,clear:false}));
 a.equal(L.consensus(points,100000,101000,true).map,null);
 const r=L.consensus(points,100000,101000);
 a.equal(r.extended,true);a.equal(r.map.offset,750);
 a.equal(L.consensus(points.map(p=>({...p,r:.42})),100000,101000).map,null);
});
test('earlier and later partial tracks work in either direction',()=>{
 let seed=490;
 const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/2**32);
 const x=new Float32Array(13200);
 for(let i=0;i<x.length;){
   const end=i+7+Math.round(rnd()*30);
   x.fill(-62+rnd()*50,i,end);i=end;
 }
 const y=Float32Array.from(x.subarray(1250,12250),v=>v+1.4);
 for(const [u,v,d] of [[x,y,-12500],[y,x,12500]]){
   const result=L.fit(source(u),source(v));
   a.ok(Math.abs(result.map.offset-d)<5);
   a.equal(L.ppm(result.map),0);
 }
});
test('one mark changes shift, two change rate, invalid or reversed pairs fail closed',()=>{
 const f=p=>L.manual(p,80000,79000);
 a.deepEqual(f([{a:3400,b:1400}]),{offset:-2000,speed:1});
 const r=f([{a:10000,b:11000},{a:60000,b:60950}]);
 a.equal(L.ppm(r),-1000);a.equal(r.offset,1010);
 a.deepEqual(L.overlap({offset:-2000,speed:1},80000,76000),{start:2000,end:78000});
 a.throws(()=>f([{a:0,b:0},{a:2100,b:2100}]),/distance/);
 a.throws(()=>f([{a:5000,b:5000},{a:8000,b:2000}]),/speed/);
 a.throws(()=>f([{a:80000,b:400}]),/mark/);
 a.throws(()=>f([{a:79901,b:50}]),/overlap/);
});
test('require both a sustained quiet section and activity on B. Soft mode is opt-in',()=>{
 const env=new Float32Array(1200).fill(-18);
 env.fill(-120,50,65);env.fill(-120,100,195);env.fill(-65,280,380);
 const alt=new Float32Array(1200).fill(-24);alt.fill(-120,100,195);alt.fill(-85,400,800);
 const x=source(env),y=source(alt);
 a.deepEqual(L.suggest(x,y,flat),[]);
 a.equal(L.suggest(x,y,flat,L.limits(x,y,true)).length,1);
 a.equal(L.suggest(x,y,{offset:-5000,speed:1}).length,0);
});
test('patches are checked as one plan, touching edges allowed but no overlap or extrapolated samples',()=>{
 const x=track(),p=M.newPatch(x,x,0,500);
 a.equal(M.check(x,x,flat,[{...p,start:500,end:1000},p])[0].start,0);
 for(const [edit,why] of [[{start:-1},/range/],[{end:99},/range/],[{gain:14},/adjust/],
   [{channel:'right'},/adjust/],[{trim:-10},/outside/],[{fade:270},/adjust/],[{start:.5},/range/]]){
   a.throws(()=>M.validate(x,x,flat,{...p,...edit}),why);
 }
 a.throws(()=>M.check(x,x,flat,[p,p]),/conflict/);
 a.throws(()=>M.check(x,x,flat,Array(401).fill(p)),/count/);
 a.throws(()=>M.validate(x,x,{offset:NaN,speed:1},p),/mark/);
});
test('committing, editing and undo keep drafts out of the timeline until accepted',async()=>{
 const [x,y]=await pair,s=P.create(x,y,L.fit(x,y));
 P.commit(s);a.equal(s.saved.length,1);a.equal(s.candidates.length,1);
 s.patch.gain=-3;a.equal(s.saved[0].gain,0);
 P.commit(s);a.equal(s.saved.length,1);a.equal(s.saved[0].gain,-3);
 P.undo(s);a.equal(s.saved[0].gain,0);
 P.select(s,{start:25000,end:27000});a.throws(()=>P.commit(s),/conflict/);
 P.remove(s,s.saved[0]);a.equal(s.saved.length,0);P.undo(s);
 P.change(s,flat,[{a:0,b:0}]);a.equal(s.saved.length,0);
 P.undo(s);a.equal(s.saved.length,1);a.equal(s.points,null);
 P.drag(s,null,26000);a.equal(s.editing,s.saved[0]);P.drag(s,{start:25300,end:26300},null);
 a.equal(s.saved[0].start,24720);
 P.focus(s,3500);a.equal(s.view.end-s.view.start,3500);
 P.center(s,0,400);a.deepEqual(s.view,{start:0,end:500});
});
test('same-rate PCM remains bit exact outside the selection, including signed extremes and block edges',async()=>{
 const pcm=frames(100000,i=>i%2?32767:-32768),x=W.int16(pcm),y=track(pcm.length,1600);
 const p={...M.newPatch(x,y,2531,4898),fade:0};
 const r=await M.render(x,y,flat,[p]);
 a.equal(r.frames,100000);a.equal(r.clipped,0);a.equal(r.blob.size,200044);
 const data=new Int16Array(await r.blob.arrayBuffer(),44);
 const expected=pcm.slice();expected.fill(1600,2531*16,4898*16);
 a.ok(data.every((v,i)=>v===expected[i]));
 const chunks=[];const streamed=await M.render(x,y,flat,[p],{append:v=>chunks.push(v)});
 a.equal(streamed.blob,null);a.ok(Buffer.concat(chunks).equals(Buffer.from(await r.blob.arrayBuffer())));
});
test('cosine fades live strictly inside the patch. Clipping is measured before saturating',async()=>{
 const x=track(),y=track(16000,22000),p={...M.newPatch(x,y,100,900),gain:9,fade:50};
 const r=await M.render(x,y,flat,[p]);
 const out=new Int16Array(await r.blob.arrayBuffer(),44);
 a.equal(out[1600],0);a.equal(out[14399],0);a.equal(out[1599],0);a.equal(out[14400],0);
 a.equal(out[8000],32767);a.ok(r.peak>1);a.ok(r.clipped>9000);
});
test('anti-alias downsampling preserves a slow test tone and suppresses frequencies above Nyquist',async()=>{
 const x=W.int16(frames(8000),8000);
 const level=async hz=>{
   const y=W.int16(frames(48000,i=>16000*Math.sin(2*Math.PI*i*hz/48000)),48000);
   const p={...M.newPatch(x,y,0,1000),fade:0};
   const [part]=await M.plan(x,y,flat,[p]).block(0,x.frames);
   return rms(part.subarray(240,-240));
 };
 a.ok(Math.abs(await level(420)-16000/32768/Math.sqrt(2))<.001);
 a.ok(await level(7700)<.0005);
});
test('sample rate conversion, trim and drift select the intended source and stay continuous at block boundaries',async()=>{
 const x=W.int16(frames(44100*5),44100);
 const y=W.int16(frames(22050*6,i=>Math.round(i/10)),22050);
 const map={offset:215.72,speed:1.0013};
 const p={...M.newPatch(x,y,301,4921),trim:-31,fade:0};
 const plan=M.plan(x,y,map,[p]);
 const [part]=await plan.block(0,x.frames);
 for(const i of [50000,132299,132300,181300]){
   const idx=22050*(M.clock(map,1000*i/x.rate,p)/1000);
   a.ok(Math.abs(part[i]*32768-idx/10)<1);
 }
 const [sub]=await plan.block(132300,147000);
 a.ok(sub.every((v,i)=>v===part[132300+i]));
 const r=await M.render(x,y,map,[p],p);
 a.equal(r.frames,W.slice(x,p.end)-W.slice(x,p.start));
});
test('opposite stereo polarities survive and channel views are never modified',async()=>{
 const raw=[new Float32Array(16000).fill(.25),new Float32Array(16000).fill(-.25)];
 const x=W.source(16000,2,16000,async(i,j)=>raw.map(z=>z.subarray(i,j)));
 const y=W.source(16000,2,16000,async(i,j)=>raw.slice().reverse().map(z=>z.subarray(i,j)));
 const mono=track(),p=M.newPatch(x,y,100,800);
 a.equal(p.channel,'pair');
 const output=await M.plan(x,y,flat,[p]).block(0,16000);
 a.deepEqual(output.map(v=>v[4000]),[-.25,.25]);
 a.deepEqual(raw.map(v=>v[4000]),[.25,-.25]);
 a.deepEqual(M.modes(mono,y),['left','right']);
 for(const [channel,expected] of [['left',-.25],['right',.25]]){
   const [out]=await M.plan(mono,y,flat,[{...p,channel}]).block(0,16000);
   a.equal(out[4000],expected);
 }
});
test('auditions honor local trim, backup boundaries and gain only in the proposed mix',async()=>{
 const x=track(128000),y=track(112000);
 const p={...M.newPatch(x,y,310,6900),trim:-200,gain:5};
 const b=M.audition(x,y,flat,p,'b');
 a.equal(b.start,201);a.equal(b.patches[0].gain,0);
 a.equal(M.audition(x,y,flat,p,'a').patches.length,0);
 a.equal(M.audition(x,y,flat,p,'mix').patches[0].gain,5);
 const r=await M.render(x,y,flat,b.patches,b);
 a.equal(r.frames,16*(b.end-b.start));
});
test('replay rechecks source order, timing, patch shape, range and overlap. It never restores arbitrary fields',async()=>{
 const [x,y]=await pair,s=P.create(x,y,L.fit(x,y));
 P.commit(s);
 const text=await R.save(x,y,s.automatic,null,s.saved);
 a.ok(text.length<1000);
 const data=await R.restore(x,y,s.automatic,text);
 a.deepEqual(data.patches,s.saved);
 a.match(R.csv(x,y,s.map,s.saved),/24720,28120,\d+,\d+,1501,0,0,35,mono,395520,449920/);
 await a.rejects(R.restore(y,x,s.automatic,text),/wrongSource/);
 const change=edit=>{
   const v=JSON.parse(text);edit(v);
   return R.restore(x,y,s.automatic,JSON.stringify(v));
 };
 await a.rejects(change(d=>{d.map.offset++;}),/changed/);
 await a.rejects(change(d=>{d.patches.push(d.patches[0]);}),/conflict/);
 await a.rejects(change(d=>{d.patches[0].trim=null;}),/adjust/);
 const clean=await change(d=>{d.patches[0].path='unused';});
 a.deepEqual(clean,data);
 const points=[{a:5000,b:7470}];
 const manual=await R.save(x,y,null,points,s.saved);
 a.deepEqual((await R.restore(x,y,null,manual)).points,points);
});
test('cancellation prevents any more output, huge in-memory WAVs fail before input reads',async()=>{
 const [x,y]=await pair,controller=new AbortController();
 let writes=0;
 await a.rejects(M.render(x,y,flat,[],{signal:controller.signal,append:()=>{writes++;controller.abort();}}),/cancel/);
 a.equal(writes,1);
 await a.rejects(L.match(x,y,{signal:controller.signal}),/cancel/);
 const big=W.source(96000,2,96000*3600,()=>{throw Error('unexpected read');});
 await a.rejects(M.render(big,y,flat,[]),/large/);
});
