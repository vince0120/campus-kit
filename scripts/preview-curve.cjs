'use strict';
const capture=require('./demo-capture.cjs'),a=require('node:assert/strict');
capture({
 slug:'curve',labels:['续跑曲线','Training Curves'],width:1120,height:724,ready:'#work[data-ready=yes] #plot svg',
 css:'header,.intro,footer,.inspect,.fine{display:none!important}main.shell{width:97%;padding-top:12px}.side{padding-top:14px}.board{padding-top:16px}#parts{margin:7px -7px}.segment>button{padding-block:8px}.bottom{margin-top:8px}#actions{gap:7px}#intro{margin-top:8px}',
 async walk({p,title,snap,click}){
   await title('模型重新训练过两次。报告里能写 95.83% 吗？','Two restarts. Can we report 95.83%?');
   await snap(2350,'start');
   await click('#raw');a.match(await p.innerText('#step'),/340/);
   await title('第 340 步来自第一段，它后来被替换了','The peak at 340 is on a discarded branch.');
   await snap(2150,'old');
   await click('#evidence');
   await title('打开记录，能看到被哪一段替换','Open the observation to trace the replacement.');
   await snap(1900,'trace');
   await click('#done');await click('#best');
   a.match(await p.innerText('#step'),/180/);
   await title('保留分支的最高值在第 180 步，是 95.28%','The kept peak is 95.28% at step 180.');
   await snap(2100,'best');
   await click('#ghost');await click('#last');
   await title('最终分支走到第 240 步，验证准确率为 95.00%','The final branch stops at 240 with 95.00%.');
   await snap(2200,'last');
   await click('#whole');
   await title('回到全程，检查步数从 0 到 240 的变化','Zoom out to see the run from 0 to 240.');
   await snap(1950,'full');
   await click('#ghost');
   await title('恢复旧分支的虚线，比较同一步的两次测量','Show the old branch to compare both readings.');
   await snap(1950,'compare');
 }
}).catch(e=>{console.error(e.message.slice(0,480));process.exitCode=1;});
