'use strict';
const CopyExample=(()=>{
 const Lists=typeof module==='object'?require('./manifest'):CopyList;
 const lib=typeof module==='object'?require('./vendor/sha256'):CopyHash;
 // Practice files are tiny text documents, including the actual CSV data.
 // A downloadable practice archive therefore opens with ordinary editors.
 function demo(en=false,second=false){
   const t=(a,b)=>en?b:a;
   const csv='seconds,length_mm\n0,150\n1,183\n2,179\n';
   const content=t('长度以毫米计，请保留三位有效数字。','Use millimetres. Report three significant figures.');
   const early=t('组会定在周五 15:00，A203。','Meet at 15:00 on Friday, Room A203.');
   const now=early.replace('203','305');
   const shared=t('实验室/','Lab/'),notes=t('汇报/','Talk/');
   const data=t('原始读数.csv','Readings.csv'),room=t('答辩安排.txt','Schedule.txt'),copy=t('副本/','Copies/');
   const guide=t('单位.txt','Units.txt'),summary=t('提纲.md','Outline.md');
   const source=[
     [shared+data,csv],
     [shared+guide,content],
     [notes+room,now],
     [notes+summary,t('# 汇报\n\n仪器、误差和结论。','# Talk\n\nEquipment, error and results.')],
     [copy+guide,content],
     ['README.txt',t('光学实验　第三组','Optics, team 3')]
   ];
   const target=[
     source[1],[notes+room,early],[summary,source[3][1]],source[5],
     [t('旧版/','Old/')+data,'seconds,length_mm\n0,148\n1,192\n2,181\n'],
     [t('截图说明.txt','Notes.txt'),t('图片留在原机。','Images are on the first laptop.')]
   ];
   function side(records){
     const hash=lib(),input=[],rows=[];
     for(const [path,body] of records){
       const bytes=new TextEncoder().encode(body);
       input.push({path,size:bytes.length,file:new Blob([bytes],{type:'text/plain'})});
       rows.push({path,size:bytes.length,sha256:hash(bytes)});
     }
     return {input,list:Lists.make(rows),mode:'demo'};
   }
   if(!second)return [side(source),side(target)];
   const left=side([['Lab/A.txt','Room A'],['Lab/a.txt','Room B'],['Lab/quiz.csv',csv],['Talk/plan.md','plan']]);
   const right=side([['Lab/A.txt','Room A'],['Lab/quiz.csv',csv],['Talk','plan']]);
   right.list=Lists.make(right.list.rows.map((r,i)=>i===1?{...r,sha256:null}:r));
   return [left,right];
 }
 return {demo};
})();
if(typeof module==='object')module.exports=CopyExample;
