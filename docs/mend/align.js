'use strict';
// Affine map between two 100 Hz energy traces. The map is a suggestion.
// No transcript, file times or sample values are needed by the matcher.
const MendAlign=(()=>{
 const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
 const ok=(v,k)=>{if(!v)throw Error(k);};
 const toB=(map,t)=>map.offset+map.speed*t;
 const toA=(map,t)=>(t-map.offset)/map.speed;
 const ppm=map=>Math.round(1e6*(map.speed-1));
 function overlap(map,a,b){
   return {start:Math.max(0,Math.ceil(toA(map,0))),end:Math.min(a,Math.floor(toA(map,b)))};
 }
 function manual(points,a,b){
   ok(Array.isArray(points)&&[1,2].includes(points.length),'mark');
   for(const p of points)ok(p&&Number.isSafeInteger(p.a)&&Number.isSafeInteger(p.b)&&
     p.a>=0&&p.b>=0&&p.a<a&&p.b<b,'mark');
   let speed=1;
   if(points.length===2){
     const [x,y]=points;
     ok(y.a-x.a>=3000,'distance');
     speed=(y.b-x.b)/(y.a-x.a);
     ok(speed>=.98&&speed<=1.02,'speed');
   }
   const offset=points[0].b-points[0].a*speed;
   const map={speed,offset};
   const {start,end}=overlap(map,a,b);
   ok(end-start>=200,'overlap');
   return map;
 }
 // Clip below the local noise floor and limit dependence on device gain.
 // Centering against a moving average accentuates syllable rhythm.
 function features(src){
   const {env:e,stats:{floor,speech,peak}}=src;
   const hi=Math.max(speech,peak-16),lo=Math.max(-85,Math.min(floor+3,hi-13),hi-40);
   if(hi-lo<9||peak-floor<10)return null;
   const v=Float32Array.from(e,x=>clamp((x-lo)/(hi-lo),0,1.2));
   const pre=sums(v),fast=new Float32Array(v.length),slow=new Float32Array(Math.floor(v.length/10));
   for(let i=0;i<v.length;i++){
     const a=Math.max(0,i-28),b=Math.min(v.length,i+29);
     fast[i]=v[i]-.72*(pre[b]-pre[a])/(b-a);
   }
   for(let i=0;i<slow.length;i++){
     const a=i*10;
     slow[i]=(pre[a+10]-pre[a])/10;
   }
   const q=sums(slow);
   for(let i=0;i<slow.length;i++){
     const a=Math.max(0,i-4),b=Math.min(slow.length,i+5);
     slow[i]-=.65*(q[b]-q[a])/(b-a);
   }
   return {fast,slow,pre:sums(slow),pow:sums(slow,true)};
 }
 function sums(x,square=false){
   const v=new Float64Array(x.length+1);
   for(let i=0;i<x.length;i++)v[i+1]=v[i]+(square?x[i]*x[i]:x[i]);
   return v;
 }
 // Select disjoint windows distributed over the shorter track. Prefer
 // high variance within each stratum, not just the loudest passage.
 function windows(f){
   const n=f.slow.length,len=Math.max(30,Math.min(74,Math.floor(n/6)));
   const pieces=Math.min(15,Math.floor(n/len)),out=[];
   for(let k=0;k<pieces;k++){
     const a=Math.floor(k*n/pieces),b=Math.floor((k+1)*n/pieces);
     let best=.0025,start;
     for(let j=a;j+len<=b;j++){
       const v=(f.pow[j+len]-f.pow[j])/len-((f.pre[j+len]-f.pre[j])/len)**2;
       if(v>best){best=v;start=j;}
     }
     if(start!==undefined)out.push({start,len});
   }
   return out;
 }
 function center(src,at,n){
   let s=0,ss=0;
   const v=new Float64Array(n);
   for(let i=0;i<n;i++)s+=src[at+i];
   for(let i=0;i<n;i++){const x=src[at+i]-s/n;v[i]=x;ss+=x*x;}
   if(ss<1e-7)return null;
   for(let i=0;i<n;i++)v[i]/=Math.sqrt(ss);
   return v;
 }
 function peaks(query,f){
   const {slow:v,pre,pow}=f,n=query.length,count=v.length-n+1;
   const matches=new Float32Array(count);
   for(let i=0;i<count;i++){
     const norm=pow[i+n]-pow[i]-(pre[i+n]-pre[i])**2/n;
     if(norm<n*.0015)continue;
     let s=0;
     for(let j=0;j<n;j++)s+=query[j]*v[i+j];
     matches[i]=s/Math.sqrt(norm);
   }
   const out=[];
   for(let k=0;k<7;k++){
     let value=.22,at=-1;
     for(let i=0;i<count;i++)if(matches[i]>value){value=matches[i];at=i;}
     if(at<0)break;
     out.push(at*10);
     matches.fill(0,Math.max(0,at-4),at+5);
   }
   return out;
 }
 function refine(query,v,at){
   const n=query.length;
   let r=0,pos=at;
   for(let i=Math.max(at-14,0);i<=Math.min(at+14,v.length-n);i++){
     let s=0,ss=0,d=0;
     for(let j=0;j<n;j++){
       const w=v[i+j];
       s+=w;ss+=w*w;d+=w*query[j];
     }
     const norm=ss-s*s/n;
     if(norm<n*.0015)continue;
     const score=d/Math.sqrt(norm);
     if(score>r){pos=i;r=score;}
   }
   return {r,pos};
 }
 function locate(x,y,w,swap){
   const {start,len}=w;
   const coarse=center(x.slow,start,len),fine=center(x.fast,start*10,len*10);
   if(!coarse||!fine)return null;
   const found=peaks(coarse,y).map(i=>refine(fine,y.fast,i)).sort((a,b)=>b.r-a.r);
   if(!found.length)return null;
   const {r,pos}=found[0],margin=r-(found[1]?.r||0);
   const t=start*100+len*50,u=pos*10+len*50;
   return {a:swap?u:t,b:swap?t:u,r,margin,clear:r>=.65&&margin>=.075};
 }
 // Fit from pairs, then refit only the common evidence. Reject a split
 // recording with two different shifts rather than choosing one side.
 function consensus(all,a,b,standardOnly=false){
   const first=agreement(all,a,b,false);
   if(standardOnly||first.map||first.why==='broken'||Math.min(a,b)<45000)return first;
   return agreement(all,a,b,true);
 }
 function agreement(all,a,b,extended){
   // Reflections can lower correlation even when a match is distinctive.
   // Let weaker anchors extend a consensus, never certify a lone pair.
   const rows=all.filter(p=>p.clear||p.r>=.50&&p.margin>=.125||
     extended&&p.r>=.39&&p.margin>=.09);
   const reject=why=>({map:null,why,anchors:all.map(p=>({...p,used:false}))});
   if(rows.length<3)return reject('few');
   let best=[],bestScore=0;
   for(const x of rows)for(const y of rows){
     if(y.a<=x.a)continue;
     const speed=(y.b-x.b)/(y.a-x.a);
     if(Math.abs(speed-1)>.015)continue;
     const offset=x.b-speed*x.a;
     const group=rows.filter(p=>Math.abs(toB({speed,offset},p.a)-p.b)<=60);
     const score=group.reduce((s,p)=>s+p.r,0);
     if(score>bestScore){best=group;bestScore=score;}
   }
   if(best.length<3||best.length<rows.length*.8)return reject('broken');
   if(best.filter(p=>p.clear).length<3&&best.length<5)return reject('few');
   if(extended&&(best.length<5||bestScore<.47*best.length))return reject('few');
   const mean=key=>best.reduce((s,p)=>s+p[key],0)/best.length;
   const x=mean('a'),y=mean('b');
   let xx=0,xy=0;
   for(const p of best){xx+=(p.a-x)**2;xy+=(p.a-x)*(p.b-y);}
   if(!xx)return reject('broken');
   const speed=xy/xx,offset=y-speed*x,map={speed,offset};
   const {start,end}=overlap(map,a,b);
   const first=Math.min(...best.map(p=>p.a)),last=Math.max(...best.map(p=>p.a));
   if(Math.abs(speed-1)>.015||end-start<8500)return reject('broken');
   if(last-first<.45*(end-start))return reject('short');
   if(rows.some(p=>p.clear&&Math.abs(toB(map,p.a)-p.b)>65))return reject('broken');
   const anchors=all.map(p=>({...p,used:best.includes(p),error:Math.round(p.b-toB(map,p.a))}));
   return {map,anchors,why:'',first,last,extended};
 }
 function* search(a,b,standardOnly){
   const swap=a.env.length>b.env.length;
   const x=features(swap?b:a),y=features(swap?a:b);
   if(!x||!y)return {map:null,why:'quiet',anchors:[]};
   const intervals=windows(x),all=[];
   for(let i=0;i<intervals.length;i++){
     const item=locate(x,y,intervals[i],swap);
     if(item)all.push(item);
     yield (i+1)/intervals.length;
   }
   return consensus(all.sort((x,y)=>x.a-y.a),a.duration,b.duration,standardOnly);
 }
 function fit(a,b,{standardOnly=false}={}){
   const gen=search(a,b,standardOnly);
   while(true){const n=gen.next();if(n.done)return n.value;}
 }
 async function match(a,b,{signal,progress=()=>{}}={}){
   const gen=search(a,b);
   while(true){
     ok(!signal?.aborted,'cancel');
     const step=gen.next();
     if(step.done)return step.value;
     progress(step.value);
     await new Promise(done=>setTimeout(done,0));
   }
 }
 // Report only sustained quiet in A with energy in B. These tests do not
 // distinguish speech from other sounds. Never apply a candidate here.
 function limits(a,b,soft=false){
   const quiet=soft?clamp(Math.min(a.stats.floor+5,a.stats.speech-19),-68,-38):-96;
   const heard=clamp(Math.max(b.stats.floor+8,b.stats.speech-21),-60,-23);
   return {quiet,heard};
 }
 function suggest(a,b,map,thresholds=limits(a,b)){
   const {quiet,heard}=thresholds;
   ok(Number.isFinite(quiet)&&quiet>=-100&&quiet<=-24&&Number.isFinite(heard)&&heard>=-85&&heard<=-12,'level');
   const range=overlap(map,a.duration,b.duration);
   const lo=Math.ceil((range.start+2)/10),hi=Math.floor((range.end-2)/10),out=[];
   let first=-1,last=-1,count=0,previous=-1;
   function emit(left,right){
     if(count>=16&&last-first>=20){
       const start=Math.max(first-20,left,previous),end=Math.min(last+21,right);
       if(end-start>=24){
         out.push({start:start*10,end:end*10,active:count*10});
         previous=end;
       }
     }
     first=-1;last=-1;count=0;
   }
   for(let i=lo;i<hi;){
     if(a.env[i]>quiet){i++;continue;}
     const left=i;
     while(i<hi&&a.env[i]<=quiet)i++;
     if(i-left<38)continue;
     for(let k=left;k<i;k++){
       if(last>=0&&(k-last>=85||k-first>=5900))emit(left,k);
       const j=Math.floor(toB(map,k*10+5)/10);
       if(b.env[j]>heard){
         if(first<0)first=k;
         last=k;count++;
       }
     }
     emit(left,i);
   }
   return out;
 }
 return {toB,toA,ppm,overlap,manual,fit,match,consensus,limits,suggest};
})();
if(typeof module!=='undefined')module.exports=MendAlign;
