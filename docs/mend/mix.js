'use strict';
// All time edits refer to the unmodified decoded track A, in ms.
// Output edges round to A's nearest frame. B is sampled on A's clock.
const MendMix=(()=>{
 const W=typeof module==='undefined'?GapWave:require('../gap/wave.js');
 const L=typeof module==='undefined'?MendAlign:require('./align.js');
 const ok=(cond,k)=>{if(!cond)throw Error(k);};
 const inRange=(x,lo,hi)=>Number.isSafeInteger(x)&&lo<=x&&x<=hi;
 const abort=s=>ok(!s?.aborted,'cancel');
 const bytes=(a,frames=a.frames)=>44+2*a.channels*frames;
 const range=(a,start,end)=>[W.slice(a,start),W.slice(a,end)];
 const gap=(x,y)=>x.end<=y.start||y.end<=x.start;
 const clock=(map,t,p)=>L.toB(map,t)+p.trim;
 const modes=(a,b)=>b.channels===1?['mono']:a.channels===2?['pair','left','right']:['left','right'];
 function newPatch(a,b,start,end){
   return {start,end,gain:0,trim:0,fade:35,channel:modes(a,b)[0]};
 }
 function gainHint(a,b){
   return Math.max(-9,Math.min(9,a.stats.speech-b.stats.speech));
 }
 function validate(a,b,map,p){
   ok(map&&Number.isFinite(map.offset)&&map.speed>=.98&&map.speed<=1.02&&Number.isFinite(map.speed),'mark');
   ok(p&&inRange(p.start,0,a.duration)&&inRange(p.end,p.start+100,a.duration)&&p.end-p.start<=60000,'range');
   ok(inRange(p.trim,-3000,3000)&&inRange(p.gain,-24,12)&&inRange(p.fade,0,400)&&
     p.fade*2<=p.end-p.start&&modes(a,b).includes(p.channel),'adjust');
   const [u,v]=range(a,p.start,p.end);
   ok(clock(map,u*1000/a.rate,p)>=-1e-6&&clock(map,(v-1)*1000/a.rate,p)<b.frames*1000/b.rate,'outside');
   return {start:p.start,end:p.end,gain:p.gain,trim:p.trim,fade:p.fade,channel:p.channel};
 }
 function check(a,b,map,patches){
   ok(Array.isArray(patches)&&patches.length<=400,'count');
   const sorted=patches.map(p=>validate(a,b,map,p)).sort((x,y)=>x.start-y.start);
   ok(sorted.every((p,i)=>!i||gap(p,sorted[i-1])),'conflict');
   return sorted;
 }
 // Finite windowed sinc low-pass. The support grows when downsampling.
 // Share fractional phase weights across the channels and stream blocks.
 function kernel(ratio){
   const phases=512,radius=Math.ceil(18*Math.max(1,ratio)),n=2*radius;
   const cutoff=.94/Math.max(1,ratio),table=new Map();
   function taps(k){
     if(table.has(k))return table.get(k);
     const v=new Float64Array(n);
     let sum=0;
     for(let i=0;i<n;i++){
       const x=i+1-radius-k/phases,t=Math.PI*x;
       const window=.42+.5*Math.cos(t/radius)+.08*Math.cos(2*t/radius);
       v[i]=window*(x===0?cutoff:Math.sin(cutoff*t)/t);
       sum+=v[i];
     }
     for(let i=0;i<n;i++)v[i]/=sum;
     table.set(k,v);
     return v;
   }
   return {radius,phases,taps};
 }
 function plan(a,b,map,patches){
   const clean=check(a,b,map,patches);
   const ratio=map.speed*b.rate/a.rate;
   const regions=clean.map(p=>{
     const [u,v]=range(a,p.start,p.end);
     return {u,v,shift:(map.offset+p.trim)*b.rate/1000,gain:10**(p.gain/20),
       fade:Math.min(Math.round(p.fade*a.rate/1000),Math.floor((v-u)/2)),channel:p.channel};
   });
   let filter;
   async function insert(result,base,stop,s,signal){
     const from=Math.max(base,s.u),to=Math.min(stop,s.v);
     if(from>=to)return;
     abort(signal);
     const simple=ratio===1&&Math.abs(s.shift-Math.round(s.shift))<1e-7;
     if(!simple&&!filter)filter=kernel(ratio);
     const pad=simple?1:filter.radius+1;
     const left=Math.max(0,Math.floor(ratio*from+s.shift)-pad);
     const right=Math.min(b.frames,Math.ceil(ratio*(to-1)+s.shift)+pad+1);
     const input=await b.read(left,right);
     abort(signal);
     for(let j=from;j<to;j++){
       const pos=j*ratio+s.shift-left,index=Math.floor(pos);
       const w=simple?null:filter.taps(Math.round((pos-index)*filter.phases));
       const k=simple?Math.round(pos):index+1-filter.radius;
       const edge=Math.min(j-s.u,s.v-1-j),weight=edge>=s.fade?1:.5-.5*Math.cos(Math.PI*edge/s.fade);
       for(let c=0;c<a.channels;c++){
         const samples=input[s.channel==='pair'?c:s.channel==='right'?1:0];
         let val=0;
         if(simple)val=samples[k];
         else if(k>=0&&k+w.length<=samples.length){
           for(let i=0;i<w.length;i++)val+=samples[k+i]*w[i];
         }else{
           for(let i=0;i<w.length;i++)val+=samples[Math.max(0,Math.min(k+i,samples.length-1))]*w[i];
         }
         const d=result[c],local=j-base;
         d[local]+=(s.gain*val-d[local])*weight;
       }
     }
   }
   async function block(start,end,signal){
     abort(signal);
     ok(inRange(start,0,a.frames)&&inRange(end,start,a.frames),'range');
     const original=await a.read(start,end);
     // decodeAudioData sources can return views onto the original channels.
     const copy=original.map(d=>d.slice());
     abort(signal);
     for(const s of regions)await insert(copy,start,end,s,signal);
     return copy;
   }
   return {block,regions};
 }
 async function render(a,b,map,patches,{start=0,end=a.duration,append,progress=()=>{},signal}={}){
   ok(inRange(start,0,a.duration)&&inRange(end,start+1,a.duration),'range');
   const [u,v]=range(a,start,end),frames=v-u;
   ok(frames>0,'range');
   ok(append||bytes(a,frames)<=256*1024*1024,'large');
   const {block}=plan(a,b,map,patches);
   const chunks=[];
   const write=append||(buf=>chunks.push(new Blob([buf])));
   abort(signal);
   await write(W.header(a.rate,a.channels,frames));
   let peak=0,clipped=0;
   for(let i=u;i<v;i+=a.rate*3){
     const j=Math.min(v,i+a.rate*3),parts=await block(i,j,signal);
     abort(signal);
     for(const samples of parts)for(let k=0;k<samples.length;k++){
       const x=samples[k];
       peak=Math.max(peak,Math.abs(x));
       if(x>=32767.5/32768||x< -32768.5/32768)clipped++;
     }
     await write(W.encode(parts));
     progress((j-u)/frames);
     if(j<v)await new Promise(done=>setTimeout(done,0));
   }
   abort(signal);
   return {frames,clipped,peak,blob:append?null:new Blob(chunks,{type:'audio/wav'})};
 }
 // Compare the same time range in A, B and the proposed result. In B
 // mode keep the unadjusted level, but honor the trim and channel choice.
 function audition(a,b,map,patch,which,accepted=[]){
   const p=validate(a,b,map,patch);
   const outer={start:Math.max(0,p.start-1300),end:Math.min(a.duration,p.end+1300)};
   if(which==='a')return {...outer,patches:[]};
   if(which==='b'){
     const {start,end}=L.overlap({...map,offset:map.offset+p.trim},a.duration,b.frames*1000/b.rate);
     const u=Math.min(p.start,Math.max(start+1,outer.start,p.end-60000));
     const v=Math.max(p.end,Math.min(end-1,outer.end,u+60000));
     return {start:u,end:v,patches:[{...p,start:u,end:v,fade:0,gain:0}]};
   }
   ok(which==='mix','range');
   return {...outer,patches:check(a,b,map,[...accepted,p])};
 }
 return {newPatch,modes,gainHint,bytes,validate,check,gap,clock,plan,render,audition};
})();
if(typeof module!=='undefined')module.exports=MendMix;
