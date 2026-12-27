'use strict';
// These eight studies, authors and decisions are fictional.
const ScreenSample=(()=>{
 const D=typeof module==='undefined'?ScreenDesk:require('./core.js');
 const rules={name:'到期提醒能减少大学生逾期还书吗？',
   goal:'研究对象为高校学生，比较发送和不发送提醒的情况，并记录实际逾期归还或按时归还的次数。',
   reasons:['研究对象不符','没有比较提醒方式','只调查态度或意愿','文献类型不符']};
 const rows=[
  ['新生收到借书短信后会更早还书吗？','我们将 6 个本科新生班分为短信提醒组和常规服务组。短信在借阅到期前两天发出。学期末，学生填写了归还意愿问卷。研究还收集了借阅记录，摘要只呈现问卷结果。','许岚','2025'],
  ['借阅到期前的邮件提醒与按时归还率','校图书馆将 400 位本科借阅者随机分组。比较发送邮件和不发送邮件两组在当月按时归还的比例。','邵溪','2024'],
  ['社区读者对图书馆提醒服务的评价','受访者均为社区公共图书馆读者。通过问卷比较不同提醒频率下的满意度。','罗桥','2023'],
  ['校园借阅系统增加到期推送后的跟踪研究','','余辰','2024'],
  ['大学生更愿意接收短信还是邮件？','本科生阅读三种提醒方案后评价其便利性和接受意愿。研究未开展实际借还实验。','纪言','2025'],
  ['调整逾期费用前后的还书记录','研究记录调整费用前后两组学生的还书时间，期间图书馆未开展提醒服务。','薛帆','2022'],
  ['图书借阅 App 推送对逾期率的影响','使用有推送和无推送的两组研究生账号数据，比较一个学期的实际逾期归还率。','程曦','2025'],
  ['本学期图书馆借阅提醒服务公告','图书馆发布的系统更新通知，介绍消息推送设置。','图书馆服务组','2026']
 ];
 const data=rows.map(([title,abstract,person,year],i)=>({id:'K'+String(10+i*2).padStart(4,'0'),title,abstract,
   author:[{literal:person}],year,type:'article-journal','container-title':'校园图书馆观察（虚构示例）'}));
 const make=()=>D.create([{name:'example.json',source:JSON.stringify(data)}],rules,'1c7813200910fba53191b08cd182ddaa');
 function filled(role){
   const w=D.sheet(make(),role);
   const values=role==='A'?['read','read',0,'discuss',2,1,'read',3]:[2,'read',2,'read',2,1,'read',3];
   const notes=role==='A'?['提到借阅记录，需要看正文是否报告实际归还。','','样本是社区读者。','没有摘要，需补查。']:
     ['摘要只给了意愿问卷的结果。','','只报告满意度。','题名符合，建议先取全文。'];
   values.forEach((v,id)=>D.record(w,id,{id,value:typeof v==='number'?'exclude':v,reason:typeof v==='number'?v:null,note:notes[id]||''}));
   return w;
 }
 return {make,filled,solo:()=>D.sheet(make(),'A'),joint:()=>D.combine(filled('A'),filled('B'))};
})();
if(typeof module!=='undefined')module.exports=ScreenSample;
