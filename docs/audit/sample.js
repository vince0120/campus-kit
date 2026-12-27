'use strict';
const AuditSample=((S,X,A,C)=>{
 const bells=['08:00-08:45','08:55-09:40','10:00-10:45','10:55-11:40','14:00-14:45','14:55-15:40',
   '16:00-16:45','16:55-17:40','19:00-19:45','19:55-20:40','20:50-21:35','21:40-22:25'].join('\n');
 function demo(en=false){
   const input={start:'2027-03-01',weeks:8,even:false,bells,moves:'2027-03-16 | 2027-03-20',alias:''};
   const names=en?['Calculus','English','Physics Lab','Algorithms','Design Basics']:['高等数学','大学英语','普通物理实验','算法设计','设计基础'];
   const lines=[
     en?['Course','Day','Periods','Weeks','Room']:['课程名称','星期','节次','上课周次','教室'],
     [names[0],en?'Mon':'周一','1-2',en?'1-4 (odd),6':'1-4(单),6','A 305'],
     [names[1],en?'Tue':'周二','3-4','1-8','B 207'],
     [names[2],en?'Thu':'周四','5-6',en?'Even':'双周','L 106'],
     [names[3],en?'Wed':'周三','7-8','1-8','C 201'],
     [names[4],en?'Fri':'周五','9-10',en?'3-7':'第3-7周(每周)','D 402']
   ];
   const tsv=lines.map(row=>row.join('\t')).join('\r\n');
   const source=S.records(X.delimited(tsv),0);
   const events=S.compile(source,new Map(),A.term(input)).events;
   const current=[];
   for(const e of events){
     if(e.title===names[0]&&e.week===6)continue;
     const copy={...e};
     if(e.title===names[2]&&e.week===6)copy.location='L 108';
     if(e.title===names[4]&&e.week===5){copy.start+=30*60000;copy.end+=30*60000;}
     current.push(copy);
     if(e.title===names[3]&&e.week===3)current.push(copy);
   }
   const cal=C.calendar(current.map((e,i)=>({...e,id:'example-'+i})),Date.UTC(2027,1,20));
   return {source,input,tsv,cal};
 }
 function grid(en=false){
   return (en?[
     ['Period','Mon','Tue','Wed','Thu','Fri'],
     ['1-2','Calculus|1-4 (odd),6|A 305','','','',''],
     ['3-4','','English|1-8|B 207','','',''],
     ['5-6','','','','Physics Lab|even|L 106',''],
     ['7-8','','','Algorithms|1-8|C 201','',''],
     ['9-10','','','','','Design Basics|3-7|D 402']
   ]:[
     ['节次','星期一','星期二','星期三','星期四','星期五'],
     ['1-2','高等数学|1-4(单),6|A 305','','','',''],
     ['3-4','','大学英语 1-8（周）[03-04节] @ B 207','','',''],
     ['5-6','','','','普通物理实验|双周|L 106',''],
     ['7-8','','','算法设计|1-8|C 201','',''],
     ['9-10','','','','','设计基础|第3-7周(每周)|D 402']
   ]).map(row=>row.join('\t')).join('\r\n');
 }
 return {demo,grid,bells};
})(typeof module!=='undefined'?require('./sheet.js'):AuditSheet,typeof module!=='undefined'?require('../changes/workbook.js'):ExamSheet,
 typeof module!=='undefined'?require('./rules.js'):AuditRules,typeof module!=='undefined'?require('../shared/calendar.js'):Calendar);
if(typeof module!=='undefined')module.exports=AuditSample;
