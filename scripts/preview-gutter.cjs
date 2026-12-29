'use strict';
const capture=require('./demo-capture.cjs'),a=require('node:assert/strict');
capture({
 slug:'gutter',labels:['装订预检','Binding Proof'],width:1120,height:788,
 css:'header,.intro,footer,.ledger,.tips{display:none!important}main.shell{width:96%;padding-top:11px}#work{gap:11px}.summary{padding:10px 18px}.rack .card{padding:13px 16px}.toolbar{padding:9px 4px}.stage{padding:18px 14px 10px}.book{width:min(100%,calc(378px * var(--ratio)))}#detail{padding-top:6px}.measure{padding:6px 9px}.preview{padding-bottom:11px}.option{padding:8px}.rack{gap:9px}#advice .actions{margin-top:8px}#sides{margin-top:9px}.frontRow{margin-top:10px;padding-top:9px}',
 ready:'#work[data-ready=yes] .folio',
 async walk({p,title,snap,click}){
   const ready=async()=>p.waitForSelector('#work[data-ready=yes] .folio');
   const count=async()=>p.locator('#totals b').evaluateAll(v=>v.map(n=>Number(n.textContent)));
   a.deepEqual(await count(),[8,0,0,0]);
   await title('两页的字都靠着书脊。是从哪里开始错边的？','Why do both pages run into the binding?');
   await snap(2400,'start');
   await title('封面后补一面，正文就会从新纸的正面开始','Try a blank back cover. Start the text on a front.');
   await click('#trial');await ready();a.deepEqual(await count(),[1,1,0,0]);await snap(2150,'blank');
   await title('再翻一页。现在书脊两侧都有足够的留白','Both sides of the spine now have room.');
   await click('#next');await ready();await snap(2080,'fixed');
   await title('还有一张宽表。它的左右两边都越了线','One wide table still crosses both guides.');
   await click('#findIssue');await ready();await snap(2200,'wide');
   await title('只缩小这张表，保留其他页面的字号','Reduce just this page. Leave the others unchanged.');
   await click('#adjustAll');await ready();a.deepEqual(await count(),[0,1,1,0]);
   a.match(await p.innerText('#detail'),/89\.\d%/);await snap(2300,'fit');
   await title('试印同一张纸的正反面。原稿第 8 页和第 9 页','Proof both sides of one sheet, pages 8 and 9.');
   await click('#trySheet');a.ok(await p.isEnabled('#compose'));await snap(2100,'proof');
   await title('重新打开 PDF 核对版面，再下载试印件','Reopen and measure the PDF before downloading it.');
   await click('#compose');await p.waitForSelector('#save');await snap(1900,'save');
 }
}).catch(e=>{console.error(e.message.slice(0,480));process.exitCode=1;});
