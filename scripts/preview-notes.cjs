'use strict';
const capture=require('./demo-capture.cjs'),a=require('node:assert/strict');
capture({
 slug:'notes',labels:['随页笔记','Slide Notes'],width:1180,height:814,
 css:'header,.intro h1,footer,#footnote{display:none!important}.intro{padding-block:12px}.intro p{margin:0}.intro button{padding-block:7px}main.shell{width:96%}#work{margin-top:12px}#overview{padding:10px 16px}#list{max-height:480px}#desk,#queue{padding:16px}#paperPreview .sheet{max-width:366px;margin:auto}#paperPreview{padding:6px}',
 ready:'#stage canvas',
 async walk({p,title,snap,point,click,t}){
   await title('7 张课件，隐藏的第 3 张默认不进讲义','Seven slides. Slide 3 is hidden and starts unchecked.');
   await snap(1900,'start');
   await title('选第二张，看看老师的抽样规则','Read the sampling rule in the speaker notes.');
   await click('[data-slide="1"]');await snap(1500);
   await title('给自己留个问题，和原备注分开','Keep your own questions separate from the speaker notes.');
   await point('#memo');await p.fill('#memo',t('第一位如果固定从队头开始，会有偏差吗？','Would starting with the first person every time bias the result?'));
   await snap(2100,'question');
   await title('每页 3 张。课件图在左，备注和疑问在右','Three per page. Slides on the left, notes on the right.');
   await click('#preview');await p.waitForSelector('#paperPreview img');
   a.equal(await p.textContent('#number'),'1 / 2');await snap(2400,'paper');
   await title('翻到第二页，检查剩余 3 张','Check the last three slides on the second page.');
   await click('#plus');a.equal(await p.textContent('#number'),'2 / 2');await snap(1500,'second');
   await title('想接着修改？导出可编辑的 Word 讲义','Download an editable Word handout to continue writing.');
   await click('#close');
   const [file]=await Promise.all([p.waitForEvent('download'),click('#export',900)]);
   a.match(file.suggestedFilename(),/\.docx$/);await snap(1400,'download');
 }
}).catch(e=>{console.error(e);process.exitCode=1;});
