'use strict';
// Dimensions are millimetres. Source and assembled coordinates are measured
// from the top left. Only the PDF encoder converts to points and flips Y.
const PosterLayout=(()=>{
 const MM=72/25.4,EPS=.0001,LIMIT=100;
 const sheets={A0:[841,1189],A1:[594,841],A2:[420,594],A3:[297,420],A4:[210,297],
   A5:[148,210],Letter:[215.9,279.4],Legal:[215.9,355.6],Tabloid:[279.4,431.8]};
 const defaults={paper:'A4',custom:[210,297],turn:'auto',margins:[5,5,5,5],marks:true,
   overlap:8,calibration:[100,100],mode:'actual',value:100,budget:4};
 function check(ok,key){if(!ok)throw Error(key);}
 const num=(v,lo,hi)=>Number.isFinite(v)&&v>=lo&&v<=hi;
 const tuple=(v,n,lo,hi)=>Array.isArray(v)&&v.length===n&&v.every(x=>num(x,lo,hi));
 const box=(w,h)=>{check(num(w,.1,30000)&&num(h,.1,30000),'size');return {w,h};};
 function rowLabel(r){
   let s='';
   for(let v=r+1;v;v=Math.floor((v-1)/26))s=String.fromCharCode(65+(v-1)%26)+s;
   return s;
 }
 function nominal({w,h}){
   const sorted=[w,h].sort((a,b)=>a-b);
   return Object.keys(sheets).find(k=>sorted.every((x,i)=>Math.abs(x-sheets[k][i])<=.35))||'';
 }
 function setup(raw){
   const cfg={...defaults,...raw};
   check(Object.hasOwn(sheets,cfg.paper)||cfg.paper==='custom','paper');
   if(cfg.paper==='custom')check(tuple(cfg.custom,2,120,650),'paper');
   check(['portrait','landscape','auto'].includes(cfg.turn),'turn');
   check(tuple(cfg.margins,4,0,100),'margin');
   check(typeof cfg.marks==='boolean','marks');
   check(num(cfg.overlap,0,50),'overlap');
   check(tuple(cfg.calibration,2,85,115),'calibrate');
   check(['actual','scale','width','height','budget'].includes(cfg.mode),'mode');
   if(cfg.mode==='scale')check(num(cfg.value,.1,10000),'scale');
   if(['width','height'].includes(cfg.mode))check(num(cfg.value,10,10000),'target');
   check(Number.isInteger(cfg.budget)&&num(cfg.budget,1,LIMIT),'budget');
   return cfg;
 }
 // Margins and the trim band are in the exported sheet's coordinate space.
 // Overlap and final poster dimensions are in estimated physical millimetres.
 function paper(cfg,turn){
   const shape=cfg.paper==='custom'?cfg.custom:sheets[cfg.paper];
   const [short,long]=[...shape].sort((a,b)=>a-b);
   const [w,h]=turn==='landscape'?[long,short]:[short,long];
   const [top,right,bottom,left]=cfg.margins;
   const g=cfg.marks?6:0;
   const [x,y]=cfg.calibration.map(v=>v/100);
   const printable={x:left+g,y:top+g,w:w-left-right-2*g,h:h-top-bottom-2*g};
   const cap={w:printable.w*x,h:printable.h*y};
   if(Math.min(cap.w,cap.h)<=Math.max(25,cfg.overlap+5))return null;
   return {w,h,turn,printable,gain:{x,y},cap,band:g};
 }
 function columns(width,cap,o){
   if(width<=cap+EPS)return 1;
   return 1+Math.ceil((width-cap-EPS)/(cap-o));
 }
 function factor(src,cfg){
   if(cfg.mode==='scale')return cfg.value/100;
   if(cfg.mode==='width')return cfg.value/src.w;
   if(cfg.mode==='height')return cfg.value/src.h;
   return 1;
 }
 function forScale(src,paper,o,scale){
   const w=src.w*scale,h=src.h*scale;
   const cols=columns(w,paper.cap.w,o);
   const rows=columns(h,paper.cap.h,o);
   return {scale,w,h,cols,rows,paper,total:cols*rows};
 }
 const capacity=(n,span,o)=>span+(n-1)*(span-o);
 function most(src,stock,o,budget){
   let best=null;
   // Try every column count. The greatest possible number of rows is
   // monotone in the usable height. Recount after fitting to avoid padding.
   for(const paper of stock)for(let x=1;x<=budget;x++){
     const y=Math.floor(budget/x);
     const scale=Math.min(capacity(x,paper.cap.w,o)/src.w,capacity(y,paper.cap.h,o)/src.h,
       10000/Math.max(src.w,src.h));
     const q=forScale(src,paper,o,scale);
     check(q.total<=budget,'grid');
     if(!best||scale>best.scale+1e-11||
       (Math.abs(scale-best.scale)<=1e-11&&q.total<best.total))best=q;
   }
   return best;
 }
 function plan(source,raw={}){
   const src=box(source.w,source.h),cfg=setup(raw),o=cfg.overlap;
   const stock=(cfg.turn==='auto'?['portrait','landscape']:[cfg.turn]).map(t=>paper(cfg,t)).filter(Boolean);
   check(stock.length,'area');
   const fit=most(src,stock,o,cfg.budget);
   const at=scale=>stock.map(p=>forScale(src,p,o,scale)).sort((a,b)=>a.total-b.total||a.cols+a.rows-b.cols-b.rows)[0];
   const actual=at(1),wanted=cfg.mode==='budget'?fit:at(factor(src,cfg));
   const {w,h,rows,cols,paper:sheet}=wanted;
   const tiles=[];
   const over=wanted.total>LIMIT||Math.max(w,h)>10000+EPS||Math.min(w,h)<1;
   if(!over){
     // Spread the available slack evenly. Every sheet gets the same crop
     // width and height instead of a nearly empty last strip.
     const tw=(w+(cols-1)*o)/cols,th=(h+(rows-1)*o)/rows;
     const dx=cols>1?tw-o:0,dy=rows>1?th-o:0;
     const {gain,printable}=sheet;
     const dw=tw/gain.x,dh=th/gain.y;
     const pos={x:printable.x+(printable.w-dw)/2,y:printable.y+(printable.h-dh)/2,w:dw,h:dh};
     check(pos.x>=printable.x-EPS&&pos.y>=printable.y-EPS,'grid');
     for(let r=0;r<rows;r++)for(let c=0;c<cols;c++){
       const x=c*dx,y=r*dy;
       const window={x,y,w:tw,h:th};
       const normalized={x:x/w,y:y/h,w:tw/w,h:th/h};
       const tag=rowLabel(r)+(c+1);
       tiles.push({r,c,tag,index:tiles.length,window,normalized,pos:{...pos}});
     }
   }
   const cheaper=wanted.total>1?most(src,stock,o,Math.min(LIMIT,wanted.total-1)):null;
   return {...wanted,src,cfg,actual,fit,cheaper,tiles,over,stock};
 }
 return {MM,EPS,LIMIT,sheets,defaults,setup,plan,columns,capacity,rowLabel,nominal};
})();
if(typeof module!=='undefined')module.exports=PosterLayout;
