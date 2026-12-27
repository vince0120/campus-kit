'use strict';
const Term=((K)=>{
 const {midnight,weekday,addDay,DAY,time,date}=K;
 const assert=(x,err)=>{if(!x)throw Error(err);};
 const norm=v=>v.normalize('NFKC').trim();
 const field=(v,max,label)=>{
   assert(typeof v==='string'&&v.trim()&&v.trim().length<=max&&!/[\x00-\x1f\u202a-\u202e]/u.test(v),label+'需填写 1–'+max+' 个字符');
   return norm(v);
 };
 const mil=60000;
 function clock(str,end=false){
   assert(typeof str==='string','请指定时刻');
   const m=/^(\d{1,2}):(\d{2})$/.exec(norm(str));
   assert(m&&Number(m[2])<60&&(Number(m[1])<24||end&&m[1]==='24'&&m[2]==='00'),'请用 08:00 这样的时刻');
   return +m[1]*60+(+m[2]);
 }
 function parseWeeks(raw,weeks){
   let text=norm(raw).replace(/\s/g,'').replace(/星期|教学周|第|周/g,'').replace(/[()（）]/g,'').replace(/[、，]/g,',').replace(/[～~–—至]/g,'-');
   if(text==='每'||text==='全'||text==='全部'||text==='*')text='1-'+weeks;
   if(text==='单'||text==='双')text='1-'+weeks+text;
   const active=new Set();
   for(const part of text.split(',')){
     const m=/^(\d{1,2})(?:-(\d{1,2}))?([单双])?$/.exec(part);
     assert(m,'周次可写 1-16、1-15单、双周或 1-4,7,9-12');
     const a=+m[1],b=Number(m[2]||a);
     assert(a>=1&&b>=a&&b<=weeks,'周次超出本学期的 1–'+weeks+' 周');
     for(let i=a;i<=b;i++)if(!m[3]||(i%2===1)===(m[3]==='单'))active.add(i);
   }
   assert(active.size>0,'这条周次规则没有对应日期');
   return [...active].sort((a,b)=>a-b);
 }
 function parseDay(v){
   const d=norm(v).replace(/^(周|星期|礼拜)/,'').replace('天','日');
   const days='一二三四五六日';
   assert(/^[1-7一二三四五六日]$/.test(d),'请使用周一至周日或 1 至 7');
   return Number(d)||days.indexOf(d)+1;
 }
 function options(raw){
   assert(raw&&typeof raw==='object','请检查学期设置');
   const {start,weeks,gap,early,priority,exceptions=''}=raw;
   assert(typeof start==='string'&&weekday(start)===1,'开学第一周请选周一');
   assert(Number.isInteger(weeks)&&weeks>=1&&weeks<=25,'学期长度限 1–25 周');
   assert(Number.isInteger(gap)&&gap>=0&&gap<=300,'跨校区通勤时间限 0–300 分钟');
   const cutoff=clock(early);
   assert(['early','days','travel','idle'].includes(priority),'请选择排序目标');
   assert(typeof exceptions==='string'&&exceptions.length<=12000,'调课表过长');
   const first=midnight(start),stop=first+weeks*7*DAY;
   assert(date(stop).slice(0,4)<='2199','学期结束日期请设在 2200 年以前');
   const mapping=Array.from({length:weeks*7},(_,i)=>i),changed=new Set();
   const offset=x=>{
     const i=(midnight(x)-first)/DAY;
     assert(i>=0&&i<mapping.length,'调课日期不在学期内 · '+x);return i;
   };
   for(const line of exceptions.split(/\r?\n/).map(x=>x.trim()).filter(Boolean)){
     const parts=line.split(/[\s|,，]+/);
     assert(parts.length===2,'调课每行写实际日期，再写“休”或原课表日期');
     const i=offset(parts[0]);assert(!changed.has(i),'同一实际日期被设置了两次 · '+parts[0]);changed.add(i);
     mapping[i]=/^(休|停课|放假)$/.test(parts[1])?-1:offset(parts[1]);
   }
   return {start,weeks,gap,early:time(cutoff),priority,exceptions,first,stop,mapping,cutoff};
 }
 function parse(text,cfg){
   assert(typeof text==='string'&&text.length<=48000,'请将课表限制在 48000 字以内');
   const groups=new Map(),sections=[],lines=text.replace(/^\uFEFF/,'').split(/\r?\n/);
   let lessons=0;
   for(let j=0;j<lines.length;j++){
     const line=norm(lines[j]);
     if(!line||line.startsWith('#'))continue;
     try{
       const parts=line.split(line.includes('\t')?/\t/:line.includes('|')?/\|/:/\s+/).map(x=>x.trim());
       if(!lessons&&/^(课程|课程名|课程名称)$/.test(parts[0])&&/^(班号|班级|教学班)$/.test(parts[1]))continue;
       assert(parts.length>=5&&parts.length<=7,'请按“课程 | 班号 | 星期 | 起止时间 | 周次 | 校区 | 教室”填写');
       const course=field(parts[0],44,'课程'),code=field(parts[1],25,'班号');
       const day=parseDay(parts[2]);
       const times=parts[3].split(/[-~～–—至]/).map(x=>x.trim());assert(times.length===2,'每一行只填一个起止时间段');
       const from=clock(times[0]),to=clock(times[1],true);assert(to>from,'结束时刻应晚于开始时刻，不支持跨日课程');
       const weeks=parseWeeks(parts[4],cfg.weeks);
       const campus=parts[5]&&parts[5]!=='-'?field(parts[5],24,'校区'):'';
       const room=parts[6]&&parts[6]!=='-'?field(parts[6],44,'教室'):'';
       if(!groups.has(course))groups.set(course,{name:course,options:[]});
       const g=groups.get(course);
       let sec=g.options.find(o=>o.code===code);
       if(!sec){
         sec={course,code,id:sections.length,lessons:[],slots:[]};
         g.options.push(sec);sections.push(sec);
       }
       const l={course,code,campus,room,from,to,day,weeks,line:j+1};
       sec.lessons.push(l);lessons++;
       for(let actual=0;actual<cfg.mapping.length;actual++){
         const orig=cfg.mapping[actual],week=Math.floor(orig/7)+1;
         if(orig<0||orig%7+1!==day||!weeks.includes(week))continue;
         const at=cfg.first+actual*DAY;
         sec.slots.push({...l,actual,orig,week,start:at+from*mil,end:at+to*mil});
       }
     }catch(e){throw Error('第 '+(j+1)+' 行 · '+e.message);}
     assert(groups.size<=20&&sections.length<=100&&lessons<=160,'最多 20 门课程、100 个教学班、160 行上课安排');
   }
   assert(groups.size,'请先填写备选课程');
   for(const s of sections)s.slots.sort((a,b)=>a.start-b.start||a.end-b.end);
   return {groups:[...groups.values()],sections};
 }
 function clash(a,b,gap){
   if(a.actual!==b.actual)return null;
   if(a.start>b.start)return clash(b,a,gap);
   const free=(b.start-a.end)/mil;
   const cross=a.campus&&b.campus&&a.campus!=='线上'&&b.campus!=='线上'&&a.campus!==b.campus;
   if(free<0)return {kind:'overlap',a,b,free};
   if(cross&&free<gap)return {kind:'travel',a,b,free};
   return null;
 }
 function conflicts(sa,sb,gap){
   let begin=0;
   for(const a of sa.slots){
     while(begin<sb.slots.length&&sb.slots[begin].actual<a.actual)begin++;
     for(let k=begin;k<sb.slots.length&&sb.slots[k].actual===a.actual;k++){
       const b=sb.slots[k];if(a===b)continue;
       const issue=clash(a,b,gap);if(issue)return issue;
     }
   }
   return null;
 }
 function busySlots(list,cfg){
   assert(Array.isArray(list)&&list.length<=20000,'忙碌时间超过限制');
   const merged=[];
   for(const e of list.map(x=>{
     assert(Number.isSafeInteger(x?.start)&&Number.isSafeInteger(x?.end)&&x.start<x.end&&x.end>cfg.first&&x.start<cfg.stop,'已有日程与开学日不符，请重新导入');
     return {start:x.start,end:x.end};
   }).sort((a,b)=>a.start-b.start)){
     const last=merged.at(-1);
     if(last&&last.end>=e.start)last.end=Math.max(last.end,e.end);
     else merged.push(e);
   }
   return merged;
 }
 function prepare(text,settings,busy=[]){
   const cfg=options(settings),{groups,sections}=parse(text,cfg),taken=busySlots(busy,cfg);
   const self=new Map(),pairs=sections.map(()=>new Map());
   for(const a of sections){
     if(!a.slots.length)self.set(a.id,{kind:'empty',section:a});
     const err=conflicts(a,a,cfg.gap);
     if(err)self.set(a.id,err);
     let i=0;
     for(const slot of a.slots){
       while(i<taken.length&&taken[i].end<=slot.start)i++;
       if(i<taken.length&&taken[i].start<slot.end){
         self.set(a.id,{kind:'busy',a:slot});break;
       }
     }
     for(const b of sections){
       if(b.id>=a.id)break;
       if(b.course===a.course)continue;
       const error=conflicts(a,b,cfg.gap);
       if(error){pairs[a.id].set(b.id,error);pairs[b.id].set(a.id,error);}
     }
   }
   return {cfg,groups,sections,taken,self,pairs};
 }
 function describe(issue,cfg){
   const fmt=a=>a.course+' '+a.code+' '+time(a.from)+'–'+time(a.to)+(a.campus?' '+a.campus:'');
   const {a,b,kind,free}=issue;
   if(kind==='empty')return issue.section.course+' '+issue.section.code+' 在调课后没有上课日期';
   const day=date(a.start),prefix=day+'（第 '+(Math.floor(a.actual/7)+1)+' 周）· ';
   if(kind==='busy')return prefix+fmt(a)+' 与已导入的忙碌时段重叠';
   return prefix+fmt(a)+' 和 '+fmt(b)+(kind==='overlap'?' 时间重叠':' 只间隔 '+free+' 分钟，跨校区需 '+cfg.gap+' 分钟，还差 '+(cfg.gap-free)+' 分钟');
 }
 function calendar(plan,uid,reminder){
   return plan.picks.flatMap(o=>o.slots.map(a=>({
     title:a.course+' · '+a.code,location:[a.campus,a.room].filter(Boolean).join(' '),
     start:a.start,end:a.end,id:'term-'+uid+'-'+a.line+'-'+a.actual,
     note:'第 '+(Math.floor(a.actual/7)+1)+' 周'+(a.actual===a.orig?'':'，按原第 '+a.week+' 周周'+'一二三四五六日'[a.day-1]+' 上课'),reminder
   }))).sort((a,b)=>a.start-b.start);
 }
 function project(text,settings,busy,locks,uid,shownWeek){
   const {start,weeks,gap,early,priority,exceptions}=options(settings);
   return {format:'CampusKit/plan/1',text,settings:{start,weeks,gap,early,priority,exceptions},
     busy:busy.map(({start,end})=>({start,end})),locks:[...locks],uid,shownWeek};
 }
 function restore(data){
   assert(data?.format==='CampusKit/plan/1'&&typeof data.uid==='string'&&/^[0-9a-f]{16}$/.test(data.uid),'请选择选课拼图保存的 JSON 方案');
   const p=prepare(data.text,data.settings,data.busy);
   assert(Array.isArray(data.busy)&&Array.isArray(data.locks)&&data.locks.length<=p.groups.length,'请检查方案中的忙碌时间或指定班级');
   const locks=new Map();
   for(const pair of data.locks){
     assert(Array.isArray(pair)&&pair.length===2,'班号记录格式无效');
     const [name,id]=pair,g=p.groups.find(x=>x.name===name);
     assert(g&&!locks.has(name)&&(id===-1||g.options.some(x=>x.id===id)),'请检查指定的教学班');
     locks.set(name,id);
   }
   assert(Number.isInteger(data.shownWeek)&&data.shownWeek>=1&&data.shownWeek<=p.cfg.weeks,'教学周无效');
   return {p,text:data.text,locks,uid:data.uid,shownWeek:data.shownWeek};
 }
 return {clock,parseWeeks,parseDay,options,parse,clash,conflicts,prepare,describe,calendar,project,restore};
})(typeof module!=='undefined'?require('../shared/common.js'):Kit);
if(typeof module!=='undefined')module.exports=Term;
