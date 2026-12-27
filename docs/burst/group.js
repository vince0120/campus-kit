'use strict';
// Deterministic suggestions only. A low visual distance never deletes a file,
// changes its decision or grants permission to export it.
const BurstGroup=(()=>{
 const size=40;
 const fail=(code,where='')=>{throw Object.assign(new Error(code),{code,where});};
 const check=(ok,...args)=>{if(!ok)fail(...args);};
 const clamp=(v,min=0,max=1)=>Math.max(min,Math.min(max,v));
 const limits={count:144,one:32*1024*1024,total:560*1024*1024,chosen:36,zip:235*1024*1024};
 const label=index=>String(index+1).padStart(3,'0');
 // Canvas scaling filters differ by device. Average the preview in explicit
 // tiles before matching so tiny details cannot dominate a coarse pixel.
 function reduce(data,w,h){
   const out=new Uint8ClampedArray(size*size*4);
   for(let y=0;y<size;y++){
     const top=Math.floor(y*h/size),bottom=Math.max(top+1,Math.floor((y+1)*h/size));
     for(let x=0;x<size;x++){
       const left=Math.floor(x*w/size),right=Math.max(left+1,Math.floor((x+1)*w/size));
       let r=0,g=0,b=0;
       for(let j=top;j<bottom;j++){
         for(let k=j*w+left;k<j*w+right;k++){
           r+=data[k*4];g+=data[k*4+1];b+=data[k*4+2];
         }
       }
       const off=4*(y*size+x),n=(right-left)*(bottom-top);
       out[off]=r/n;out[off+1]=g/n;out[off+2]=b/n;out[off+3]=255;
     }
   }
   return out;
 }
 function signature(rgba,w,h){
   check(Number.isInteger(w)&&Number.isInteger(h)&&w>1&&h>1&&rgba.length===4*size*size,'image');
   const n=size*size,y=new Float32Array(n),u=new Float32Array(n),v=new Float32Array(n);
   let sum=0,square=0,edge=0;
   for(let i=0;i<n;i++){
     const r=rgba[4*i],g=rgba[4*i+1],b=rgba[4*i+2],l=(54*r+183*g+19*b)/256;
     sum+=l;square+=l*l;y[i]=l;u[i]=r-g;v[i]=b-g;
     if(i%size&&i>=size)edge+=Math.abs(l-y[i-size])+Math.abs(l-y[i-1]);
   }
   const mean=sum/n,sd=Math.sqrt(Math.max(0,square/n-mean**2));
   // Matching on a slightly smoothed grid is less sensitive to a shift
   // that falls halfway between two cells. Preserve unsmoothed contrast.
   const smooth=new Float32Array(y);
   for(let row=1;row<size-1;row++)for(let col=1;col<size-1;col++){
     const i=row*size+col;
     smooth[i]=(4*y[i]+2*(y[i-size]+y[i+size]+y[i-1]+y[i+1])+
       y[i-size-1]+y[i-size+1]+y[i+size-1]+y[i+size+1])/16;
   }
   return {y:smooth,u,v,sd,mean,aspect:w/h,edge:edge/(size-1)**2};
 }
 // Compare gradients implicitly through small-scale contrast. Evaluate a
 // +/-2 cell translation to avoid separating consecutive handheld frames.
 function similar(a,b){
   const aspect=Math.abs(Math.log(a.aspect/b.aspect));
   if(aspect>.16||Math.min(a.sd,b.sd)<3.2)return {score:0,dx:0,dy:0};
   const fixed=.08*clamp(Math.abs(a.mean-b.mean)/80)+.05*clamp(Math.abs(a.sd-b.sd)/40)+
     .05*clamp(Math.abs(a.edge-b.edge)/26)+.15*aspect;
   if(fixed>.18)return {score:0,dx:0,dy:0};
   let best=0,dx=0,dy=0;
   for(let y=-2;y<=2;y++)for(let x=-2;x<=2;x++){
     let dot=0,aa=0,bb=0,color=0;
     const startX=Math.max(0,-x)+1,endX=Math.min(size,size-x)-1;
     const startY=Math.max(0,-y)+1,endY=Math.min(size,size-y)-1;
     for(let row=startY;row<endY;row++){
       const end=row*size+endX;
       for(let i=row*size+startX,j=i+y*size+x;i<end;i++,j++){
         const A=a.y[i]-a.mean,B=b.y[j]-b.mean;
         aa+=A*A;bb+=B*B;dot+=A*B;
         color+=Math.abs(a.u[i]-b.u[j])+Math.abs(a.v[i]-b.v[j]);
       }
     }
     if(aa<1||bb<1)continue;
     const n=(endX-startX)*(endY-startY),corr=clamp(dot/Math.sqrt(aa*bb));
     const score=1-.77*(1-corr)-.23*clamp(color/(n*98))-fixed-.006*(Math.abs(x)+Math.abs(y));
     if(score>best){best=score;dx=x/size;dy=y/size;}
   }
   return {score:Math.min(best,.9999),dx,dy};
 }
 function pair(a,b){
   if(a.digest&&a.digest===b.digest)return {score:1,dx:0,dy:0,exact:true};
   return similar(a.sig,b.sig);
 }
 async function matrix(items,tick=async()=>{}){
   const n=items.length;
   check(n>=1&&n<=limits.count,'count');
   const a=Array.from({length:n},()=>[]);
   let done=0;
   for(let i=0;i<n;i++){
     a[i][i]={score:1,dx:0,dy:0,exact:true};
     for(let j=i+1;j<n;j++){
       const r=pair(items[i],items[j]);a[i][j]=r;a[j][i]={...r,dx:-r.dx,dy:-r.dy};done++;
       if(done%128===0)await tick(done,n*(n-1)/2);
     }
   }
   return a;
 }
 // Process the most similar pairs first. Merge only if *all* cross pairs
 // clear the threshold. A~B and B~C alone must not silently imply A~C.
 function groups(a,threshold){
   const n=a.length;
   check(Number.isFinite(threshold)&&threshold>=.6&&threshold<=1,'threshold');
   const ids=Array.from({length:n},(_,i)=>[i]),edges=[];
   for(let i=0;i<n;i++)for(let j=i+1;j<n;j++){
     if(a[i][j].score>=threshold)edges.push([i,j,a[i][j].score]);
   }
   edges.sort((a,b)=>b[2]-a[2]||a[0]-b[0]||a[1]-b[1]);
   const leader=ids.map((_,i)=>i);
   for(const [i,j] of edges){
     const l=leader[i],r=leader[j];
     if(l===r||!ids[l].every(a0=>ids[r].every(b0=>a[a0][b0].score>=threshold)))continue;
     const first=Math.min(l,r),second=Math.max(l,r);
     for(const member of ids[second]){leader[member]=first;ids[first].push(member);}
     ids[second]=[];
   }
   return ids.filter(g=>g.length).map(g=>g.sort((x,y)=>x-y));
 }
 function duplicateOf(items){
   const seen=new Map();
   return items.map((it,i)=>{
     if(!it.digest)return -1;
     if(seen.has(it.digest))return seen.get(it.digest);
     seen.set(it.digest,i);return -1;
   });
 }
 return {size,clamp,limits,check,fail,label,reduce,signature,similar,pair,matrix,groups,duplicateOf};
})();
if(typeof module!=='undefined')module.exports=BurstGroup;
