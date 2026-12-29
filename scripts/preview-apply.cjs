'use strict';
const capture=require('./demo-capture.cjs'),a=require('node:assert/strict');
capture({
 slug:'apply',labels:['实习回信','Application Inbox'],width:1140,height:745,
 css:'header,.intro,footer,.deskFoot,#privacy,#toast{display:none!important}main.shell{width:96%;padding-top:14px}.card{padding:16px 19px}.letter{margin:10px 0;padding:16px}.match{padding:9px}.proof,.rowHead{margin-bottom:9px}.entry,#extra{gap:6px}.record{margin-top:6px}',
 ready:'#review .letter',
 async walk({p,en,t,title,snap,point,click}){
   await title('一家公司投了两个岗位，这封面试邀请给谁？','One employer, two roles. Which one sent this?');
   await snap(2300,'start');
   await title('申请编号 HL-101 对上了数据分析岗','HL-101 matches the data role.');
   await point('.match[aria-pressed="true"]',1500);
   await title('核对原信，选择面试，单独记下回复期限','Record an interview. Add a separate reply date.');
   await p.selectOption('#stage','interview');await click('#more');
   await p.fill('#todo',t('回复面试时间','Send availability'));await p.fill('#due','2026-11-10');
   await snap(1900,'task');
   await click('#fileEvent');
   await title('只改这一个岗位，笔试变成面试','Only this role advances to interview.');
   await snap(1800,'check');await click('#confirm');
   await title('下一封没有岗位或编号，不能直接记成未通过','The next email has no role or ID. Leave it open.');
   a.equal(await p.inputValue('#target'),'');a.equal(await p.textContent('#count'),'3');await snap(2600,'hold');
   await click('.position:first-child');
   await title('再看投递记录，原来的笔试还在','The earlier assessment stays in the timeline.');
   a.equal(await p.locator('.history li').count(),3);await snap(2000,'log');
 }
}).catch(e=>{console.error(e.message.slice(0,420));process.exitCode=1;});
