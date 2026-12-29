'use strict';
const capture=require('./demo-capture.cjs'),a=require('node:assert/strict');
capture({
 slug:'backrow',labels:['后排试读','Back Row'],width:1176,height:722,
 css:'header,footer,#toast,.intro,#tips,#inspect,#progress{display:none!important}main.shell{width:96%;padding-top:16px}#work{gap:14px}#view{height:302px}#edit,#quiz{gap:10px;padding:16px 18px}.dist{padding:13px 18px}#side{gap:13px}.bar{padding:9px 17px}.hint{font-size:13px}',
 ready:'#work[data-ready=yes] #busA',
 async walk({p,t,title,snap,click}){
   await title('离幕布 12 米。21:50 前到东门，最晚能坐哪班？','Twelve metres away. What is the last bus to arrive before 21:50?');
   await snap(2450,'start');
   await click('[data-seat="18"]');
   await title('换到 18 米，表格里的小字更难看清了','Move to 18 m. Can you still read the table?');
   await snap(1920,'far');
   await click('#closer');
   await p.waitForSelector('#theatre[data-view=detail]');
   await title('保留列名和时间，放大右边的时刻表','Keep the headings with the times. Zoom in on the table.');
   await snap(2380,'zoom');
   await click('#busB');
   a.match(await p.innerText('#quiz'),/答对|Correct/);
   await title('B 线 21:48 到。C 线晚了两分钟','B arrives at 21:48. C misses the deadline by two minutes.');
   await snap(2150,'answer');
   await click('#store');
   await click('#export');
   a.match(await p.innerText('#pdf'),/2/);
   await title('一页带框整图，一页放大细节，单独导出讲解稿','Export an overview with a box, then a full-page close-up.');
   await snap(2340,'export');
   const [d]=await Promise.all([p.waitForEvent('download'),p.click('#pdf')]);
   a.equal(d.suggestedFilename(),'BackRow-slides.pdf');
   await p.click('#whole');await p.click('[data-seat="12"]');await p.click('#ruler');
   await title('用实物尺校准，按自己的教室重新试读','Use a ruler to calibrate the preview for your classroom.');
   await snap(2200,'ruler');
 }
}).catch(e=>{console.error(e);process.exitCode=1;});
