'use strict';
const RowText=(()=>{
 const {guard,clamp}=typeof module==='object'?require('./geometry'):RowGeometry;
 const dimensions=view=>{
   const {width:w,height:h}=view;
   guard([w,h].every(v=>Number.isFinite(v)&&v>.01&&v<1000000)&&Math.max(w/h,h/w)<=30,'dimensions');
   return {w,h};
 };
 function clip(size,xs,ys){
   const x=clamp(Math.min(...xs)/size.w,0,1),y=clamp(Math.min(...ys)/size.h,0,1);
   const w=clamp(Math.max(...xs)/size.w,0,1)-x,h=clamp(Math.max(...ys)/size.h,0,1)-y;
   return w>0&&h>0?{x,y,w,h}:null;
 }
 // PDF.js supplies positioned text runs, not glyph outlines. Use the
 // transformed em and an approximate baseline box solely as review leads.
 function item(size,v,t,style){
   if(!Array.isArray(t.transform)||t.transform.length!==6||!t.transform.every(Number.isFinite))return null;
   const [a,b,c,d,e,f]=v,[m,n,o,p,q,r]=t.transform;
   const x=a*q+c*r+e,y=b*q+d*r+f;
   const vx=a*m+c*n,vy=b*m+d*n,ux=a*o+c*p,uy=b*o+d*p;
   const base=Math.hypot(vx,vy),em=Math.hypot(ux,uy);
   const width=t.width*Math.hypot(a,b);
   if(!Number.isFinite(base+em+width)||base<1e-5||em<1e-5||width<=0)return null;
   const asc=Number.isFinite(style?.ascent)?clamp(style.ascent,.4,1.35):.83;
   const desc=Number.isFinite(style?.descent)?clamp(style.descent,-.5,0):-.2;
   const xx=[],yy=[];
   for(const along of [0,width/base])for(const up of [asc,desc]){
     xx.push(x+vx*along+ux*up);yy.push(y+vy*along+uy*up);
   }
   const rect=clip(size,xx,yy);
   if(!rect)return null;
   return {...rect,em,text:t.str.replace(/[\p{Cc}\u202a-\u202e\u2066-\u2069]/gu,' ').trim().slice(0,120)};
 }
 function page(view,body){
   const size=dimensions(view);
   guard(Array.isArray(view.transform)&&view.transform.length===6&&view.transform.every(Number.isFinite),'dimensions');
   const runs=[];
   let skipped=0;
   for(const t of body.items){
     if(typeof t.str!=='string'||!t.str.trim())continue;
     const style=body.styles?.[t.fontName];
     if(style?.vertical||t.dir==='ttb'||runs.length>=2500){skipped++;continue;}
     const r=item(size,view.transform,t,style);
     if(r?.text)runs.push(r);else skipped++;
   }
   return {...size,runs,skipped};
 }
 return {page,item,dimensions,clip};
})();
if(typeof module==='object')module.exports=RowText;
