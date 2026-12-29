'use strict';
const capture=require('./demo-capture.cjs'),a=require('node:assert/strict');
capture({
 slug:'rank',labels:['选题试分','Topic Match'],width:1120,height:810,
 css:'header,.intro,footer,.under,#room,#tip,#pager{display:none!important}main.shell{width:96%;padding-top:12px}.roll{padding:10px 18px}.ruleHead{margin:7px 1px 5px}.policy{padding:11px 16px;gap:7px}.desk{margin-top:11px}#cut,.roster{padding:12px 16px}.student{padding:5px 9px;min-height:41px}.student small{display:inline-block;margin-left:12px}.funnel{padding:10px}.filters{margin-top:4px;margin-bottom:6px}#modal{max-height:98vh}#panel,#modal .body{gap:10px}.group{padding:10px}#trial{padding:11px 13px;margin-top:10px}',
 ready:'#workspace:not([hidden]) .student',
 async walk({p,title,snap,click}){
   await title('同样安排 9 人，选 8 个第一志愿，还是让 9 人都在前二？','Eight first choices, or all nine in their top two?');
   await snap(2400,'start');
   await title('换一种分法，三位同学的结果会改变','Three students switch projects between rules.');
   await click('#compare');a.equal(await p.locator('.delta:not(.head)').count(),3);await snap(2000,'compare');
   await click('#done');await title('S03 在候补。换一份同样达标的名单，谁会变？','Could S03 get a place without changing the scores?');
   await click('[data-person="2"]');await click('[data-alt="0"]');
   a.match(await p.innerText('#witness'),/S03/);await snap(2400,'alternative');
   await click('#done');await title('4 人只报了 A 和 B，共用的导师最多带 3 人','Four chose only A or B. Together those topics have three seats.');
   await click('#showCut');await snap(2150,'cut');await click('#done');
   await title('导师多带 1 人，S03 拿到 A，S04 转到 B','One more supervisor slot. S03 gets A and S04 moves to B.');
   await click('#addOne');await p.waitForSelector('#further');a.equal(await p.locator('.delta:not(.head)').count(),2);
   await snap(2250,'change');
   await title('10 位填报者都有题目。未填的 1 人仍单独列出','All 10 who submitted have a topic. One has no choices.');
   await click('#done');await p.evaluate(()=>window.scrollTo(0,0));
   a.equal(await p.innerText('[data-stat="placed"] b'),'10');await snap(2200,'result');
 }
}).catch(e=>{console.error(e.message.slice(0,470));process.exitCode=1;});
