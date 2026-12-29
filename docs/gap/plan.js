'use strict';
// The source clock never changes. All intervals are [a, b) in integer ms.
// Each cut is a multiple of the input sample period on both sides.
const GapPlan=(()=>{
 const T=typeof module==='undefined'?CueTiming:require('../sync/timing.js');
 const integer=Number.isSafeInteger;
 const bound=(v,lo,hi)=>Math.min(hi,Math.max(lo,v));
 const ok=(cond,key)=>{if(!cond)throw Error(key);};
 const ranges=(v,lo,hi)=>integer(v)&&lo<=v&&v<=hi;
 const defaults={threshold:null,minimum:1400,keep:null};
 function config(raw){
   const cfg={...defaults,...raw};
   ok(cfg.threshold===null||ranges(cfg.threshold,-78,-18),'threshold');
   ok(ranges(cfg.minimum,400,30000)&&(cfg.keep===null||ranges(cfg.keep,100,5000)&&cfg.minimum>=cfg.keep+100),'minimum');
   return {threshold:cfg.threshold,minimum:cfg.minimum,keep:cfg.keep};
 }
 function levels(env){
   const counts=new Uint32Array(121);
   for(const v of env){
     ok(Number.isFinite(v),'level');
     counts[bound(Math.round(v),-120,0)+120]++;
   }
   const q=p=>{
     let need=Math.ceil(p*env.length);
     for(let i=0;i<counts.length;i++){need-=counts[i];if(need<=0)return i-120;}
     return 0;
   };
   const floor=q(.10),speech=q(.95),peak=q(.999);
   // A quiet floor plus 2 dB, with a safety gap below the upper tail.
   // Near digital silence, avoid reacting to dither. With continuous
   // noise and no separation the proposed level stays below that noise.
   const auto=bound(Math.min(Math.max(-68,floor+2),speech-14),-78,-32);
   return {floor,speech,peak,auto};
 }
 function union(points,duration){
   const out=[];
   for(const {a,b} of points.slice().sort((x,y)=>x.a-y.a)){
     ok(integer(a)&&integer(b)&&a<b,'interval');
     const l=bound(a,0,duration),u=bound(b,0,duration);
     if(l>=u)continue;
     const last=out.at(-1);
     if(last&&l<=last.b)last.b=Math.max(last.b,u);
     else out.push({a:l,b:u});
   }
   return out;
 }
 function locks(duration,doc,notes){
   const pts=[];
   if(doc)for(const {a,b} of doc.cues){
     ok(a<duration&&b<=duration,'longCue');
     pts.push({a:a-120,b:b+120});
   }
   for(const {ms} of notes){
     ok(ranges(ms,0,duration-1),'marker');
     pts.push({a:ms-1000,b:ms+1000});
   }
   return union(pts,duration);
 }
 function gcd(a,b){while(b)[a,b]=[b,a%b];return a;}
 function pauses(env,duration,rate,raw,protect=[],stats=levels(env)){
   const cfg=config(raw),gate=cfg.threshold??stats.auto;
   // Preserve longer edges when a raised floor may mask quiet word tails.
   const keep=cfg.keep??Math.min(cfg.minimum-100,stats.floor>-48?1200:stats.floor>-69?900:600);
   ok(ranges(duration,1,10800000)&&env.length===Math.ceil(duration/10),'duration');
   ok(ranges(rate,8000,96000),'rate');
   // Use the smallest integral number of ms which also lands on a sample.
   // For 44.1 kHz that is 10 ms and for 11.025 kHz it is 40 ms.
   const unit=1000/gcd(1000,rate);
   const safe=union(protect,duration),list=[];
   let start=-1,j=0,quiet=0;
   const piece=(from,to)=>{
     if(to-from<cfg.minimum)return;
     const a=Math.ceil((from+keep/2)/unit)*unit,b=Math.floor((to-keep/2)/unit)*unit;
     if(b-a<80)return;
     let high=-120,raised=0,run=0;
     for(let k=Math.floor(a/10);k<Math.ceil(b/10);k++){
       const v=env[k];high=Math.max(high,v);
       run=v>Math.max(gate-6,stats.floor+1.5)?run+1:0;
       raised=Math.max(raised,run);
     }
     const risk=raised>=4;
     list.push({from,to,a,b,high:Math.round(high),risk,key:a+'-'+b});
   };
   const interval=(a,b)=>{
     if(b-a<cfg.minimum)return;
     quiet++;
     while(j<safe.length&&safe[j].b<=a)j++;
     for(let i=j; i<safe.length&&safe[i].a<b;i++){
       const guard=safe[i];
       piece(a,Math.min(b,guard.a));
       a=Math.max(a,guard.b);
     }
     piece(a,b);
   };
   let heard=0;
   for(let i=0;i<env.length;i++){
     if(env[i]<gate){if(start<0)start=i*10;}
     else{
       heard++;
       if(start>=0){interval(start,i*10);start=-1;}
     }
   }
   if(start>=0)interval(start,duration);
   const uncertain=heard<Math.min(10,Math.ceil(env.length*.3))||stats.peak<-78;
   return {gate,keep,stats,protect:safe,quiet,uncertain,items:uncertain?[]:list,cfg};
 }
 // Last record whose key is at or before the requested time.
 function index(list,key,t){
   let lo=0,hi=list.length;
   while(lo<hi){
     const mid=(lo+hi)>>>1;
     if(list[mid][key]<=t)lo=mid+1;else hi=mid;
   }
   return lo-1;
 }
 function timeline(duration,chosen){
   ok(ranges(duration,1,10800000),'duration');
   const cuts=[],segments=[];
   let saved=0,start=0;
   for(const {a,b} of chosen){
     ok(ranges(a,start+1,duration-1)&&ranges(b,a+1,duration-1),'interval');
     segments.push({a:start,b:a,u:start-saved,v:a-saved});
     const at=a-saved;
     saved+=b-a;
     cuts.push({a,b,at,saved});
     start=b;
   }
   const length=duration-saved;
   segments.push({a:start,b:duration,u:start-saved,v:length});
   function forward(ms){
     ok(ranges(ms,0,duration),'time');
     const cut=cuts[index(cuts,'a',ms)];
     if(cut&&ms<cut.b)return {ms:cut.at,cut};
     return {ms:ms-(cut?.saved||0),cut:null};
   }
   function back(ms){
     ok(ranges(ms,0,length),'time');
     const cut=cuts[index(cuts,'at',ms)];
     // A splice has two neighbours. Seek forward to the next retained
     // sample, also return the earlier end for the time lookup display.
     return {ms:ms+(cut?.saved||0),cut:cut?.at===ms?cut:null};
   }
   return {duration,length,saved,segments,cuts,forward,back};
 }
 function select(duration,items,decisions={}){
   const rows=items.map(r=>({...r,skip:decisions[r.key]??!r.risk}));
   for(const r of rows)ok(typeof r.skip==='boolean','decision');
   const map=timeline(duration,rows.filter(r=>r.skip));
   return {rows,map};
 }
 function captions(doc,map){
   const rows=doc.cues.map(c=>{
     const a=map.forward(c.a).ms,b=map.forward(c.b).ms;
     ok(b-a===c.b-c.a,'caption');
     return {a,b,marks:c.marks.map(t=>map.forward(t).ms)};
   });
   return T.write(doc,{rows,errors:0,kept:rows.length});
 }
 function markers(text,duration){
   ok(typeof text==='string'&&text.length<=200000&&!/[\0\ufffd]/.test(text),'notes');
   const notes=[];
   const lines=text.replace(/^\ufeff/,'').split(/\r?\n|\r/);
   for(const [i,line] of lines.entries()){
     if(!line.trim())continue;
     const m=/^\s*(?:\[|【)?((?:\d{1,3}:)?\d{1,2}:\d{2}(?:[.,]\d{1,3})?)(?:\]|】)?(?:\s+(.+?))?\s*$/.exec(line);
     try{
       ok(m,'notes');
       const ms=T.time(m[1]);
       ok(ms<duration&&m[2]?.length!==0&&(m[2]||'').length<=300,'marker');
       notes.push({ms,label:m[2]||''});
     }catch{throw Object.assign(Error('marker'),{line:i+1});}
   }
   ok(notes.length<=2000,'notes');
   return notes.sort((a,b)=>a.ms-b.ms);
 }
 function noteText(notes,map){
   return notes.map(n=>'['+T.clock(map?map.forward(n.ms).ms:n.ms)+']'+(n.label?' '+n.label:'')).join('\n');
 }
 function csv(map){
   const rows=['action,source_start_ms,source_end_ms,review_start_ms,review_end_ms'];
   map.segments.forEach(({a,b,u,v},i)=>{
     rows.push(['keep',a,b,u,v].join(','));
     const cut=map.cuts[i];
     if(cut)rows.push(['skip',cut.a,cut.b,cut.at,cut.at].join(','));
   });
   return rows.join('\r\n')+'\r\n';
 }
 function pack(hash,raw,notes,doc,decisions){
   return JSON.stringify({app:'CampusKit/gap',version:1,hash,settings:config(raw),
     notes:noteText(notes),subtitles:doc?.raw||'',decisions});
 }
 function restore(text,hash,src){
   ok(typeof text==='string'&&text.length<9400000,'project');
   let value;try{value=JSON.parse(text);}catch{throw Error('project');}
   ok(value?.app==='CampusKit/gap'&&value.version===1&&typeof value.subtitles==='string','project');
   ok(hash&&hash===value.hash,'identity');
   const cfg=config(value.settings),notes=markers(value.notes,src.duration);
   const doc=value.subtitles?T.parse(value.subtitles):null;
   const result=pauses(src.env,src.duration,src.rate,cfg,locks(src.duration,doc,notes),src.stats);
   const keys=new Set(result.items.map(r=>r.key)),decisions=Object.create(null);
   ok(value.decisions&&typeof value.decisions==='object'&&!Array.isArray(value.decisions),'project');
   for(const [k,v] of Object.entries(value.decisions)){
     ok(keys.has(k)&&typeof v==='boolean','decision');
     decisions[k]=v;
   }
   return {cfg,notes,doc,result,decisions};
 }
 return {levels,defaults,config,locks,pauses,timeline,select,captions,markers,noteText,csv,pack,restore,union,index};
})();
if(typeof module!=='undefined')module.exports=GapPlan;
