'use strict';
const NoticeDemo=(()=>{
 function studio(en){
   const url='https://campus.example/forms/';
   const zh=['设计课 · 期末汇报','展示海报　6月10日 18:00 前上传到课程平台。','原型报告　6月12日 18:00 前上传到课程平台。',
     '小组答辩　6月14日 14:00 在理科楼 A203。','每组带一份打印稿，按学号顺序入场。','附件　提交模板.docx ⟨'+url+'v1/template.docx⟩','文件名用组号和题目，正文不写姓名。'];
   const eg=['Studio · Final','Poster · Due June 10 by 6 pm online.','Report · Due June 12 by 6 pm online.',
     'Presentation · June 14 at 2 pm in Science Hall A203.','Bring one printed copy per team. Enter in student ID order.','Attachment · Template.docx ⟨'+url+'v1/template.docx⟩','Use the group number and title for the file name. Omit names in the document.'];
   const old=en?eg:zh;
   const now=[old[0],old[2].replace('12','10'),old[1].replace('10','12'),old[3].replace('203','305'),old[4],
     old[5].replace('v1/','v2/'),old[6],en?'Each group must also bring its source files.':'须另带一份设计源文件。'];
   return [old.join('\n'),now.join('\n')];
 }
 function fair(en){
   const old=en?['Club fair · volunteers','Check-in at Room 305','First shift, 9 am to noon','Check-in at Room 305','Second shift, noon to 3 pm','Collect lunch at the booth','Help visitors find the main hall']:
     ['社团招新 · 值班同学','在 305 教室签到','上午班　9:00 至 12:00','在 305 教室签到','下午班　12:00 至 15:00','在摊位领取午餐','给来访同学指路'];
   const now=[old[0],old[1].replace('305','302'),old[2],old[3],old[4],old[6]];
   return [old.join('\n'),now.join('\n')];
 }
 return {studio,fair};
})();
if(typeof module==='object')module.exports=NoticeDemo;
