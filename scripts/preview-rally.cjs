'use strict';
const capture=require('./demo-capture.cjs'),a=require('node:assert/strict');
capture({
 slug:'rally',labels:['双打叫场','Doubles Queue'],width:1160,height:676,
 css:'header,footer,#toast,.intro,#bottomBar{display:none!important}main.shell{width:96%;padding-top:12px}#work{gap:10px 15px}#clockbar{padding:3px 16px}#queue{max-height:480px}.queueEntry{min-height:48px;padding-block:9px}',
 ready:'#start',
 async walk({p,title,click,snap}){
   await title('2 号场空了，为什么先叫 01、02、05、06？','Why call 01, 02, 05 and 06 on Court 2?');
   await snap(2450,'start');
   await title('让两队都换新搭档。03 和 04 排到最前','Both teams get new partners. 03 and 04 move to the front.');
   await click('#start');await snap(2130,'playing');
   a.equal(await p.locator('.queueEntry').first().getAttribute('id'),'person2');
   await title('五分钟后，1 号场先打完','Five minutes later, Court 1 finishes first.');
   await click('#advance');await click('#court0');await snap(1650,'clock');
   await title('记下比分。09 号休息一场','Enter a score. Player 09 takes a break.');
   await click('#end');await p.fill('#leftScore','21');await p.fill('#rightScore','17');
   await p.check('#rest8');await snap(2200,'score');await click('#finish');
   const four=await p.locator('.player b').allTextContents();
   a.ok(four.includes('03')&&four.includes('04')&&!four.includes('09'));
   await title('轮到 03 和 04。2 号场的比赛照常进行','03 and 04 get the next game. Court 2 keeps playing.');
   await snap(2550,'next');await click('#start');
   await p.locator('.intro').evaluate(e=>e.style.setProperty('display','flex','important'));
   await p.click('#big');
   await title('把大字牌给大家看，默认只显示编号','Share the courtside board. Names stay hidden by default.');
   a.ok(!await p.isChecked('#namesOnBoard'));await snap(2380,'board');
 }
}).catch(e=>{console.error(e);process.exitCode=1;});
