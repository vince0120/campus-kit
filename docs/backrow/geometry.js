'use strict';
// Sizes are ratios of the full active projected rectangle. Keep page,
// selection and physical units separate, including projector letterboxing.
const RowGeometry=(()=>{
 const formats=Object.freeze({'1080':[1920,1080],'800':[1280,800],'768':[1024,768],'720':[1280,720]});
 const base={screen:3,seat:12,desk:50,rule:30*96/25.4,format:'1080',limit:3,calibrated:false};
 const ranges={screen:[.3,30],seat:[.5,100],desk:[15,160],rule:[30,560],limit:[.2,15]};
 const full=()=>({x:0,y:0,w:1,h:1});
 const guard=(ok,k='format')=>{if(!ok)throw Error(k);};
 const clamp=(a,l,r)=>Math.max(l,Math.min(r,a));
 function settings(input){
   const p={};
   for(const [k,[min,max]] of Object.entries(ranges)){
     const v=input[k];
     guard(Number.isFinite(v)&&v>=min&&v<=max,k);
     p[k]=v;
   }
   guard(Object.hasOwn(formats,input.format),'format');
   p.format=String(input.format);p.calibrated=input.calibrated===true;
   return p;
 }
 function box(x,y,w,h){
   guard([x,y,w,h].every(Number.isFinite),'box');
   const width=clamp(w,.0125,1),height=clamp(h,.0125,1);
   return {x:clamp(x,0,1-width),y:clamp(y,0,1-height),w:width,h:height};
 }
 function fit(w,h,outerW,outerH){
   guard([w,h,outerW,outerH].every(v=>Number.isFinite(v)&&v>0),'geometry');
   const scale=Math.min(outerW/w,outerH/h);
   return {scale,x:(outerW-w*scale)/2,y:(outerH-h*scale)/2,w:w*scale,h:h*scale};
 }
 function screen(input,maxW=Infinity,maxH=Infinity){
   const p=settings(input),[w,h]=formats[p.format];
   const requested=p.screen/p.seat*p.desk*10*p.rule/30;
   const fraction=Math.min(1,maxW/requested,maxH/requested*w/h);
   guard(fraction>0,'geometry');
   const width=requested*fraction,height=width*h/w;
   return {...p,w,h,aspect:w/h,requested,width,height,fraction,at:p.desk*fraction,
     exact:p.calibrated&&fraction>=1-1e-8,angle:2*Math.atan(p.screen/2/p.seat)*180/Math.PI};
 }
 function project(size,s,area=full()){
   const original=fit(size.w,size.h,s.w,s.h);
   const target=fit(size.w*area.w,size.h*area.h,s.w,s.h);
   return {...target,gain:target.scale/original.scale,physicalW:s.screen*target.w/s.w,
     physicalH:s.screen*target.h/s.w};
 }
 // Keep an approximate text rectangle and some context, then grow the
 // shorter dimension to make better use of the selected display.
 function focus(size,s,r){
   const aspect=s.aspect*size.h/size.w;
   const cx=r.x+r.w/2,cy=r.y+r.h/2;
   const w=Math.min(1,Math.max(r.w*1.32,.075,2*r.em/size.w+r.w));
   const h=Math.min(1,Math.max(r.h*2.65,.10,4*r.em/size.h));
   // Aim a little above the user's review mark. Cap at 5x so one tiny
   // superscript cannot silently turn a chart into a single-symbol slide.
   const original=project(size,s).scale;
   const gain=clamp(s.h*s.limit*.015/(r.em*original),2,5);
   const width=Math.min(1,Math.max(w,h*aspect,s.w/(size.w*original*gain)));
   const height=Math.min(1,Math.max(h,w/aspect,s.h/(size.h*original*gain)));
   return box(cx-width/2,cy-height/2,width,height);
 }
 function measure(page,s){
   const projection=project(page,s),threshold=s.h*s.limit/100;
   const list=page.runs.map((r,i)=>{
     const px=r.em*projection.scale;
     return {i,px,pc:px/s.h*100,mm:px/s.w*s.screen*1000,small:px+1e-7<threshold};
   }).sort((a,b)=>a.px-b.px||a.i-b.i);
   const count=list.filter(v=>v.small).length;
   return {list,count,least:list[0]??null,total:list.length};
 }
 function corners(x,y,x1,y1){return box(Math.min(x,x1),Math.min(y,y1),Math.abs(x-x1),Math.abs(y-y1));}
 function resize(r,f){
   const w=clamp(r.w*f,.0125,1),h=clamp(r.h*f,.0125,1);
   return box(r.x+(r.w-w)/2,r.y+(r.h-h)/2,w,h);
 }
 function csv(book,s,saved,marks){
   const data=[['page','text_runs','unmeasured_runs','below_line','smallest_percent','smallest_px',
     'em_mm_on_screen','screen_width_m','seat_distance_m','resolution','line_percent','saved_areas','review']];
   const count=new Map();
   for(const v of saved)count.set(v.index,(count.get(v.index)||0)+1);
   for(const [i,page] of book.pages.entries()){
     const {total,least,count:small}=measure(page,s);
     const status=marks.get(i);
     data.push([i+1,total,page.skipped,least?small:'',least?.pc.toFixed(4)||'',
       least?.px.toFixed(3)||'',least?.mm.toFixed(3)||'',s.screen,s.seat,
       s.w+'x'+s.h,s.limit,count.get(i)||0,['read','revise'].includes(status)?status:
       !least?'manual':page.skipped?'partial':'pending']);
   }
   return data.map(row=>row.join(',')).join('\r\n')+'\r\n';
 }
 return {csv,formats,base,ranges,settings,screen,full,box,clamp,corners,fit,project,focus,measure,resize,guard};
})();
if(typeof module==='object')module.exports=RowGeometry;
