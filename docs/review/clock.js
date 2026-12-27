'use strict';
const ReviewClock=((K,Cal)=>{
 const {midnight,DAY,weekday,addDay}=K;
 const horizon=56,limit=30;
 const check=(v,msg)=>{if(!v)throw Error(msg);};
 const integer=(n,a,b,msg)=>{check(Number.isInteger(n)&&n>=a&&n<=b,msg);return n;};
 const name=(s,n)=>{check(typeof s==='string'&&s.trim()&&s.length<=n&&!/[\x00-\x1f\u202a-\u202e\u2066-\u2069]/.test(s),'请缩短或补全课程和章节名称');return s.trim();};
 const dayIndex=(start,value)=>{
   check(typeof value==='string'&&/^\d{4}-\d\d-\d\d$/.test(value),'请选择有效日期');
   return Math.round((midnight(value)-midnight(start))/DAY);
 };
 function minutes(s,last=false){
   const m=/^(\d{1,2}):(\d{2})$/.exec(s);
   check(m&&(+m[1]<24&&+m[2]<60||last&&+m[1]===24&&+m[2]===0),'时间请用 08:30 这样的写法');
   return Number(m[1])*60+Number(m[2]);
 }
 function ranges(s){
   check(typeof s==='string'&&s.length<=230,'请填写每日可用时段');
   const str=s.normalize('NFKC').trim().replace(/\s*(?:-|–|—|~|至)\s*/g,'-');
   if(!str)return [];
   const list=str.split(/[,;、\s]+/).map(piece=>{
     const pair=piece.split('-');
     check(pair.length===2,'时段请按 09:00-10:30 19:00-21:00 填写');
     const a=minutes(pair[0]),b=minutes(pair[1],true);
     check(a<b,'结束须晚于开始，跨午夜的时段请拆成两天');return [a,b];
   }).sort((a,b)=>a[0]-b[0]);
   check(list.length<=8,'每天最多 8 个时段');
   for(let i=1;i<list.length;i++)check(list[i-1][1]<=list[i][0],'可用时段有重叠，请检查');
   return merge(list);
 }
 const format=list=>list.map(x=>x.map(K.time).join('-')).join(' ');
 function merge(list){
   const out=[];
   for(const [a,b] of [...list].sort((x,y)=>x[0]-y[0])){
     const last=out.at(-1);
     if(last&&a<=last[1])last[1]=Math.max(last[1],b);
     else out.push([a,b]);
   }
   return out;
 }
 function subtract(windows,blocked){
   const out=[];
   for(const [lo,hi] of windows){
     let a=lo;
     for(const [u,v] of blocked){
       if(v<=a)continue;
       if(u>=hi)break;
       if(u>a)out.push([a,u]);
       a=Math.max(a,v);
       if(a>=hi)break;
     }
     if(a<hi)out.push([a,hi]);
   }
   return out;
 }
 // Earliest finishing interval first gives maximum capacity for equal lengths.
 // Keep the requested break even across two nearby availability windows.
 function packing(windows,duration,rest){
   const slots=[];let earliest=0;
   for(const [a,b] of windows){
     for(let t=Math.max(a,earliest);t+duration<=b;t+=duration+rest){
       slots.push([t,t+duration]);earliest=t+duration+rest;
     }
   }
   return slots;
 }
 function validate(raw){
   check(raw?.schema==='CampusKit/review/1','请选择复习倒排导出的 JSON');
   const {start,from,after}=raw;
   check(typeof start==='string'&&start>='2000-01-01'&&start<='2099-10-31','请选择有效的计划起点');midnight(start);
   const index=(s,min=0,max=horizon-1)=>integer(dayIndex(start,s),min,max,'日期超出八周范围');
   index(from);minutes(after);check(typeof after==='string','请确认开始时刻');
   const duration=integer(raw.duration,10,120,'每段学习 10 至 120 分钟');
   const rest=integer(raw.rest,0,60,'段间休息为 0 至 60 分钟');
   const cap=integer(raw.cap,1,12,'每天最多安排 1 至 12 次');
   const buffer=integer(raw.buffer,0,7,'考前额外留空 0 至 7 天');
   check(Array.isArray(raw.week)&&raw.week.length===7,'请设置每周可用时间');
   const week=raw.week.map(s=>format(ranges(s)));
   const custom={};check(raw.custom&&typeof raw.custom==='object'&&!Array.isArray(raw.custom),'单日设置格式有误');
   for(const [date,r] of Object.entries(raw.custom)){index(date);custom[date]=format(ranges(r));}
   check(Array.isArray(raw.busy)&&raw.busy.length<=20000,'请检查课表数据量');
   const busy=merge(raw.busy.map(item=>{
     check(Array.isArray(item)&&item.length===2&&item.every(Number.isInteger)&&item[0]>=0&&item[1]<=1440*horizon&&item[0]<item[1],'课表忙碌时段无效');
     return item;
   }));
   check(Array.isArray(raw.topics)&&raw.topics.length<=limit,'最多安排 30 个章节');
   const ids=new Set(),names=new Set(),occupied=new Map();
   const topics=raw.topics.map(t=>{
     check(t&&typeof t.id==='string'&&/^[a-zA-Z0-9_-]{1,36}$/.test(t.id)&&!ids.has(t.id),'章节编号重复或缺失');
     ids.add(t.id);
     const course=name(t.course,36),label=name(t.label,64),k=JSON.stringify([course,label]);
     check(!names.has(k),'同一课程下章节重名，请区分');names.add(k);
     const rounds=integer(t.rounds,1,8,'每章复习 1 至 8 次');
     const priority=integer(t.priority,1,3,'优先级有误');
     index(t.exam,1,horizon);
     check(Array.isArray(t.skip)&&t.skip.length<=horizon&&Array.isArray(t.done)&&t.done.length<=rounds,'复习次数不能少于已完成次数，请检查进度');
     const skip=[...new Set(t.skip)].sort();
     skip.forEach(d=>index(d));
     const seen=new Set();
     const done=t.done.map(v=>{
       check(v&&typeof v==='object','已完成时段有误');index(v.date);
       check(v.date<t.exam&&!seen.has(v.date)&&!skip.includes(v.date),'已完成的复习不能重复、跳过或晚于考试');
       seen.add(v.date);
       const begin=integer(v.begin,0,1439,'复习时间有误'),end=integer(v.end,begin+1,1440,'复习时间有误');
       if(!occupied.has(v.date))occupied.set(v.date,[]);
       const list=occupied.get(v.date);
       check(!list.some(([a,b])=>a<end&&b>begin),'已完成的时段有重叠');
       list.push([begin,end]);return {date:v.date,begin,end};
     }).sort((a,b)=>a.date.localeCompare(b.date));
     return {id:t.id,course,label,rounds,priority,exam:t.exam,skip,done};
   });
   return {schema:raw.schema,start,from,after:K.time(minutes(after)),duration,rest,cap,buffer,week,custom,busy,
     allExams:raw.allExams!==false,partial:raw.partial===true,topics};
 }
 function create(start,after='00:00'){
   const week=Array.from({length:7},(_,d)=>d===0||d===6?'09:00-11:00 19:00-21:00':'19:00-21:00');
   return validate({schema:'CampusKit/review/1',start,from:start,after,duration:40,rest:10,cap:3,
     buffer:0,week,custom:{},busy:[],partial:false,allExams:true,topics:[]});
 }
 function grid(p){
   const exams=new Map(),done=new Map();
   for(const t of p.topics){
     if(!exams.has(t.exam))exams.set(t.exam,new Set());
     exams.get(t.exam).add(t.course);
     for(const v of t.done){
       if(!done.has(v.date))done.set(v.date,[]);
       done.get(v.date).push({...v,id:t.id});
     }
   }
   const last=Math.max(1,...p.topics.map(t=>dayIndex(p.start,t.exam)));
   return Array.from({length:last},(_,i)=>{
     const date=addDay(p.start,i),override=Object.hasOwn(p.custom,date);
     const template=override?p.custom[date]:p.week[weekday(date)],windows=ranges(template);
     const recorded=done.get(date)||[];
     const exam=[...(exams.get(date)||[])],base=i*1440;
     const busy=p.busy.filter(([a,b])=>b>base&&a<base+1440).map(([a,b])=>[Math.max(0,a-base),Math.min(1440,b-base)]);
     const block=[...busy,...recorded.map(x=>[x.begin-p.rest,x.end+p.rest])];
     const prior=date<p.from,closed=p.allExams&&exam.length>0;
     if(date===p.from)block.push([0,minutes(p.after)]);
     const free=prior||closed?[]:subtract(windows,merge(block));
     const all=packing(free,p.duration,p.rest);
     const slots=all.slice(0,Math.max(0,p.cap-recorded.length));
     return {i,date,override,template,windows,exam,busy,prior,closed,recorded,free,raw:all.length,slots};
   });
 }
 function importICS(text,start){
   const lo=midnight(start),hi=lo+horizon*DAY;
   const {events,skipped,warnings}=Cal.readCalendar(text,lo,hi);
   const busy=merge(events.map(e=>[Math.max(0,Math.floor((e.start-lo)/60000)),Math.min(horizon*1440,Math.ceil((e.end-lo)/60000))]));
   return {busy,skipped,warnings,count:events.length};
 }
 return {horizon,limit,validate,create,dayIndex,ranges,format,merge,subtract,minutes,packing,grid,importICS};
})(typeof module!=='undefined'?require('../shared/common.js'):Kit,typeof module!=='undefined'?require('../shared/calendar.js'):Calendar);
if(typeof module!=='undefined')module.exports=ReviewClock;
