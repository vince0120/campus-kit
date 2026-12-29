'use strict';
const capture=require('./demo-capture.cjs'),a=require('node:assert/strict');
capture({
 slug:'shelf',labels:['仓库查链','README Check'],width:1160,height:676,
 css:'header,footer,#toast,.intro,#scope{display:none!important}main.shell{width:96%;padding-top:12px}#work{gap:10px 15px}#project{padding:4px 15px}#intro,#detail,#action{padding-inline:20px}#intro{padding-block:13px 10px}#action{padding-block:11px}#detail{gap:7px;padding-bottom:12px}.item{padding:11px 14px}#heading{font-size:23px;margin-top:4px}#list{max-height:500px}.lineview{padding:11px 14px}.diff code{padding:10px}#modal.wide{width:680px}#modal .body{gap:9px;padding-block:13px}',
 ready:'#photo canvas',
 async walk({p,title,click,snap,t}){
   await title('图在文件夹里，为什么同学打不开？','The image is here. Why does it break on another machine?');
   await snap(2350,'start');
   await title('lunch.PNG 与 Lunch.png 的大小写不同','Compare lunch.PNG with Lunch.png. Check the picture before editing.');
   await click('#accept');await p.waitForSelector('#photo canvas');await snap(1980,'accepted');
   await click('#row1');
   await title('文件名有空格，Markdown 地址里用 %20','An unescaped space can break the link. Use %20.');
   await snap(2020,'space');await click('#accept');
   await click('#row2');
   await title('记录方法改过标题。打开目标文档的章节列表','A section was renamed. Choose the right heading from the file.');
   await p.selectOption('#chapter',t('记录方法','method'));
   await p.waitForSelector('#accept');await snap(2170,'heading');await click('#accept');
   await click('#row3');
   await title('两周数据都叫 daily.csv。该选哪份？','Both weeks have a daily.csv. Which one belongs here?');
   await snap(2140,'weeks');a.equal(await p.locator('#paths button').count(),2);
   await click('#path1');
   await title('图表和正文都说是第二周，选 week2','The chart and text both describe week two.');
   await snap(1880,'pick');await click('#accept');
   await click('#row4');
   await title('这张图确实漏交了，请补齐文件','The map is missing. Add the file to the submission.');
   await snap(2220,'missing');
   await click('#row5');
   await title('问卷在电脑上，Git 清单里却没有','The survey is on disk but missing from the Git list.');
   await snap(2100,'list');
   await click('#row3');await p.click('#review');
   await title('重新检查修改稿，留下两项待核对','Review the four edits. Two issues still need attention.');
   a.match(await p.innerText('.revision'),/6 → 2/);await snap(1950,'save');
   await p.locator('#md').scrollIntoViewIfNeeded();
   await title('下载修改稿，保留原文件。别忘了补图和检查 Git 清单','Save a copy. Add the missing map and check the Git list.');
   await snap(2430,'download');
 }
}).catch(e=>{console.error(e);process.exitCode=1;});
