'use strict';
const SwingMeter=(()=>{
 const mid=xs=>{
   const n=xs.length;if(!n)return NaN;
   const a=xs.slice().sort((x,y)=>x-y);
   return (a[(n-1)>>1]+a[n>>1])/2;
 };
 const clip=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
 // Integrals of the piecewise linear signal. Only called on ONE continuous
 // interval. Averages use elapsed time even when samples are not uniform.
 function integral(t,y){
   const n=t.length,S=new Float64Array(n);
   for(let i=1;i<n;i++)S[i]=S[i-1]+(y[i-1]+y[i])*.5*(t[i]-t[i-1]);
   function fromStart(v){
     if(v<=t[0])return 0;
     if(v>=t[n-1])return S[n-1];
     let l=0,r=n-1;
     while(r-l>1){
       const m=(l+r)>>1;
       if(t[m]>v)r=m;else l=m;
     }
     const u=v-t[l];
     return S[l]+u*(y[l]+.5*(y[r]-y[l])*u/(t[r]-t[l]));
   }
   return (a,b)=>(fromStart(b)-fromStart(a))/(b-a);
 }
 // In-place radix-2 FFT of real points with a Hann window and zero padding.
 // Used only to identify a plausible scale. Displayed intervals below are
 // interpolated from sign changes on the original timestamp grid.
 function spectrum(xs){
   let n=1;while(n<xs.length*4)n*=2;
   const x=new Float64Array(n),y=new Float64Array(n);
   for(let i=0;i<xs.length;i++)x[i]=xs[i]*(.5-.5*Math.cos(2*Math.PI*i/(xs.length-1)));
   for(let i=1,j=0;i<n;i++){
     let k=n>>1;while(j&k){j^=k;k>>=1;}j^=k;
     if(i<j){const u=x[i];x[i]=x[j];x[j]=u;}
   }
   for(let size=2;size<=n;size*=2){
     const half=size/2,c=Math.cos(-2*Math.PI/size),s=Math.sin(-2*Math.PI/size);
     for(let i=0;i<n;i+=size){
       let a=1,b=0;
       for(let j=i;j<i+half;j++){
         const k=j+half,u=a*x[k]-b*y[k],v=b*x[k]+a*y[k];
         x[k]=x[j]-u;y[k]=y[j]-v;x[j]+=u;y[j]+=v;
         const aa=a*c-b*s;b=b*c+a*s;a=aa;
       }
     }
   }
   const power=new Float64Array(n/2);
   for(let j=0;j<power.length;j++)power[j]=x[j]*x[j]+y[j]*y[j];
   return power;
 }
 function seed(g){
   const {t,y}=g,n=t.length,span=t[n-1]-t[0];
   if(n<40||span<.6)return {error:'short'};
   const dt=mid(t.slice(1).map((t1,i)=>t1-t[i]));
   // A fixed 8192-bin grid would quietly lose the faster component of a
   // long recording. Preserve at least ten samples per 5 Hz cycle whenever
   // the original log has that resolution, bounded by its own sample count.
   const count=Math.min(Math.max(8192,Math.ceil(55*span)),Math.round(span/dt),n);
   if(count<40)return {error:'short'};
   const step=span/count,low=Math.max(1/12,3/span),high=Math.min(5,1/(step*10));
   if(low>=high)return {error:'rate'};
   const base=mid(y),centered=y.map(a=>a-base);
   const avg=integral(t,centered);
   const part=Array.from({length:count},(_,i)=>avg(t[0]+i*step,t[0]+(i+1)*step));
   // Winsorize isolated spikes for the initial scale only.
   const abs=part.map(x=>Math.abs(x)).sort((a,b)=>a-b);
   const limit=abs[Math.floor(count*.9)]*1.75;
   if(!limit||!Number.isFinite(limit))return {error:'flat'};
   let sum=0,moment=0;
   for(let i=0;i<count;i++){
     const v=part[i]=clip(part[i],-limit,limit);
     sum+=v;moment+=v*(i-(count-1)/2);
   }
   const slope=moment*12/(count*(count*count-1));
   const clean=part.map((v,i)=>v-sum/count-slope*(i-(count-1)/2));
   const power=spectrum(clean),df=1/(step*power.length*2);
   let k=0,total=0;
   for(let i=0;i<power.length;i++){
     total+=power[i];
     if(!i||i*df<low-.5*df||i*df>high+.5*df||power[i]<power[i-1]||power[i]<power[i+1])continue;
     if(!k||power[i]>power[k])k=i;
   }
   if(!k||total<=1e-15*limit*limit)return {error:'unclear'};
   const [l,c,r]=[power[k-1],power[k],power[k+1]];
   const delta=(r-l)/(2*(2*c-l-r))||0;
   const hz=(k+clip(delta,-.5,.5))*df;
   let main=0;
   for(let i=0;i<power.length;i++)if(Math.abs(i*df-hz)<=1.6/span)main+=power[i];
   const quality=main/total;
   const p=1/hz;
   if(quality<.2||p<.1998||p>12.012)return {error:'unclear',quality};
   if(dt*9.99>p||span<3*p)return {error:'rate',quality};
   return {p,hz,quality,dt};
 }

 function passes(g,estimate,sense=1){
   const {t,y,rows,idx}=g,n=t.length,{p}=estimate;
   const base=mid(y),avg=integral(t,y.map(x=>x-base));
   const smooth=t.map(x=>avg(Math.max(x-p*.06,t[0]),Math.min(x+p*.06,t[n-1])));
   const centered=smooth.map((v,i)=>{
     const a=clip(t[i]-p*.5,t[0],t[n-1]-p);
     return v-avg(a,a+p);
   });
   const events=[];
   const energy=integral(t,centered.map(x=>x*x));
   const floor=mid(centered.map(Math.abs))*.05;
   let below=false,last=null;
   for(let i=1;i<n;i++){
     const a=clip(t[i]-p*.5,t[0],t[n-1]-p);
     const h=Math.max(floor,.3*Math.sqrt(Math.max(0,energy(a,a+p))));
     const v=centered[i]*sense,w=centered[i-1]*sense;
     if(w<-h){below=true;last=null;}
     if(below&&w<=0&&v>0){
       const when=t[i-1]-w*(t[i]-t[i-1])/(v-w);
       last={at:when,row1:rows[i-1],row2:rows[i],index:g.start+i-1,group:idx,
         baseline:base+smooth[i-1]+(smooth[i]-smooth[i-1])*(-w)/(v-w)};
     }
     if(below&&last&&v>=h){
       if(last.at-t[0]>=.06*p&&t[n-1]-last.at>=.06*p)events.push(last);
       last=null;below=false;
     }
   }
   const intervals=[];
   for(let i=1;i<events.length;i++){
     const a=events[i-1],b=events[i],span=b.at-a.at;
     const samples=b.index-a.index;
     const reason=samples<8?'few':span<.72*p?'short':span>1.28*p?'long':'';
     intervals.push({a,b,span,group:idx,samples,reason,period:p});
   }
   return {events,intervals,filtered:smooth.map(v=>v+base),baseline:smooth.map((v,i)=>v-centered[i]+base)};
 }
 // Alternation is descriptive. Never align odd/even positions across a
 // missing interval, excluded cycle or acquisition gap.
 function alternate(keep){
   let best=null;
   for(let i=0,j;i<keep.length;i=j){
     j=i+1;
     while(j<keep.length&&keep[j].group===keep[i].group&&keep[j].a&&
       keep[j].a.at===keep[j-1].b?.at)j++;
     if(j-i<8)continue;
     const first=[],second=[];
     for(let k=i;k<j;k++)((k-i)%2?second:first).push(keep[k].span);
     const x=mid(first),y=mid(second);
     if(Math.abs(x-y)<.035*(x+y)/2)continue;
     let count=0;
     for(let k=i;k<j-1;k++)if((keep[k+1].span-keep[k].span)*((k-i)%2?x-y:y-x)>0)count++;
     if(count>=.8*(j-i-1)&&(!best||best.n<j-i))
       best={n:j-i,id:keep[i].id,short:Math.min(x,y),long:Math.max(x,y)};
   }
   return best;
 }
 function stats(intervals,exclude=new Set()){
   const keep=intervals.filter(it=>!it.reason&&!exclude.has(it.id));
   const n=keep.length;
   if(!n)return {n:0,ok:false,keep};
   const xs=keep.map(e=>e.span),period=mid(xs);
   const mean=xs.reduce((a,b)=>a+b)/n;
   const sd=n>1?Math.sqrt(xs.reduce((a,b)=>a+(b-mean)**2,0)/(n-1)):0;
   const mad=mid(xs.map(v=>Math.abs(v-period)));
   const k=Math.max(3,Math.floor(n/3));
   const change=n>=8?mid(xs.slice(-k))/mid(xs.slice(0,k))-1:null;
   const shifting=change!==null&&Math.abs(change)>=.06;
   return {n,period,mean,sd,mad,hz:1/period,ok:n>=3&&sd/mean<=.14,change,shifting,alternation:alternate(keep),keep};
 }
 function measure(split,sense=1){
   if(![-1,1].includes(sense))throw Error('sense');
   const intervals=[],events=[],runs=[];
   const reasons={};
   let used=0;
   for(const g of split.groups){
     const estimate=seed(g);
     if(estimate.error){
       reasons[estimate.error]=(reasons[estimate.error]||0)+1;
       continue;
     }
     const run=passes(g,estimate,sense),summary=stats(run.intervals);
     if(!summary.ok||summary.n<run.intervals.length*.6){
       reasons.unstable=(reasons.unstable||0)+1;
       continue;
     }
     runs.push({idx:g.idx,estimate,summary,filtered:run.filtered,baseline:run.baseline});
     used+=g.t.length;
     for(const interval of run.intervals){
       interval.id=intervals.length;intervals.push(interval);
     }
     events.push(...run.events);
   }
   const overall=stats(intervals);
   return {intervals,events,runs,used,sense,reasons,overall};
 }
 // When multiple raw axes have the same units, rank periodic consistency
 // separately from amplitude. The student can still select any other column.
 function choose(table,log){
   const s=log.suggest(table),{names,valid}=table;
   const kind=x=>/gyroscop|陀螺/iu.test(x)?'gyro':/acceleration|加速度/iu.test(x)?'acc':'';
   const family=kind(names[s.a]);
   if(!family)return s;
   const axes=valid.filter(i=>i!==s.time&&!log.absolute(names[i])&&kind(names[i])===family);
   if(axes.length<2||axes.length>4)return s;
   let score=.2;
   for(const a of axes){
     const data=log.timed(table,{...s,a,b:'none'});
     const groups=log.segment(data).groups;
     const longest=groups.reduce((prev,g)=>g.t.length>(prev?.t.length||0)?g:prev,null);
     if(!longest)continue;
     const result=seed(longest);
     if(!result.error&&result.quality>score){s.a=a;score=result.quality;}
   }
   return s;
 }
 function coverage(a,b){
   let i=0,j=0,duration=0;
   while(i<a.length&&j<b.length){
     const x=a[i],y=b[j];
     duration+=Math.max(0,Math.min(x.b.at,y.b.at)-Math.max(x.a.at,y.a.at));
     if(x.b.at<=y.b.at)i++;else j++;
   }
   const span=arr=>arr.reduce((s,v)=>s+v.span,0);
   return duration/Math.max(span(a),span(b));
 }
 function compare(primary,second){
   if(!primary?.ok||!second?.ok)return {kind:'unknown'};
   if(coverage(primary.keep,second.keep)<.65)return {kind:'coverage'};
   const ratio=primary.period/second.period;
   const kind=Math.abs(ratio-2)<=.12?'double':Math.abs(ratio-1)<=.06?'equal':
     Math.abs(ratio-.5)<=.03?'half':'different';
   return {kind,ratio};
 }

 // Suggest one continuous stretch. This is optional and deliberately does not
 // mutate the data or replace the full-window statistics on import.
 function steady(split,sense=1){
   const options=[];
   for(const g of split.groups){
     const estimate=seed(g);
     if(estimate.error)continue;
     const p=estimate.p,run=passes(g,estimate,sense);
     let seq=[];
     function save(){
       if(seq.length>=5){
         const from=Math.max(g.t[0],seq[0].a.at-.4*p);
         const to=Math.min(g.t.at(-1),seq.at(-1).b.at+.4*p);
         const values=seq.map(x=>x.span);
         options.push({from,to,n:seq.length,period:mid(values),quality:estimate.quality,idx:g.idx});
       }
       seq=[];
     }
     for(const it of run.intervals){
       if(it.reason||Math.abs(it.span-p)>.09*p)save();
       else seq.push(it);
     }
     save();
   }
   return options.sort((a,b)=>b.n-a.n||b.quality-a.quality)[0]||null;
 }
 return {seed,integral,measure,passes,stats,compare,steady,choose,coverage};
})();
if(typeof module==='object')module.exports=SwingMeter;
