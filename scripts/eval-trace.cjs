'use strict';
// Render entirely synthetic chart strokes with libvips/librsvg. Recover them
// from decoded pixels. The uncompressed and JPEG groups share chart geometry.
// Usage: install sharp, then node scripts/eval-trace.cjs 281233 100.
const sharp=require('sharp'),P=require('../docs/plot/engine.js');
let seed=Number(process.argv[2]||281233);
const n=Number(process.argv[3]||100);
if(!Number.isInteger(n)||n<1||n>1000)throw Error('expected 1..1000 charts per group');
const rnd=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);
function setup(){
 const quad=[[0,0],[1,0],[1,1],[0,1]].map(p=>p.map(x=>x+(1-2*x)*(.065+.13*rnd())));
 const w=640,h=400;
 const m=P.calibrate({quad,x:[.1,100,'log'],y:[0,1,'linear']},w,h);
 const phase=2*Math.PI*rnd(),f=1+rnd()*1.1;
 const wave=u=>.49+.23*Math.sin(f*2*Math.PI*u+phase)+.07*Math.sin(13*u);
 const coords=(x,y)=>{
   const [a,b]=m.project(x,y);
   return (a*w).toFixed(4)+','+(b*h).toFixed(4);
 };
 const line=(u,v,r,t)=>'M'+coords(u,v)+'L'+coords(r,t);
 const grid=Array.from({length:11},(_,i)=>line(0,i/10,1,i/10)+line(i/10,0,i/10,1)).join('');
 const curve=(l,r,fn)=>'M'+Array.from({length:641},(_,i)=>{
   const x=l+i/640*(r-l);return coords(x,fn(x));
 }).join('L');
 const path=curve(0,1,wave);
 const occluded=curve(0,.15,wave)+curve(.28,1,wave)+curve(.65,.86,u=>wave(u)+.12);
 return {wave,m,w,h,grid,path,occluded};
}
async function test(scene,group,data){
 const {m,w,h,grid,path,occluded,wave}=scene;
 const width=group==='thin'?1.5:4;
 const svg='<svg xmlns="http://www.w3.org/2000/svg" width="'+w+'" height="'+h+'">'+
   '<rect width="100%" height="100%" fill="white"/><path d="'+grid+'" fill="none" stroke="#cdced1"/>'+
   '<path d="'+(group==='gaps'?occluded:path)+'" fill="none" stroke="#135db5" stroke-linejoin="round" stroke-width="'+width+'"/></svg>';
 const image=sharp(Buffer.from(svg));
 const encoded=await (group==='jpeg'||group==='thin'?image.jpeg({quality:72}):image.png()).toBuffer();
 const raw=await sharp(encoded).ensureAlpha().raw().toBuffer();
 const mid=m.project(.5,wave(.5));
 const start=4*(Math.floor(mid[1]*h)*w+Math.floor(mid[0]*w));
 const color=Array.from(raw.subarray(start,start+3));
 const preview=P.trace(m,raw,color,45,61,14);
 for(const col of preview.columns.slice(1,-1)){
   const x=col.u;
   // Use strict interior windows for negative controls, leaving stroke caps out.
   if(group==='gaps'&&((x>.16&&x<.27)||(x>.66&&x<.85))){
     data.ambiguous++;if(col.p)data.acceptedBad++;continue;
   }
   data.total++;
   if(!col.p)continue;
   data.errors.push(m.distance(col.p,m.project(x,wave(x))));
 }
}
(async()=>{
 const results={};
 const groups=['png','jpeg','thin','gaps'];
 console.log('seed='+seed+', charts per group='+n);
 for(const name of groups)results[name]={total:0,ambiguous:0,acceptedBad:0,errors:[]};
 for(let i=0;i<n;i++){
   const scene=setup();
   await Promise.all(groups.map(name=>test(scene,name,results[name])));
 }
 for(const name of groups){
   const {errors,total,ambiguous,acceptedBad}=results[name];
   errors.sort((a,b)=>a-b);
   const quantile=x=>errors[Math.floor(x*(errors.length-1))]?.toFixed(3);
   console.log(name,errors.length+'/'+total,'p50',quantile(.5),'p95',quantile(.95),'max',quantile(1),
     '> 1px',errors.filter(d=>d>1).length,'> 3px',errors.filter(d=>d>3).length,'negative controls',acceptedBad+'/'+ambiguous);
 }
})().catch(e=>{console.error(e.message);process.exitCode=1;});
