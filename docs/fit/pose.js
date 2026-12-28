'use strict';
// Optimize in-plane rotation for a *fixed* up direction. A minimum-area
// rectangle can be too long for a square bed, even when a diagonal fits.
const PrintPose=((S)=>{
 const {point,cross,unit,dot,scale,check}=S;
 const pi=Math.PI,tau=2*pi,rad=pi/180;
 const mod=(x,p)=>x-p*Math.floor(x/p);
 function hull(xy){
   const order=Array.from({length:xy.length/3},(_,i)=>3*i);
   order.sort((a,b)=>xy[a]-xy[b]||xy[a+1]-xy[b+1]);
   const turn=(a,b,c)=>(xy[b]-xy[a])*(xy[c+1]-xy[a+1])-(xy[c]-xy[a])*(xy[b+1]-xy[a+1]);
   const half=seq=>{
     const line=[];
     for(const i of seq){
       if(line.length&&xy[line.at(-1)]===xy[i]&&xy[line.at(-1)+1]===xy[i+1])continue;
       while(line.length>1&&turn(line.at(-2),line.at(-1),i)<=0)line.pop();
       line.push(i);
     }
     return line;
   };
   const low=half(order),high=half(order.reverse());
   if(low.length<=1)return low.map(i=>[xy[i],xy[i+1]]);
   low.pop();high.pop();
   return low.concat(high).map(i=>[xy[i],xy[i+1]]);
 }
 function limits(bed){
   const {w,d,h,g}=bed;
   check([w,d,h,g].every(Number.isFinite)&&[w,d,h].every(v=>v>=1&&v<=10000)&&g>=0&&Math.min(w,d)-2*g>=1,'bed');
   return [w-2*g,d-2*g,h];
 }
 function axes(up){
   const z=unit(up);check(Math.hypot(...z)>.99,'face');
   const x=unit(cross(Math.abs(z[1])<.99?[0,1,0]:[0,0,1],z));
   return [x,cross(z,x),z];
 }
 // A selected triangle must lie on a supporting plane. The orientation is
 // chosen from geometry, independent of normals stored in an STL header.
 function faceUp(mesh,id){
   check(Number.isInteger(id)&&id>=0&&id<mesh.n,'face');
   const n=unit(point(mesh.normals,3*id)),p=point(mesh.vertices,3*mesh.ids[id*3]);
   check(dot(n,n)>.9,'face');
   const h=dot(p,n),tol=2e-7*Math.max(...mesh.box.span);
   let lo=Infinity,hi=-Infinity;
   const v=mesh.vertices;
   for(let i=0;i<v.length;i+=3){
     const delta=v[i]*n[0]+v[i+1]*n[1]+v[i+2]*n[2]-h;
     lo=Math.min(lo,delta);hi=Math.max(hi,delta);
   }
   check(lo>=-tol||hi<=tol,'support');
   return lo>=-tol?n:scale(n,-1);
 }
 function project(mesh,up){
   const basis=axes(up),src=mesh.vertices,v=new Float64Array(src.length);
   for(let i=0;i<v.length;i+=3)for(let j=0;j<3;j++){
     const b=basis[j];v[i+j]=src[i]*b[0]+src[i+1]*b[1]+src[i+2]*b[2];
   }
   const box=S.bounds(v),polygon=hull(v);
   check(polygon.length>1,'empty');
   const normals=[],events=[0,pi];
   for(let i=0;i<polygon.length;i++){
     const [x,y]=polygon[i],b=polygon[(i+1)%polygon.length];
     const normal=mod(Math.atan2(x-b[0],b[1]-y),tau);
     normals.push({angle:normal,i});
     events.push(mod(-normal,pi),mod(pi/2-normal,pi));
   }
   normals.sort((a,b)=>a.angle-b.angle);
   events.sort((a,b)=>a-b);
   function support(direction){
     const q=mod(direction,tau);
     let l=0,r=normals.length;
     while(l<r){
       const m=(l+r)>>>1;
       if(normals[m].angle<q)l=m+1;else r=m;
     }
     return polygon[normals[l%normals.length].i];
   }
   // The maximizing vertices for both projected widths are fixed between
   // adjacent events. Cache the two sine/cosine pairs for bed edits.
   const arcs=[];
   for(let i=0;i+1<events.length;i++){
     const first=events[i],last=events[i+1];
     if(last-first<=1e-14)continue;
     const a=(first+last)/2;
     const r=support(-a),l=support(pi-a),f=support(pi/2-a),b=support(3*pi/2-a);
     arcs.push([first,last,r[0]-l[0],l[1]-r[1],f[1]-b[1],f[0]-b[0]]);
   }
   return {mesh,basis,v,polygon,box,arcs};
 }
 function best(projection,bed){
   const [W,D]=limits(bed);
   let score=Infinity,angle=0;
   for(const [start,end,u,v,x,y] of projection.arcs){
     function consider(t){
       const c=Math.cos(t),s=Math.sin(t);
       const cost=Math.max((u*c+v*s)/W,(x*c+y*s)/D);
       if(cost<score-1e-13||Math.abs(cost-score)<=1e-13&&t<angle){score=cost;angle=t;}
     }
     // Both nonnegative spans are concave on this interval. Their maximum
     // can be minimized only at a boundary or where the ratios are equal.
     consider(start);consider(end);
     const a=u/W-x/D,b=v/W-y/D;
     const meet=mod(Math.atan2(-a,b),pi);
     if(meet>start&&meet<end)consider(meet);
   }
   return angle/rad;
 }
 function pose(projection,bed,factor,angle){
   const allowed=limits(bed);
   check(Number.isFinite(angle)&&Math.abs(angle)<=360,'angle');
   check(Number.isFinite(factor)&&factor>=1e-7&&factor<=1e6,'scale');
   const {box,polygon}=projection;
   const c=Math.cos(angle*rad),s=Math.sin(angle*rad);
   let x0=Infinity,y0=Infinity,x1=-Infinity,y1=-Infinity;
   for(const [x,y] of polygon){
     const u=c*x-s*y,w=s*x+c*y;
     x0=Math.min(x0,u);x1=Math.max(x1,u);y0=Math.min(y0,w);y1=Math.max(y1,w);
   }
   const span=[x1-x0,y1-y0,box.span[2]].map(v=>v*factor);
   const original=Math.max(...projection.mesh.box.span)*factor;
   check(original<=1e7&&original>=1e-5,'scale');
   const slack=allowed.map((v,i)=>v-span[i]);
   const fits=slack.every(n=>n>=-1e-7);
   const ratio=Math.max(...span.map((v,i)=>v/allowed[i]));
   return {projection,bed,factor,angle,span,slack,fits,ratio,c,s,origin:[(x0+x1)/2,(y0+y1)/2,box.low[2]]};
 }
 function vertices(p){
   const {projection,c,s,factor,origin}=p,src=projection.v,out=new Float64Array(src.length);
   for(let i=0;i<src.length;i+=3){
     const x=src[i],y=src[i+1];
     out[i]=(c*x-s*y-origin[0])*factor;
     out[i+1]=(s*x+c*y-origin[1])*factor;
     out[i+2]=(src[i+2]-origin[2])*factor;
   }
   return out;
 }
 function save(p){
   const {ids}=p.projection.mesh,v=vertices(p);
   const data=new Float64Array(ids.length*3);
   for(let i=0;i<ids.length;i++)for(let j=0;j<3;j++)data[i*3+j]=v[ids[i]*3+j];
   const raw=S.encode(data),copy=S.parse(raw).data,box=S.bounds(copy);
   check(copy.length===data.length&&box.span.every((n,i)=>Math.abs(n-p.span[i])<=Math.max(1e-5,1e-6*p.span[i])),'verify');
   for(let i=0;i<data.length;i++)check(copy[i]===Math.fround(data[i]),'verify');
   return raw;
 }
 return {rad,hull,axes,faceUp,project,limits,best,pose,vertices,save};
})(typeof module!=='undefined'?require('./stl.js'):PrintSTL);
if(typeof module!=='undefined')module.exports=PrintPose;
