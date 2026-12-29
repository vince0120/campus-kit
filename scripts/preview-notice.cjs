'use strict';
const capture=require('./demo-capture.cjs'),a=require('node:assert/strict');
capture({
 slug:'notice',labels:['通知对版','Notice Diff'],width:1136,height:738,
 css:'header,footer,#toast,.intro h1,.intro p,#tips{display:none!important}.intro{padding:6px 0 9px}main.shell{width:96%}.intro .actions{margin-left:auto}#work{gap:12px 15px;grid-template-columns:minmax(0,1fr) 310px}.head{padding:12px 18px}.change{padding:8px 18px;gap:7px}.diffs{padding:8px 13px}.pad,#quiz,#steps,#fileCard{gap:9px;padding:16px}#filters,#counts{margin-top:6px}#content,#modal .body{gap:12px}.mini{min-height:32px}',
 ready:'#work[data-ready=yes] #pick1',
 async walk({p,t,title,snap,click}){
   await title('两版都有 10 日和 12 日，谁要提前交？','Both dates are still there. Which assignment moved up?');
   await snap(2150,'start');
   await click('#pick1',440);
   a.match(await p.innerText('#quiz'),/答对|Correct/);
   await title('按作业名对照。原型报告提前了两天','Follow the names. The report is due two days earlier.');
   await snap(2150,'answer');
   await click('#memo2_1');
   await p.fill('#memo',t('6 月 10 日 18 点前交原型报告','Submit the report by 6 pm on June 10'));
   await title('只记下自己要做的事','Write down the next step in your own words.');
   await snap(1460);
   await click('#confirm');await click('#export');
   a.equal(await p.inputValue('#preview'),t('6 月 10 日 18 点前交原型报告','Submit the report by 6 pm on June 10'));
   await title('清单里只有已核对的提醒，原文单独保存','Save your reviewed actions separately from the full text.');
   await snap(2060,'list');
   await p.click('#close');await p.click('#again');
   await p.selectOption('#tag','link');
   await title('链接文字没改，下载地址从 v1 换成了 v2','Same link text, but the download moved from v1 to v2.');
   await snap(2200,'link');
   await click('#attachments');await p.click('#fileDemo');
   await title('文件同名，大小也一样，再比一遍内容','Same name, same size. Check the bytes.');
   await snap(1400);
   await click('#checkFiles');await p.waitForSelector('#result b');
   a.match(await p.innerText('#result'),/字节不同|different bytes/);
   await title('两个练习附件的教室不同，打开原文确认','The practice files list different rooms. Verify the original.');
   await snap(2500,'bytes');
 }
}).catch(e=>{console.error(e);process.exitCode=1;});
