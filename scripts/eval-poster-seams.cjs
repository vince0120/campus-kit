'use strict';
const assert=require('node:assert/strict'),L=require('../docs/poster/layout.js'),S=require('../docs/poster/seams.js');
let seed=20261228;
const random=n=>Math.floor(n*((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296));
// Shortest path over all admissible integer positions. Extremal joins for
// integer inputs lie on this lattice (only +span or a box edge is needed).
function exhaustive(length,cap,o,ranges){
 const spans=Array(length+1).fill(Infinity);spans[0]=1;
 for(let x=0;x<length;x++){
   if(!Number.isFinite(spans[x]))continue;
   if(length-x<=cap)return spans[x];
   for(let i=x+1;i<=x+cap-o;i++)if(ranges.every(([a,b])=>i<=a||i>=b))spans[i]=Math.min(spans[i],spans[x]+1);
 }
 return Infinity;
}
function verify(count=10000,layouts=2000){
let bad=0;
for(let n=0;n<count;n++){
 const length=50+random(180),cap=15+random(55),o=random(cap-6);
 const ranges=Array.from({length:random(7)},()=>{const a=random(length);return [a,Math.min(length,a+random(28)+1)];});
 const expected=exhaustive(length,cap,o,ranges);
 const forbidden=S.ranges(ranges.map(([a,b])=>({x:a/length,w:(b-a)/length})),true);
 const got=S.axis(length,cap,o,forbidden);
 const count=got?.length??Infinity;
 if(count!==expected){bad++;continue;}
 if(got){
   assert.equal(got[0],0);
   for(const [i,x] of got.entries()){
     const next=got[i+1]??length;
     assert.ok(next>x&&next-x+(i===got.length-1?0:o)<=cap+1e-7);
     assert.ok(ranges.every(([a,b])=>x<=a+1e-7||x>=b-1e-7));
   }
 }
}
assert.equal(bad,0);
let blocked=0;
for(let n=0;n<layouts;n++){
 const src={w:100+random(1890),h:100+random(2630)};
 const zones=Array.from({length:1+random(8)},()=>({x:random(750)/1000,y:random(750)/1000,w:(1+random(240))/1000,h:(1+random(240))/1000}));
 const budget=1+random(100),cfg={paper:['A4','A3','Letter','Legal'][random(4)],mode:'budget',budget,overlap:random(50),margins:Array.from({length:4},()=>random(45)),calibration:[85+random(300)/10,85+random(300)/10]};
 const p=S.plan(src,cfg,zones);
 assert.ok(!p.over&&p.total<=budget&&p.total===p.tiles.length&&p.scale<=p.unprotected.fit.scale+1e-8);
 if(!p.actual)blocked++;
 const {printable:a,gain}=p.paper;
 for(const t of p.tiles){
   assert.ok(t.pos.x>=a.x-1e-6&&t.pos.y>=a.y-1e-6&&t.pos.x+t.pos.w<=a.x+a.w+1e-6&&t.pos.y+t.pos.h<=a.y+a.h+1e-6);
   assert.ok(Math.abs(t.pos.w*gain.x-t.window.w)<1e-6&&Math.abs(t.pos.h*gain.y-t.window.h)<1e-6);
   assert.ok(t.normalized.x+t.normalized.w<=1+1e-6&&t.normalized.y+t.normalized.h<=1+1e-6);
 }
 for(const z of zones){
   assert.ok(p.tiles.some(({visible:v})=>z.x*p.w>=v.x-1e-6&&z.y*p.h>=v.y-1e-6&&(z.x+z.w)*p.w<=v.x+v.w+1e-6&&(z.y+z.h)*p.h<=v.y+v.h+1e-6));
 }
}
return {count,layouts,bad,blocked};
}
if(require.main===module)console.log(verify(75000,35000));
module.exports=verify;
