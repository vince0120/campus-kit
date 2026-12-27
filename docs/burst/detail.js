'use strict';
// Local normalized cross-correlation. Refuse low-texture, edge and ambiguous
// patches instead of translating an entire frame based on an arbitrary peak.
const BurstDetail=(()=>{
 function gray(rgba){
   const out=new Float32Array(rgba.length/4);
   for(let i=0;i<out.length;i++)out[i]=(54*rgba[4*i]+183*rgba[4*i+1]+19*rgba[4*i+2])/256;
   return out;
 }
 function peak(a,b,w,radius){
   const n=w*w,stride=w+2*radius;
   if(a.length!==n||b.length!==stride*stride)throw Error('patch');
   let sum=0;
   for(const v of a)sum+=v;
   const aa=new Float32Array(a.length);
   let squares=0;
   for(let i=0;i<n;i++){aa[i]=a[i]-sum/n;squares+=aa[i]*aa[i];}
   if(squares<16*n)return {ok:false,why:'texture'};
   let best=-1,bx=0,by=0;
   const scores=[];
   for(let offY=0;offY<=2*radius;offY++)for(let offX=0;offX<=2*radius;offX++){
     let total=0,sq=0,dot=0;
     for(let iy=0;iy<w;iy++){
       const end=iy*w+w;
       for(let i=iy*w,j=(offY+iy)*stride+offX;i<end;i++,j++){
         const v=b[j];
         total+=v;sq+=v*v;dot+=aa[i]*v;
       }
     }
     const varB=sq-total*total/n;
     const score=varB<12*n?-1:Math.min(1,dot/Math.sqrt(squares*varB));
     if(score>best){best=score;bx=offX;by=offY;}
     scores.push(score);
   }
   let other=-1;
   // Compare distinct local maxima. The shoulder of a single broad peak
   // (common on blurred frames) is not evidence of a second match.
   const side=2*radius+1;
   scores.forEach((score,i)=>{
     const x=i%side,y=Math.floor(i/side);
     if(Math.hypot(x-bx,y-by)<=3||score<=other)return;
     for(let v=Math.max(0,y-1);v<=Math.min(side-1,y+1);v++){
       for(let u=Math.max(0,x-1);u<=Math.min(side-1,x+1);u++)if(scores[v*side+u]>score)return;
     }
     other=score;
   });
   const dx=bx-radius,dy=by-radius;
   const why=best<.74?'mismatch':best-other<.034?'ambiguous':Math.max(Math.abs(dx),Math.abs(dy))===radius?'edge':'';
   return {ok:!why,why,dx,dy,best,other};
 }
 // Coordinates are normalized per oriented frame. The browser samples
 // directly from decoded originals into small patches at each scale.
 function read(image,point,side,scale){
   const x=Math.round(point.x*scale),y=Math.round(point.y*scale),d=(side-1)/2;
   if(Math.min(x,y,scale-x,scale-y)<=d)return null;
   const canvas=document.createElement('canvas');
   canvas.width=side;canvas.height=side;
   const ctx=canvas.getContext('2d',{willReadFrequently:true});
   ctx.fillStyle='#fff';ctx.fillRect(0,0,side,side);ctx.imageSmoothingQuality='high';
   ctx.drawImage(image,d-x,d-y,scale,scale);
   const pixels=gray(ctx.getImageData(0,0,side,side).data);
   canvas.width=canvas.height=1;
   return {x,y,pixels};
 }
 function align(left,right,where,expected){
   const size=Math.min(Math.max(left.width,left.height),Math.max(right.width,right.height),4096);
   if(size<128||Math.abs(Math.log((left.width/left.height)/(right.width/right.height)))>.16)return {ok:false,why:'shape'};
   let target={...expected},score=1,at=0;
   const last=Math.min(4096,size);
   const scales=[...new Set([Math.min(240,last),Math.min(800,last),Math.min(2048,last),last])];
   for(const [i,scale] of scales.entries()){
     const width=i===0?23:Math.min(113,2*Math.floor(scale/35)+1),rad=i===0?21:8;
     const a=read(left,where,width,scale),b=read(right,target,width+rad*2,scale);
     if(!a||!b)return {ok:false,why:'edge'};
     const found=peak(a.pixels,b.pixels,width,rad);
     if(!found.ok)return {...found,scale};
     target={x:where.x+(b.x+found.dx-a.x)/scale,y:where.y+(b.y+found.dy-a.y)/scale};
     score=Math.min(score,found.best);at=scale;
   }
   return {ok:true,target,score,at};
 }
 function region(image,point,scale,frame){
   const contain=Math.min(frame.w/image.w,frame.h/image.h),k=scale||contain;
   const w=image.w*k,h=image.h*k;
   const place=(width,box,pos)=>width<=box?(box-width)/2:Math.max(box-width,Math.min(0,box/2-pos*width));
   return {x:place(w,frame.w,point.x),y:place(h,frame.h,point.y),w,h,k};
 }
 return {gray,peak,align,region};
})();
if(typeof module!=='undefined')module.exports=BurstDetail;
