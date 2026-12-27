'use strict';
const ExamExamples=(()=>{
 function example(en){
   const l=(cn,eg)=>en?eg:cn;
   const source=l(
    ['课程号','课程名称','教学班','考试日期','考试时间','考场','分组'],
    ['Course ID','Course','Section','Date','Time','Room','Group']
   );
   const initial=[
    ['MA101',l('高等数学 A','Calculus A'),'01','2027-01-04','09:00–11:00',l('东区 A203','East A203'),''],
    ['PH102',l('大学物理','Physics'),'01','2027-01-06','14:00–16:00',l('西区 B104','West B104'),''],
    ['EN201',l('学术英语','Academic English'),'03','2027-01-08','09:00–10:30',l('南区 D102','South D102'),''],
    ['CS215',l('数据结构','Data Structures'),'02','2027-01-09','09:00–11:00',l('机房 301','Lab 301'),'A'],
    ['CS215',l('数据结构','Data Structures'),'02','2027-01-09','09:00–11:00',l('机房 302','Lab 302'),'B'],
    ['CH105',l('普通化学','Chemistry'),'04','2027-01-12','14:00–16:00',l('东区 C310','East C310'),''],
    ['MA101',l('高等数学 A','Calculus A'),'02','2027-01-04','09:00–11:00',l('东区 A204','East A204'),'']
   ];
   const revised=[
    initial[2],
    [...initial[0].slice(0,5),l('东区 C305','East C305'),''],
    initial[4],
    [...initial[1].slice(0,3),'2027-01-07','10:00–12:00',initial[1][5],''],
    initial[6],
    [...initial[3].slice(0,5),l('机房 306','Lab 306'),'A'],
    ['EC101',l('经济学原理','Economics'),'01','2027-01-13','14:00–16:00',l('西区 A108','West A108'),'']
   ];
   const header=source.slice();header[5]=l('考试地点','Location');
   const first=['2026–2027 · '+l('秋季学期期末考试安排','Fall final exam schedule')];
   for(const entry of [...initial,...revised])if(!entry[6])entry[6]=l('全班','All');
   const order=[1,0,2,5,3,4,6];
   return [[first,source,...initial],[first,...[header,...revised].map(r=>order.map(k=>r[k]))]]
     .map(sheet=>sheet.map(row=>row.join('\t')).join('\n'));
 }
 return {example};
})();
if(typeof module!=='undefined')module.exports=ExamExamples;
