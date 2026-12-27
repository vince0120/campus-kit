'use strict';
// Pixel centers are at (i + 1/2) / width. The four handles refer to board
// boundaries, clockwise from the top left in image coordinates.
const BoardPixels=(()=>{
 const whole=()=>[[0,0],[1,0],[1,1],[0,1]];
 const clamp=(v,max=1)=>Math.max(0,Math.min(max,v));
 const validNumber=v=>Number.isFinite(v)&&v>=0&&v<=1;
 const point=p=>Array.isArray(p)&&p.length===2&&p.every(validNumber);
 const gap=(a,b,w=1,h=1)=>Math.hypot((a[0]-b[0])*w,(a[1]-b[1])*h);
 function valid(q){
   if(!Array.isArray(q)||q.length!==4||!q.every(point))return false;
   let sum=0;
   for(let i=0;i<4;i++){
     const a=q[i],b=q[(i+1)%4],c=q[(i+2)%4];
     const z=(b[0]-a[0])*(c[1]-b[1])-(b[1]-a[1])*(c[0]-b[0]);
     if(z<.0006||gap(a,b)<.02)return false;
     sum+=a[0]*b[1]-a[1]*b[0];
   }
   return sum>=.02;
 }
 function matrix(q){
   if(!valid(q))throw Error('corners');
   const [[a,b],[c,d],[e,f],[g,h]]=q;
   const x1=c-e,x2=g-e,x3=a-c+e-g,y1=d-f,y2=h-f,y3=b-d+f-h;
   const det=x1*y2-x2*y1;
   const u=(x3*y2-x2*y3)/det,v=(x1*y3-x3*y1)/det;
   return [c-a+u*c,g-a+v*g,a,d-b+u*d,h-b+v*h,b,u,v,1];
 }
 function invert(m){
   const [a,b,c,d,e,f,g,h,i]=m;
   const adj=[e*i-f*h,c*h-b*i,b*f-c*e,f*g-d*i,a*i-c*g,c*d-a*f,d*h-e*g,b*g-a*h,a*e-b*d];
   const det=a*adj[0]+b*adj[3]+c*adj[6];
   if(Math.abs(det)<1e-12)throw Error('corners');
   return adj.map(x=>x/det);
 }
 function project(m,u,v){
   const z=m[6]*u+m[7]*v+m[8];
   return [(m[0]*u+m[1]*v+m[2])/z,(m[3]*u+m[4]*v+m[5])/z];
 }
 function natural(frame){
   const {width:w,height:h,quad:[a,b,c,d]}=frame;
   return {width:(gap(a,b,w,h)+gap(c,d,w,h))/2,height:(gap(b,c,w,h)+gap(a,d,w,h))/2};
 }
 function size(frame,ratio=0,maxEdge=3200,area=5300000){
   const {width:w,height:h}=natural(frame);
   const r=ratio||clamp(Math.max(.4,w/h),4);
   if(!Number.isFinite(r)||r<.4||r>4||!(maxEdge>0)||!(area>0))throw Error('size');
   const width=Math.min(maxEdge,maxEdge*r,Math.sqrt(area*r),Math.max(w,h*r));
   return {width:Math.max(2,Math.round(width)),height:Math.max(2,Math.round(width/r))};
 }
 function box(a,b){
   return [clamp(Math.min(a[0],b[0])),clamp(Math.min(a[1],b[1])),clamp(Math.max(a[0],b[0])),clamp(Math.max(a[1],b[1]))];
 }
 function check(w,h){
   if(!Number.isInteger(w)||!Number.isInteger(h)||w<2||h<2||w>4096||h>4096||w*h>6000000)throw Error('size');
 }
 function prepare(frame){
   const {width:w,height:h,data}=frame;
   if(!(data instanceof Uint8ClampedArray||data instanceof Uint8Array)||data.length!==w*h*4||
     !Number.isInteger(w)||!Number.isInteger(h)||w<2||h<2||w>4096||h>4096||w*h>8500000)throw Error('image');
   const m=matrix(frame.quad);
   for(let i=0;i<6;i++)m[i]*=i<3?w:h;
   return {w,h,data,m};
 }
 function sample(src,u,v,out,k){
   const {w,h,data,m}=src;
   const inv=1/(m[6]*u+m[7]*v+1);
   const x=clamp((m[0]*u+m[1]*v+m[2])*inv-.5,w-1);
   const y=clamp((m[3]*u+m[4]*v+m[5])*inv-.5,h-1);
   const i=Math.floor(x),j=Math.floor(y);
   const a=(j*w+i)*4,b=a+(i<w-1?4:0),c=a+(j<h-1?4*w:0),d=c+b-a;
   const rx=x-i,ry=y-j;
   const wa=(1-rx)*(1-ry),wb=rx*(1-ry),wc=(1-rx)*ry,wd=rx*ry;
   for(let ch=0;ch<3;ch++)out[k+ch]=wa*data[a+ch]+wb*data[b+ch]+wc*data[c+ch]+wd*data[d+ch];
   out[k+3]=255;
 }
 function warp(frame,w,h){
   check(w,h);
   const src=prepare(frame),out=new Uint8ClampedArray(w*h*4);
   for(let y=0;y<h;y++)for(let x=0;x<w;x++)sample(src,(x+.5)/w,(y+.5)/h,out,(y*w+x)*4);
   return out;
 }
 function excluded(masks,w,h,flags){
   if(!Array.isArray(masks)||masks.length>120)throw Error('masks');
   flags.fill(0);
   for(const r of masks){
     if(!Array.isArray(r)||r.length!==4||!r.every(validNumber)||r[0]>=r[2]||r[1]>=r[3])throw Error('masks');
     const left=Math.floor(r[0]*w),right=Math.ceil(r[2]*w);
     for(let y=Math.floor(r[1]*h);y<Math.ceil(r[3]*h);y++)flags.fill(1,y*w+left,y*w+right);
   }
 }
 function assignment(frames,w,h){
   check(w,h);
   if(!Array.isArray(frames)||!frames.length||frames.length>6)throw Error('count');
   const flags=new Uint8Array(w*h),owners=new Uint8Array(w*h);
   for(let i=frames.length-1;i>=0;i--){
     excluded(frames[i].masks,w,h,flags);
     for(let k=0;k<owners.length;k++)if(!flags[k])owners[k]=i+1;
   }
   const counts=Array(frames.length+1).fill(0);
   for(const i of owners)counts[i]++;
   return {owners,counts};
 }
 function combine(frames,w,h){
   const {owners,counts}=assignment(frames,w,h);
   const sources=frames.map(prepare);
   const out=new Uint8ClampedArray(w*h*4);
   for(let j=0;j<h;j++){
     const v=(j+.5)/h;
     for(let i=0;i<w;i++){
       const k=j*w+i,id=owners[k];
       if(id)sample(sources[id-1],(i+.5)/w,v,out,k*4);
       else out.fill(255,k*4,k*4+4);
     }
   }
   return {width:w,height:h,data:out,owners,counts};
 }

 // Flatten slow lighting variations with a local mean of visible pixels only.
 // A blank patch must neither leak hidden values nor generate a dark rim.
 function paper(result,mode){
   const {width:w,height:h,data,owners}=result;
   if(mode==='color')return data;
   if(!['white','chalk'].includes(mode))throw Error('mode');
   const invert=mode==='chalk',out=new Uint8ClampedArray(data.length),stride=w+1;
   const radius=Math.max(4,Math.round(Math.min(w,h)*.037));
   const sum=new Uint32Array(stride*(h+1)),n=new Uint32Array(sum.length);
   const lum=k=>(data[4*k]*54+data[4*k+1]*183+data[4*k+2]*19+128)>>8;
   for(let y=0;y<h;y++){
     let line=0,used=0;
     for(let x=0;x<w;x++){
       const k=y*w+x,r=(y+1)*stride+x+1;
       if(owners[k]){line+=lum(k);used++;}
       sum[r]=sum[r-stride]+line;n[r]=n[r-stride]+used;
     }
   }
   for(let y=0;y<h;y++){
     const near=Math.max(0,y-radius)*stride,far=Math.min(h,y+radius+1)*stride;
     for(let x=0;x<w;x++){
       const k=y*w+x;
       let val=255;
       if(owners[k]){
         const a=Math.max(0,x-radius),b=Math.min(w,x+radius+1);
         const count=n[far+b]-n[far+a]-n[near+b]+n[near+a];
         const avg=(sum[far+b]-sum[far+a]-sum[near+b]+sum[near+a])/count;
         const light=lum(k),delta=invert?light-avg:avg-light,base=invert?light:255-light;
         const mark=Math.max(0,(delta-4)*2.05,(base-88)*1.37);
         val=255-clamp(mark,255);
       }
       out[4*k]=out[4*k+1]=out[4*k+2]=val;out[4*k+3]=255;
     }
   }
   return out;
 }
 const palette=[[243,233,224],[27,127,110],[56,114,200],[200,117,44],[133,87,185],[186,69,103],[50,126,150]];
 function map(result,solid=false){
   const {width:w,height:h,owners,data}=result,out=new Uint8ClampedArray(data.length);
   for(let y=0;y<h;y++)for(let x=0;x<w;x++){
     const k=y*w+x,i=owners[k],c=palette[i];
     for(let j=0;j<3;j++)out[4*k+j]=!i&&!solid?((x+y)%16<7?194:255):solid?c[j]:data[4*k+j]*.42+c[j]*.58;
     out[4*k+3]=255;
   }
   return out;
 }
 function differences(frames,result,threshold=56){
   const {width:w,height:h,owners,data}=result;
   const flags=new Uint8Array(w*h),peak=new Uint8Array(w*h),other=new Uint8ClampedArray(4);
   // Compare the selected sample to other visible sources in the same place.
   // This flags potential changes or misalignment, not handwriting categories.
   for(const [i,f] of frames.entries()){
     const src=prepare(f);excluded(f.masks,w,h,flags);
     for(let y=0;y<h;y++)for(let x=0;x<w;x++){
       const k=y*w+x;if(flags[k]||!owners[k]||owners[k]===i+1)continue;
       sample(src,(x+.5)/w,(y+.5)/h,other,0);
       peak[k]=Math.max(peak[k],Math.abs(data[4*k]-other[0]),Math.abs(data[4*k+1]-other[1]),Math.abs(data[4*k+2]-other[2]));
     }
   }
   const out=new Uint8ClampedArray(data.length);let count=0;
   for(let k=0;k<owners.length;k++){
     if(peak[k]>=threshold){out[k*4]=255;out[k*4+1]=155;out[k*4+2]=49;count++;}
     else for(let j=0;j<3;j++)out[4*k+j]=owners[k]?data[4*k+j]*.75+23:255;
     out[k*4+3]=255;
   }
   return {data:out,count};
 }
 return {whole,clamp,valid,matrix,invert,project,natural,size,box,warp,assignment,combine,paper,palette,map,differences};
})();
if(typeof module!=='undefined')module.exports=BoardPixels;
