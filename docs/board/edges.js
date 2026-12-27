'use strict';
const BoardEdges=(()=>{
 const B=typeof module!=='undefined'?require('./pixels.js'):BoardPixels;
 // Edge hints only. Search each half for long coherent lines, then refine
 // against local maxima. Nothing is applied without reviewing the four points.
 function scale({width:w,height:h,data}){
   const ratio=Math.min(1,380/Math.max(w,h));
   const width=Math.round(w*ratio),height=Math.round(h*ratio);
   if(Math.min(width,height)<60)return null;
   const rgb=new Uint8ClampedArray(width*height*3);
   for(let y=0;y<height;y++)for(let x=0;x<width;x++){
     const xa=Math.floor((x+.2)*w/width),xb=Math.floor((x+.8)*w/width);
     const ya=Math.floor((y+.2)*h/height),yb=Math.floor((y+.8)*h/height);
     const a=4*(ya*w+xa),b=4*(ya*w+xb),c=4*(yb*w+xa),d=4*(yb*w+xb);
     for(let k=0;k<3;k++)rgb[3*(y*width+x)+k]=(data[a+k]+data[b+k]+data[c+k]+data[d+k])/4;
   }
   return {width,height,rgb};
 }
 function gradient(s,flip){
   const {width:w,height:h,rgb}=s;
   const n=flip?h:w,m=flip?w:h;
   const field=new Float32Array(n*m),raw=new Float32Array(n*m);
   const reach=Math.max(4,Math.round(.043*m));
   for(let i=1;i<n-1;i++)for(let j=2;j<m-2;j++){
     const a=(flip?i*w+j:j*w+i)*3,step=flip?3:w*3;
     const along=flip?w*3:3;
     let diff=0,far=0;
     const pos=Math.min(reach,m-j-1),neg=Math.min(reach,j);
     for(let ch=0;ch<3;ch++){
       let z=0,long=0;
       for(let l=-1;l<=1;l++){
         const p=a+ch+l*along;
         z+=rgb[p+step]-rgb[p-step]+rgb[p+2*step]-rgb[p-2*step];
         long+=rgb[p+pos*step]-rgb[p-neg*step]+rgb[p+(pos-1)*step]-rgb[p-(neg-1)*step];
       }
       diff+=Math.abs(z);
       far+=Math.abs(long);
     }
     // Cap the vote from a very bright chalk stroke. A quieter boundary
     // supported across the image should still be able to win.
     // A narrow stripe has two strong edges but similar colors on either
     // side at the wider baseline. Downweight such lines without moving them.
     const flank=.10+.90*Math.min(1,Math.max(0,(far/18-6)/14));
     field[i*m+j]=Math.min(1,Math.max(0,(diff/18-8)/21))*flank;
     raw[i*m+j]=Math.max(0,diff/18-8);
   }
   return {field,raw,n,m};
 }
 function line({field,raw,n,m},end){
   // Normalized coordinate t along the principal axis, ordinate b + a(t-.5).
   const begin=Math.round(n*.13),stop=n-begin,steps=stop-begin;
   let best=.16,win=null;
   for(let tilt=-Math.floor(.50*m);tilt<=.50*m;tilt+=2){
     const dir=tilt/n;
     for(let start=2;start<m*.455;start++){
       const offset=end?m-1-start:start;
       let score=0;
       for(let i=begin;i<stop;i+=2){
         const j=Math.round(offset+dir*(i+.5-n/2)),k=i*m+j;
         if(j<1||j>=m-1)continue;
         score+=Math.max(field[k],field[k-1]*.8,field[k+1]*.8);
       }
       score*=2/steps*(1-.9*start/m);
       if(score>best){best=score;win={a:tilt/m,b:(offset+.5)/m};}
     }
   }
   if(!win)return null;
   for(let turn=0;turn<3;turn++){
     let sum=0,u=0,v=0,uu=0,uv=0,hits=0;
     const zones=new Set();
     for(let i=begin;i<stop;i++){
       const x=(i+.5)/n-.5,pos=(win.b+win.a*x)*m-.5;
       let val=.14,at=-1;
       for(let j=Math.floor(pos)-2;j<=Math.ceil(pos)+2;j++){
         if(j<1||j>=m-1)continue;
         const q=field[i*m+j]*(1-.2*Math.abs(j-pos));
         if(q>val){val=q;at=j;}
       }
       if(at<0)continue;
       hits++;zones.add(Math.floor((i-begin)/steps*7));
       const k=i*m+at;
       let weight=0,moment=0;
       for(let d=-2;d<=2;d++){
         const w=raw[k+d];weight+=w;moment+=d*w;
       }
       const y=(at+.5+moment/weight)/m;
       sum+=val;u+=x*val;v+=y*val;uu+=x*x*val;uv+=x*y*val;
     }
     if(hits/steps<.53||zones.size<5||sum*uu-u*u<1e-8)return null;
     const a=(sum*uv-u*v)/(sum*uu-u*u);
     win={a,b:(v-a*u)/sum};
   }
   return win;
 }
 function cross(x,y){
   const a=x.b-x.a*.5,b=y.b-y.a*.5;
   const u=(a+x.a*b)/(1-x.a*y.a);
   return [u,b+y.a*u];
 }
 function suggest(frame){
   const small=scale(frame);if(!small)return null;
   const hor=gradient(small,false),ver=gradient(small,true);
   const t=line(hor,false),b=line(hor,true),l=line(ver,false),r=line(ver,true);
   if(!t||!b||!l||!r)return null;
   const quad=[cross(l,t),cross(r,t),cross(r,b),cross(l,b)];
   const valid=quad.every(p=>p.every(v=>v>=-.008&&v<=1.008));
   if(!valid||r.b-l.b<.32||b.b-t.b<.32)return null;
   const coords=quad.map(p=>p.map(v=>B.clamp(v)));
   return B.valid(coords)?coords:null;
 }
 return {suggest};
})();
if(typeof module!=='undefined')module.exports=BoardEdges;
