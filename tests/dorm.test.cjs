'use strict';
const test=require('node:test'),a=require('node:assert/strict');
const D=require('../docs/dorm/engine'),demo=require('../docs/dorm/demo');
function empty(extra={}){
 const r=demo();r.items=[];
 r.bag={w:42,d:26,pad:2,x:160,y:100};return {...r,...extra};
}
function box(x,y,w,d,lock=false){return {...demo().items.at(-1),x,y,w,d,lock};}
test('one small move or a different entry orientation opens the dorm route',()=>{
 const r=demo(),s=D.summary(r);
 a.equal(s.issues.length,0);
 a.equal(s.current.error,'blocked');a.equal(s.width,46);a.equal(s.alternate.distance,410);
 a.deepEqual(s.affected,[1,8]);
 a.deepEqual(s.moves,[{i:8,dx:-8,dy:0,n:8}]);
 a.deepEqual(D.gap(r,s),{a:{x:180,y:180},b:{x:230,y:180},i:8,j:1,span:50});
 a.deepEqual(D.nudge(r,s.affected,7),[]);
 const solved=D.shift(r,8,-8,0),t=D.summary(solved);
 a.equal(t.width,54);a.equal(t.current.distance,427);a.equal(t.current.bends,3);
 a.equal(D.gap(solved,t).span,58);
 a.equal(D.route(D.shift(r,8,-7,0)).error,'blocked');
 a.equal(D.route(D.shift(r,8,-9,0)).distance,425);
 a.equal(D.inspect(D.shift(r,8,-11,0)).issues[0].type,'clash');
 a.deepEqual(r,demo(),'all questions leave original unchanged');
});
test('door turns through a quadrant, panel has thickness, tangency is allowed',()=>{
 const r=empty();
 r.door={...r.door,offset:90,size:100,thick:5};
 const d=D.door(r);
 a.equal(D.swing(d,box(150,325,10,15)),false,'3-4-5 triangle touches the arc');
 a.equal(D.swing(d,box(149,325,10,15)),true);
 a.equal(D.swing(d,box(50,385,40,35)),false);
 a.equal(D.swing(d,box(48,405,43,15)),true);
 a.equal(D.swing(d,box(94,320,1,1)),true);
 a.equal(D.swing(d,box(95,318,4,2)),false);
 a.equal(D.hit(box(0,0,10,20),box(10,15,5,2)),false);
 a.equal(D.hit(box(0,0,10,20),box(9,15,5,2)),true);
 r.door.opens='out';
 a.equal(D.swing(D.door(r),box(135,345,50,65)),false);
});
test('all four wall choices, both hinges and both swings use exactly the available doorway',()=>{
 for(const side of D.sides)for(const hinge of ['start','end'])for(const opens of ['in','out']){
   const r=empty();r.bag.y=215;
   Object.assign(r.door,{side,hinge,opens});
   const limit=90-4-(opens==='in'?4:0);
   a.equal(D.maximum(r),limit,side+hinge+opens);
   const field=D.vertical(side)?'d':'w';
   a.ok(D.route(r,{...r.bag,[field]:limit}).path);
   a.equal(D.route(r,{...r.bag,[field]:limit+1}).error,'narrow');
 }
});
test('touch-only corridors stay usable and one centimetre matters',()=>{
 const r=empty({items:[box(0,180,140,20),box(186,180,134,20)]});
 a.equal(D.maximum(r),42);a.ok(D.route(r).path);
 r.items[1].x-=1;
 a.equal(D.maximum(r),41);a.equal(D.route(r).error,'blocked');
 r.bag.pad=1;
 a.ok(D.route(r).path);
 r.bag.x=18;a.equal(D.route(r).error,'edge');
 r.bag.x=129;r.bag.y=192;
 a.equal(D.route(r).error,'target');a.equal(D.maximum(r),0);
});
test('access zones may overlap each other, never furniture, open panels or exterior space',()=>{
 const first={...box(100,50,60,40),reserve:40},second={...box(100,140,60,40),reserve:40,facing:'N'};
 const r=empty({items:[first,second]});
 a.equal(D.inspect(r).issues.length,0);
 a.equal(D.inspect(D.shift(r,1,0,-11)).issues.filter(x=>x.type==='front').length,2);
 a.equal(D.summary(D.shift(r,0,0,360)).current.error,'layout');
 const x={...box(195,110,80,30),facing:'E',reserve:50};
 a.equal(D.inspect(empty({items:[x]})).issues[0].type,'zoneWall');
 const desk={...box(115,270,40,20),reserve:47};
 a.equal(D.inspect(empty({items:[desk]})).issues[0].type,'zoneDoor');
 const flipped=D.turn(x);
 a.deepEqual(D.zone(flipped),{x:195,y:190,w:30,d:50});
 a.deepEqual(D.turn(D.turn(D.turn(flipped))),x);
});
test('suggestions cannot move a locked item or slide through an obstruction',()=>{
 const r=demo();r.items[8].lock=true;
 a.equal(D.summary(r).moves.length,0);
 r.items[8].lock=false;
 r.items.push(box(90,155,6,44,true));
 a.equal(D.summary(r).moves.length,0);
});
test('fixed orientation, exact centres, corner samples, number of bends and path length',()=>{
 const r=empty(),route=D.route(r);
 a.equal(route.bends,0);a.equal(route.distance,320);
 a.deepEqual(D.locate(route.path,-1),{x:160,y:420});
 a.deepEqual(D.locate(route.path,9.5),{x:160,y:410.5});
 a.deepEqual(D.locate(route.path,400),{x:160,y:100});
 const trial=D.shift(demo(),8,-8,0);
 a.deepEqual(D.locate(D.route(trial).path,222),{x:201,y:223});
 a.equal(D.locate([],0),null);
});
test('safe editable files, template placement, dimension bounds and extras',()=>{
 const r=demo();r.personal='hidden';r.bag.id='raw';r.items[0].course='private';
 a.deepEqual(D.clean(r),demo());
 for(const bad of [null,{}, {w:1,d:100}, {...r,items:r.items.concat(Array(27).fill(r.items[0]))},
   {...r,bag:{...r.bag,w:Infinity}},{...r,door:{...r.door,offset:-1}},{...r,items:[{...box(0,0,20,10),lock:1}]}])a.throws(()=>D.clean(bad));
 a.equal(D.firstSpace(empty(),box(0,0,630,200)),null);
 const placed=D.firstSpace(r,box(0,0,44,42));a.ok(placed);
 a.equal(D.inspect({...r,items:[...r.items,placed]}).issues.length,0);
});
