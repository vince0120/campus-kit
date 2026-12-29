'use strict';
const capture=require('./demo-capture.cjs'),a=require('node:assert/strict');
capture({
 slug:'loop',labels:['解题接龙','Loop Cards'],width:1124,height:693,
 css:'header,footer,.intro>div:first-child,#bar{display:none!important}.intro{padding:10px 0;justify-content:flex-end}main.shell{width:96%}#top{gap:12px;padding:17px 24px}#question{font-size:24px}#play{gap:9px;padding:12px 22px 15px}.choice{min-height:80px;padding:6px 12px 11px}.choice b{font-size:28px}#grid{gap:10px}.pad{padding:18px}.explain{gap:7px;padding:10px 12px}dialog .body{gap:12px}#content{gap:8px}#heads{height:125px}#report{gap:8px}#report ul{display:flex;gap:40px}#options{gap:11px}',
 ready:'#work[data-ready=yes] #pick03',
 async walk({p,t,title,snap,click}){
   await title('两节 45 分钟的早课，几点下课？','Two 45-minute classes. When does the second one end?');
   await snap(2700,'start');
   await click('#pick01');
   await title('09:30？再想想中间的休息','09:30? Remember the break.');
   await snap(1660,'miss');
   await click('#pick03');
   a.match(await p.innerText('#play'),/100/);
   await title('休息 10 分钟，09:40 下课。去写着这个答案的第 03 站','The break adds 10 minutes. Follow 09:40 to stop 03.');
   await snap(2220,'correct');
   await click('#next');
   a.match(await p.innerText('#question'),/08:50/);
   await title('下一题，48 分钟的录课用 1.5 倍速听，几点听完？','Next stop. When does a 48-minute lecture finish at 1.5×?');
   await snap(2330,'next');
   await click('#print');
   await title('把每站印出来，卡顶写上一题的答案','Print the stops. Each top strip matches another question.');
   await snap(2260,'cards');
   await p.selectOption('#kind','slips');
   await title('给每组一个起点，记下走过的站号','Give each group a starting stop. Write down the route.');
   await snap(1890,'slips');
   await p.click('#close');await p.click('#labels');
   await title('两张答案条贴反了，还能走回起点吗？','Two strips have been swapped. Does the loop still work?');
   await click('#muddle');await snap(1850,'problem');
   a.match(await p.innerText('#report'),/2 个小圈|2 separate/);
   await p.locator('#report').evaluate(el=>el.scrollIntoView({block:'end'}));
   await title('两个小圈，交换 01 和 02 的答案条就能接回去','Two short loops. Swap the strips at 01 and 02 to reconnect them.');
   await snap(2510,'repair');
 }
}).catch(e=>{console.error(e);process.exitCode=1;});
