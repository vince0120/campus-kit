'use strict';
// Used by eval-mend.py. Truth is read by the scorer, never by fit or suggest.
const fs=require('node:fs'),path=require('node:path');
const L=require('../docs/mend/align'),P=require('../docs/gap/plan');
const file=n=>path.join(process.argv[2],n);
function read(n){
 const bytes=fs.readFileSync(file(n));
 const env=new Float32Array(Uint8Array.from(bytes).buffer);
 return {env,duration:10*env.length,stats:P.levels(env)};
}
const cases=JSON.parse(fs.readFileSync(file('cases.json'),'utf8'));
const pct=(xs,q)=>xs.length?Number(xs.slice().sort((a,b)=>a-b)[Math.ceil(q*xs.length)-1].toFixed(3)):null;
const hits=(patches,[u,v])=>patches.some(({start,end})=>start<v&&end>u);
for(const mode of ['early','late','room','splice','wrong']){
 const group=cases.filter(x=>x.mode===(mode==='wrong'?'early':mode));
 const errors=[],miss=[],bad=[];
 let accepted=0,hitsInA=0,blankHits=0,extra=0,coverage=0;
 for(let i=0;i<group.length;i++){
   const c=group[i],other=group[(i+1)%group.length];
   const a=read(c.a),b=read(mode==='wrong'?other.b:c.b);
   const result=L.fit(a,b);
   if(!result.map){miss.push([c.sid,result.why]);continue;}
   accepted++;
   if(mode==='wrong'||mode==='splice'){bad.push(c.sid);continue;}
   const clock={offset:c.offset,speed:1+c.ppm*1e-6};
   const {start,end}=L.overlap(clock,a.duration,b.duration);
   const error=t=>Math.abs(L.toB(result.map,t)-L.toB(clock,t));
   const worst=Math.max(error(start),error(end));
   errors.push(worst);
   if(worst>40)bad.push(c.sid);
   const regions=L.suggest(a,b,result.map);
   for(const [u,v] of c.truth){
     const overlap=regions.reduce((s,p)=>s+Math.max(0,Math.min(v,p.end)-Math.max(u,p.start)),0);
     coverage+=overlap/(v-u);
     if(overlap>=(v-u)/2)hitsInA++;
   }
   if(hits(regions,c.blank))blankHits++;
   extra+=regions.filter(p=>!c.truth.some(t=>hits([p],t))).length;
 }
 console.log(JSON.stringify({mode,count:group.length,accepted,bad,
   ...(mode==='wrong'||mode==='splice'?{}:{
    median:pct(errors,.5),p95:pct(errors,.95),max:pct(errors,1),miss,
    hitsInA,blankHits,extra,coverage:Number((coverage/(2*group.length)).toFixed(4))
   })}));
}
