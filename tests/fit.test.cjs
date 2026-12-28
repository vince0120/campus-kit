'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const S=require('../docs/fit/stl.js'),P=require('../docs/fit/pose.js');
const M=require('../docs/fit/mesh.js'),E=require('../docs/fit/examples.js');
const bed={w:220,d:220,h:240,g:5};
const bytes=text=>new TextEncoder().encode(text).buffer;
const face=['solid a','facet normal 0 0 1','outer loop','vertex 0 0 0','vertex +.1e+2 0 -0',
  'vertex 0 2. 0','endloop','endfacet','endsolid a'].join('\r\n');
const block=()=>E.extrude([[0,0],[10,0],[10,11],[0,11]],12);
const approx=(a,b,d=1e-8)=>assert.ok(Math.abs(a-b)<d,a+' differs from '+b);
const flagged=key=>e=>e.code===key;

test('STL distinguishes exact binary lengths from text even for a solid header',()=>{
 const b=S.encode(block());
 new Uint8Array(b).set(new TextEncoder().encode('solid a'));
 // Attribute bytes are not part of the geometry.
 new DataView(b).setUint16(84+48,3071,true);
 const item=S.parse(b);assert.equal(item.source,'binary');assert.deepEqual(item.data,block());
 const a=S.parse(bytes('\ufeff'+face+'\n\n'+face.toUpperCase()+'\n'));
 assert.equal(a.solids,2);assert.equal(a.source,'ascii');
 assert.deepEqual(S.bounds(a.data).span,[10,2,0]);
});

test('STL rejects missing boundaries, invalid data, zero faces and truncation',()=>{
 const source=S.encode(block());
 for(const bad of [source.slice(0,-1),new ArrayBuffer(84),bytes('solid\nendsolid'),
   bytes(face.replace('endloop','')),bytes(face.replace('2.','1x')),
   bytes(face.replace('2.','1e999')),bytes(face+' trailing\nnot valid')])
   assert.throws(()=>S.parse(bad));
 new DataView(source).setFloat32(96,NaN,true);assert.throws(()=>S.parse(source),flagged('coordinate'));
 assert.throws(()=>S.validate({length:9*(S.LIMIT+1)}),flagged('size'));
 assert.throws(()=>M.index(new Float64Array(9)));
 assert.throws(()=>M.index([1,2,3,2,4,6,3,6,9]),flagged('empty'));
});

test('Topology distinguishes open, repeated, degenerate, reversed and disconnected faces',()=>{
 const data=block(),b=M.index(data);
 assert.equal(b.count,8);assert.equal(b.n,12);assert.equal(b.stats.flags,0);
 approx(b.stats.area,2*(110+120+132));approx(b.stats.volume,1320);
 const o=M.index(E.open());
 assert.equal(o.stats.boundary,4);assert.equal(o.problems.length,12);assert.equal(o.stats.volume,null);
 const dupe=M.index([...data,...data.slice(0,9)]).stats;
 assert.equal(dupe.crowded,3);assert.equal(dupe.duplicate,1);assert.equal(dupe.volume,null);
 const flat=M.index([...data,...new Array(9).fill(0)]).stats;
 assert.equal(flat.degenerate,1);assert.equal(flat.shells,1);assert.equal(flat.volume,null);
 const rev=Float64Array.from(data);
 function flip(i){rev.set([...rev.slice(i+3,i+6),...rev.slice(i,i+3)],i);}
 flip(0);assert.equal(M.index(rev).stats.reversed,3);
 for(let i=9;i<data.length;i+=9)flip(i);
 assert.equal(M.index(rev).stats.inward,true);
 const both=M.index([...data,...data.map((v,i)=>i%3?v:v+10+1e-10)]);
 assert.equal(both.stats.shells,2);assert.equal(both.count,16);assert.equal(both.stats.volume,null);
});

