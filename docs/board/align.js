'use strict';
// Optional image registration after corner placement. No OCR or synthesized
// text: this module returns a proposed replacement quadrilateral only.
const BoardAlign=(()=>{
 const B=typeof module!=='undefined'?require('./pixels.js'):BoardPixels;
 const identity=[1,0,0,0,1,0,0,0,1];
 const length=(dx,dy)=>dx*dx+dy*dy;
 const median=xs=>xs.slice().sort((a,b)=>a-b)[Math.floor(xs.length/2)];
 function layer(f,w,h){
   const pix=B.warp(f,w,h),light=new Float32Array(w*h),blurred=new Float32Array(w*h);
   const visible=B.assignment([f],w,h).owners;
   for(let i=0;i<w*h;i++)light[i]=.21*pix[i*4]+.72*pix[i*4+1]+.07*pix[i*4+2];
   for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++){
     const p=y*w+x;
     blurred[p]=(light[p]*4+2*(light[p-1]+light[p+1]+light[p-w]+light[p+w])+
       light[p-w-1]+light[p-w+1]+light[p+w-1]+light[p+w+1])/16;
   }
   return {w,h,light:blurred,visible};
 }
 // One distinctive point per tile. A single straight stroke does not constrain
 // both coordinates, so prefer patches with gradients in multiple directions.
 function landmarks({w,h,light:a,visible},tile){
   const points=[];
   for(let y0=10;y0<h-10;y0+=tile)for(let x0=10;x0<w-10;x0+=tile){
     let strength=25,chosen=null;
     for(let y=y0;y<Math.min(y0+tile,h-10);y+=3)for(let x=x0;x<Math.min(x0+tile,w-10);x+=3){
       let xx=0,yy=0,xy=0,ok=true;
       for(let j=-4;j<=4&&ok;j+=2)for(let i=-4;i<=4;i+=2){
         const k=(y+j)*w+x+i;if(!visible[k]){ok=false;break;}
         const dx=a[k+1]-a[k-1],dy=a[k+w]-a[k-w];
         xx+=dx*dx;yy+=dy*dy;xy+=dx*dy;
       }
       if(!ok)continue;
       const score=(xx+yy-Math.sqrt(length(xx-yy,2*xy)))/50;
       if(score>strength){strength=score;chosen=[x,y];}
     }
     if(chosen)points.push(chosen);
   }
   return points;
 }
 function match(left,right,prior,radius,tile){
   const {w,h,light:a}=left,{light:b}=right,patch=[],pairs=[];
   for(let dy=-6;dy<=6;dy+=2)for(let dx=-6;dx<=6;dx+=2)patch.push(dy*w+dx);
   const weights=new Float64Array(patch.length);
   const diameter=2*radius+1,grid=new Float32Array(diameter*diameter);
   const z=1/patch.length;
   for(const [x,y] of landmarks(left,tile)){
     const u=(x+.5)/w,v=(y+.5)/h;
     const [p,q]=B.project(prior,u,v),x0=Math.round(p*w-.5)-radius,y0=Math.round(q*h-.5)-radius;
     const center=y*w+x;
     if(patch.some(d=>!left.visible[center+d]))continue;
     let mean=0,sq=0;
     for(const d of patch)mean+=a[center+d]*z;
     for(let j=0;j<patch.length;j++){const diff=a[center+patch[j]]-mean;weights[j]=diff;sq+=diff*diff;}
     if(sq<18*patch.length)continue;
     let best=-1,ix=0,iy=0;
     grid.fill(-1);
     for(let j=0;j<diameter;j++){
       const yy=y0+j;if(yy<7||yy>=h-7)continue;
       for(let i=0;i<diameter;i++){
         const xx=x0+i;if(xx<7||xx>=w-7)continue;
         const pos=yy*w+xx;
         if(!right.visible[pos])continue;
         let sum=0,total=0,dot=0,ok=true;
         for(let k=0;k<patch.length;k++){
           const at=pos+patch[k];if(!right.visible[at]){ok=false;break;}
           const value=b[at];sum+=value;total+=value*value;dot+=value*weights[k];
         }
         const variance=total-sum*sum*z;
         if(!ok||variance<18*patch.length)continue;
         const value=dot/Math.sqrt(sq*variance);
         grid[j*diameter+i]=value;
         if(value>best){best=value;ix=i;iy=j;}
       }
     }
     if(best<.79||ix===0||iy===0||ix===diameter-1||iy===diameter-1)continue;
     let second=-1;
     for(let j=0;j<diameter;j++)for(let i=0;i<diameter;i++){
       if(length(i-ix,j-iy)>9)second=Math.max(second,grid[j*diameter+i]);
     }
     if(second>best-.045)continue;
     const k=iy*diameter+ix;
     const adjust=d=>{
       const a=grid[k-d],b=grid[k+d];
       return a===-1||b===-1||2*best-a-b<1e-5?0:.5*(b-a)/(2*best-a-b);
     };
     const tx=x0+ix+adjust(1),ty=y0+iy+adjust(diameter);
     pairs.push([u,v,(tx+.5)/w,(ty+.5)/h]);
   }
   return pairs;
 }
 function fit(points){
   // Solve a small overdetermined projective map in unit coordinates.
   const rows=Array.from({length:8},()=>new Float64Array(9));
   for(const [x,y,u,v] of points){
     const a=[x,y,1,0,0,0,-x*u,-y*u,u],b=[0,0,0,x,y,1,-x*v,-y*v,v];
     for(let j=0;j<8;j++)for(let i=0;i<9;i++)rows[j][i]+=a[j]*a[i]+b[j]*b[i];
   }
   for(let j=0;j<8;j++){
     let k=j;
     for(let r=j+1;r<8;r++)if(Math.abs(rows[r][j])>Math.abs(rows[k][j]))k=r;
     if(Math.abs(rows[k][j])<1e-9)return null;
     [rows[k],rows[j]]=[rows[j],rows[k]];
     const z=rows[j][j];for(let col=j;col<9;col++)rows[j][col]/=z;
     for(let r=0;r<8;r++)if(r!==j){
       const m=rows[r][j];
       for(let col=j;col<9;col++)rows[r][col]-=m*rows[j][col];
     }
   }
   return [...rows.map(r=>r[8]),1];
 }
 function score(m,[x,y,u,v],w,h){
   const [a,b]=B.project(m,x,y);
   return length((a-u)*w,(b-v)*h);
 }
 function modest(m){
   return !!m&&B.whole().every(([x,y])=>{
     const [u,v]=B.project(m,x,y);
     return length(u-x,v-y)<.105**2;
   });
 }
 function robust(pairs,w,h,tolerance=1.8){
   if(pairs.length<9)return null;
   let seed=91723,best=[],cost=Infinity;
   const next=()=>{seed=Math.imul(1664525,seed)+1013904223>>>0;return Math.floor(seed*pairs.length/4294967296);};
   for(let iteration=0;iteration<190;iteration++){
     const slice=new Set();while(slice.size<4)slice.add(next());
     const m=fit([...slice].map(i=>pairs[i]));
     if(!modest(m))continue;
     const within=[];let error=0;
     for(const p of pairs){
       const d=score(m,p,w,h);
       if(d<=tolerance*tolerance){error+=d;within.push(p);}
     }
     if(within.length>best.length||within.length===best.length&&error<cost){best=within;cost=error;}
   }
   if(best.length<Math.max(9,.54*pairs.length))return null;
   let m=fit(best);if(!modest(m))return null;
   const inliers=pairs.filter(p=>score(m,p,w,h)<tolerance*tolerance);
   const spread=i=>Math.max(...inliers.map(p=>p[i]))-Math.min(...inliers.map(p=>p[i]));
   if(inliers.length<9||spread(0)<.35||spread(1)<.28)return null;
   const zones=new Set(inliers.map(([x,y])=>Math.floor(3*x)+3*Math.floor(3*y)));
   if(zones.size<4)return null;
   m=fit(inliers);if(!modest(m))return null;
   return {m,inliers};
 }
 function refine(first,target,ratio){
   let prior=identity,answer=null;
   for(const limit of [320,800]){
     const {width:w,height:h}=B.size(first,ratio,limit,440000);
     if(Math.min(w,h)<70)continue;
     const a=layer(first,w,h),b=layer(target,w,h);
     const pairs=match(a,b,prior,limit===320?19:prior===identity?22:8,Math.max(20,Math.round(Math.sqrt(w*h/126))));
     const found=robust(pairs,w,h,limit===320?1.8:1.55);
     if(!found)continue;
     prior=found.m;
     const {inliers}=found;
     const error=m=>median(inliers.map(p=>Math.sqrt(score(m,p,w,h))));
     const before=error(identity),after=error(prior);
     if(before<.65||after>=before*.74||after>.88)continue;
     const initial=B.matrix(target.quad);
     const raw=B.whole().map(p=>B.project(initial,...B.project(prior,...p)));
     if(raw.some(p=>p.some(x=>x<-.003||x>1.003)))continue;
     const quad=raw.map(p=>p.map(x=>B.clamp(x)));
     if(B.valid(quad))answer={quad,before,after,w,h,n:inliers.length};
   }
   return answer;
 }
 // Cover the old exclusions conservatively after the planar transformation.
 // The user still reviews the new rectangles before exporting.
 function remapMasks(previous,next,masks){
   const a=B.matrix(previous),b=B.invert(B.matrix(next));
   return masks.flatMap(([x,y,u,v])=>{
     const points=[[x,y],[u,y],[u,v],[x,v]].map(p=>B.project(b,...B.project(a,...p)));
     const xs=points.map(p=>p[0]),ys=points.map(p=>p[1]);
     const result=B.box([Math.min(...xs),Math.min(...ys)],[Math.max(...xs),Math.max(...ys)]);
     return result[2]>result[0]&&result[3]>result[1]?[result]:[];
   });
 }
 return {refine,fit,robust,remapMasks};
})();
if(typeof module!=='undefined')module.exports=BoardAlign;
