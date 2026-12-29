'use strict';
const capture=require('./demo-capture.cjs'),a=require('node:assert/strict');
capture({
 slug:'flow',labels:['简历读序','Résumé Order'],width:1152,height:743,
 css:'header,.intro,footer,#privacy,#toast{display:none!important}main.shell{width:96%;padding-top:12px}.card{padding:14px 19px}#list{height:365px}.back{margin-top:8px}',
 ready:'#work[data-ready=yes] #pdf',
 async walk({p,en,t,title,snap,point,click}){
   const loaded=async n=>{
     await p.waitForSelector('#busy',{state:'hidden'});
     a.equal(await p.innerText('.summary b'),t('换栏 '+n+' 次',n+' column switch'+(n===1?'':'es')));
   };
   await loaded(23);
   await title('A 和 B 外观一样。哪份把教育经历插进了联系栏？','They look identical. Which one puts Education under Contact?');
   await snap(2100,'start');
   await click('#plus');await snap(1400,'read');
   await title('A 在两栏之间来回跳了 23 次','A switches columns 23 times.');
   await click('#plus');await snap(800);
   await click('#plus');await snap(1000);
   await title('换成 B，联系栏下面读到的就是邮箱','In B the email address follows Contact.');
   await click('#caseB');await loaded(1);await snap(1900,'b');
   await title('回到 A，试试按栏整理','Back to A. Try reading by column.');
   await click('#caseA');await loaded(23);await snap(750);
   await click('#columnMode');await loaded(1);await snap(1650,'fixed');
   await title('把表单里的文字粘回来，看看哪些行错了位','Paste the form result back to find misplaced lines.');
   await click('#check');await click('#fillSample');await snap(1550,'paste');
   await click('#test');
   a.match(await p.innerText('#match'),/回跳 1|Back 1/);
   await title('粘贴结果有一处回跳，点行号就能回到原页','One backward step. Select the line to see it on the page.');
   await snap(2700,'matched');
   await title('核对后复制或导出文字，原文件保持不变','Copy or export the checked text. The PDF stays intact.');
   await point('#copy',1750);
 }
}).catch(e=>{console.error(e.message.slice(0,420));process.exitCode=1;});
