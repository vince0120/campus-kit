'use strict';
// Four questions from built-in samples. Session data belongs to this tab.
const TourQuiz=(()=>{
 const items=[
  {slug:'notes',front:0,back:0,answer:1,
   subject:['抽样','Sampling'],
   prompt:['两组一共 40 人，等候超 10 分钟的占多少？','What share of these 40 diners waited over 10 minutes?'],
   alt:['12 点是 20 人中的 14 人，13 点是 20 人中的 2 人。','At noon, 14 of 20. At 1 pm, 2 of 20.'],
   choices:[['16%','16%'],['40%','40%'],['70%','70%']],
   why:['两个时段合计 14 + 2 = 16 人。16 ÷ 40 得到 40%。这只是样本的比例。','14 + 2 gives 16 long waits. Divide by 40 to get 40% for this sample.']},
  {slug:'mask',front:0,back:1,answer:2,
   subject:['生物','Biology'],
   prompt:['绿色 1 号框遮住了哪个结构？','Which structure is behind the green box marked 1?'],
   alt:['示意图中，1 号框的线指向胞体左侧的短分枝。','In the diagram, box 1 points at the short branches on the left of the cell body.'],
   choices:[['细胞核','Nucleus'],['髓鞘','Myelin sheath'],['树突','Dendrites']],
   why:['图左侧从胞体伸出的短分枝是树突。细胞核在胞体内，髓鞘在右侧。','The branches on the left are dendrites. The nucleus is inside the cell body. The myelin sheath is on the right.']},
  {slug:'stack',front:0,back:1,answer:0,
   subject:['物理','Physics'],
   prompt:['横轴表示位置，橙色箭头量的是什么？','The horizontal axis shows position. What does the orange arrow measure?'],
   alt:['正弦波上的水平箭头连接相邻两个波峰。','A horizontal arrow connects adjacent crests on a wave.'],
   choices:[['波长','Wavelength'],['振幅','Amplitude'],['周期','Period']],
   why:['相邻两个波峰之间的距离是波长。振幅量竖直方向的最大位移，周期量时间。','The distance between adjacent crests is a wavelength. Amplitude measures displacement. A period measures time.']},
  {slug:'duo',front:1,back:2,answer:1,
   subject:['英语','English'],
   prompt:['想表达把杆子竖直放好，英文里漏了哪个词？','Which word tells you to stand the pole vertically?'],
   alt:['中文要求竖起一根杆，试写为 Place a 1 m pole on flat ground.','The attempt reads “Place a 1 m pole on flat ground.”'],
   choices:[['apart','apart'],['upright','upright'],['sideways','sideways']],
   why:['原句是 Place a 1 m pole upright on level ground. 这里 upright 表示竖直放置。','“Place a 1 m pole upright on level ground.” Upright describes the pole. Level describes the ground.']}
 ];
 const newRound=(order=items.map((_,i)=>i))=>({order:[...order],picks:[],done:false});
 const current=s=>items[s.order[s.picks.length]];
 function mark(s,k){
   const item=current(s);
   if(s.done||s.picked!==undefined||!Number.isInteger(k)||!item?.choices[k])return s;
   return {...s,picked:k};
 }
 function forward(s){
   if(s.done||s.picked===undefined)return s;
   const picks=s.picks.concat(s.picked);
   return {order:s.order,picks,done:picks.length===s.order.length};
 }
 const misses=s=>s.order.filter((n,j)=>j<s.picks.length&&items[n].answer!==s.picks[j]);
 const share=en=>'https://vince0120.github.io/campus-kit/tour.html'+(en?'?lang=en':'')+'#quiz';
 return {items,newRound,current,mark,forward,misses,share};
})();
if(typeof module!=='undefined')module.exports=TourQuiz;
