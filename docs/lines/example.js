'use strict';
// Song Chen, Beijing Multi-Site Air Quality, UCI, CC BY 4.0.
// https://doi.org/10.24432/C5RK5G · 2016-02-29, six station columns.
// Reordered as a wide table. Original NA entries are explicit blanks.
const LineExamples=(()=>{
 const labels=['Dingling','Shunyi','Gucheng','Dongsi','Tiantan','Wanliu'];
 const cn=['定陵','顺义','古城','东四','天坛','万柳'];
 const values=[
   [9,6,8,10,9,9,6,7,23,41,32,23,25,21,24,31,40,51,65,null,null,45,66,83],
   [11,19,11,12,12,9,7,10,9,14,8,9,13,13,17,27,39,40,49,57,70,76,78,83],
   [15,13,13,11,10,12,19,21,16,19,30,38,35,40,52,52,68,67,60,65,74,84,93,101],
   [6,8,8,13,13,9,14,8,9,9,14,16,24,38,39,48,42,55,58,53,58,62,58,56],
   [10,8,7,10,15,7,14,16,11,14,13,15,19,38,43,43,44,50,53,50,57,65,68,72],
   [8,12,11,14,10,13,11,10,12,12,20,26,26,36,36,48,51,60,54,57,60,61,62,68]
 ];
 const credit='Song Chen · UCI · doi.org/10.24432/C5RK5G · CC BY 4.0';
 function air(en){
   const rows=[[en?'Hour':'时刻',...(en?labels:cn)],...Array.from({length:24},(_,i)=>[i,...values.map(v=>v[i])])];
   return {raw:rows.map(row=>row.join(',')).join('\n'),
     title:en?'Beijing · 29 Feb 2016':'北京六站 · 2016 年 2 月 29 日',
     x:en?'Hour of day':'时刻（小时）',y:'PM₂.₅ (µg/m³)',credit:credit+(en?' · 6 sites, reshaped':' · 节选并整理')};
 }
 function lab(en){
   const names=en?['Control','Method B','Method C','Method D']:['对照组','方法 B','方法 C','方法 D'];
   const rows=['step,tag,value,wall_time'];
   [[51,62,69,75,81,84,86,87,89],[49,64,74,80,83,87,88,90,90],[51,62,68,78,86,92,93],[50,63,71,null,79,85,86,88,89.5]]
    .forEach((ys,i)=>ys.forEach((y,j)=>rows.push([j*20,names[i],y===null?'':y+'%',100+j].join(','))));
   return {raw:rows.join('\n'),title:en?'Four runs · practice data':'四次训练 · 练习数据',
     x:en?'Step':'训练步数',y:en?'Validation accuracy':'验证准确率',credit:''};
 }
 return {air,lab};
})();
if(typeof module==='object')module.exports=LineExamples;
