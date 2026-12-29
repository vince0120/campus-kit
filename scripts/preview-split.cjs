'use strict';
const capture=require('./demo-capture.cjs'),a=require('node:assert/strict');
capture({
 slug:'split',labels:['划分体检','Split Check'],width:1144,height:776,
 css:'header,.intro,footer,#privacy,#toast{display:none!important} main.shell{width:96%;padding-top:12px}#work{gap:10px}#dash>section,#panels .pad{padding:14px 17px;gap:9px}#left,#right{gap:9px}#source{display:none}.metric strong{font-size:33px}#diagnosis .between{padding-top:7px}#proof h2{max-width:none}#proof .pick{padding:7px}.trace{min-height:122px}.classLine{padding-block:6px}.scoreBox{padding:6px}.methodTag{padding:7px}.settingHint{margin-top:6px}.group{padding:6px}.groups{gap:1px}#modal .body,#content{gap:9px}#modal .body{padding:18px}#modal .hint,#content .hint{font-size:13px}#modal .note{padding:8px}.activity{padding:2px 0}.answer{padding:8px 15px}#bar{scroll-margin-top:5px}',
 ready:'#work[data-ready=yes] #fix',
 async walk({p,title,snap,click}){
   await title('同样的测验，哪个成绩测的是没见过的同学？','Same windows. Which score tested unseen people?');
   await snap(2450,'start');await click('#first',510);
   await title('分开参与者后，正确率是 87.96%。看看每类答对多少','Unseen subjects scored 87.96%. Check each activity.');
   await snap(1650,'quiz');await click('#study',560);await snap(2350,'study');await click('#doneStudy');
   await title('再看这张练习表。B03 没有参与者编号，怎么查？','Now try the sample. B03 has no subject ID. Is it linked?');
   await snap(2300,'trace');await click('[data-origin="5"]',610);
   await title('同一原片连到 B02，再沿参与者 P02 连到训练行 B01','A clip links B03 to B02. Subject P02 links B02 to B01.');
   await snap(2500,'bridge');await click('#close');
   await title('让每个来源组留在同一侧。保留两行原测试数据','Keep sources together. Leave both test rows untouched.');
   await click('#fix',580);
   a.match(await p.innerText('.score'),/3 \/ 18/);a.equal(await p.locator('.classLine .good').count(),3);
   await title('调整 5 行。训练和验证都覆盖了三种动作','Five changes. All three activities appear on both sides.');
   await snap(2380,'plan');await click('[data-method="keep"]',590);
   a.equal(await p.locator('.classLine .warning').count(),1);
   await title('只调 3 行也可以，但验证集里就看不到走路了','Only three moves? Walking disappears from validation.');
   await snap(2670,'trade');await click('[data-method="balance"]');
   await title('回到覆盖优先，导出逐行去向，保留原表用于复核','Choose coverage, export the plan and verify it with the original.');
   await click('#exportPlan');await snap(2050,'save');
 }
}).catch(e=>{console.error(e.stack.slice(0,470));process.exitCode=1;});
