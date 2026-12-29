'use strict';
const capture=require('./demo-capture.cjs'),a=require('node:assert/strict');
capture({
 slug:'meter',labels:['宿舍电账','Dorm Power'],width:1144,height:762,
 css:'header,.intro,footer,#privacy,#toast,#billing,#payment{display:none!important}main.shell{width:96%;padding-top:16px}#work{gap:14px}#sum{padding-block:14px}.card{padding:16px 19px}.rightPane{gap:12px}.roomie{padding-block:9px}#dialog .body,#panel{gap:8px}.detail{padding:5px 0}',
 ready:'#work[data-ready="yes"] #zero',
 async walk({p,title,click,snap}){
   await title('充值 120 元，四个室友。只住四晚的人要补多少？','¥120 in deposits, four roommates. What does June owe?');
   await snap(2500,'start');
   await click('#zero',540);
   a.ok(await p.isVisible('#quizCompare'));
   await title('她期初有 10 元，恰好抵掉了这四晚的分摊','June’s ¥10 opening credit covers her four nights.');
   await snap(2450,'zero');
   await click('#quizCompare',620);
   a.deepEqual(await p.locator('.cmp.diff').first().locator('span').allTextContents().then(xs=>xs.slice(1)),['¥10.00','¥12.00']);
   await title('如果没记下换宿时的余额，她会多摊 2 元','Without readings at the move, she would pay ¥2 more.');
   await snap(3750,'compare');
   await click('#compared');await click('[data-person="2"]',580);
   await title('打开个人明细，分别看照明和空调花了多少','Open her breakdown to check lighting and AC separately.');
   await snap(3250,'detail');
   await click('#personDone');await click('[data-cell="2-4"]',640);
   a.ok(await p.isVisible('#problems .issue'));
   await title('试着多住一晚。缺少新读数时，账本会提示估算','Add one night. The book flags the missing reading.');
   await snap(2600,'extra');
   await click('#undo',560);
   await title('输入你们的入住日期、充值和付费余额再算一次','Try your own stays, deposits and remaining credit.');
   await snap(1500);
 }
}).catch(e=>{console.error(e.stack.slice(0,470));process.exitCode=1;});
