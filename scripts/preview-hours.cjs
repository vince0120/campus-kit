'use strict';
const capture=require('./demo-capture.cjs'),a=require('node:assert/strict');
capture({
 slug:'hours',labels:['答疑候场','Office Hours'],width:1144,height:758,
 css:'header,.intro,footer,#privacy,#toast{display:none!important}main.shell{width:96%;padding-top:14px}#work{gap:14px}#work .pad{padding:13px 16px}#rail{gap:11px}#ticker,.desk{padding:12px 18px}#challenge p{margin-block:6px}#timeline,.caseResult,#modes{margin-block:9px}#limits{margin-block:9px}#dialog .body,#content{gap:10px}#dialog .body{padding:17px}#dialog .note{padding:8px}#dialog .hint{font-size:13px}.comparison{padding:6px 4px}#audience .ohBoard{padding:3vw;gap:2vw}#audience .ohSeat{min-height:11vw}',
 ready:'#work[data-ready="yes"] #group',
 async walk({p,title,click,snap}){
   await title('还剩 24 分钟，4 个人都排得上吗？','Four tickets, 24 minutes. Can everyone get help?');
   await snap(2300,'start');await click('[data-away="2"]',570);
   await title('先帮 2 号看看，离开 15 分钟再回来还能问吗？','What if #02 steps away for 15 minutes?');
   await click('[data-delay="15"]',520);
   a.match(await p.innerText('.returnLane.pace b'),/14:52/);
   await title('每轮 8 分钟，回来后 14:52 能问。每轮 12 分钟就排不下了','8 min turns fit #02 at 14:52. At 12 min, no slot remains.');
   await snap(3050,'away');await click('#close');
   await title('2 号和 3 号问题相同，都愿意一起听','Both #02 and #03 opted in for the same topic.');
   await click('#group',520);await snap(2050,'pair');await click('#reviewPool');
   await title('合讲后，8 分钟一轮能多排进 1 号的追问','With pairs and 8 min turns, #01 can ask again at 14:44.');
   await snap(2780,'compare');await click('#apply',560);
   await title('叫到 2 号和 3 号。再问一次两人是否愿意','Check with #02 and #03 before calling them together.');
   await click('[data-call="1"]',560);await snap(1800,'call');await click('#apply',530);
   await title('5 分钟过去了。4 号还没回来，先保留原顺序','Five minutes later. #04 is away and keeps their place.');
   await click('#stepFive');await snap(2200,'live');
   await p.evaluate(()=>{document.querySelector('.intro').style.setProperty('display','flex','important');});
   await title('投屏只给大家看号码，题目留在助教端','Show ticket numbers. Keep topics on the TA screen.');
   await click('#board',600);await click('#preview',540);
   a.deepEqual(await p.locator('.ohSeat .ohNums span').allTextContents(),['#02','#03']);
   // Fast-forwarding CSS animations would trigger the idle alarm immediately.
   a.equal(await p.locator('.ohStale').evaluate(el=>getComputedStyle(el).opacity),'0');
   await snap(2450,'display','allow');
 }
}).catch(e=>{console.error(e.stack.slice(0,470));process.exitCode=1;});
