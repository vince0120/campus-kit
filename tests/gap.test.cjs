'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const T=require('../docs/sync/timing.js'),G=require('../docs/gap/plan.js'),W=require('../docs/gap/wave.js');
const K=require('../docs/gap/keeps.js'),S=require('../docs/gap/sheet.js');
const quiet=(n=700)=>Float32Array.from({length:n},(_,i)=>i>=100&&i<n-100?-92:-15);
const fixture=(env=quiet(),options={},protectedSpans=[])=>G.pauses(env,env.length*10,16000,options,protectedSpans);
test('silence needs contrast, a long enough run and room for both edges',()=>{
 const r=fixture();
 assert.equal(r.gate,-68);assert.equal(r.keep,600);
 assert.deepEqual(r.items.map(x=>[x.a,x.b]),[[1300,5700]]);
 assert.equal(fixture(quiet(339)).items.length,0);assert.equal(fixture(quiet(340)).items.length,1);
 assert.equal(fixture(quiet().fill(-120)).uncertain,true);
 assert.deepEqual(fixture(quiet().fill(-41)).items,[]);
 assert.deepEqual(fixture(quiet().fill(-68,100,600)).items.map(x=>x.from),[1000]);
 assert.deepEqual(fixture(quiet().fill(-68,100,600),{threshold:-68}).items,[]);
 const louder=quiet().fill(-40,100,600);
 assert.equal(fixture(louder).keep,1200);assert.equal(fixture(louder).gate,-38);
 assert.equal(fixture(louder,{minimum:600}).keep,500);
 assert.throws(()=>fixture(louder,{minimum:500,keep:501}),/minimum/);
 assert.throws(()=>fixture(louder,{threshold:-5}),/threshold/);
 assert.throws(()=>G.levels([NaN]),/level/);
});
test('a near-gate run stays audible unless the student confirms the skip',()=>{
 const env=quiet();env.fill(-54,240,244);
 const {items}=fixture(env,{threshold:-49});assert.equal(items[0].risk,true);
 assert.equal(G.select(7000,items).map.saved,0);
 assert.equal(G.select(7000,items,{[items[0].key]:true}).map.saved,4400);
 assert.throws(()=>G.select(7000,items,{[items[0].key]:'skip'}),/decision/);
});
test('joins are two-sided, disjoint, and never wrap across an hour',()=>{
 const m=G.timeline(10800000,[{a:4,b:12},{a:3600000,b:10000000}]);
 assert.equal(m.forward(4).ms,4);assert.ok(m.forward(4).cut);
 assert.equal(m.forward(12).cut,null);assert.equal(m.back(4).ms,12);assert.equal(m.back(4).cut.a,4);
 assert.equal(m.back(m.length).ms,10800000);
 assert.equal(m.forward(6500000).ms,3599992);
 assert.throws(()=>m.forward(-1),/time/);assert.throws(()=>m.back(m.length+1),/time/);
 assert.throws(()=>G.timeline(100,[{a:3,b:5},{a:4,b:6}]),/interval/);
 assert.match(G.csv(m),/skip,3600000,10000000,3599992,3599992\r\n/);
});
test('portable lookup, playback clock and a literal per-ms deletion oracle agree',()=>{
 let seed=84;
 const rand=n=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)>>>1)%n;
 for(let k=0;k<200;k++){
   const n=300+rand(550),cuts=[];
   for(let i=1+rand(20);i<n-1;i+=1+rand(40)){
     const b=Math.min(i+1+rand(30),n-1);
     cuts.push({a:i,b});i=b;
   }
   const m=G.timeline(n,cuts),data=m.cuts.map(({a,b,at})=>[a,b,at]);
   const removed=new Uint8Array(n);
   for(const {a,b} of cuts)removed.fill(1,a,b);
   let review=0;
   for(let i=0;i<=n;i++){
     const q=m.forward(i),p=S.locate(data,i,false);
     assert.equal(q.ms,review);assert.equal(p.time,review);assert.equal(!!q.cut,!!removed[i]);assert.equal(!!p.skipped,!!removed[i]);
     if(!removed[i]){
       const r=m.back(review),s=S.locate(data,review,true);
       assert.equal(r.ms,i);assert.equal(s.time,i);assert.equal(!!s.join,!!removed[i-1]);
       if(s.join)assert.deepEqual(s.join,[r.cut.a,r.cut.b]);
       review++;
     }
   }
   assert.equal(review-1,m.length);
 }
 assert.throws(()=>S.make({cuts:[{a:'<script>',b:20,at:9}],duration:200,length:189}),/time/);
});
test('caption protection covers overlaps, notes, word times and original WebVTT markup',()=>{
 const doc=T.parse('WEBVTT\n\nNOTE header\n\nA\n00:00.200 --> 00:01.100 line:85%\nHi\n\nB\n00:05.800 --> 00:06.800\n<i>按<00:06.500>表</i>');
 const notes=G.markers('[00:06.2] 观察\n【00:00.10】 first',7000);
 const locks=G.locks(7000,doc,notes);assert.deepEqual(locks,[{a:0,b:1220},{a:5200,b:7000}]);
 const {map}=G.select(7000,fixture(quiet(),{},locks).items);
 assert.equal(map.saved,3380);assert.equal(map.cuts[0].a,1520);assert.equal(map.cuts[0].b,4900);
 const adjusted=G.captions(doc,map);
 assert.match(adjusted,/line:85%/);assert.match(adjusted,/NOTE header/);
 assert.match(adjusted,/<i>按<00:00:03\.120>表<\/i>/);
 assert.deepEqual(T.parse(adjusted).cues.map(x=>x.b-x.a),[900,1000]);
 assert.equal(G.noteText(notes,map),'[00:00.100] first\n[00:02.820] 观察');
 assert.throws(()=>G.captions(doc,G.timeline(7000,[{a:900,b:1200}])),/caption/);
 assert.throws(()=>G.locks(6100,doc,[]),/longCue/);
 assert.throws(()=>G.markers('00:00 first\n00:07 late',7000),e=>e.line===2);
 assert.throws(()=>G.markers('00:01 '+'x'.repeat(301),7000),/marker/);
});
test('explicit keeps survive hidden candidates, changed settings and a serialized edit',async()=>{
 const src=await W.inspect(W.int16(Int16Array.from({length:8000*7},(_,i)=>i<8000||i>=48000?9010:0),8000));
 const hash=await W.identity(src),kept=K.add([],[{a:1350,b:5200}],7000);
 assert.deepEqual(K.drop(kept,{a:2400,b:4900}),[{a:1350,b:2400},{a:4900,b:5200}]);
 const s=K.save(hash,{minimum:9000},[],null,{},kept);
 const edit=K.read(s,hash,src);
 assert.equal(edit.result.items.length,0);
 const items=fixture().items;
 assert.equal(G.select(7000,items,K.picks(edit.kept,items)).map.saved,0);
 assert.throws(()=>K.read(s,'mismatch',src),/identity/);
 assert.throws(()=>K.read(s.replace('5200','9999'),hash,src),/project/);
 assert.throws(()=>K.read(K.save(hash,{},[],null,{},kept),hash,src),/decision/);
 assert.throws(()=>K.read(G.pack(hash,{},[],null,{bad:false}),hash,src),/decision/);
 const x=K.read(K.save(hash,{},[],null,K.picks(kept,items),kept),hash,src);
 assert.equal(x.decisions['1300-5700'],false);
});
test('PCM decoding handles signed 24-bit, headroom, float and inverted stereo',async()=>{
 const raw=Uint8Array.of(0,0,128,255,255,255,0,0,0,255,255,127);
 assert.deepEqual([...W.unpack(raw.buffer,{bits:24,step:3,channels:1,kind:1})[0]],[-1,-1/8388608,0,8388607/8388608]);
 assert.deepEqual([...W.unpack(Uint8Array.of(0,128,255).buffer,{bits:8,step:1,channels:1,kind:1})[0]],[-1,0,127/128]);
 const info={bits:32,step:4,channels:1,kind:3};
 assert.deepEqual([...W.unpack(Float32Array.of(1.2,-3,.25).buffer,info)[0]],[1,-1,.25]);
 assert.throws(()=>W.unpack(Float32Array.of(NaN).buffer,info),/pcm/);
 const n=16000,amp=new Float32Array(n).fill(.25),inv=amp.map(x=>-x);
 const f=new Blob([W.header(16000,2,n),W.encode([amp,inv])]);
 const src=await W.inspect(await W.fromFile(f));
 assert.equal(src.stats.floor,-12);
 assert.ok(src.env.every(db=>Math.abs(db+12.0412)<.01));
 const roundtrip=await W.wav(src,G.timeline(1000,[]));
 assert.deepEqual(await roundtrip.arrayBuffer(),await f.arrayBuffer());
});
test('WAV input rejects truncation, impossible dimensions and cancellation',async()=>{
 const h=W.header(16000,1,8000),body=new Uint8Array(16000);
 assert.throws(()=>W.riff(h,16043),/wave/);
 const channels=h.slice();channels[22]=3;assert.throws(()=>W.riff(channels,16044),/pcm/);
 const align=h.slice();align[32]=1;assert.throws(()=>W.riff(align,16044),/pcm/);
 assert.throws(()=>W.int16(new Int16Array(10)),/length/);
 assert.throws(()=>W.source(16000,1,16000*10800+1,null),/length/);
 await assert.rejects(W.fromFile({size:2e9}),/size/);
 const f=new Blob([h,body]),src=await W.fromFile(f),signal=AbortSignal.abort();
 await assert.rejects(W.inspect(src,{signal}),/cancel/);
 await assert.rejects(W.fromFile(f,signal),/cancel/);
 await assert.rejects(W.write(src,G.timeline(500,[]),()=>assert.fail(),{signal}),/cancel/);
});
test('every supported rate lands on the sample grid, including partial last frames',async()=>{
 for(const rate of [8000,11025,12000,16000,22050,24000,32000,44100,48000,88200,96000]){
   const n=rate*7+1,pcm=new Int16Array(n).fill(16000);
   pcm.fill(0,rate,rate*6);
   const src=await W.inspect(W.int16(pcm,rate));
   assert.equal(src.env.length,701);
   const r=G.pauses(src.env,src.duration,rate,{});
   const {map}=G.select(src.duration,r.items);
   assert.equal(map.cuts.length,1);
   for(const t of [map.cuts[0].a,map.cuts[0].b])assert.equal(t*rate%1000,0);
   const virtual=W.renderPlan(src,map);
   assert.equal(virtual.frames,n-map.saved*rate/1000);
   const wav=await W.wav(src,map);
   assert.equal(wav.size,44+virtual.frames*2);
   const output=await W.fromFile(wav);
   assert.equal(output.duration,map.length);
   assert.equal((await output.read(virtual.frames-1,virtual.frames))[0][0],16000/32768);
 }
});
test('sub-block reads across a join reproduce exact fades and never write skipped samples',async()=>{
 const src=W.int16(new Int16Array(8000*17+3).fill(16384),8000),m=G.timeline(src.duration,[{a:900,b:1330},{a:15432,b:15490}]);
 const r=W.renderPlan(src,m);
 const full=(await r.block(0,r.frames))[0];
 assert.equal(full[0],.5);assert.equal(full.at(-1),.5);
 for(const cut of m.cuts){
   const p=cut.at*8;
   assert.equal(full[p-1],0);assert.equal(full[p],0);
   assert.equal(full[p-17],.25);assert.equal(full[p+16],.25);
   assert.equal(full[p+32],.5);
   for(const [a,b] of [[p-44,p+22],[p-3,p+5],[p+3,p+11],[p-12,p-3]]){
     assert.deepEqual((await r.block(a,b))[0],full.slice(a,b));
   }
 }
 const bytes=new Uint8Array(await (await W.wav(src,m)).arrayBuffer());
 assert.deepEqual(bytes.slice(44),W.encode([full]));
});
