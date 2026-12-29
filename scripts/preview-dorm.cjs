'use strict';
const capture=require('./demo-capture.cjs'),a=require('node:assert/strict');
capture({
 slug:'dorm',labels:['宿舍试摆','Dorm Layout'],width:1152,height:767,
 css:'header,.intro,footer,.inventory,.fine{display:none!important}main.shell{width:96%;padding-top:12px}.rail .card{padding:17px 21px}#floor svg{height:572px}.rail{gap:12px}.options{gap:12px}.meters{margin-block:12px}.bar{padding-block:9px}#selected{min-height:68px}.result h2{font-size:21px}',
 ready:'#work[data-ready=yes] #floor svg',
 async walk({p,title,snap,click}){
   const width=async()=>p.locator('.meter b').last().innerText();
   const move=async distance=>{
     await p.locator('#progress').evaluate((el,n)=>{el.value=n;el.dispatchEvent(new Event('input'));},String(distance));
   };
   a.match(await width(),/^46/);
   await title('门宽 90 厘米，行李箱宽 54 厘米，为什么进不去？','A 90 cm door. A 54 cm bag. What stops it?');
   await snap(2300,'start');
   await title('床边只剩 50 厘米。先把收纳箱向左挪 8 厘米','A 50 cm gap. Shift the trunk 8 cm left.');
   await click('#move0');a.match(await width(),/^54/);await snap(2000,'trial');
   await title('门完全打开后，箱子先直进，再横移','Open the door fully. Slide forward, then right.');
   await click('#apply');await move(80);await snap(750,'first');
   for(const n of [140,197,222]){await move(n);await snap(350);}
   await title('行李箱两侧各留 2 厘米，正好能通过','With 2 cm on each side, it just fits.');
   await move(257);await snap(1680,'gap');
   for(const n of [301,378,427]){await move(n);await snap(410);}
   await title('把行李送到床边，看看和原来的差别','Reach the bed. Compare both layouts.');
   await click('#compare');await snap(2100,'compare');
   await click('#done');await click('#undo');
   await title('再试一次。这次进门前先把箱子转个方向','Or turn the bag before entering.');
   await click('#rotate');a.match(await p.innerText('#verdict'),/410 cm/);
   await move(0);await snap(1250,'turn');
   for(const n of [100,186,197,258,330,410]){await move(n);await snap(n===258?900:360);}
   await title('这条路线不用移动任何家具','This route leaves the furniture in place.');
   await snap(2100,'fit');
 }
}).catch(e=>{console.error(e.message.slice(0,420));process.exitCode=1;});
