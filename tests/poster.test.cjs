'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const L=require('../docs/poster/layout.js'),S=require('../docs/poster/seams.js');
const P=require('../docs/poster/compose.js'),G=require('../docs/poster/guard.js');
const sample=require('../docs/poster/example.js');
const {PDFDocument,PDFName,PDFNumber,degrees}=require('../docs/handout/vendor/pdf-lib.js');
const near=(a,b,tol=1e-6)=>assert.ok(Math.abs(a-b)<tol,a+' vs '+b);
const a2={w:420,h:594},borderless={marks:false,overlap:0,margins:[0,0,0,0]};
const QR={x:.44,y:.71,w:.12,h:.105};
test('Four A4s fit A2 exactly. The 841 mm edge of A1 exceeds two A3s.',()=>{
 const v=L.plan(a2,borderless);
 assert.equal(v.total,4);assert.equal(v.paper.turn,'portrait');
 assert.deepEqual(v.tiles.map(t=>t.tag),['A1','A2','B1','B2']);
 assert.deepEqual(v.tiles[3].window,{x:210,y:297,w:210,h:297});
 const other=L.plan({w:594,h:841},{...borderless,paper:'A3'});
 assert.equal(other.total,6);assert.equal(other.fit.total,4);near(other.fit.scale,840/841);
 assert.equal(L.nominal({w:1189.33,h:841}),'A0');
 assert.equal(L.nominal({w:840,h:594}),'');
 assert.equal(L.rowLabel(26),'AA');assert.equal(L.rowLabel(99),'CV');
});
test('Sheet budget chooses the largest feasible scale, including rotated paper and unusually long banners',()=>{
 const p=L.plan(a2,{mode:'budget'});
 assert.equal(p.total,4);assert.equal(p.actual.total,8);near(p.w,368);near(p.h,368*594/420);
 assert.equal(p.cheaper.total,3);near(p.cheaper.w,275);
 assert.equal(p.cheaper.paper.turn,'landscape');
 const banner=L.plan({w:12000,h:200},{mode:'budget',budget:100});
 assert.equal(banner.over,false);near(banner.w,10000);
 assert.ok(L.plan(a2,{mode:'scale',value:2400}).over);
 for(let i=1;i<=65;i++){
   const src={w:318+i*7,h:981-12*i},o=i%17;
   const q=L.plan(src,{mode:'budget',budget:i,overlap:o,paper:i%3?'A4':'Letter',marks:i%2>0});
   let best=0;
   for(const a of q.stock)for(let c=1;c<=i;c++)for(let r=1;r*c<=i;r++){
     const x=c*a.cap.w-(c-1)*o,y=r*a.cap.h-(r-1)*o;
     best=Math.max(best,Math.min(x/src.w,y/src.h));
   }
   near(q.scale,best);assert.ok(q.total<=i);
 }
});
test('Physical gains and asymmetric margins map to exact PDF paper positions',()=>{
 const p=L.plan(a2,{paper:'custom',custom:[300,220],turn:'landscape',calibration:[97.4,101.7],
   margins:[5,7,12,4],mode:'height',value:792,overlap:8});
 near(p.w,560);near(p.h,792);
 assert.deepEqual(p.paper.printable,{x:10,y:11,w:277,h:191});
 for(const t of p.tiles){
   const {pos,window:w}=t;near(pos.w*.974,w.w);near(pos.h*1.017,w.h);
   assert.ok(pos.x>=10-1e-6&&pos.y>=11-1e-6&&pos.x+pos.w<=287+1e-6&&pos.y+pos.h<=202+1e-6);
   if(t.c)near(w.x-(p.tiles[t.index-1].window.x+w.w),-8);
   if(t.r)near(w.y-(p.tiles[t.index-p.cols].window.y+w.h),-8);
 }
 const last=p.tiles.at(-1).normalized;near(last.x+last.w,1);near(last.y+last.h,1);
});
test('An invalid paper, no printable area and invalid or empty selections produce explicit errors',()=>{
 for(const [key,values] of Object.entries({budget:[0,101,1.5],paper:['__proto__','B12'],margins:[[2,3,4,NaN],[-1,0,0,0]],overlap:[51,null]})){
   for(const v of values)assert.throws(()=>L.plan(a2,{[key]:v}));
 }
 assert.throws(()=>L.plan(a2,{margins:[100,100,100,100]}),/area/);
 assert.throws(()=>L.plan(a2,{calibration:[84,98]}),/calibrate/);
 assert.throws(()=>L.plan(a2,{mode:'scale',value:0}),/scale/);
 assert.throws(()=>S.plan(a2,{},[{...QR,x:.99}]),/zone/);
 assert.throws(()=>S.plan(a2,{},Array(13).fill(QR)),/zone/);
});
test('Protected boxes adjust visible joins, retain the specified overlap and give explicit fallback sizes',()=>{
 const p=S.plan(a2,{mode:'budget'},[QR]);
 assert.equal(p.total,4);assert.ok(p.w<p.unprotected.w);
 near(p.w,188/.56);near(p.tiles[1].visible.x,p.w*.44);
 near(p.tiles[0].window.w,p.tiles[1].window.x+8);
 const all=[{x:0,y:0,w:1,h:1}];
 const q=S.plan(a2,{mode:'actual'},all);
 assert.ok(q.over&&q.blocked);assert.equal(q.tiles.length,0);assert.equal(q.actual,null);
 assert.equal(q.fit.total,1);near(q.fit.w,188);
 assert.deepEqual(S.plan(a2,{},[]),L.plan(a2));
});
test('Touching intervals can share an exact join even when coordinates round off',()=>{
 assert.deepEqual(S.axis(100,50,0,[[.1,.5],[.5,1]]),[0,50]);
 const sets=[[18,21],[96,105],[81,97],[37,52],[190,217]];
 const intervals=S.ranges(sets.map(([x,y])=>({x:x/222,w:(y-x)/222})),true);
 assert.equal(S.axis(222,59,35,intervals).length,9);
 const boxes=[[51,160,100,36],[372,167,166,45],[679,675,69,162],[268,380,18,128],[671,434,2,167],[629,736,141,129]]
   .map(([x,y,w,h])=>({x:x/1000,y:y/1000,w:w/1000,h:h/1000}));
 const p=S.plan({w:920,h:1080},{paper:'Legal',mode:'budget',budget:20,overlap:34,margins:[39,17,31,0],calibration:[105.6,107.4]},boxes);
 assert.equal(p.total,20);assert.ok(p.ys.every(Number.isFinite));
});
test('Compare protected seams with integer shortest paths and test 2,000 random full layouts',()=>{
 const result=require('../scripts/eval-poster-seams.cjs')();
 assert.equal(result.bad,0);assert.equal(result.count,10000);assert.equal(result.layouts,2000);
});
test('QR detection keeps only a padded and page-clamped rectangle',()=>{
 const q=G.location({topLeftCorner:{x:0,y:5},topRightCorner:{x:30,y:1},
   bottomLeftCorner:{x:5,y:30},bottomRightCorner:{x:35,y:25},data:'unused'},100,100);
 assert.deepEqual(Object.keys(q),['x','y','w','h']);
 near(q.x,0);near(q.y,0);near(q.w,.434);near(q.h,.384);
 assert.ok(G.inside(q,.35,.25));
});
test('Rotated, cropped and scaled source geometry is read in visual page coordinates',async()=>{
 const doc=await PDFDocument.create(),p=doc.addPage([720,820]);
 p.setCropBox(34,74,610,701);
 p.node.set(PDFName.of('UserUnit'),PDFNumber.of(1.45));
 p.setRotation(degrees(270));
 const info=P.pageInfo(p);
 assert.deepEqual(info.box,{left:34,bottom:74,right:644,top:775});
 near(info.width*L.MM,701*1.45);near(info.height*L.MM,610*1.45);
 assert.deepEqual(P.transform(info,{x:20,y:30,w:701,h:610}),[0,1,-1,0,721,30]);
});
test('Vector reprint uses one A4 page with no interactive page annotations and guards invalid subsets',async()=>{
 const bytes=await sample(),src={mode:'vector',file:new Blob([bytes]),num:1};
 const p=S.plan(a2,{mode:'budget'},[QR]);
 const out=await P.compose(src,p,[3]),doc=await PDFDocument.load(out.bytes);
 assert.equal(doc.getPageCount(),1);const page=doc.getPage(0);
 near(page.getWidth()/L.MM,210);near(page.getHeight()/L.MM,297);
 assert.equal(page.node.Annots()?.size()??0,0);
 for(const ids of [[],[0,0],[-1],[4]])await assert.rejects(P.compose(src,p,ids),/selection/);
 const ctl=new AbortController();ctl.abort();
 await assert.rejects(P.compose(src,p,[0],{signal:ctl.signal}),/cancel/);
});
test('Maps and a fresh calibration reference use the chosen paper and skip separate crop tables when possible',async()=>{
 const plan=S.plan(a2,{mode:'budget'},[QR]);
 for(const bytes of [await P.reference(plan),await P.guide(plan)]){
   const doc=await PDFDocument.load(bytes);
   assert.equal(doc.getPageCount(),1);near(doc.getPage(0).getWidth(),210*L.MM);
 }
 const large=S.plan({w:430,h:624},{mode:'budget',budget:100},[{x:.06,y:.15,w:.01,h:.01}]);
 const doc=await PDFDocument.load(await P.guide(large));
 assert.ok(doc.getPageCount()>2);
});
