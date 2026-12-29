'use strict';
// Artificial carbon copies, form lookalikes, shifted sheets and faint ink.
// These are deterministic pixel cases for a warning heuristic, not accuracy
// estimates for camera scans. No application thresholds are fitted here.
const {describe,distance,similar}=require('../docs/duplex/scan');
const assert=require('node:assert/strict');
const width=192,height=270;
function render(seed,{delta=0,dx=0,dy=0,light=0,tip=0,empty=false}={}){
  const data=new Uint8ClampedArray(width*height*4).fill(255);
  let x=seed;
  const next=n=>((x=Math.imul(x,1664525)+1013904223>>>0)>>>1)%n;
  const stroke=(left,top,w,h,ink)=>{
    for(let i=0;i<w;i++)for(let j=0;j<h;j++){
      const u=left+i+dx,v=top+j+dy;
      if(u<0||v<0||u>=width||v>=height)continue;
      const k=4*(v*width+u);
      data.fill(Math.min(data[k],255-ink+light),k,k+3);
    }
  };
  if(!empty){
    stroke(12,13,168,22,115);
    for(let i=0;i<5;i++)stroke(18+i*24,22,16,3,230);
    for(let row=0;row<12;row++){
      for(let i=0;i<6;i++)stroke(19+i*25,48+row*17,6+next(17),2+next(2),80+next(141));
      stroke(15,54+row*17,162,1,35);
    }
  }
  if(tip){
    const u=13+next(151),v=43+next(190)+delta;
    for(let i=0;i<10;i++)stroke(u+i,v+(i<3?i:6-i),1,2,tip);
  }
  return {data,width,height};
}
const groups=[
  ['identical',{},{}],['lighter',{}, {light:10}],
  ['shift-x',{}, {dx:1}],['shift-y',{}, {dy:1}],
  ['shift-y3',{}, {dy:3}],['shift-xy-light',{}, {dx:2,dy:-3,light:10}],
  ['shift-y12',{}, {dy:12}],
  ['different-form',{}, {},1],
  ['same-form-other-answer',{tip:195},{tip:195,delta:10}],
  ['empty', {empty:true}, {empty:true}],
  ['tiny-tick',{empty:true,tip:200},{empty:true,tip:200,delta:20}],
  ['faint-tick',{empty:true,tip:25},{empty:true,tip:25,delta:20}]
];
for(const [name,a,b,offset=0] of groups){
  const runs=128,rows=[];
  for(let i=0;i<runs;i++){
    const left=describe(render(i,a)),right=describe(render(i+offset,b));
    const match=similar([{id:'A',ink:left},{id:'B',ink:right}]).results.length;
    rows.push({sparse:right.sparse,match,d:distance(left,right)});
  }
  const sparse=rows.filter(x=>x.sparse).length,near=rows.filter(x=>x.match).length;
  const median=rows.map(r=>r.d).sort((a,b)=>a-b)[runs/2];
  console.log(name,{runs,near,sparse,median:median.toFixed(4)});
  if(name==='identical')assert.equal(near,runs);
  if(name==='empty')assert.equal(sparse,runs);
}
