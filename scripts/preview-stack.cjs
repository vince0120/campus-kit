'use strict';
const capture=require('./demo-capture.cjs'),a=require('node:assert/strict');
capture({
 slug:'stack',labels:['口袋卡包','Flashcard Pack'],width:1130,height:846,
 css:'header,.intro,footer,.below{display:none}.shell{padding-top:15px;width:96%}.deck{padding:12px 17px 8px;margin-bottom:12px}.mat{padding-block:18px 15px}.paper{min-height:352px;padding-block:12px}.plate img{max-height:124px}.center{padding-block:10px;gap:10px}.center p{font-size:20px}#solution{gap:6px;padding-top:9px}#answer{font-size:16px}#flip{margin-top:21px}#toast{left:17%;bottom:12px}',
 ready:'#work[aria-busy=false] #frontPicture img',
 async walk({p,title,snap,click}){
   await title('先看波形，箭头指的是什么？','What does the arrow measure?');
   await snap(1950,'front');
   await click('#flip');await p.waitForSelector('#solution:not([hidden])');
   await title('翻面，核对波长和答案图','Flip the card to check the marked wavelength.');
   await snap(2350,'answer');
   await click('[data-index="2"]');
   await title('选另一道带图题，看看振幅','Pick another card about amplitude.');
   await snap(1480,'second');
   await click('#flip');await p.waitForSelector('#solution:not([hidden])');
   await snap(1600);
   await title('把 6 张题卡和 4 张图一起带进 Anki','Pack six cards and four images into one Anki deck.');
   const [out]=await Promise.all([p.waitForEvent('download'),click('#pack',690)]);
   a.match(out.suggestedFilename(),/\.apkg$/);
   await p.waitForSelector('#toast:not([hidden])');
   await snap(1860,'saved');
 }
}).catch(e=>{console.error(e);process.exitCode=1;});
