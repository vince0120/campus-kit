'use strict';
// Fictional student feedback about finding and using rooms for group study.
const SurveyDemo={
 text:'答卷编号,Q1 找到空位,Q2 预约顺手,Q3 常被打断,Q4 适合讨论,Q5 设备够用,开放建议\n'+
   ['A01,5,4,1,5,4,试试延长开放时间','A02,4,5,2,3,4,','A03,2,2,4,2,3,','A04,3,4,3,2,2,',
    'A05,1,3,4,2,2,','A06,4,3,2,4,5,','A07,3,3,2,4,2,','A08,4,4,1,4,3,',
    'A09,3,2,3,4,3,','A10,5,4,2,4,5,','A11,2,3,5,3,1,','A12,3,4,2,5,5,',
    'A13,2,,5,1,2,','A14,4,3,1,8,4,','A15,1,3,4,3,4,','A15,2,3,4,3,4,修订'].join('\n'),
 reverse:'Q3 常被打断'
};
if(typeof module!=='undefined')module.exports=SurveyDemo;
