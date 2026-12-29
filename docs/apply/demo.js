'use strict';
// Fictional recruitment round. No addresses, personal messages or real hiring data.
function ApplicationExample(en){
 const t=(a,b)=>en?b:a;
 const id=n=>n.toString(16).padStart(16,'0');
 const book=ApplyBook.blank(),lab=t('星桥科技','Harbor Lab'),role=t('数据分析实习生','Data Analyst Intern');
 book.jobs=[
   {id:id(1),company:lab,role,code:'HL-101',applied:'2026-11-02'},
   {id:id(2),company:lab,role:t('产品设计实习生','Product Design Intern'),code:'HL-147',applied:'2026-11-03'},
   {id:id(3),company:t('纸鹤工坊','Paper Kite'),role,code:'PK-033',applied:'2026-11-05'}
 ];
 book.events=[
   {id:id(4),job:id(1),kind:'test',when:'2026-11-04T13:00',note:t('在线笔试已完成','Assessment submitted'),digest:'',mid:'a'.repeat(64)},
   {id:id(5),job:id(3),kind:'rejected',when:'2026-11-06T14:00',note:'',digest:'',mid:''}
 ];
 book.tasks=[
   {id:id(6),job:id(2),title:t('补交作品集','Send portfolio'),date:'2026-11-09',done:false},
   {id:id(7),job:id(1),title:t('整理笔试思路','Review assessment notes'),date:'2026-11-11',done:false}
 ];
 const mail=(n,subject,body,refs=[])=>({subject,body,refs,mid:String(n).repeat(64),digest:'',
   local:'2026-11-08T'+(10+n)+':15',sender:t('校园招聘组','University recruiting'),quoted:true});
 const queue=[
   mail(1,t('星桥科技 · 第一轮面试邀请','Harbor Lab · First interview'),
     t('同学你好，恭喜通过笔试！请在 11 月 10 日前回复可面试的时间。\n申请编号 HL-101',
       'You passed the assessment! Please send your interview availability by Nov 10.\nApplication ID HL-101')),
   mail(2,t('星桥科技 · 实习申请进度','Harbor Lab · Application update'),
     t('感谢你的申请。很遗憾地通知你，我们本次将不再推进。','Thank you for your interest. We will not be moving forward.')),
   mail(3,t('回复：作品集提交','Re: Portfolio submission'),
     t('我们收到了产品设计实习生的作品集。','Your portfolio for Product Design Intern reached us.'),['a'.repeat(64)])
 ];
 return {book,queue};
}
