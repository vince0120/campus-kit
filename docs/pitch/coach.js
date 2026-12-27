'use strict';
const Coach=(()=>{
 const sum=a=>a.reduce((x,y)=>x+y,0),pad=n=>String(n).padStart(2,'0');
 function need(ok,msg){if(!ok)throw Error(msg);}
 const integer=(n,lo,hi,msg)=>{need(Number.isInteger(n)&&n>=lo&&n<=hi,msg);return n;};
 const word=(v,max,name,optional=false)=>{
   need(typeof v==='string'&&(optional||v.trim())&&v.length<=max&&!/[\x00-\x08\x0b-\x1f\u202a-\u202e]/.test(v),name+'需填写 '+(optional?'0':'1')+'–'+max+' 个字符');
   return v.trim();
 };
 function seconds(raw){
   const str=String(raw).trim().normalize('NFKC');
   if(/^\d{1,5}$/.test(str))return Number(str);
   const m=/^(\d{1,3}):([0-5]\d)$/.exec(str);
   need(m,'时长请写成分:秒，或直接填秒数');
   return +m[1]*60+(+m[2]);
 }
 function clock(ms,tenth=false){
   const n=Math.abs(ms),s=Math.floor(n/1000);
   return (ms<0?'−':'')+pad(Math.floor(s/60))+':'+pad(s%60)+(tenth?'.'+Math.floor(n/100)%10:'');
 }
 function plan(input){
   const title=word(input?.title,64,'题目');
   const total=integer(input.total,5,21600,'总时长限 5 秒到 360 分钟');
   const reserve=integer(input.reserve,0,total-5,'预留后必须有至少 5 秒的汇报时间');
   const budget=total-reserve;
   need(Array.isArray(input.parts)&&input.parts.length>=1&&input.parts.length<=60,'请设置 1–60 个环节');
   let last=0;
   const parts=input.parts.map((p,i)=>{
     const prefix='第 '+(i+1)+' 段 · ';
     const name=word(p?.name,42,prefix+'环节'),who=word(p.who,28,prefix+'讲者'),note=word(p.note,500,prefix+'提词',true);
     const target=integer(p.target,5,21600,prefix+'分配时长限 5 秒到 360 分钟');
     const page=integer(p.page,last+1,500,prefix+'起始页应递增，最大第 500 页');
     need(i!==0||page===1,'第一段请从第 1 页开始');
     need(typeof p.lock==='boolean',prefix+'锁定状态无效');
     last=page;
     return {name,who,note,page,target,lock:p.lock};
   });
   return {title,total,reserve,parts,budget,planned:sum(parts.map(p=>p.target))};
 }
 // Integer largest remainders with a 5 second floor. Clamp undersized shares and
 // remove them from the active pool before assigning the remaining seconds.
 function distribute(input,weights){
   const p=plan(input),alloc=p.parts.map(x=>x.lock?x.target:0);
   weights=weights??p.parts.map(x=>x.target);
   need(Array.isArray(weights)&&weights.length===alloc.length&&weights.every(x=>Number.isInteger(x)&&x>0&&x<=86400000),'请检查分配权重');
   let secs=p.budget-sum(alloc),pool=alloc.flatMap((x,i)=>x?[]:[i]);
   need(secs>=pool.length*5,'锁定时长过多，每个未锁定环节至少需要 5 秒');
   need(pool.length||!secs,'全部环节均已锁定，请先解除部分锁定');
   while(pool.length){
     const total=sum(pool.map(i=>weights[i]));
     const under=pool.filter(i=>secs*weights[i]<5*total);
     if(under.length){
       for(const i of under){alloc[i]=5;secs-=5;}
       pool=pool.filter(i=>!alloc[i]);continue;
     }
     const rem=i=>secs*weights[i]%total;
     for(const i of pool)alloc[i]=Math.floor(secs*weights[i]/total);
     const rest=secs-sum(pool.map(i=>alloc[i]));
     for(const i of pool.slice().sort((i,j)=>rem(j)-rem(i)||i-j).slice(0,rest))alloc[i]++;
     break;
   }
   return plan({...p,parts:p.parts.map((x,i)=>({...x,target:alloc[i]}))});
 }
 function pageRange(p,i,count=p.parts.at(-1).page){
   return [p.parts[i].page,(p.parts[i+1]?.page||count+1)-1];
 }
 const compatible=(a,b)=>a.title===b.title&&a.parts.length===b.parts.length&&a.parts.every((x,i)=>{
   const y=b.parts[i];return x.name===y.name&&x.who===y.who&&x.page===y.page;
 });
 // Edges hold accumulated active time. Rendering never advances the counter.
 class Session{
   constructor(input){
     this.p=plan(input);
     this.phase='ready';this.edges=[0];this.frozen=0;this.started=0;this.last=0;
   }
   get index(){return Math.min(this.edges.length-1,this.p.parts.length-1);}
   elapsed(now){
     if(this.phase!=='running')return this.frozen;
     need(Number.isFinite(now),'计时器时间无效');
     this.last=Math.max(this.last,Math.round(now));
     return Math.min(86400000,this.frozen+this.last-this.started);
   }
   start(now){
     need(this.phase==='ready'||this.phase==='paused','计时已经开始或结束');
     need(Number.isFinite(now),'计时器时间无效');
     this.started=this.last=Math.round(now);this.phase='running';
   }
   pause(now){
     need(this.phase==='running','请先开始计时');
     this.frozen=this.elapsed(now);this.phase='paused';
   }
   advance(now){
     need(this.phase==='running'||this.phase==='paused','请先开始计时');
     const ms=this.elapsed(now);
     need(ms-this.edges.at(-1)>=100,'本段尚不足 0.1 秒，请稍后再试');
     this.edges.push(ms);
     if(this.edges.length>this.p.parts.length){
       this.frozen=ms;this.phase='done';
     }
   }
   undo(){
     need(this.edges.length>1&&this.phase!=='done','没有可以撤销的交接');
     this.edges.pop();
   }
   view(now){
     const ms=this.elapsed(now),i=this.index,x=this.p.parts[i];
     return {ms,i,into:ms-this.edges[i],remaining:this.p.budget*1000-ms,
       local:x.target*1000-ms+this.edges[i],deadline:sum(this.p.parts.slice(0,i+1).map(y=>y.target))*1000-ms};
   }
   record(){
     need(this.phase==='done','请完成所有环节');
     return record({p:this.p,durations:this.edges.slice(1).map((x,i)=>x-this.edges[i])});
   }
 }
 function record(data){
   const p=plan(data?.p),d=data.durations;
   need(Array.isArray(d)&&d.length===p.parts.length&&d.every(x=>Number.isInteger(x)&&x>=100)&&sum(d)<=86400000,'彩排时长有误');
   return {p,durations:d.slice()};
 }
 function summarize(input,prior){
   const {p,durations}=record(input),actual=sum(durations),goal=p.budget*1000;
   const speakers=new Map();let edge=0;
   const priorOK=prior&&compatible(p,prior.p);
   const parts=p.parts.map((x,i)=>{
     const target=x.target*1000,ms=durations[i];
     const who=speakers.get(x.who)||{name:x.who,target:0,ms:0};
     who.target+=target;who.ms+=ms;speakers.set(x.who,who);
     const part={...x,target,ms,delta:ms-target,start:edge,end:edge+ms,change:priorOK?ms-prior.durations[i]:null};
     edge+=ms;return part;
   });
   const most=parts.filter(x=>x.delta>0).sort((x,y)=>y.delta-x.delta)[0]||null;
   return {p,actual,over:actual-goal,parts,speakers:[...speakers.values()],most,change:priorOK?actual-sum(prior.durations):null};
 }
 function project(p,history){
   need(Array.isArray(history)&&history.length<=30,'彩排历史最多 30 轮');
   return {format:'CampusKit/pitch/1',p:plan(p),history:history.map(record)};
 }
 function restore(input){
   need(input?.format==='CampusKit/pitch/1','请选择答辩彩排保存的 JSON 文件');
   return project(input.p,input.history);
 }
 function stamp(ms){
   const n=Math.floor(ms/1000);
   return pad(Math.floor(n/3600))+':'+pad(Math.floor(n/60)%60)+':'+pad(n%60)+','+String(ms%1000).padStart(3,'0');
 }
 function srt(input){
   const clean=s=>s.replace(/[\s\r\n]+/g,' ').replace(/-->/g,'→').replaceAll('<','＜').replaceAll('>','＞');
   return summarize(input).parts.map((x,i)=>(i+1)+'\r\n'+stamp(x.start)+' --> '+stamp(x.end)+'\r\n'+clean(x.who+' · '+x.name)+'\r\n').join('\r\n');
 }
 function report(input,previous){
   const r=summarize(input,previous);
   const d=v=>(v>0?'+':'')+clock(v,true);
   return [r.p.title+' · 彩排记录','汇报限时 '+clock(r.p.budget*1000)+'    实际 '+clock(r.actual,true)+'    差额 '+d(r.over),
     ...(r.change===null?[]:['相比上一轮 '+d(r.change)]),'','环节 / 讲者 / 计划 / 实际 / 差额',
     ...r.parts.map(x=>[x.name,x.who,clock(x.target),clock(x.ms,true),d(x.delta)].join(' / ')),
     '','讲者 / 计划 / 实际 / 差额',...r.speakers.map(x=>[x.name,clock(x.target),clock(x.ms,true),d(x.ms-x.target)].join(' / ')),''].join('\r\n');
 }
 // Caption coverage is the union of cue intervals, not speech detection. Clip
 // at each handover and never count overlapping subtitles twice.
 function coverage(input,cues,offset=0){
   const {parts}=summarize(input);
   integer(offset,-3600000,3600000,'字幕偏移量限正负 3600 秒');
   const merged=[];let last=-1;
   need(Array.isArray(cues)&&cues.length<=30000,'字幕条数异常');
   for(const {a,b,text} of cues){
     need(Number.isSafeInteger(a)&&Number.isSafeInteger(b)&&a>=last&&b>a&&typeof text==='string','请按起始时间排序字幕');
     last=a;
     const prev=merged.at(-1);
     if(prev&&prev.b>=a+offset)prev.b=Math.max(prev.b,b+offset);
     else merged.push({a:a+offset,b:b+offset});
   }
   let i=0;
   return parts.map(x=>{
     while(i<merged.length&&merged[i].b<=x.start)i++;
     let length=0;
     for(let k=i;k<merged.length&&merged[k].a<x.end;k++){
       length+=Math.min(x.end,merged[k].b)-Math.max(x.start,merged[k].a);
     }
     const first=cues.find(c=>c.b+offset>x.start&&c.a+offset<x.end);
     return {length,first:first?.text.slice(0,130)||''};
   });
 }
 return {plan,seconds,clock,distribute,pageRange,compatible,Session,record,summarize,project,restore,srt,report,coverage};
})();
if(typeof module!=='undefined')module.exports=Coach;
