'use strict';
const capture=require('./demo-capture.cjs'),a=require('node:assert/strict');
capture({
 slug:'xref',labels:['找回引用','Reference Rescue'],width:1120,height:812,
 css:'header,.intro,footer,.after{display:none!important}main.shell{width:96%;padding-top:12px}.summary{padding:8px 17px}#metrics button{padding:5px 11px}#context{margin:2px 0 5px}.queue,.detail,.plan{padding:12px 16px}#focusPane{gap:9px}.top{padding:0 0 9px}.source{padding:5px 12px;margin-bottom:8px}.destination{padding:6px 11px}.arrow{margin:2px}.lineName{margin-bottom:5px}.source p,.destination p{font-size:16px;margin:3px 0}.explain,.decisions,.bottom,.tools{margin-top:7px}.bottom,.tools{padding-top:5px}.detail,.plan{padding-bottom:8px}.excerpt{line-height:1.46}.search{margin:4px 0 8px}button.item{padding:8px 12px;gap:3px}#modal{max-height:98vh}#modal .body,#panel{gap:11px}#toast{bottom:10px}',
 ready:'#work[data-ready=yes] .item',
 async walk({p,t,title,snap,click}){
   await title('正文写着「表 1」，但这次表 1 是新加的尺寸表','Table 1 now lists dimensions. Is it still the right table?');
   a.equal(await p.innerText('.before mark'),t('表 1','Table 1'));
   a.equal(await p.innerText('.now mark'),t('表 2','Table 2'));
   await snap(2350,'start');
   await title('对照题注，首次弯曲的读数已移到表 2','The first-bend measurements moved to Table 2.');
   await click('#same');await snap(1950,'twice');
   await title('选一次新位置，同时接回两处引用','Choose one target for both references.');
   await click('#accept');await p.waitForSelector('#toast',{state:'hidden'});
   await snap(1900,'chosen');
   await title('另一个失效链接原来指向附录 A','The other missing link led to Appendix A.');
   await click('#all');await click('[data-row="1"]');await snap(1900,'appendix');
   await title('保存前再核一次，两枚书签，三处引用','Review two bookmarks for three references.');
   await click('#accept');await click('#save');a.equal(await p.locator('.reviewRow').count(),2);
   await snap(2250,'review');
   await title('副本已重新打开检查。最后到 Word 更新编号','Copy rechecked. Refresh the numbers in Word.');
   await click('#agree');
   const d=p.waitForEvent('download');await click('#confirm');
   a.equal((await d).suggestedFilename(),'CampusKit-bridge-repaired.docx');
   await p.waitForSelector('#done');await snap(2450,'done');
 }
}).catch(e=>{console.error(e.message.slice(0,450));process.exitCode=1;});
