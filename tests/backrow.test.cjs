'use strict';
const test=require('node:test'),a=require('node:assert/strict');
const G=require('../docs/backrow/geometry'),T=require('../docs/backrow/text');
const near=(a0,b,delta=1e-7)=>a.ok(Math.abs(a0-b)<delta,a0+' vs '+b);
const slide={w:960,h:540};
const m={...G.base,rule:120,calibrated:true},s=G.screen(m);
test('a 3 m screen viewed from 12 m spans 125 mm on a calibrated monitor 50 cm away',()=>{
 near(s.requested,500);near(s.width*30/s.rule,125);near(s.at,50);a.ok(s.exact);
 const narrow=G.screen(m,300,800);
 near(narrow.fraction,.6);near(narrow.width,300);near(narrow.at,30);
 a.ok(!narrow.exact);a.ok(!G.screen(G.base).exact);
 const short=G.screen(m,500,100);
 near(short.height,100);near(short.fraction,100*16/9/500);
 near(Math.tan(s.angle*Math.PI/360)*2,m.screen/m.seat);
 near(G.screen({...m,seat:24}).width,s.width/2);
 near(G.screen({...m,desk:25}).width,s.width/2);
});
test('device pixel ratio is independent of the physical ruler conversion',()=>{
 for(const rule of [44,96,225,347.25])for(const seat of [1,3,7.5,35]){
   const s=G.screen({...m,rule,seat},Infinity,Infinity);
   near(s.width*30/rule/1000/(m.desk/100),m.screen/seat);
 }
 for(const key of Object.keys(G.ranges))for(const v of [NaN,0,Infinity,'10',-1])a.throws(()=>G.screen({...m,[key]:v}),new RegExp(key));
 a.throws(()=>G.screen({...m,format:'__proto__'}),/format/);
 a.throws(()=>G.screen(m,0),/geometry/);
});
test('letterboxing changes projected height even at identical em size',()=>{
 const page={...slide,runs:[{em:18}]};
 const wide=G.measure(page,s).least,old=G.screen({...m,format:'768'}),pc=G.measure(page,old).least;
 near(wide.pc,100/30);near(pc.pc,2.5);near(wide.px,36);near(pc.px,19.2);
 a.equal(wide.small,false);a.equal(pc.small,true);
 near(wide.mm,pc.mm);near(wide.mm,56.25);
 const shape=G.project(page,old);
 near(shape.y,96);near(shape.h,576);near(shape.w,1024);
 near(G.measure({...page,runs:[{em:16.2}]},s).count,0);
 a.equal(G.measure({...page,runs:[]},s).least,null);
});
test('when width is unchanged a wider screen does not shrink a wide slide physically',()=>{
 const fixed=G.screen({...m,format:'768'}),wide=G.project(slide,s),old=G.project(slide,fixed);
 near(wide.physicalW,3);near(wide.physicalH,old.physicalH);
 const tall={w:540,h:960};
 near(G.project(tall,s).physicalH,3*9/16);near(G.project(tall,fixed).physicalH,3*3/4);
});
test('bounds are always contained for a drag in either direction or an extreme resize',()=>{
 const r=G.corners(.82,.09,.13,.92),v=G.corners(.13,.92,.82,.09);
 a.deepEqual(r,v);near(r.x,.13);near(r.h,.83);
 a.deepEqual(G.resize(r,12),G.full());
 near(G.resize(G.box(1,1,0,0),2).w,.025);
 a.throws(()=>G.box(0,0,1,NaN),/box/);
});
const record=(rotation,tx,width,height)=>T.page({transform:rotation,width,height},{items:[{str:'axis',transform:tx,width:75,fontName:'main'}],styles:{main:{ascent:.8,descent:-.2}}});
test('all right-angle viewports keep an identical em while projecting the baseline',()=>{
 const tx=[12,0,0,12,60,120];
 const cases=[
   [[1,0,0,-1,0,540],960,540,60,410.4,75,12],
   [[0,1,1,0,0,0],540,960,117.6,60,12,75],
   [[-1,0,0,1,960,0],960,540,825,117.6,75,12],
   [[0,-1,-1,0,540,960],540,960,410.4,825,12,75]
 ];
 for(const [v,w,h,x,y,a0,b] of cases){
   const page=record(v,tx,w,h);a.equal(page.runs.length,1);
   const r=page.runs[0];
   near(r.x*w,x);near(r.y*h,y);near(r.w*w,a0);near(r.h*h,b);near(r.em,12);
 }
 const big=record([2,0,0,-2,-20,1100],tx,1920,1080).runs[0];
 near(big.em,24);near(big.w*1920,150);near(big.x*1920,100);
});
test('rotated and clipped text remains inside the visible page. Ignored text is counted',()=>{
 const v=[1,0,0,-1,0,540];
 const p=record(v,[0,16,-16,0,8,480],960,540).runs[0];near(p.x,0);near(p.y,0);near(p.h*540,60);
 const o={str:'word',width:30,transform:[12,0,0,12,500,200]};
 const rows=[{...o,dir:'ttb'},{...o,str:' '},{...o,transform:[1,0,0,1,1000,1000]},{...o,width:0},{...o,transform:[1,2,Infinity,0,0,0]},o];
 const z=T.page({transform:v,width:960,height:540},{items:rows});
 a.equal(z.skipped,4);a.equal(z.runs.length,1);
 a.throws(()=>T.page({width:0,height:10},{items:[]}),/dimensions/);
 a.throws(()=>T.page({width:10,height:10,transform:[1,2]},{items:[]}),/dimensions/);
});
test('a suggested focus includes the whole estimated box and limits zoom to keep context',()=>{
 for(const shape of [slide,{w:500,h:500},{w:200,h:1000},{w:1200,h:120}])for(const format of Object.keys(G.formats)){
   const s=G.screen({...m,format});
   for(const x of [0,.02,.45,.99])for(const y of [0,.4,.98])for(const f of [.002,.1,.67,1]){
     const r={x,y,w:Math.min(f,1-x),h:Math.min(f/2,1-y),em:1};
     const frame=G.focus(shape,s,r),gain=G.project(shape,s,frame).gain;
     a.ok(frame.x<=x+1e-8&&frame.y<=y+1e-8);
     a.ok(frame.x+frame.w>=x+r.w-1e-8&&frame.y+frame.h>=y+r.h-1e-8);
     a.ok(gain>=1-1e-8&&gain<=5+1e-8);
   }
 }
});
test('the teacher checklist omits all extracted strings and keeps unmeasured pages distinct from zero flags',()=>{
 const v={...slide,skipped:0,runs:[{text:'PRIVATE',em:16}]};
 const report=G.csv({pages:[v,{...v,runs:[]},{...v,runs:[{em:30}]},{...v,skipped:1}]},
   s,[{index:0},{index:0},{index:3}],new Map([[0,'revise'],[1,'=PRIVATE']]));
 const rows=report.trim().split('\r\n').map(line=>line.split(','));
 a.equal(rows.length,5);a.ok(rows.every(r=>r.length===13));a.doesNotMatch(report,/PRIVATE/);
 a.equal(rows[1][11],'2');a.deepEqual(rows.slice(1).map(r=>r.at(-1)),['revise','manual','pending','partial']);
 a.deepEqual(rows.slice(1).map(r=>r[3]),['1','','0','1']);
});
