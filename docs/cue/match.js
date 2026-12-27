'use strict';
// Spatial descriptors for a fixed on-screen presentation area, including
// images and equations. No OCR, transcript or slide order enters the score.
const SlideMatch=(()=>{
 const width=256,height=144,nx=64,ny=36,count=nx*ny;
 const fail=code=>{throw Object.assign(new Error(code),{code});};
 function box(raw){
   if(!Array.isArray(raw)||raw.length!==4||!raw.every(Number.isFinite))fail('box');
   const [x,y,w,h]=raw;
   if(x<0||y<0||w<.1||h<.1||x+w>1.000001||y+h>1.000001)fail('box');
   return raw.slice();
 }
 // Coordinates are always in the decoded source, never the scaled player.
 function area(rect,w,h,aspect,contain=true){
   const [x,y,u,v]=box(rect);
   if(![w,h,aspect].every(n=>Number.isFinite(n)&&n>0))fail('box');
   let a=u*w,b=v*h;
   if(contain){
     if(a/b>aspect)a=b*aspect;
     else b=a/aspect;
   }
   return [x*w+(u*w-a)/2,y*h+(v*h-b)/2,a,b];
 }
 function norm(arr){
   let s=0;
   for(let i=0;i<arr.length;i++)s+=arr[i]*arr[i];
   if(s>0){
     const scale=1/Math.sqrt(s);
     for(let i=0;i<arr.length;i++)arr[i]*=scale;
   }
   return Math.sqrt(s/arr.length);
 }
 function dot(a,b){
   let n=0;
   for(let i=0;i<a.length;i++)n+=a[i]*b[i];
   return Math.max(-1,Math.min(1,n));
 }
 const masks={none:null,tl:[0,0,.25,1/3],tr:[.75,0,.25,1/3],bl:[0,2/3,.25,1/3],br:[.75,2/3,.25,1/3]};
 function describe(data,mask='none'){
   if(!data||data.length!==width*height*4)fail('raster');
   if(!Object.hasOwn(masks,mask))fail('box');
   const avoid=masks[mask],valid=new Uint8Array(count);
   const color=new Float32Array(count*3),edge=new Float32Array(count*2),tiny=new Float32Array(count/4);
   const mean=[0,0,0];
   let detail=0,active=0,used=0,bodyPixels=0,bodyActive=0;
   for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){
     const k=j*nx+i;
     if(avoid&&i>=nx*avoid[0]&&i<nx*(avoid[0]+avoid[2])&&j>=ny*avoid[1]&&j<ny*(avoid[1]+avoid[3]))continue;
     valid[k]=1;used++;
     let y=0,u=0,v=0,y2=0;
     for(let m=0;m<4;m++){
       let off=4*((4*j+m)*width+4*i);
       for(let l=0;l<4;l++,off+=4){
         const r=data[off],g=data[off+1],b=data[off+2],a=.26*r+.64*g+.10*b;
         y+=a;y2+=a*a;u+=r-g;v+=b-g;
       }
     }
     y/=16;u/=32;v/=32;
     const std=Math.sqrt(Math.max(0,y2/16-y*y));
     color[k*3]=y;color[k*3+1]=u;color[k*3+2]=v;
     mean[0]+=y;mean[1]+=u;mean[2]+=v;
     // Suppress compression noise in otherwise uniform margins.
     edge[2*k]=Math.max(0,std-2.5);
   }
   for(let m=0;m<3;m++)mean[m]/=used;
   for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){
     const k=j*nx+i,y=color[3*k];
     if(!valid[k])continue;
     const l=i>0&&valid[k-1]?k-1:k,r=i+1<nx&&valid[k+1]?k+1:k;
     const t=j>0&&valid[k-nx]?k-nx:k,b=j+1<ny&&valid[k+nx]?k+nx:k;
     const high=y-(color[3*l]+color[3*r]+color[3*t]+color[3*b])*.25;
     edge[k*2+1]=high;
     const ink=edge[k*2]>5||Math.abs(high)>6;
     if(ink)active++;
     if(j>=6&&j<30){bodyPixels++;if(ink)bodyActive++;}
     detail+=edge[2*k]+Math.abs(high);
     const offset=(Math.floor(j/4)*16+Math.floor(i/4))*4;
     for(let m=0;m<3;m++)tiny[offset+m]+=color[3*k+m]-mean[m];
     tiny[offset+3]+=edge[2*k]*1.35;
   }
   const hue=new Float32Array(2*count);
   for(let k=0;k<count;k++){
     hue[2*k]=color[3*k+1];hue[2*k+1]=color[3*k+2];
   }
   for(let i=0;i<color.length;i++)if(valid[i/3|0])color[i]-=mean[i%3];
   // Equalize the influence of active regions. A repeated banner should
   // not dominate the sparse charts and text in the body of a slide.
   const cells=new Float32Array(edge.length),energy=new Float32Array(48);
   for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){
     const index=j*nx+i,tile=(j/6|0)*8+(i/8|0);
     const start=tile*96+2*((j%6)*8+i%8);
     const a=edge[2*index],b=edge[2*index+1];
     cells[start]=a;cells[start+1]=b;
     energy[tile]+=a*a+b*b;
   }
   const spread=norm(color);
   norm(edge);norm(tiny);
   return {tiny,color,edge,cells,energy,mean,spread,hue,active,density:bodyActive/bodyPixels,detail:detail/count};
 }
 function hasContent(x){return x.active>=14&&x.detail>.22&&x.spread>1.7;}
 function regions(a,b){
   let overlap=0,total=0,strong=0,middle=0,body=0;
   for(let i=0;i<48;i++){
     const energy=a.energy[i]+b.energy[i];
     if(energy<384)continue;
     const weight=Math.min(1,energy/8000);
     let prod=0;
     for(let j=96*i;j<96*i+96;j++)prod+=a.cells[j]*b.cells[j];
     const agreement=Math.max(0,2*prod/energy);
     overlap+=weight*agreement;
     // Repeated top and bottom bands are weak evidence for a match.
     if(i>=8&&i<40){
       middle+=weight*agreement;body+=weight;
       if(agreement>=.92)strong+=weight;
     }
     total+=weight;
   }
   const overall=total?overlap/total:0;
   const local=body>=3 ? .5*(overall+middle/body):overall;
   return {local,strong};
 }
 function compare(frame,page){
   const layout=dot(frame.color,page.color),detail=dot(frame.edge,page.edge);
   const contrast=Math.min(frame.spread,page.spread)/Math.max(1,frame.spread,page.spread);
   const delta=Math.hypot(...frame.mean.map((v,m)=>v-page.mean[m]));
   // A shared border or a large header is less informative than local detail.
   const {local,strong}=regions(frame,page);
   const value=.25*layout+.25*detail+.50*local-.055*(1-contrast)-.08*Math.min(1,delta/120);
   const coverage=Math.floor(32*Math.min(page.density,frame.density));
   return {score:Math.max(0,Math.min(1,value)),support:Math.floor(strong),coverage};
 }
 // Look for localized, coherent color changes in the body of the page.
 // A transient dot is often just a pointer. A newly colored expression or
 // extended line can denote a different step in the lecture.
 function colorChanges(a,b){
   let count=0,lowX=nx,highX=-1,lowY=ny,highY=-1;
   for(let j=5;j<ny-5;j++)for(let i=2;i<nx-2;i++){
     const k=2*(j*nx+i);
     const size=Math.max(Math.abs(a.hue[k]),Math.abs(a.hue[k+1]),Math.abs(b.hue[k]),Math.abs(b.hue[k+1]));
     if(size<5)continue;
     const delta=Math.max(Math.abs(a.hue[k]-b.hue[k]),Math.abs(a.hue[k+1]-b.hue[k+1]));
     if(delta<5||delta<.62*size)continue;
     count++;lowX=Math.min(lowX,i);highX=Math.max(highX,i);lowY=Math.min(lowY,j);highY=Math.max(highY,j);
   }
   // Isolated horizontal additions can indicate a new line of text.
   // Larger overlays such as a camera window are handled by the crop mask.
   return count>=5&&highX-lowX>=5&&highY-lowY<=3;
 }
 function classify(picks){
   const top=picks[0],second=picks[1];
   const score=top?.score||0,margin=score-(second?.score||0);
   // With a weak overall match, require independent areas of strong
   // agreement as well as a clear lead over another candidate.
   const plausible=score>=.875||score>=.78&&top.support>=8&&margin>=.09;
   // Sparse plots need a larger lead. Compression can weaken agreement
   // on every cell of a dense table without making the page sparse.
   const separation=top?.support<6&&top.coverage<10 ? .12 : .04;
   const kind=score<.48?'gap':!plausible||margin<separation||top.changed?'review':'match';
   return {kind,page:kind==='match'?top.page:null,picks:picks.slice(0,3),score,margin};
 }
 function match(frame,pages){
   if(!hasContent(frame))return classify([]);
   const ranks=[];
   for(let i=0;i<pages.length;i++){
     const page=pages[i];
     if(!hasContent(page))continue;
     ranks.push({page:i+1,coarse:dot(frame.tiny,page.tiny)});
   }
   ranks.sort((a,b)=>b.coarse-a.coarse);
   const picks=ranks.slice(0,12).map(r=>({page:r.page,...compare(frame,pages[r.page-1])}));
   picks.sort((a,b)=>b.score-a.score||a.page-b.page);
   if(picks.length)picks[0].changed=colorChanges(frame,pages[picks[0].page-1]);
   return classify(picks);
 }
 return {width,height,box,area,masks,describe,hasContent,compare,classify,match,regions,colorChanges};
})();
if(typeof module!=='undefined')module.exports=SlideMatch;
