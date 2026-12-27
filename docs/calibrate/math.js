'use strict';
// Classroom calibration. Each replicate is a separate observation. The standard
// is x. Fit Y|x and invert its prediction limits, never fit x on Y.
const Calibration=(()=>{
 const fail=(code,at='')=>{throw Object.assign(new Error(code),{code,at});};
 const check=(ok,...args)=>{if(!ok)fail(...args);};
 const sum=values=>{
   let s=0,extra=0;
   for(const a of values){
     const t=s+a;
     extra+=Math.abs(a)>Math.abs(s)?(a-t)+s:(s-t)+a;
     s=t;
   }
   return s+extra;
 };
 const average=a=>sum(a)/a.length;
 const sq=x=>x*x;
 function moments(a){
   const start=a[0],d=a.map(x=>x-start),delta=average(d);
   return {n:a.length,mean:start+delta,sd:a.length>1?Math.sqrt(sum(d.map(u=>sq(u-delta)))/(a.length-1)):null};
 }
 const sane=x=>Number.isFinite(x)&&Math.abs(x)<=1e30&&(x===0||Math.abs(x)>=1e-30);
 // log Γ at positive integer or half-integer arguments only. The index is
 // twice the argument. Accumulate the recurrence with compensation.
 const gammas=[NaN,Math.log(Math.PI)/2,0],corrections=[0,0,0];
 function logGamma(i){
   for(let j=gammas.length;j<=i;j++){
     const dx=Math.log((j-2)/2)-corrections[j-2];
     gammas[j]=gammas[j-2]+dx;
     corrections[j]=(gammas[j]-gammas[j-2])-dx;
   }
   return gammas[i];
 }
 // Regularized incomplete beta via the continued fraction and symmetry.
 function fraction(a,b,x){
   const guard=v=>Math.abs(v)<1e-275?(v<0?-1e-275:1e-275):v;
   let c=1,d=1/guard(1-x*(a+b)/(a+1)),out=d;
   function step(v){
     c=guard(1+v/c);d=1/guard(1+v*d);
     const ratio=c*d;out*=ratio;return ratio;
   }
   for(let j=1;j<=2048;j++){
     const r=a+2*j;
     step(j*(b-j)*x/((r-1)*r));
     if(Math.abs(step(-(a+j)*(a+b+j)*x/(r*(r+1)))-1)<4e-15)return out;
   }
   fail('precision');
 }
 function fTail(f,nu1,nu2){
   check([nu1,nu2].every(v=>Number.isSafeInteger(v)&&v>0&&v<=12000)&&f>=0,'degrees');
   if(!f)return 1;
   if(f===Infinity)return 0;
   const r=nu1*f/nu2,x=1/(1+r),y=r>1?1-x:r/(1+r);
   if(x===0||y===0)return x;
   const a=nu2/2,b=nu1/2;
   const scale=Math.exp(logGamma(nu1+nu2)-logGamma(nu1)-logGamma(nu2)
     +a*(x>0.5?Math.log1p(-y):Math.log(x))+b*(y>0.5?Math.log1p(-x):Math.log(y)));
   const p=x<(a+1)/(a+b+2)?scale*fraction(a,b,x)/a:1-scale*fraction(b,a,y)/b;
   check(Number.isFinite(p),'precision');
   return Math.max(0,Math.min(1,p));
 }
 const criticals=new Map();
 function critical(df){
   if(criticals.has(df))return criticals.get(df);
   let a=0,b=14;
   // t_nu squared follows F(1,nu).
   for(let i=0;i<52;i++){
     const t=(a+b)/2;
     if(fTail(t*t,1,df)>0.05)a=t;else b=t;
   }
   const answer=(a+b)/2;
   criticals.set(df,answer);return answer;
 }
 function axis(arr){
   const min=Math.min(...arr),max=Math.max(...arr),span=max-min||1;
   check(min===max||!arr.some(x=>Math.abs(x)/span>1e10),'precision');
   const centre=average(arr.map(x=>(x-min)/span));
   return {min,max,span,centre,mean:min+span*centre};
 }
 const normal=(a,x)=>(x-a.min)/a.span-a.centre;
 const natural=(a,z)=>a.min+a.span*(z+a.centre);
 function lackOfFit(list,n,y,exact){
   const k=list.length,df1=k-2,df2=n-k;
   const pure=sum(list.map(v=>v.pure)),lack=sum(list.map(v=>v.lack));
   const result={pure:pure*sq(y.span),lack:lack*sq(y.span),df1,df2,F:null,p:null,fail:false};
   if(!df1)return {...result,why:'twoLevels'};
   if(!df2)return {...result,why:'noRepeats'};
   if(exact||pure<=n*1e-28)return {...result,why:'noScatter'};
   const F=(lack/df1)/(pure/df2),p=fTail(F,df1,df2);
   return {...result,F,p,fail:p<0.05,why:p<0.05?'misfit':'noSignal'};
 }
 function fit(points){
   check(Array.isArray(points)&&points.length>=3&&points.length<=12000,'count');
   check(points.every(r=>sane(r?.x)&&sane(r?.y)),'numbers');
   const n=points.length,df=n-2,x=axis(points.map(r=>r.x)),y=axis(points.map(r=>r.y));
   check(x.min!==x.max,'levels');
   const z=points.map(p=>normal(x,p.x)),v=points.map(p=>normal(y,p.y));
   const Szz=sum(z.map(sq)),Svv=sum(v.map(sq)),Szv=sum(z.map((u,i)=>u*v[i]));
   const flat=Math.abs(Szv)<=64*Number.EPSILON*Math.sqrt(Szz*Svv);
   const slope=flat?0:Szv/Szz;
   const errors=z.map((u,i)=>v[i]-u*slope);
   const sse=sum(errors.map(sq)),exact=sse<=n*1e-28;
   const t=critical(df),rms=Math.sqrt(sse/df),q=t*rms;
   const r2=Svv?Math.max(0,1-sse/Svv):null;
   const b=slope*(y.span/x.span),a=y.mean-b*x.mean;
   const levels=new Map();
   const rows=points.map((p,i)=>{
     const leverage=1/n+sq(z[i])/Szz;
     const resid=errors[i]*y.span;
     const standard=exact||leverage>=1-1e-12?null:errors[i]/(rms*Math.sqrt(1-leverage));
     if(!levels.has(p.x))levels.set(p.x,[]);
     levels.get(p.x).push(i);
     return {...p,index:i+1,yhat:natural(y,z[i]*slope),resid,leverage,standard};
   });
   const byLevel=[...levels].sort((a,b)=>a[0]-b[0]).map(([level,index])=>{
     const stats=moments(index.map(i=>points[i].y));
     const vm=average(index.map(i=>v[i]));
     const err=vm-slope*z[index[0]];
     const pure=sum(index.map(i=>sq(v[i]-vm))),lack=index.length*sq(err);
     return {x:level,...stats,resid:err*y.span,pure,lack};
   });
   const test=lackOfFit(byLevel,n,y,exact);
   const A=sq(slope)-sq(q)/Szz;
   const weak=A<=1e-13*sq(slope);
   const reason=flat?'flat':exact?'exact':weak?'weak':test.fail?'misfit':test.why==='noScatter'?'noScatter':'';
   return {n,df,x,y,a,b,r2,residualSD:rms*y.span,ss:sse*sq(y.span),slopeSE:rms/Math.sqrt(Szz)*y.span/x.span,
     t,rows,levels:byLevel,test,flat,exact,weak,reason,axisSlope:slope,q,Szz,A};
 }
 function prediction(model,x,m=1){
   check(Number.isInteger(m)&&m>0&&m<=12000&&Number.isFinite(x)&&Math.abs(x)<=1.001e30,'numbers');
   const z=normal(model.x,x),centre=natural(model.y,z*model.axisSlope);
   const half=model.y.span*model.q*Math.sqrt(1/m+1/model.n+sq(z)/model.Szz);
   return {centre,half,lower:centre-half,upper:centre+half};
 }

 // A fresh mean of m independent readings has variance sigma^2/m.
 // The boundary is (d - slope*z)^2 = q^2 (1/m + 1/n + z^2/Szz).
 // Use the root with larger numerator and Vieta to avoid subtraction loss.
 function inverse(model,readings,ref=null){
   check(Array.isArray(readings)&&readings.length>=1&&readings.length<=12000&&readings.every(sane)&&(ref===null||sane(ref)),'numbers');
   const {x,y,n,axisSlope:B,A,Szz,q,reason}=model;
   const {n:m,mean,sd}=moments(readings);
   const d=average(readings.map(r=>normal(y,r)));
   const point=B?natural(x,d/B):null;
   const outside=u=>u<x.min-1e-12*x.span||u>x.max+1e-12*x.span;
   const far=point!==null&&outside(point);
   const result={m,mean,sd,point,far,ref,delta:point!==null&&ref!==null?point-ref:null,
     interval:null,contains:null,reason:reason||(far?'outside':''),edge:false,refFar:ref!==null&&outside(ref)};
   if(result.reason)return result;
   const k=1/m+1/n,u=B*d;
   const root=q*Math.sqrt(sq(d)/Szz+A*k);
   const large=u+(u<0?-root:root);
   if(!large)return {...result,reason:'precision'};
   const small=(sq(d)-sq(q)*k)/large;
   const interval=[natural(x,small),natural(x,large/A)].sort((a,b)=>a-b);
   if(!interval.every(Number.isFinite)||interval[0]>=interval[1])return {...result,reason:'precision'};
   const edge=interval.some(outside),contains=ref===null||result.refFar?null:ref>=interval[0]&&ref<=interval[1];
   return {...result,interval,edge,contains,reason:edge?'edge':''};
 }
 function compare(left,right){
   const other=new Map(right.levels.map(level=>[level.x,level]));
   const paired=[];
   let peak=null;
   for(const entry of left.levels){
     const match=other.get(entry.x);
     if(!match)continue;
     const diff=match.mean-entry.mean;
     const row={x:entry.x,first:entry.mean,second:match.mean,diff};
     paired.push(row);
     if(!peak||Math.abs(diff)>Math.abs(peak.diff))peak=row;
   }
   return {paired,peak,unmatched:left.levels.length+right.levels.length-2*paired.length};
 }
 return {fit,inverse,prediction,compare,fTail,critical,moments,sane,check,fail};
})();
if(typeof module!=='undefined')module.exports=Calibration;
