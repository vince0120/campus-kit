'use strict';
// Join a row from left to right, each new sheet on top of the preceding
// sheet. Place each new row on top of the row above it. The only visible
// joins are the LEFT and TOP edges of later tiles, not the underlays.
const PosterSeams=(()=>{
 const L=typeof module==='undefined'?PosterLayout:require('./layout.js');
 const EPS=1e-8;
 function ranges(zones,horizontal){
   const intervals=zones.map(z=>horizontal?[z.x,z.x+z.w]:[z.y,z.y+z.h]).sort((a,b)=>a[0]-b[0]);
   const out=[];
   for(const [a,b] of intervals){
     const last=out.at(-1);
     // A shared endpoint is an admissible join. Do not erase it when
     // converting a left + width back to a right edge in floating point.
     if(last&&a<last[1]-1e-13)last[1]=Math.max(b,last[1]);
     else out.push([a,b]);
   }
   return out;
 }
 function axis(length,cap,o,intervals,max=L.LIMIT){
   if(length<=cap+EPS)return [0];
   const forbidden=intervals.map(([a,b])=>[a*length,b*length]);
   const hit=x=>forbidden.find(([a,b])=>x>a+EPS&&x<b-EPS);
   const span=cap-o;
   const starts=[0];
   // The farthest permitted next join leaves the shortest remaining piece.
   // Any continuation from an earlier join either fits from this point or
   // can drop joins already passed. This gives the minimum possible count.
   while(length-starts.at(-1)>cap+EPS){
     if(starts.length>=max)return null;
     const latest=starts.at(-1)+span;
     const x=hit(latest)?.[0]??latest;
     if(x<=starts.at(-1)+EPS)return null;
     starts.push(x);
   }
   // Work back towards equally wide sheets, never crossing a protected
   // interval or exceeding the printable span on either side.
   const step=(length-o)/starts.length;
   for(let i=starts.length-1;i>=1;i--){
     const min=i===starts.length-1?length-cap:starts[i+1]-span;
     // Never move a greedy join forward, even by a rounding tolerance.
     // Otherwise a tight budget can leave the preceding join no candidate.
     const max=starts[i];
     const near=Math.max(min,Math.min(max,step*i));
     const candidates=[max,...(hit(near)||[near]).filter(x=>x>=min&&x<=max&&!hit(x))];
     starts[i]=candidates.sort((a,b)=>Math.abs(a-step*i)-Math.abs(b-step*i))[0];
   }
   return starts;
 }
 function plan(src,raw,zones=[]){
   const base=L.plan(src,raw);
   if(!zones.length)return base;
   if(zones.length>12||zones.some(z=>![z.x,z.y,z.w,z.h].every(Number.isFinite)||
     z.x<0||z.y<0||z.w<=0||z.h<=0||z.x+z.w>1+EPS||z.y+z.h>1+EPS))throw Error('zone');
   const xRanges=ranges(zones,true),yRanges=ranges(zones,false),o=base.cfg.overlap;
   const measure=(scale,budget=L.LIMIT)=>{
     const w=src.w*scale,h=src.h*scale;
     let best=null;
     for(const paper of base.stock){
       const xs=axis(w,paper.cap.w,o,xRanges,budget);
       if(!xs)continue;
       const ys=axis(h,paper.cap.h,o,yRanges,Math.floor(budget/xs.length));
       if(!ys)continue;
       const cols=xs.length,rows=ys.length,total=cols*rows;
       if(!best||total<best.total||(total===best.total&&cols+rows<best.cols+best.rows))
         best={xs,ys,scale,cols,rows,paper,total,w,h};
     }
     return best;
   };
   // Feasibility is monotone in scale. Keep the same normalized joins
   // when shrinking. Every core gets smaller and the fixed underlay fits.
   function under(limit,upper){
     let ok=measure(upper,limit);
     if(ok)return ok;
     let lo=0,hi=upper;
     for(let i=0;i<48;i++){
       const mid=(lo+hi)/2,q=measure(mid,limit);
       if(q){ok=q;lo=mid;}else hi=mid;
     }
     return ok;
   }
   const fit=under(base.cfg.budget,base.fit.scale),actual=measure(1);
   const q=base.cfg.mode==='budget'?fit:measure(base.scale);
   const common={...base,actual,fit,zones,unprotected:base,tiles:[],cheaper:null};
   if(!q)return {...common,over:true,blocked:true};
   const {paper,w,h,cols,rows,total,xs,ys}=q;
   const {gain,printable:a}=paper,tiles=[];
   const over=total>L.LIMIT||Math.min(w,h)<1||Math.max(w,h)>10000+L.EPS;
   if(!over)for(let r=0;r<rows;r++)for(let c=0;c<cols;c++){
     const x=xs[c],y=ys[r];
     const visible={x,y,w:(xs[c+1]??w)-x,h:(ys[r+1]??h)-y};
     const region={x,y,w:visible.w+(c+1<cols?o:0),h:visible.h+(r+1<rows?o:0)};
     const normalized={x:x/w,y:y/h,w:region.w/w,h:region.h/h};
     const dw=region.w/gain.x,dh=region.h/gain.y;
     const pos={x:a.x+(a.w-dw)/2,y:a.y+(a.h-dh)/2,w:dw,h:dh};
     if(pos.x<a.x-L.EPS||pos.y<a.y-L.EPS||visible.w<=0||visible.h<=0)throw Error('grid');
     tiles.push({r,c,tag:L.rowLabel(r)+(c+1),index:tiles.length,window:region,normalized,pos,visible});
   }
   const cheaper=total>1?under(total-1,q.scale):null;
   return {...common,...q,tiles,over,cheaper};
 }
 return {plan,axis,ranges};
})();
if(typeof module!=='undefined')module.exports=PosterSeams;
