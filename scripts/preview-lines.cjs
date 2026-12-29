'use strict';
const capture=require('./demo-capture.cjs'),a=require('node:assert/strict');
capture({
 slug:'lines',labels:['曲线直标','Line Labels'],width:1180,height:772,
 css:'header,footer,#toast,#about,#inspect,#work>p,.intro h1,.intro p,#open{display:none!important}.intro{padding:7px 0}.intro button{padding-block:6px}main.shell{width:96%}#tools{margin-bottom:10px}#panels{grid-template-columns:minmax(0,1fr) 316px;gap:13px}.strip{padding:7px 16px}.read{padding:9px 20px}#viewport{max-height:527px}.rail{gap:10px}.rail .pad{padding:16px}.seriesList{margin-block:7px}.series{min-height:38px;padding:5px 9px}#modal .body,#content{gap:11px}#modal .body{padding:17px}.example{padding:12px}',
 ready:'#work[data-ready=yes] #pick0',
 async walk({p,title,snap,click}){
   await title('23 点都读到 83，哪一条漏记了两小时？','Both ended at 83. Which station missed two hours?');
   await snap(2250,'start');
   await click('#ink',460);
   await title('黑白打印，圆点和方块依然能区分两个站点','In black ink, check the circle and the square.');
   await snap(2100,'ink');
   await click('#pick0',510);
   a.match(await p.innerText('#v0'),/缺测|Missing/);
   await title('19 点定陵缺测，顺义为 57。图上保留断点','At 19, Dingling has a gap. Shunyi reads 57.');
   await snap(2450,'gap');
   await click('#next',460);a.equal(await p.innerText('#v1'),'70');
   await title('20 点仍缺测。往后查一个小时，重新有了记录','Also missing at 20. The record resumes at 21.');
   await snap(1580);await click('#next');a.equal(await p.innerText('#v0'),'45');await snap(1450,'resume');
   await click('#reset');
   await title('线挤在一起时，把各组分开，保留相同刻度','Separate crowded lines on the same scale.');
   await click('#facets',510);await snap(2300,'facets');
   await title('另存矢量图，或给读者一份附表的图文版','Export a vector figure or an HTML copy with data tables.');
   await click('#output');await snap(2450,'export');
 }
}).catch(e=>{console.error(e);process.exitCode=1;});
