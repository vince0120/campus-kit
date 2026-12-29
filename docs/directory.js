'use strict';
// Only known tool slugs appear in share links. Keep free text out of the URL.
const Directory=(()=>{
 const max=8,base='https://vince0120.github.io/campus-kit/';
 const packer=['collect/zip.js','kit/pack.js','kit/shelf.js','kit/fetch.js','kit/picker.js'];
 const presets=[
   ['期末复习',['changes','grade','review','folio','replay','bubble','due']],
   ['开学选课',['credits','plan','audit','due']],
   ['小组汇报',['meet','survey','cite','pitch','deck']],
   ['社团活动',['meet','slots','rota','share','receipt','burst','scrub']],
   ['实验报告',['motion','swing','plot','calibrate','uncertainty','pair','cite','bind']],
   ['文献综述',['dedupe','screen','cite','pitch']],
   ['助教上课',['links','handout','mix','vote','board','bubble','collect','peer']],
   ['课后答疑',['hours','links','folio','board']],
   ['双语课堂',['links','views','mix','vote','board','plot','uncertainty','delta']],
   ['课间空档',['audit','shuttle','rooms','review']],
   ['听课补记',['board','folio','delta','mend','gap','sync','cue','replay']],
   ['课后自测',['notes','mask','stack','duo']],
   ['课程项目',['rank','meet','notebook','cite','xref','pitch','deck','peer']],
   ['论文交稿',['cite','xref','delta','gutter']],
   ['模型实验',['split','curve','lines','pair','notebook','plot']],
   ['宿舍入住',['dorm','meter','rota','share','shuttle']],
   ['实习投递',['flow','scrub','bind','apply','pitch']],
   ['纸质作业',['bind','duplex','gutter','collect']],
   ['课程变更',['notice','due','changes','delta','audit']],
   ['资料交接',['copycheck','deck','notice','scrub']],
   ['答辩准备',['backrow','deck','pitch','lines','copycheck']],
   ['课堂接龙',['loop','links','vote','bubble']],
   ['引文核对',['quote','folio','dedupe','cite','xref']],
   ['项目提交',['shelf','notebook','deck','copycheck']],
   ['羽球活动',['rally','meet','share','burst']]
 ];
 const translations={'期末复习':'Exam week','开学选课':'Registration','小组汇报':'Group talk','社团活动':'Club event','实验报告':'Lab report','文献综述':'Literature review','助教上课':'Teaching','课后答疑':'Office hours','双语课堂':'Bilingual class','听课补记':'Lecture notes','课间空档':'Between classes','课后自测':'Study practice','课程项目':'Course project','论文交稿':'Thesis hand-in','模型实验':'Model training','宿舍入住':'Move-in','实习投递':'Internship','纸质作业':'Paper homework','课程变更':'Class updates','资料交接':'File handoff','答辩准备':'Talk prep','课堂接龙':'Classroom loop','引文核对':'Citation review','项目提交':'Project submission','羽球活动':'Doubles night'};
 function encode(list,known){
   if(!Array.isArray(list)||!list.length||list.length>max||new Set(list).size!==list.length||
      list.some(slug=>typeof slug!=='string'||!/^[a-z][a-z0-9-]*$/.test(slug)||!known.has(slug)))throw Error('请选择 1 至 8 个不同的工具');
   return '#kit='+list.join(',');
 }
 function decode(hash,known){
   if(!hash.startsWith('#kit='))return null;
   if(hash.length>260)throw Error('工具单过长');
   const list=hash.slice(5).split(',');
   if(encode(list,known)!==hash)throw Error('未识别的工具单');
   return list;
 }
 function title(list,en=false){
   const legacy={'board,folio,delta,sync,cue,replay':'听课补记','credits,plan,due':'开学选课','board,folio,sync,replay':'听课补记','board,folio,delta,sync,replay':'听课补记','links,handout,vote,board,bubble,collect,peer':'助教上课',
     'curve,pair,notebook,plot':'模型实验','split,curve,pair,notebook,plot':'模型实验',
     'links,views,vote,board,plot,uncertainty':'双语课堂','grade,review,folio,replay,due':'期末复习','meet,rota,share,scrub':'社团活动',
     'audit,rooms,review':'课间空档','meet,slots,rota,share,receipt,scrub':'社团活动','motion,plot,uncertainty,pair,cite,bind':'实验报告',
     'motion,plot,calibrate,uncertainty,pair,cite,bind':'实验报告','dorm,rota,share,shuttle':'宿舍入住',
     'motion,uncertainty,pair,cite,bind':'实验报告','handout,vote,bubble,collect,peer':'助教上课','views,vote,uncertainty':'双语课堂',
     'motion,pair,cite,bind':'实验报告','review,folio,replay,due':'期末复习','grade,review,folio,replay,bubble,due':'期末复习'};
   const label=legacy[list.join(',')]||presets.find(([,items])=>items.join(',')===list.join(','))?.[0];
   if(en)return label?translations[label]+' kit':'Custom kit';
   return label?label+'工具单':'自选工具单';
 }
 function change(list,slug,op){
   const i=list.indexOf(slug),next=list.slice();
   if(op==='toggle'){
     if(i!==-1)next.splice(i,1);
     else if(next.length<max)next.push(slug);
   }else if(i!==-1&&op==='up'&&i>0)[next[i-1],next[i]]=[next[i],next[i-1]];
   else if(i!==-1&&op==='down'&&i<next.length-1)[next[i],next[i+1]]=[next[i+1],next[i]];
   return next;
 }
 return {base,presets,max,encode,decode,title,change,translations,packer};
})();
if(typeof module!=='undefined')module.exports=Directory;
