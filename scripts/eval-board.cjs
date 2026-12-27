'use strict';
// Independent synthetic camera views, without real classroom pictures.
const B=require('../docs/board/pixels.js'),E=require('../docs/board/edges.js');
const a=require('node:assert/strict');
const seed=+(process.argv[2]||312026),n=+(process.argv[3]||100);
let state=seed;
const r=()=>{state=Math.imul(1664525,state)+1013904223>>>0;return state/4294967296;};
function image(hard,clutter){
 const width=192+Math.floor(r()*70),height=115+Math.floor(r()*60);
 const data=new Uint8ClampedArray(4*width*height);
 const t=()=>.065+r()*(clutter ? .225 : .135),quad=[[t(),t()],[1-t(),t()],[1-t(),1-t()],[t(),1-t()]];
 const uv=B.invert(B.matrix(quad));
 const invert=r()<.5,board=invert?224:48,outside=invert?(hard?195:102):(hard?87:194);
 const block=.15+r()*.56;
 const stripe=r()*.15+.03,horizontal=r()<.5;
 for(let j=0;j<height;j++)for(let i=0;i<width;i++){
   const x=(i+.5)/width,y=(j+.5)/height;
   const [u,v]=B.project(uv,x,y);
   const inside=u>=0&&v>=0&&u<=1&&v<=1;
   let value=inside?board:outside;
   if(inside&&u>.05&&u<.92&&v>.12&&v<.91&&((Math.sin(u*130+v*11)>.3&&v*8%1<.15)||Math.abs(v-.51-.18*Math.sin(u*9))<.01))value=invert?24:234;
   if(hard&&v>=.45&&u>=block&&u<block+.23)value=130;
   if(clutter&&!inside&&Math.abs((horizontal?y:x)-stripe)<.012)value=100;
   const index=4*(j*width+i);
   const shift=26*x-17*y+(r()-.5)*(hard?23:7);
   data[index]=value+shift;data[index+1]=value+shift+(inside?6:0);data[index+2]=value+shift-7;data[index+3]=255;
 }
 return {data,width,height,quad};
}
function trial(hard,clutter=false){
 let accepted=0,near=0,errors=[];
 for(let i=0;i<n;i++){
   const frame=image(hard,clutter),guess=E.suggest(frame);
   if(!guess)continue;
   a.ok(B.valid(guess));accepted++;
   const {width:w,height:h,quad}=frame;
   const error=Math.max(...guess.map(([x,y],j)=>Math.hypot((x-quad[j][0])*w,(y-quad[j][1])*h)))/Math.hypot(w,h);
   if(error<.02)near++;
   errors.push(error);
 }
 errors.sort((a,b)=>a-b);
 const median=errors.length?errors[Math.floor(errors.length/2)]:null;
 return {hard,clutter,seed,n,accepted,near,median};
}
console.log(trial(false));console.log(trial(true));console.log(trial(true,true));