test('A cable comb fits diagonally without resizing. Bed margins apply twice',()=>{
 const comb=M.index(E.comb()),p=P.project(comb,[0,0,1]);
 assert.equal(comb.stats.flags,0);assert.equal(comb.n,1080);
 const a=P.pose(p,bed,1,0);assert.deepEqual(a.span,[246,45,9]);
 assert.deepEqual(a.slack,[-36,165,231]);assert.equal(a.fits,false);
 const best=P.best(p,bed);approx(best,45);
 const b=P.pose(p,bed,1,best);assert.equal(b.fits,true);
 approx(b.span[0],200.7975,.0001);approx(b.span[0],b.span[1]);approx(b.span[2],9);
 assert.equal(P.pose(p,{...bed,h:8},1,best).fits,false);
 assert.equal(P.pose(p,{...bed,g:10},1,best).fits,false);
 const x=P.pose(p,{...bed,w:256},1,0);assert.equal(x.fits,true);approx(x.slack[0],0);
 for(const prop of [{w:NaN},{h:0},{d:10001},{g:110},{g:-1}])
   assert.throws(()=>P.limits({...bed,...prop}),flagged('bed'));
 for(const k of [0,-1,NaN,1e8])assert.throws(()=>P.pose(p,bed,k,0),flagged('scale'));
});

test('A supporting plane can face down, a slot wall crossing the part cannot',()=>{
 const m=M.index(E.comb());
 assert.throws(()=>P.faceUp(m,-1),flagged('face'));
 let refused=0,placed=0;
 for(let i=0;i<m.n;i+=11){
   try{
     const up=P.faceUp(m,i),pr=P.project(m,up);
     const coords=P.vertices(P.pose(pr,bed,1,0));
     for(let j=0;j<3;j++)approx(coords[m.ids[3*i+j]*3+2],0,1e-4);
     placed++;
   }catch(e){if(e.code==='support')refused++;else throw e;}
 }
 assert.ok(refused&&placed);
});

test('Reopening rotated binary copies preserves geometry in mm and the bottom at zero',()=>{
 const source=block(),m=M.index(source);
 for(const up of [[0,0,-1],[1,0,0],[0,1,0],[1,-1,2]]){
   const p=P.pose(P.project(m,up),bed,2.54,-37.5),buffer=P.save(p);
   const v=S.parse(buffer).data,b=M.index(v);
   assert.equal(b.n,m.n);assert.equal(b.stats.flags,0);assert.equal(b.stats.inward,false);
   assert.equal(b.box.low[2],0);approx(b.stats.volume,m.stats.volume*2.54**3,.01);
   for(let i=0;i<2;i++)approx(b.box.center[i],0,1e-5);
   b.box.span.forEach((x,i)=>approx(x,p.span[i],1e-5));
 }
 assert.deepEqual(source,block());
});

test('Fixed-base minimax covers skinny projected lines and asymmetric beds',()=>{
 const line=M.index([0,0,0,100,0,0,50,0,9]);
 const flat=P.project(line,[0,0,1]);assert.equal(flat.polygon.length,2);
 const machine={w:200,d:100,h:172,g:0};
 approx(P.best(flat,machine),Math.atan(.5)/P.rad);
 let seed=103;
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 for(let trial=0;trial<48;trial++){
   const v=Float64Array.from({length:54},()=>rand()*140-70);
   const p=P.project(M.index(v),[rand(),rand(),rand()]);
   const b={w:70+210*rand(),d:70+120*rand(),h:400,g:5};
   const angle=P.best(p,b),target=P.pose(p,b,1,angle);
   const cost=v=>Math.max(v[0]/(b.w-10),v[1]/(b.d-10));
   for(let step=0;step<720;step++){
     const a=step*P.rad/4,c=Math.cos(a),s=Math.sin(a);
     let xmin=Infinity,xmax=-Infinity,ymin=Infinity,ymax=-Infinity;
     for(let i=0;i<v.length;i+=3){
       const x=p.v[i]*c-p.v[i+1]*s,y=p.v[i]*s+p.v[i+1]*c;
       xmin=Math.min(xmin,x);xmax=Math.max(xmax,x);ymin=Math.min(ymin,y);ymax=Math.max(ymax,y);
     }
     assert.ok(cost(target.span)<=cost([xmax-xmin,ymax-ymin])+1e-10);
   }
 }
});
