'use strict';
const capture=require('./demo-capture.cjs'),a=require('node:assert/strict');
capture({
 slug:'copycheck',labels:['拷贝核对','Copy Check'],width:1144,height:732,
 css:'header,footer,#toast,.intro,#tips{display:none!important}main.shell{width:96%;padding-top:14px}#work{gap:10px}.side{padding:12px 20px}#headline{padding:13px 20px}#scope{margin:0 2px}.tools{padding:12px 20px 0}#total{padding:7px 20px}.item{padding:9px 20px}#quiz{padding:9px 20px}.stat{padding:10px 12px}#content,dialog .body{gap:12px}',
 ready:'#work[data-ready=yes] #pick1',
 async walk({p,t,title,snap,click}){
   await title('两边都是六个文件。补齐缺失路径，教室就对了吗？','Six files on each side. Will adding the missing files fix the room?');
   await snap(2450,'start');
   await click('#pick1',440);
   a.match(await p.innerText('#quiz'),/答对|Correct/);
   await title('答辩安排同名、一样大，内容却不同','The schedules have the same name and size but different contents.');
   await snap(1900);
   await click('.changed.item button');
   await title('练习里，一份写 A305，另一份写 A203','One practice file says A305. The other says A203.');
   await snap(2300,'detail');
   await p.click('#close');await p.click('#again');await click('#statmissing');
   a.equal(await p.locator('.item').count(),3);
   await title('提纲换了位置，单位说明少一份，原始读数找不到','A moved outline, one missing duplicate and no original readings.');
   await snap(2530,'paths');
   await click('#patch');
   await title('同名文件留给你决定。这里只能勾选缺失路径','Only missing paths can go in the ZIP. Review changes separately.');
   await snap(1600);
   await click('#checks label:first-child');
   a.match(await p.innerText('#picked'),/36 B/);
   await title('只补一份原始读数。导出时再次核对原件','Restore only the readings. The ZIP builder rechecks the source.');
   await snap(2450,'zip');
   await p.click('#close');await click('#saveA');
   await title('换电脑也能核对，先保存一份清单','Taking the copy to another computer? Save a list first.');
   await snap(2020,'list');
 }
}).catch(e=>{console.error(e);process.exitCode=1;});
