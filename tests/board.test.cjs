'use strict';
const test=require('node:test'),a=require('node:assert/strict');
const B=require('../docs/board/pixels.js'),E=require('../docs/board/edges.js');
const A=require('../docs/board/align.js');
const close=(x,y,t=1e-10)=>a.ok(Math.abs(x-y)<t,x+' vs '+y);
const fixture=(rgb=[124,45,67],width=20,height=12)=>({width,height,data:new Uint8ClampedArray(Array.from({length:width*height},()=>[...rgb,255]).flat()),quad:B.whole(),masks:[]});
test('Four handles map the actual boundary. Folded, mirrored or tiny areas are rejected.',()=>{
 const q=[[.12,.22],[.88,.1],[.95,.83],[.08,.88]];
 a.ok(B.valid(q));
 const m=B.matrix(q),inv=B.invert(m);
 B.whole().forEach((v,i)=>B.project(m,...v).forEach((x,j)=>close(x,q[i][j])));
 const [tl,tr,br,bl]=q;
 for(const bad of [[tl,tl,tr,br],[tl,br,tr,bl],[tl,bl,br,tr],[[.1,.1],[.2,.1],[.2,.11],[.1,.11]],[[NaN,.1],tr,br,bl]]){
   a.throws(()=>B.matrix(bad),/corners/);
 }
 for(let u=0;u<=1;u+=.05)for(let v=0;v<=1;v+=.05){
   const [i,j]=B.project(inv,...B.project(m,u,v));close(i,u);close(j,v);
 }
 const f=fixture();
 a.deepEqual(B.size(f),{width:20,height:12});
 a.deepEqual(B.size(f,2,16),{width:16,height:8});
});
test('500 projective grids match points on independent generating maps',()=>{
 let seed=31;
 function r(){seed=Math.imul(seed,1664525)+1013904223>>>0;return seed/4294967296;}
 for(let i=0;i<500;i++){
   const raw=[.54+r()*.08,(r()-.5)*.09,.145,(r()-.5)*.09,.53+r()*.1,.17,(r()-.5)*.14,(r()-.5)*.14,1];
   const q=B.whole().map(p=>B.project(raw,...p));
   const actual=B.matrix(q);
   for(let j=0;j<16;j++){
     const u=r(),v=r(),[x,y]=B.project(raw,u,v),[xx,yy]=B.project(actual,u,v);
     close(x,xx);close(y,yy);
   }
 }
});
test('Pixel center identity, cropped translated region and bilinear interpolation',()=>{
 const image=fixture();
 for(let i=0;i<image.data.length;i+=4){image.data[i]=i/4%20;image.data[i+1]=Math.floor(i/80);}
 a.deepEqual(B.warp(image,20,12),image.data);
 const cropped=B.warp({...image,quad:[[.1,.25],[.8,.25],[.8,.75],[.1,.75]]},14,6);
 a.deepEqual([...cropped.slice(0,4)],[2,3,67,255]);a.deepEqual([...cropped.slice(-4)],[15,8,67,255]);
 const tiny=fixture([0,0,0],2,2);tiny.data[12]=240;
 a.equal(B.warp(tiny,3,3)[16],60);
 a.throws(()=>B.warp(tiny,4000,4000),/size/);
});
test('Mask precedence, holes, reversal and provenance are deterministic',()=>{
 const x=fixture(),y=fixture([7,31,97]),z=fixture([44,56,23]);
 x.masks=[B.box([.8,1],[.2,0])];y.masks=[[.4,0,.7,1]];z.masks=[[.5,0,.6,1]];
 const r=B.combine([x,y,z],20,12);
 a.deepEqual(r.counts,[24,96,72,48]);
 for(let i=0;i<r.owners.length;i++){
   const k=r.owners[i];a.deepEqual([...r.data.slice(i*4,i*4+4)],k?[...[x,y,z][k-1].data.slice(0,4)]:[255,255,255,255]);
   a.deepEqual([...B.map(r,true).slice(4*i,4*i+3)],B.palette[k]);
 }
 a.notDeepEqual(B.combine([y,x,z],20,12).owners,r.owners);
 a.equal(B.differences([x,y,z],r).count,168);
 a.equal(B.differences([x,y,z],r,85).count,96);
 a.throws(()=>B.assignment([{masks:[[.4,.4,0,0]]}],100,70),/masks/);
});
test('Hidden samples stay out of both contrast modes and uncovered areas stay white',()=>{
 const f=fixture([215,215,215],30,20),one=fixture([255,0,0],30,20);
 f.masks=[[.2,.2,.8,.8]];one.masks=[[0,0,1,1]];
 const x=B.combine([f,one],30,20);
 for(let i=0;i<one.data.length;i+=4)one.data[i]=20;
 const y=B.combine([f,one],30,20);
 for(const mode of ['white','chalk','color']){
   const a1=B.paper(x,mode),a2=B.paper(y,mode);a.deepEqual(a1,a2);
   for(let i=0;i<x.owners.length;i++)if(!x.owners[i])a.deepEqual([...a1.slice(i*4,i*4+4)],[255,255,255,255]);
 }
 a.equal(B.differences([f,one],x).count,0);
});
test('Border proposals require four supported sides. Uniform surfaces do not fabricate a board.',()=>{
 const f=fixture([210,208,201],320,200);
 a.equal(E.suggest(f),null);
 const q=[[.16,.12],[.89,.15],[.85,.87],[.11,.91]],m=B.invert(B.matrix(q));
 for(let y=0;y<f.height;y++)for(let x=0;x<f.width;x++){
   const [u,v]=B.project(m,(x+.5)/f.width,(y+.5)/f.height);
   if(u>=0&&u<1&&v>=0&&v<1)f.data.set([25,64,56,255],4*(y*f.width+x));
 }
 const found=E.suggest(f);a.ok(found);
 q.forEach((p,i)=>p.forEach((value,j)=>close(found[i][j],value,.01)));
});
test('Registration recovers a small warp despite outliers and ignores clustering or featureless images',()=>{
 const u=[1.01,.011,-.016,-.015,.99,.008,.02,-.019,1];
 const pairs=[];
 for(let x=.1;x<1;x+=.14)for(let y=.15;y<.9;y+=.17)pairs.push([x,y,...B.project(u,x,y)]);
 const good=pairs.length;
 for(let i=0;i<12;i++)pairs.push([i/15,.3,.87,.72]);
 const found=A.robust(pairs,600,360);
 a.equal(found.inliers.length,good);found.m.forEach((v,i)=>close(v,u[i],1e-8));
 a.equal(A.robust(Array(32).fill([.3,.7,.33,.64]),500,240),null);
 const blank=fixture([91,93,92],258,160);
 a.equal(A.refine(blank,blank,1.5),null);
 const shift=[[.04,0],[.94,0],[.94,1],[.04,1]];
 const [r]=A.remapMasks(B.whole(),shift,[[.22,.2,.58,.6]]);
 [.2,.2,.6,.6].forEach((v,i)=>close(v,r[i]));
});
