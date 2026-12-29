'use strict';
const capture=require('./demo-capture.cjs'),a=require('node:assert/strict');
capture({
 slug:'mend',labels:['录音补句','Lecture Patch'],width:1112,height:760,
 css:'header,footer,#tip,.intro h1,.intro p,#open,#toast{display:none!important}main.shell{width:96%}.intro{padding:10px 0}.intro button{padding-block:6px}#desk{gap:10px}.studio{padding:12px 18px}.top{padding-bottom:2px!important}.channels{height:134px}#waves{height:158px}.tools{padding-block:4px 8px}#monitor{padding-top:10px}#watch{margin-top:5px}.pad{padding:13px 16px}#editor,#list{gap:9px}.points input{padding:7px}.part{padding:10px}#challenge{padding-block:8px;gap:1px}#challenge .row button{padding-block:7px}.body{gap:14px}',
 ready:'#desk[data-ready=yes] #commit',
 async walk({p,title,snap,click}){
   const playTo=async(id,seconds)=>{
     await click(id,540);
     await p.waitForFunction(()=>document.querySelector('#preview').currentTime>0);
     await p.locator('#preview').evaluate((audio,t)=>{audio.pause();audio.currentTime=t;},seconds);
     await p.waitForFunction(()=>!document.querySelector('#preview').seeking);
   };
   await title('两份录音相差约 2.46 秒。先把同一句放在一起','Match the same sounds. These two clocks start 2.46 s apart.');
   await snap(2300,'full');await click('#quiz');
   await title('十个周期用了几秒？点主录音，框内几乎没有声音','How long did ten cycles take? This section of A is silent.');
   await playTo('#listenA',2.5);await snap(2250,'main');
   await title('备份里有一句话。到网页听一遍，自己选答案','B has a sentence here. Open the page to listen and answer.');
   await playTo('#listenB',3.1);await snap(2400,'backup');
   await click('#endQuiz');
   await title('只补这一句。听听两头是否自然，再把这段加入成品','Preview the joins. Save just this sentence.');
   await playTo('#listenMix',4.3);await snap(2150,'mix');await click('#commit',600);
   a.match(await p.innerText('#saved'),/1/);
   await title('另一处还没选，导出时保留原声','The other suggestion stays untouched.');
   await snap(1900,'saved');await click('#export');
   await title('40 秒还是 40 秒，笔记和字幕继续用原时间','Still 40 seconds. Your notes and captions keep their times.');
   a.match(await p.innerText('#content'),/00:40\.000 → 00:40\.000/);
   await snap(2600,'export');
 }
}).catch(e=>{console.error(e);process.exitCode=1;});
