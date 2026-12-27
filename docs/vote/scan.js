'use strict';
// Locate quadrilaterals from locally dark connected components. Read the
// original grayscale image through a separate projective map per candidate.
const VoteScan=(()=>{
 const {match}=typeof module==='undefined'?VoteCard:require('./card.js');
 const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(c[0]-a[0])*(b[1]-a[1]);
 const side=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
 function quad(points){
   // Row extrema arrive in (y,x) order. Build both monotone hull chains.
   function chain(step){
     const part=[];
     for(let i=step>0?0:points.length-1;i>=0&&i<points.length;i+=step){
       const p=points[i];
       while(part.length>1&&cross(part.at(-2),part.at(-1),p)<=0)part.pop();
       part.push(p);
     }
     part.pop();return part;
   }
   const hull=chain(1).concat(chain(-1));
   if(hull.length<4||hull.length>180)return;
   let lost=0;
   while(hull.length>4){
     let min=Infinity,k=-1;
     for(let i=0;i<hull.length;i++){
       const a=cross(hull.at(i-1),hull[i],hull[(i+1)%hull.length]);
       if(a<min){min=a;k=i;}
     }
     lost+=min;hull.splice(k,1);
   }
   const area2=cross(hull[0],hull[1],hull[2])+cross(hull[0],hull[2],hull[3]);
   if(area2<2550||lost>area2*.19)return;
   let top=0,lowest=Infinity;
   const sides=hull.map((p,i)=>side(p,hull[(i+1)%4]));
   if(Math.min(...sides)<32||Math.min(...sides)<Math.max(...sides)*.48)return;
   for(let i=0;i<4;i++){
     const a=hull.at(i-1),b=hull[i],c=hull[(i+1)%4];
     if(cross(a,b,c)<.72*sides.at(i-1)*sides[i])return;
     if(b[1]+c[1]<lowest){top=i;lowest=b[1]+c[1];}
   }
   const q=hull.slice(top).concat(hull.slice(0,top));
   // If the side pointing up is ambiguous, do not guess between two choices.
   for(let i=0;i<4;i++){
     const p=q[i],r=q[(i+1)%4],dx=r[0]-p[0],dy=r[1]-p[1];
     if([dx,dy,-dx,-dy][i]<side(p,r)*.82)return;
   }
   return q;
 }
 // A shallow staircase along a slanted edge can displace an extremal
 // vertex by several pixels. Refit each line using only its central 76%.
 function refine(q,left,right,upper,lower){
   const lines=[];
   for(let i=0;i<4;i++){
     const a=q[i],b=q[(i+1)%4],axis=i%2;
     const x=a[axis],y=a[1-axis],dx=b[axis]-x,dy=b[1-axis]-y;
     const edge=[upper,right,lower,left][i],cut=Math.abs(dx)*.12;
     let n=0,u=0,v=0,uv=0,uu=0;
     for(let k=Math.ceil(Math.min(x,x+dx)+cut);k<=Math.max(x,x+dx)-cut;k++){
       const value=edge[k];
       if(Math.abs(value-y-(k-x)*dy/dx)>Math.max(3,Math.abs(dx)*.13))continue;
       n++;u+=k;v+=value;uv+=k*value;uu+=k*k;
     }
     if(n<Math.abs(dx)*.5)return q;
     const m=(n*uv-u*v)/(n*uu-u*u);
     lines.push([m,(v-m*u)/n]);
   }
   return q.map((point,i)=>{
     const [m,b]=lines[i-i%2],[r,d]=lines[i%2?i:(i+3)%4];
     const x=(r*b+d)/(1-r*m),y=x*m+b;
     return side(point,[x,y])<.19*side(point,q[(i+1)%4])?[x,y]:point;
   });
 }
 function project(q){
   const [[x0,y0],[x1,y1],[x2,y2],[x3,y3]]=q;
   const a=x1-x2,b=x3-x2,c=x0-x1+x2-x3,d=y1-y2,e=y3-y2,f=y0-y1+y2-y3;
   const det=a*e-b*d;
   if(Math.abs(det)<1)return;
   const p=(c*e-b*f)/det,r=(a*f-c*d)/det;
   if(Math.min(1+p,1+r,1+p+r)<.43||Math.max(1+p,1+r,1+p+r)>2.3)return;
   const xx=x1*(1+p)-x0,xy=x3*(1+r)-x0,yx=y1*(1+p)-y0,yy=y3*(1+r)-y0;
   return (x,y)=>{
     const s=1/(7+p*x+r*y);
     return [(7*x0+xx*x+xy*y)*s,(7*y0+yx*x+yy*y)*s];
   };
 }
 function decode(frame,q){
   const {pixels,w,h}=frame;
   const map=project(q);
   if(!map)return;
   function read(x,y){
     const [u,v]=map(x,y),a=Math.round(u),b=Math.round(v);
     if(a<0||b<0||a>=w||b>=h)return NaN;
     return pixels[b*w+a];
   }
   const ink=[],paper=[];
   for(let i=0;i<7;i++){
     const z=i+.5;
     ink.push(read(z,.5),read(z,6.5));
     if(i&&i<6)ink.push(read(.5,z),read(6.5,z));
     // Keep clear of the four printed letters outside the quiet zone.
     paper.push(read(z,-.32),read(z,7.32),read(-.32,z),read(7.32,z));
   }
   const mean=a=>a.reduce((s,x)=>s+x,0)/a.length;
   const dark=mean(ink),light=mean(paper),span=light-dark;
   if(!(span>=54)||ink.some(v=>v>dark+.5*span)||paper.filter(v=>v<light-.5*span).length>2)return;
   const threshold=(dark+light)/2;
   let bits=0,weak=0;
   for(let j=0;j<5;j++)for(let i=0;i<5;i++){
     const x=i+1.5,y=j+1.5;
     const samples=[read(x,y),read(x-.21,y),read(x+.21,y),read(x,y-.21),read(x,y+.21)];
     const v=mean(samples);
     if(Math.abs(v-threshold)<span*.20||samples.some(t=>(t<threshold)!==(v<threshold)))weak++;
     if(v<threshold)bits|=1<<(5*j+i);
   }
   const hit=match(bits);
   if(hit&&weak+hit.errors<=1)return {...hit,corners:q};
 }
 function gray({width:w,height:h,data}){
   if(!Number.isInteger(w)||!Number.isInteger(h)||w<1||h<1||w*h>4000000||data.length!==4*w*h)throw Error('Frame size');
   const pixels=new Uint8Array(w*h);
   for(let i=0;i<pixels.length;i++)pixels[i]=(77*data[4*i]+150*data[4*i+1]+29*data[4*i+2]+128)>>8;
   return {pixels,w,h};
 }
 function locate(frame){
   const {pixels,w,h}=frame,n=w*h,stride=w+1;
   if(!Number.isInteger(w)||!Number.isInteger(h)||w<1||h<1||n>4000000||pixels.length!==n)throw Error('Frame size');
   const sat=new Uint32Array((w+1)*(h+1)),mask=new Uint8Array(n);
   for(let y=0;y<h;y++){
     let sum=0;
     for(let x=0;x<w;x++){
       sum+=pixels[y*w+x];
       sat[(y+1)*stride+x+1]=sat[y*stride+x+1]+sum;
     }
   }
   const r=Math.min(54,Math.max(14,Math.round(Math.min(w,h)*.05)));
   for(let y=0;y<h;y++){
     const t=Math.max(0,y-r),b=Math.min(h,y+r+1);
     for(let x=0;x<w;x++){
       const i=y*w+x,v=pixels[i];
       if(v>191)continue;
       const l=Math.max(0,x-r),u=Math.min(w,x+r+1);
       const sum=sat[b*stride+u]+sat[t*stride+l]-sat[t*stride+u]-sat[b*stride+l];
       if((v+5)*(u-l)*(b-t)<sum*.81)mask[i]=1;
     }
   }
   // A single queue allocation is reused for every component.
   const queue=new Int32Array(n),left=new Int32Array(h),right=new Int32Array(h);
   const upper=new Int32Array(w),lower=new Int32Array(w),hits=[];
   for(let start=0;start<n;start++)if(mask[start]){
     let size=1,x0=w,x1=-1,y0=h,y1=-1;
     queue[0]=start;mask[start]=0;
     for(let k=0;k<size;k++){
       const i=queue[k],x=i%w,y=(i/w)|0;
       if(x<x0)x0=x;if(x>x1)x1=x;
       if(y<y0||y>y1){
         y0=Math.min(y,y0);y1=Math.max(y,y1);left[y]=x;right[y]=x;
       }else{
         if(x<left[y])left[y]=x;if(x>right[y])right[y]=x;
       }
       if(x&&mask[i-1]){mask[i-1]=0;queue[size++]=i-1;}
       if(x+1<w&&mask[i+1]){mask[i+1]=0;queue[size++]=i+1;}
       if(i>=w&&mask[i-w]){mask[i-w]=0;queue[size++]=i-w;}
       if(i+w<n&&mask[i+w]){mask[i+w]=0;queue[size++]=i+w;}
     }
     const dx=x1-x0,dy=y1-y0;
     if(x0<1||x1>=w-1||y0<1||y1>=h-1||dx<33||dy<33||size<250||dx<dy*.48||dy<dx*.48||size<dx*dy*.035)continue;
     const points=[];
     for(let y=y0;y<=y1;y++){points.push([left[y],y]);if(left[y]!==right[y])points.push([right[y],y]);}
     const q=quad(points);
     if(q){
       upper.fill(h,x0,x1+1);lower.fill(-1,x0,x1+1);
       for(let k=0;k<size;k++){
         const x=queue[k]%w,y=(queue[k]/w)|0;
         if(y<upper[x])upper[x]=y;if(y>lower[x])lower[x]=y;
       }
       const hit=decode(frame,refine(q,left,right,upper,lower));
       if(hit)hits.push(hit);
     }
   }
   return hits.sort((a,b)=>a.id-b.id);
 }
 return {gray,locate,project};
})();
if(typeof module!=='undefined')module.exports=VoteScan;
