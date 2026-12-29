'use strict';
// Original exercises. These clocks, course details and measurements are examples.
const LoopExamples=(()=>{
 const L=typeof module==='object'?require('./set'):LoopSet;
 const samples={
   morning:{
     name:['校园早八','Campus mornings'],
     rows:[
       ['audit','08:00 开始连上两节课。每节 45 分钟，中间休息 10 分钟。几点下课？','Two 45-minute classes start at 08:00 with a 10-minute break in between. When does the second end?','09:40',
         '共 45 + 10 + 45 = 100 分钟。从 08:00 往后数 1 小时 40 分。','The two classes and one break take 100 minutes. Add 1 hour and 40 minutes to 08:00.'],
       ['pitch','09:00 开始汇报，每组讲 7 分钟，组间换场 2 分钟。第 4 组几点开始？','Talks start at 09:00. Each takes 7 minutes with 2 minutes between talks. When does group 4 start?','09:27',
         '第 4 组之前有 3 次汇报和 3 次换场，共 3 × 9 = 27 分钟。','Three talks and three changeovers take 3 × 9 = 27 minutes.'],
       ['replay','08:50 开始，用 1.5 倍速连续听完 48 分钟的录课。几点听完？','At 08:50 you play a 48-minute lecture at 1.5× without stopping. When do you finish?','09:22',
         '实际用时为 48 ÷ 1.5 = 32 分钟，08:50 再过 32 分钟是 09:22。','Divide 48 by 1.5 to get 32 minutes. Add them to 08:50.'],
       ['review','10:05 前要签到，路上走 9 分钟，坐车 17 分钟，另留 5 分钟。按这个计划最晚几点出门？','Sign in by 10:05. Allow 9 minutes to walk, 17 on the bus and 5 to spare. When should you leave at the latest?','09:34',
         '总共预留 31 分钟。10:05 倒推 31 分钟是 09:34。','Allow 31 minutes altogether. Count back from 10:05.'],
       ['handout','09:16 开始打印。先预热 2 分钟，再以每分钟 8 页的速度单面打印 96 页。几点印完？','Printing starts at 09:16 with a 2-minute warm-up. Then 96 pages print at 8 pages per minute. When is it done?','09:30',
         '96 ÷ 8 = 12 分钟，加预热共 14 分钟。','Printing takes 12 minutes plus 2 minutes to warm up.'],
       ['shuttle','校车 09:20 发车，之后每 12 分钟一班。09:22 到站，坐满 16 分钟，最早几点抵达？','Buses leave at 09:20 and every 12 minutes after. You get there at 09:22. After a 16-minute ride, when will you arrive?','09:48',
         '错过了 09:20，下一班是 09:32。再过 16 分钟到达。','You miss the first bus. The next one leaves at 09:32 and takes 16 minutes.']
     ]
   },
   lab:{
     name:['实验室八问','Eight lab stops'],
     rows:[
       ['uncertainty','三次读数为 4、6 和 14。算术平均数是多少？','The readings are 4, 6 and 14. What is the arithmetic mean?','8',
         '读数合计 24，除以 3 得 8。','The sum is 24. Divide by 3.'],
       ['swing','一次完整往返计一个周期。6 次完整往返用了 12 秒，平均周期是多少秒？','Six complete oscillations take 12 seconds. What is the mean period in seconds?','2',
         '12 秒除以 6 个完整周期。','Divide 12 seconds by 6 complete cycles.'],
       ['lines','从 0.0 秒到 1.0 秒，每隔 0.1 秒记一次，包含两个端点。总共有几条记录？','Record one sample every 0.1 seconds from 0.0 to 1.0 seconds, including both endpoints. How many samples?','11',
         '10 段间隔加上起点的一次读数。','Ten intervals plus the reading at the start.'],
       ['calibrate','标定关系为 y = 2x + 1，测得 y = 27。x 为多少？','A calibration gives y = 2x + 1. If y = 27, what is x?','13',
         '先减去截距 1，再除以斜率 2。','Subtract 1 and divide by 2.'],
       ['motion','物体 200 秒内行进 1.2 千米。平均速率是每秒多少米？','An object travels 1.2 km in 200 seconds. What is its mean speed in metres per second?','6',
         '1.2 千米等于 1,200 米，除以 200 秒。','Convert to 1,200 m and divide by 200 seconds.'],
       ['pair','有 12 个样本，甲漏测了 1、2 号，乙漏测了 2、3 号。能组成几对完整记录？','Of 12 samples, A missed 1 and 2. B missed 2 and 3. How many complete pairs remain?','9',
         '共有 3 个样本缺至少一个记录，2 号只扣一次。','Three distinct IDs lack a measurement. Do not count 2 twice.'],
       ['split','训练样本来自甲、乙、丙三人，验证样本来自乙、丁两人。两边重合了几人？','Training includes people A, B and C. Validation includes B and D. How many people occur in both sets?','1',
         '两个集合的交集里只有乙。','Only B is in both sets.'],
       ['curve','训练已到第 12 步，从第 8 步的存档重新执行第 9 到第 15 步。旧分支有几步被替代？','A run reached step 12. You restore step 8 and redo steps 9 through 15. How many old steps were replaced?','4',
         '旧记录中第 9、10、11、12 步被替代。','Steps 9, 10, 11 and 12 of the old run were replaced.']
     ]
   }
 };
 const names=Object.keys(samples);
 function sample(key,en,round=1){
   if(!Object.hasOwn(samples,key))throw Error('preset');
   const {name,rows}=samples[key];
   const deck=L.make(name[+en],rows.map(v=>({q:v[en?2:1],a:v[3],why:v[en?5:4]})),null,round);
   return {...deck,preset:key,round,tools:rows.map(r=>r[0])};
 }
 const home='https://vince0120.github.io/campus-kit/loop/';
 function invite(key,round,start,en){
   const deck=sample(key,en,round);
   if(!Number.isInteger(start)||start<0||start>=deck.items.length)throw Error('start');
   return home+'?'+(en?'lang=en&':'')+'v=1&set='+key+'&round='+round+'&start='+(start+1);
 }
 function load(url,en){
   const q=new URL(url).searchParams;
   const defaults=()=>({deck:sample('morning',en),start:0});
   if(!['v','set','round','start'].some(k=>q.has(k)))return defaults();
   try{
     const key=q.get('set'),r=q.get('round'),s=q.get('start');
     if(['v','set','round','start'].some(k=>q.getAll(k).length!==1)||q.get('v')!=='1'||
       !/^[1-9]\d{0,3}$/.test(r)||!/^[1-9]\d?$/.test(s))throw Error('preset');
     const deck=sample(key,en,+r);
     if(+s>deck.items.length)throw Error('start');
     return {deck,start:+s-1};
   }catch{return {...defaults(),fallback:true};}
 }
 return {sample,names,invite,load,home};
})();
if(typeof module==='object')module.exports=LoopExamples;
