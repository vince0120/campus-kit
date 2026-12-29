'use strict';
// Both sources describe fictional classroom exercises. They are deliberately
// similar so an exact match in the wrong document cannot end the review.
const QuoteDemo=(()=>{
 const R=typeof module==='object'?require('./read'):QuoteReader;
 function data(en){
   const names=en?['Weekday library visits','Weekend library visits']:['图书馆工作日观察','图书馆周末观察'];
   const pages=en?[[
     'Weekday pilot\nWe timed the wait between collecting a ticket and finding a seat.\nThe mean wait fell by 1.8 minutes.\nWe recorded each visit once.\nAfter four weeks of observation, the team',
     'compared both reading rooms during the lunch break.\nThe observations did not support extending opening hours.\nAttendance was similar in both rooms.'
   ],[
     'Weekend pilot\nA second team observed the same two reading rooms on weekends.\nThe mean wait fell by 18 minutes.\nThe largest difference was on Sunday afternoons.\nWe recorded each visit once.',
     'Comments\nOne weekend included a public holiday. The two groups were measured at different times.'
   ]]:[[
     '工作日试点\n计时从取号开始，到找到座位为止。\n平均等候时间缩短了1.8分钟。\n每次到访只记录一次。\n在连续四周的观察结束后',
     '团队比较了两个阅览室午休时段的入座情况。\n现有数据并不支持延长开馆时间。\n两个阅览室的到馆人数接近。'
   ],[
     '周末试点\n另一组同学在周末观察了同样的两个阅览室。\n平均等候时间缩短了18分钟。\n差异最大的是周日下午。\n每次到访只记录一次。',
     '补充说明\n其中一个周末恰逢节假日。两个小组的计时段不同。'
   ]];
   const src=pages.map((p,i)=>({...R.plain(names[i],p.join('\f')),tags:i?['7','8']:['41','42']}));
   const raw=(en?[
     'A:41\tThe mean wait fell by 18 minutes.',
     'A:42\tThe observations did […] support extending opening hours.',
     'A:41-42\tAfter four weeks of observation, the team compared both reading rooms during the lunch break.',
     'B:8\tThe largest difference was on Sunday afternoons.',
     'We recorded each visit once.',
     'The library added forty new desks.'
   ]:[
     'A:41\t平均等候时间缩短了18分钟。',
     'A:42\t现有数据[…]支持延长开馆时间。',
     'A:41-42\t在连续四周的观察结束后团队比较了两个阅览室午休时段的入座情况。',
     'B:8\t差异最大的是周日下午。',
     '每次到访只记录一次。',
     '图书馆增设了四十张新书桌。'
   ]).join('\n');
   return {src,raw};
 }
 return {data};
})();
if(typeof module==='object')module.exports=QuoteDemo;
