'use strict';
const capture=require('./demo-capture.cjs'),a=require('node:assert/strict');
capture({
 slug:'duplex',labels:['配页核对','Duplex Check'],width:1144,height:766,
 css:'header,.intro,footer,#privacy,#toast,#loader{display:none!important}main.shell{width:96%;padding-top:14px}#work{gap:14px}#work .pad{padding:12px 16px}.scans{width:min(100%,calc(var(--n)*109px))}.pile{padding:8px 14px 10px}#pilesList{margin:7px 0;gap:8px}.pileTitle{margin-bottom:6px}.leftCol,.rightCol{gap:10px}.scan{gap:3px}.ordered{gap:14px;max-width:603px;margin:auto}#dialog .body,#content{gap:8px}#dialog .body{padding:18px}#dialog .note{padding:8px}#dialog .hint{font-size:13px}#dialog .zoomBox{height:33dvh}#sequence{margin-top:7px}',
 ready:'#work[data-ready="yes"] #guess4',
 async walk({p,title,click,snap}){
   await title('四张纸，扫到了七面。缺了哪一面？','Four sheets and seven scans. Which face is missing?');
   await snap(2850,'start');await click('#guess4',600);
   await title('背面有 2、6、8，缺的是第二张纸的背面','Backs 2, 6 and 8 are here. Look at the back of sheet two.');
   await snap(1950,'guess');await click('#recover',650);
   a.equal(await p.locator('.printed').count(),8);
   await title('补回第 4 面。按页序核对所有扫描件','Add face 4. Check the scans in their new order.');
   await snap(2500,'order');await click('[data-face="4"]',550);
   await p.waitForSelector('#viewR1 canvas');
   await title('点开补扫件 R1，核对笔迹和方向','Open rescan R1 to check the writing and orientation.');
   await snap(2500,'rescan');await click('#close');await click('#another',530);
   await title('再试一次。这回有八张扫描件，怎么还缺一页？','Eight scans this time. How can one page still be missing?');
   await snap(2250,'extra');await click('#compareScans',540);
   await p.waitForSelector('#viewB2 canvas');
   await title('两面都写着 6。核对原纸后，再把多扫的一面暂放一旁','Two sixes. Check the paper before setting the extra scan aside.');
   await snap(3200,'twins');
   p.once('dialog',d=>d.accept());await click('#park',660);
   a.ok(await p.isDisabled('#export'));await p.waitForSelector('#guess4');
   await title('这下看见缺口了。轮到你来补齐这份作业','The gap is back. Try it yourself on the sample.');
   await snap(2000,'again');
 }
}).catch(e=>{console.error(e.stack.slice(0,470));process.exitCode=1;});
