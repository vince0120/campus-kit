'use strict';
const PrintExamples=(()=>{
 // A single-piece cable comb. Walk its profile counterclockwise.
 function outline(){
   const w=123,d=22.5,r=6,points=[];
   function arc(x,y,r,start,end,steps){
     for(let i=0;i<=steps;i++){
       const t=(start+(end-start)*i/steps)*Math.PI/180;
       points.push([x+r*Math.cos(t),y+r*Math.sin(t)]);
     }
   }
   arc(w-r,-d+r,r,-90,0,6);
   arc(w-r,d-r,r,0,90,6);
   for(let k=4;k>=-4;k--){
     const x=k*25,R=6.5;
     arc(x+R+2,d-2,2,90,180,4);
     arc(x,2,R,0,-180,16);
     arc(x-R-2,d-2,2,0,90,4);
   }
   arc(-w+r,d-r,r,90,180,6);
   arc(-w+r,-d+r,r,180,270,6);
   return points;
 }
 const turn=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
 function extrude(pts,height,cap=true){
   const data=[];
   const add=(a,b,c,top)=>{
     const z=top?height:0;
     for(const v of top?[a,b,c]:[c,b,a])data.push(v[0],v[1],z);
   };
   for(let i=0;i<pts.length;i++){
     const p=pts[i],q=pts[(i+1)%pts.length];
     data.push(...p,0,...q,0,...q,height, ...p,0,...q,height,...p,height);
   }
   const loop=pts.slice();
   while(loop.length>=3){
     const n=loop.length;
     let chosen=false;
     for(let i=0;i<n;i++){
       const a=loop[(i+n-1)%n],b=loop[i],c=loop[(i+1)%n];
       if(turn(a,b,c)<1e-8)continue;
       if(loop.some(p=>p!==a&&p!==b&&p!==c&&turn(a,b,p)>=-1e-8&&turn(b,c,p)>=-1e-8&&turn(c,a,p)>=-1e-8))continue;
       add(a,b,c,false);if(cap)add(a,b,c,true);
       loop.splice(i,1);chosen=true;break;
     }
     if(!chosen)throw Error('profile');
   }
   return Float64Array.from(data);
 }
 const comb=()=>extrude(outline(),9);
 const open=()=>extrude([[0,0],[124,0],[124,72],[0,72]],61,false);
 return {comb,open,extrude};
})();
if(typeof module!=='undefined')module.exports=PrintExamples;
