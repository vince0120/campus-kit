'use strict';
const capture=require('./demo-capture.cjs'),a=require('node:assert/strict');
capture({
 slug:'swing',labels:['单摆周期','Swing Check'],width:1144,height:645,
 css:'header,.intro,footer,#privacy,#toast,.records{display:none!important}main.shell{width:96%;padding-top:13px}.card{padding:16px 19px}.summary{gap:12px}.metric{padding:8px 0}#answer{min-height:40px}#swing svg{height:133px}',
 ready:'#work[data-ready="yes"] #pendulum',
 async walk({p,title,point,click,snap}){
   const start=await p.getAttribute('#pendulum','transform');
   const scrub=async value=>p.locator('#cursor').evaluate((slider,v)=>{
     slider.value=String(v);slider.dispatchEvent(new Event('input',{bubbles:true}));
   },value);
   await title('同一只摆，哪条曲线能看出它往哪边走？','One pendulum. Which curve keeps the direction?');
   await snap(1900,'start');
   await title('从左端开始，看它经过最低点','From the left, follow the first pass through the bottom.');
   for(let i=1;i<12;i++){await scrub(Math.round(i*1000/24));await snap(i===6?470:90);}
   await p.click('#half');a.notEqual(await p.getAttribute('#pendulum','transform'),start);
   await title('0.90 秒，摆球到了另一端，两条曲线都回到了零','At 0.90 s both signals are zero. The bob is on the right.');
   await snap(2300,'half');
   await title('往回走，绿色曲线变负，橙色曲线又出现一个峰','On the way back, green goes negative. Orange peaks again.');
   for(let i=13;i<24;i++){await scrub(Math.round(i*1000/24));await snap(i===18?790:90,i===18?'second':'');}
   await p.click('#full');a.equal(await p.getAttribute('#pendulum','transform'),start);
   await title('1.80 秒才回到出发点，两个正峰只走完一轮','Back on the left at 1.80 s. Two orange peaks, one swing.');
   await snap(2600,'return');
   await title('拖动时间线，自己核对每个位置','Move the time slider to check any position.');
   await point('#cursor',1450);
 }
}).catch(e=>{console.error(e.stack.slice(0,470));process.exitCode=1;});
