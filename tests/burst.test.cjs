'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const G=require('../docs/burst/group.js'),D=require('../docs/burst/detail.js'),C=require('../docs/burst/choices.js');
const key='a43b763de43f567a',ticket='9a5c769abb38b4b3';
function randomPixels(n,seed=187423){
 const a=new Uint8ClampedArray(n*n*4);
 for(let j=0;j<a.length;j+=4){
   seed=(Math.imul(1664525,seed)+1013904223)>>>0;
   a[j]=seed>>>24;a[j+1]=(seed>>>16)&255;a[j+2]=(seed>>>8)&255;a[j+3]=255;
 }
 return a;
}
test('thumbnail reduction, translations, low variation and identical file precedence',async()=>{
 const s=G.size,img=randomPixels(s),b=new Uint8ClampedArray(img.length);
 for(let i=0;i<img.length/4;i++){
   const j=Math.floor(i/s)*s+((i+1)%s);
   b.set(img.subarray(i*4,i*4+4),j*4);
 }
 assert.deepEqual(G.reduce(img,s,s),img);
 assert.equal(G.reduce(randomPixels(3),3,3).length,4*s*s);
 const a=G.signature(img,640,480),other=G.signature(b,640,480);
 assert.equal(G.similar(a,other).dx,1/s);
 assert.ok(G.similar(a,other).score>.93);
 assert.equal(G.similar(a,{...other,aspect:1/2}).score,0);
 const flat=G.signature(new Uint8ClampedArray(img.length),720,480);
 assert.equal(G.similar(flat,flat).score,0);
 const items=[{sig:a,digest:'one'},{sig:other,digest:'two'},{sig:a,digest:'one'},{sig:flat,digest:'x'}];
 const m=await G.matrix(items);
 assert.equal(m[1][0].dx,-m[0][1].dx);
 assert.deepEqual(G.groups(m,.83),[[0,1,2],[3]]);
 assert.deepEqual(G.groups(m,1),[[0,2],[1],[3]]);
 assert.deepEqual(G.duplicateOf(items),[-1,-1,0,-1]);
});
test('a similarity bridge cannot pull dissimilar endpoints into one set',()=>{
 const m=[[1,.98,.69],[.98,1,.94],[.69,.94,1]].map(row=>row.map(score=>({score})));
 assert.deepEqual(G.groups(m,.83),[[0,1],[2]]);
 assert.deepEqual(G.groups(m,.66),[[0,1,2]]);
 assert.throws(()=>G.groups(m,NaN),/threshold/);
});
test('every source has one place in the partition and every in-set pair met the threshold',()=>{
 for(let n=2;n<=45;n++){
   const m=Array.from({length:n},()=>[]);
   for(let i=0;i<n;i++)for(let j=0;j<i;j++)m[j][i]=m[i][j]={score:(Math.sin(i*103+j*23)+1)/2};
   const g=G.groups(m,.83);
   assert.deepEqual(g.flat().sort((a,b)=>a-b),Array.from({length:n},(_,i)=>i));
   for(const row of g)for(const i of row)for(const j of row)if(i!==j)assert.ok(m[i][j].score>=.83);
 }
});
test('patch matching refuses flat regions, repeating patterns and peaks at the search boundary',()=>{
 const radius=8,w=19,bw=35;
 const pixels=D.gray(randomPixels(bw));
 const part=(src,x,y)=>Float32Array.from({length:w*w},(_,i)=>src[(Math.floor(i/w)+y)*bw+x+i%w]);
 const fit=D.peak(part(pixels,11,3),pixels,w,radius);
 assert.ok(fit.ok);assert.equal(fit.dx,3);assert.equal(fit.dy,-5);
 assert.equal(D.peak(part(pixels,0,4),pixels,w,radius).why,'edge');
 assert.equal(D.peak(new Float32Array(w*w),pixels,w,radius).why,'texture');
 const stripe=Float32Array.from(pixels,(_,i)=>i%bw%5*44);
 assert.equal(D.peak(part(stripe,8,8),stripe,w,radius).why,'ambiguous');
});
test('fit contains whole image, actual size uses source pixels and clamps edges',()=>{
 const a={w:1200,h:900},b={w:500,h:300};
 assert.deepEqual(D.region(a,{x:.5,y:.5},0,b),{x:50,y:0,w:400,h:300,k:1/3});
 assert.deepEqual(D.region(a,{x:.3,y:.5},1,b),{x:-110,y:-300,w:1200,h:900,k:1});
 assert.equal(D.region(a,{x:1,y:0},2,b).x,-1900);
});
test('decisions, roles and reorder do not mutate previous selections',()=>{
 const a=C.fresh(8,key),b=C.change(a,3,'pick'),c=C.change(b,1,'pick');
 assert.deepEqual(a.picks,[]);assert.deepEqual(b.picks,[3]);
 const d=C.assign(C.move(c,1,0),1,'moment');
 assert.deepEqual(d.picks,[1,3]);
 assert.equal(d.roles[1],'moment');assert.equal(a.roles[1],'none');
 const marks=C.stats(d,[[0,1,3],[2,4,5],[6,7]]);
 assert.equal(marks.excess.length,1);assert.equal(marks.missing.length,2);assert.equal(marks.open,6);
 const e=C.change(d,3,'aside');assert.deepEqual(e.picks,[1]);assert.deepEqual(e.aside,[3]);
 assert.deepEqual(C.change(e,3,'aside').aside,[]);
 assert.throws(()=>C.assign(e,1,'html'),/index/);
});
test('one vote per response ID, explicit updates and cross-batch rejection',()=>{
 const a=C.fresh(8,key);
 const header='BP1:'+key+':'+ticket+':';
 const b=C.addVote(a,header+'2,5');
 assert.throws(()=>C.vote(b,header+'2,5'),/duplicate/);
 assert.throws(()=>C.addVote(b,header+'3'),/replace/);
 const c=C.addVote(b,header+'3',true);
 assert.deepEqual(C.stats(c,[]).ratings,[0,0,1,0,0,0,0,0]);
 assert.deepEqual(c.picks,[]);
 for(const v of ['3,3','0','9','2.5','-2','a',''])assert.throws(()=>C.vote(c,header+v),/vote/);
 assert.throws(()=>C.vote(c,'BP1:'+ticket+':'+key+':1'),/batch/);
});
test('backup is bound to the file multiset and has no names or photo payloads',()=>{
 const items=['a','b','a'].map(v=>({digest:v.repeat(64),name:'PRIVATE',thumb:'data:image/jpeg'}));
 const s=C.change(C.fresh(3,key),2,'pick');
 const saved=C.backup(s,items);assert.doesNotMatch(saved,/PRIVATE|jpeg/);
 const restore=C.restore(saved,[items[1],items[2],items[0]]);
 assert.deepEqual(restore.order,[1,0,2]);assert.deepEqual(restore.state,s);
 assert.throws(()=>C.restore(saved,[items[1],items[1],items[0]]),/different/);
 for(const override of [{roles:[]},{target:9},{picks:[0,0]},{aside:[2]},{votes:[{}]},{threshold:.01},{key:1}]){
   assert.throws(()=>C.restore(JSON.stringify({...JSON.parse(saved),...override}),items),/backup/);
 }
});
