'use strict';
const capture=require('./demo-capture.cjs'),a=require('node:assert/strict');
capture({
 slug:'quote',labels:['引文回查','Quote Check'],width:1158,height:747,
 css:'header,footer,#toast,.intro,#scope{display:none!important}main.shell{width:96%;padding-top:12px}#work{gap:11px 15px}#shelf{padding:3px 17px}#draft,#evidence,#decide{padding:13px 20px;gap:9px}#sentence{font-size:22px}.entry{padding:10px 15px}#list{max-height:74vh}.context{padding:9px 14px;font-size:16px;line-height:1.75}.comparison{padding:9px 13px;gap:4px}.comparison>div{line-height:1.5}.variant{padding:7px 14px}#notes{display:none!important}#decide{padding-block:10px}.viewer #paper{min-height:240px}',
 ready:'#work[data-ready=yes] #number',
 async walk({p,title,click,snap}){
   await title('稿件写 18 分钟，可引用的是工作日，还是周末？','The draft says 18 minutes. Which report says that?');
   await snap(2670,'start');
   await title('原句找到了，出现在文献 B。稿件标的是 A','Exact words in B. The draft cites A.');
   await snap(1780);
   await click('#number');
   await title('回到文献 A，差了一个小数点','Compare source A. One missing decimal point.');
   a.match(await p.innerText('.comparison'),/1\.8/);
   await snap(2680,'decimal');
   await p.locator('#revise').scrollIntoViewIfNeeded();
   await click('#revise');
   await title('标记这一条，回稿件改数字或出处','Mark it for revision. Check the number and the source.');
   await snap(1510,'revise');
   await click('#row1');
   await title('展开省略号。省掉的两个字把原意反过来了','Reveal the omission. A missing “not” reverses the meaning.');
   a.match(await p.innerText('mark.gap'),/并不|not/);await snap(2710,'omitted');
   await click('#row2');
   await title('跨页引文，核对两页。PDF 第 1 页的标签是 41','The quote spans two pages. PDF page 1 has label 41.');
   await snap(2110,'pages');
   await click('#view');await snap(1600,'first');
   await click('#jump1');await snap(1740,'second');
   await p.click('#exit');
   await p.locator('.intro').evaluate(e=>e.style.setProperty('display','flex','important'));
   await p.click('#export');
   await title('导出检查清单。默认不带文件名、原文或备注','Save your review log. File names and excerpts stay out by default.');
   await snap(2110,'save');
 }
}).catch(e=>{console.error(e);process.exitCode=1;});
