'use strict';
const capture=require('./demo-capture.cjs'),a=require('node:assert/strict');
capture({
 slug:'swap',labels:['换班试排','Section Swap'],width:1120,height:780,
 css:'header,.intro,footer,#fine{display:none!important}main.shell{width:96%;padding-top:16px}#map,#roster{padding:16px}#flow{gap:10px;margin:12px 0}.lane{padding:12px 15px}.ticket{min-height:53px}.score{padding:17px 25px}#checks{margin:6px 0}.metric{margin:4px 0 9px}#person{padding:12px 16px}#left{gap:10px}#tap{transition:none}',
 ready:'#flow .node',
 async walk({p,title,snap,click}){
   await title('S01 需要两门课一起换。谁能一起调？','S01 needs both classes to change. Who can help?');
   await snap(2400,'start');
   await title('微积分三人轮换，物理实验两人对换','Three rotate in calculus. Two swap labs.');
   await click('#groupNote');
   a.match(await p.inputValue('#message'),/S04/);await snap(2100,'note');
   await click('#close');
   await title('如果学校只允许两人互换呢？','What if the university only allows pairs?');
   await click('#pair');await p.waitForSelector('#apply');await snap(2300,'compare');
   await title('应用试排。现在有 4 人能换班','Apply the proposal. Four can now switch.');
   await click('#apply');a.equal(await p.innerText('.metric strong'),'4');await snap(2200,'pair');
   await title('逐班核对，换入和换出的人数相等','Check that every section has the same headcount.');
   await click('#audit');await snap(2100,'check');
 }
}).catch(e=>{console.error(e);process.exitCode=1;});
