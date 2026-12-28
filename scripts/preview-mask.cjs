'use strict';
// Real UI states with an original, in-memory PDF. Run from the repository root.
const capture=require('./demo-capture.cjs'),assert=require('node:assert/strict');
capture({
 slug:'mask',labels:['遮住再想','Recall Sheet'],width:1140,height:710,
 css:'header,.intro,#note,footer{display:none}#workspace{margin-top:22px}#desk{height:506px}.shell{width:96%}',
 ready:'#workspace[aria-busy=false] #paper:not([hidden])',
 async walk({p,click,title,snap}){
   await title('想一想，1 号框里是什么？','What is behind box 1?');
   await snap(2100,'quiz');
   await click('#reveal');
   await title('只揭开这一题，其他标签继续遮着','Reveal one label. The other answers stay covered.');
   await snap(2300,'answer');
   await click('#miss');
   await title('标成没记住，留到下一轮','Save the first prompt for another round.');
   await snap(1750,'next');
   await click('#reveal');
   await snap(1100);
   await click('#know');
   await title('换到第 2 页，看看一条跨行的高亮','Now try a two-line highlight on page 2.');
   const ready=()=>p.waitForSelector('#workspace[aria-busy=false]');
   for(let i=3;i<8;i++){
     await p.click('#reveal');await p.click('#know');await ready();
   }
   assert.equal(await p.innerText('#count'),await p.evaluate(()=>document.documentElement.lang==='en'?'8 / 8':'第 8 / 8 题'));
   await snap(2200,'last');
   await click('#reveal');
   await title('同一条高亮的两行答案一起揭开','Reveal both lines of the same highlight.');
   assert.equal(await p.locator('#detail canvas').count(),2);
   await snap(1950,'multi');
   await click('#know');
   await title('只重练刚才没记住的题','Retry just the missed prompt.');
   await snap(1660,'score');
   await click('#retry');await ready();
   await snap(1730,'retry');
 }
}).catch(e=>{console.error(e);process.exitCode=1;});
