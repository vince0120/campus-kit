'use strict';
// Render artificial boards and two independent views with known camera
// geometry. Compare the proposed corners to the generating coordinates.
const B=require('../docs/board/pixels.js'),A=require('../docs/board/align.js');
let seed=+(process.argv[2]||312812);const n=+(process.argv[3]||80);
const rng=()=>{seed=Math.imul(1664525,seed)+1013904223>>>0;return seed/4294967296;};
const w=560,h=315;
function notes(){
 const pix=new Uint8Array(w*h);pix.fill(45);
 for(let j=0;j<7;j++)for(let i=0;i<19;i++){
   const cx=Math.floor(33+i*26+rng()*4),cy=30+39*j;
   if(rng()<.25)continue;
   const l=Math.floor(2+rng()*4);
   for(let k=0;k<l;k++){
     const ax=rng()*16,ay=rng()*24,dx=rng()*16-ax,dy=rng()*24-ay,grey=165+rng()*89;
     for(let t=0;t<31;t++){
       const x=cx+Math.round(ax+dx*t/30),y=cy+Math.round(ay+dy*t/30);
       pix.fill(grey,w*y+x,w*y+x+2);pix.fill(grey,w*(y+1)+x,w*(y+1)+x+2);
     }
   }
 }
 return pix;
}
function camera(pix,which,kind){
 const width=640,height=387,data=new Uint8ClampedArray(4*width*height);
 const margin=()=>.066+rng()*.073;
 const quad=[[margin(),margin()],[1-margin(),margin()],[1-margin(),1-margin()],[margin(),1-margin()]];
 const inv=B.invert(B.matrix(quad));
 const block=which ? .56 : .15;
 const noise=kind==='edits'?17:9;
 for(let y=0;y<height;y++)for(let x=0;x<width;x++){
   const [u,v]=B.project(inv,(x+.5)/width,(y+.5)/height);
   let z=140;
   if(u>=0&&u<1&&v>=0&&v<1){
     z=pix[Math.floor(v*h)*w+Math.floor(u*w)];
     if(kind==='repeat')z=(Math.floor(u*42)+Math.floor(v*24))%2?40:228;
     if(which&&kind==='edits'&&v<.25)z=45;
     if(kind!=='repeat'&&u>block&&u<block+.21&&v>.32)z=120;
   }
   z+=which?21-25*v:+9*u;z+=(rng()-.5)*noise;
   data.fill(z,4*(y*width+x),4*(y*width+x)+3);data[4*(y*width+x)+3]=255;
 }
 return {width,height,quad,data,masks:kind==='repeat'?[]:[[block-.02,.30,block+.23,1]]};
}
function test(kind){
 let given=0,better=0,good=0,before=[],after=[];
 for(let i=0;i<n;i++){
   const a=notes(),first=camera(a,0,kind),second=camera(kind==='different'?notes():a,1,kind);
   const step=()=>.067*(rng()-.5);
   const offset=kind==='aligned'?second.quad:second.quad.map(([x,y])=>[x+step(),y+step()]);
   const trial={...second,quad:offset};
   const result=A.refine(first,trial,w/h);
   if(!result)continue;
   given++;
   const distance=q=>Math.max(...q.map(([x,y],j)=>Math.hypot((x-second.quad[j][0])*second.width,(y-second.quad[j][1])*second.height)));
   const d0=distance(offset),d1=distance(result.quad);
   before.push(d0);after.push(d1);
   if(d1<d0)better++;
   if(d1<Math.hypot(second.width,second.height)*.01)good++;
 }
 const median=list=>list.sort((x,y)=>x-y)[Math.floor(list.length/2)]?.toFixed(2)||null;
 console.log({kind,n,given,better,good,before:median(before),after:median(after)});
}
for(const mode of ['noisy','edits','different','repeat','aligned'])test(mode);
