'use strict';
const ReviewOut=((K,C,Cal)=>{
 const example=()=>{
   const p=C.create('2027-01-04');
   p.cap=2;
   p.custom={'2027-01-06':'19:00-19:50'};
   p.busy=[[1140,1180],[3*1440+1140,3*1440+1230]];
   p.topics=[
     ['高等数学','定积分换元',5,2,3],
     ['高等数学','无穷级数',5,2,2],
     ['操作系统','进程调度',7,2,3],
     ['操作系统','虚拟内存',7,1,2],
     ['大学英语','长难句精读',9,2,1],
     ['大学英语','写作提纲',9,2,2]
   ].map(([course,label,day,rounds,priority],i)=>({id:'example'+i,course,label,exam:K.addDay(p.start,day),rounds,priority,skip:[],done:[]}));
   return p;
 };
 const stamp=(s,minutes)=>K.midnight(s.date)+minutes*60000;
 const when=s=>K.time(s.begin)+'–'+K.time(s.end);
 const task=(round,total)=>total===1?'闭卷自测':round===1?'回忆要点':round===total?'限时自测':'重做易错题';
 function calendar(z,showNames=false,alarm,now=Date.now()){
   const events=z.days.flatMap(d=>d.sessions.map(s=>{
     const t=z.p.topics[s.index];
     return {id:K.randomId(),
       title:showNames?t.course+' · '+t.label:'复习时段',
       note:showNames?'第 '+s.round+' / '+t.rounds+' 次 · '+task(s.round,t.rounds)+'\n考试日 '+t.exam:'',
       start:stamp(s,s.begin),end:stamp(s,s.end),reminder:alarm};
   }));
   if(!events.length)throw Error('当前没有待复习的安排');
   return Cal.calendar(events,now);
 }
 function report(z){
   const {p}=z;
   const lines=['CampusKit 复习倒排 · 北京时间',
     '从 '+p.from+' '+p.after+' 起，每段 '+p.duration+' 分钟，段间至少 '+p.rest+' 分钟，每日最多 '+p.cap+' 段。',
     '考前额外留空 '+p.buffer+' 天。'+(p.allExams?'其他科目的考试日也不安排复习。':'各科只避开自身考试日及之后的日期。'),
     '共 '+z.total+' 次，已完成 '+z.done+' 次，待复习 '+z.assigned+' 次，仍缺 '+z.short+' 次。'];
   if(p.partial)lines.push('日历导入有未解析项，请核对原课表。');
   lines.push('','章节进度');
   for(const [i,t] of p.topics.entries()){
     lines.push(t.course+' · '+t.label+'　考试日 '+t.exam+'　已完成 '+t.done.length+' / '+t.rounds+'　已排 '+z.stats[i].planned+'　缺 '+z.stats[i].missing);
   }
   if(z.bottleneck){
     const b=z.bottleneck;
     lines.push('','时间不足的章节',...b.topics.map(i=>p.topics[i].course+' · '+p.topics[i].label),
       '还需 '+b.demand+' 次。每天每章最多一次，按目前可用时间合计最多 '+b.capacity+' 次。');
   }
   for(const d of z.days){
     if(!d.recorded.length&&!d.sessions.length&&!d.exam.length)continue;
     lines.push('',d.date+' '+K.week(d.date)+(d.exam.length?'　考试 · '+d.exam.join('、'):''));
     const items=d.sessions.map(s=>{
       const t=p.topics[s.index];
       return {begin:s.begin,text:'[ ] '+when(s)+' '+t.course+' · '+t.label+' · 第 '+s.round+' / '+t.rounds+' 次 · '+task(s.round,t.rounds)};
     });
     for(const s of d.recorded){
       const t=p.topics.find(x=>x.id===s.id);
       items.push({begin:s.begin,text:'[已完成] '+when(s)+' '+t.course+' · '+t.label});
     }
     lines.push(...items.sort((a,b)=>a.begin-b.begin).map(x=>x.text));
   }
   lines.push('','考试日来自手工输入，请自行核对考场、时间与复习进度。','');
   return lines.join('\r\n');
 }
 return {example,calendar,report,when,task};
})(typeof module!=='undefined'?require('../shared/common.js'):Kit,typeof module!=='undefined'?require('./clock.js'):ReviewClock,typeof module!=='undefined'?require('../shared/calendar.js'):Calendar);
if(typeof module!=='undefined')module.exports=ReviewOut;
