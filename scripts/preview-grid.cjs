'use strict';
const capture=require('./demo-capture.cjs'),assert=require('node:assert/strict'),fs=require('node:fs/promises');
capture({
 slug:'grid',width:1180,height:860,labels:['课表取格','Timetable Lens'],ready:'#desk[aria-busy=false] #crop canvas',
 css:'header,.intro,footer,.fine{display:none!important}main.shell{width:1148px;margin:0 auto;padding:14px 0}'+
   '#surface{height:552px}#panel{gap:12px;padding:16px 18px}#prefs{gap:9px}.agenda{max-height:296px}',
 async walk({p,en,t,title,snap,click}){
   const action=name=>'[data-do="'+name+'"]';
   assert.equal(await p.locator('.target').count(),9);
   await title('从一张周课表里找到 9 门课','Nine classes found in a weekly screenshot.');
   await snap(1720,'start');await click('#verifyClass');
   const expected=['B305','A103','C402','D206','E207','A208','C402','P302','D206'];
   await title('对照原图，核对线性代数的教室 A103','Check the room for Algebra against the original. It says A103.');
   await snap(2000,'room');
   if((await p.inputValue('#room'))!=='A103'){
     if(await p.isVisible(action('alternate'))&&(await p.innerText(action('alternate')))==='A103')
       await click(action('alternate'));
     else await p.fill('#room','A103');
     await snap(1040);
   }
   await click('#verifyClass');
   await title('逐门核对星期、节次和地点。这里只演示这一周','Check days, periods and rooms. Keep just this week.');
   for(let i=2;i<9;i++){
     if(await p.inputValue('#room')!==expected[i])await p.fill('#room',expected[i]);
     if([2,5,8].includes(i))await snap(i===8?1050:730);
     await p.click('#verifyClass');await p.mouse.move(0,0);
   }
   await title('检查周一的日期，再读出学校作息','Check the Monday date, then read the time column.');
   await snap(1580,'times');await click(action('readBells'));await snap(1450,'select');
   await click('#readColumn');await p.waitForSelector('#from0');
   assert.equal(await p.inputValue('#from0'),'08:00');assert.equal(await p.inputValue('#to7'),'17:40');
   await title('逐行比对截图里的上下课时间','Review each start and end time against the source.');
   await snap(1850,'clock');
   await p.locator('.timeRows').evaluate(el=>el.scrollTop=el.scrollHeight);
   await snap(1320);await click('#reviewClock');await click('#applyTimes');
   await click(action('setTime'));
   await title('给这 9 次课都加上提前 15 分钟的提醒','Add a 15-minute reminder for all nine classes.');
   await p.selectOption('#reminder','15');await p.mouse.move(1,1);
   await snap(1830,'calendar');
   await title('导出 ICS，建议导入单独的课程日历','Save an ICS file and import it into a separate calendar.');
   const [file]=await Promise.all([p.waitForEvent('download'),click(action('ics'),1050)]);
   const text=await fs.readFile(await file.path(),'utf8');
   assert.equal((text.match(/^BEGIN:VEVENT/gm)||[]).length,9);
   assert.equal((text.match(/^TRIGGER:-PT15M/gm)||[]).length,9);
   assert.match(text,/LOCATION:A103/);
   await snap(1700,'end');
 }
}).catch(e=>{console.error(e);process.exitCode=1;});
