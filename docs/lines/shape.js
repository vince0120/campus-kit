'use strict';
const LineShape=(()=>{
 const D=typeof module==='undefined'?LineData:require('./data.js');
 const L=typeof module==='undefined'?LineLayout:require('./layout.js');
 const check=(v,k='fit')=>{if(!v)throw Error(k);};
 const sizes={
   paper:{w:900,base:512,font:17,mm:170},
   narrow:{w:540,base:404,font:18,mm:85},
   slide:{w:1120,base:630,font:21,mm:224}
 };
 const defaults={size:'paper',ink:false,facets:false,zero:false,values:true,title:'',x:'',y:'',credit:''};
 const family='Arial, "Microsoft YaHei", "PingFang SC", sans-serif';
 function settings(user={}){
   const v={...defaults,...user};
   check(Object.hasOwn(sizes,v.size),'fit');
   for(const key of ['title','x','y','credit']){
     check(typeof v[key]==='string'&&v[key].length<=(key==='credit'?148:80)&&!/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069\ud800-\udfff]/u.test(v[key]),'title');
     v[key]=v[key].trim();
   }
   for(const key of ['ink','facets','zero','values'])check(typeof v[key]==='boolean');
   return v;
 }
 // Offline DOM rendering measures the actual local font. Node tests can
 // supply a fixed-width metric. No system font files are sent anywhere.
 function browserMeasure(){
   const ctx=document.createElement('canvas').getContext('2d');
   const cache=new Map();
   return (s,font,bold=false)=>{
     const key=font+' '+(bold?'b':'r')+' '+s;
     if(!cache.has(key)){
       ctx.font=(bold?'bold ':'')+font+'px '+family;
       cache.set(key,ctx.measureText(s).width);
     }
     return cache.get(key);
   };
 }
 const basicMeasure=(s,f)=>Array.from(s).reduce((n,c)=>n+(c.charCodeAt(0)<128?.6:1),0)*f;
 const n14=v=>Number(v.toPrecision(14));
 function ticks(d,zero){
   let lo=zero?Math.min(d.low,0):d.low,hi=zero?Math.max(d.high,0):d.high;
   if(lo===hi){
     const pad=Math.max(Math.abs(lo)*.1,lo===0?1:1e-14);
     lo-=pad;hi+=pad;
   }
   const approx=(hi-lo)/5,base=10**Math.floor(Math.log10(approx));
   const step=base*[1,2,2.5,5,10].find(v=>v+1e-9>=approx/base);
   const a=Math.floor(lo/step+1e-9),b=Math.ceil(hi/step-1e-9);
   check(Number.isFinite(a)&&b-a<=8&&b>a,'precision');
   const grid=Array.from({length:b-a+1},(_,j)=>n14((a+j)*step));
   check(new Set(grid).size===grid.length,'precision');
   return {lo:Math.min(grid[0],lo),hi:Math.max(hi,grid.at(-1)),grid};
 }
 function xLabels(d,x,font,measure,span,panelW,margin){
   const xs=d.xs;
   const w=v=>measure(v.text,font);
   const item=i=>{
     const v={i,x:x(xs[i]),text:D.label(d,xs[i])};
     const inset=w(v)*.5+margin*.4;
     v.at=Math.min(panelW-inset,Math.max(inset,v.x));
     return v;
   };
   const clear=(a,b)=>Math.abs(a.at-b.at)>(w(a)+w(b))/2+font*.82;
   const start=item(0),end=item(xs.length-1);
   check(clear(start,end),'tooWide');
   const all=[start,end];
   // Keep both ends. Additional tick marks always refer to actual x values.
   const pieces=Math.max(1,Math.min(7,xs.length-1,Math.floor(span/(font*3.3))));
   const step=(xs.at(-1)-xs[0])/pieces;
   const base=10**Math.floor(Math.log10(step));
   const nice=base*[1,1.5,2,2.5,3,4,5,6,8,10].find(v=>v>=step/base-1e-9);
   for(let j=1;j<=pieces;j++){
     const at=xs[0]+nice*j;
     const mid=item(D.nearest(xs,at));
     if(all.every(k=>clear(k,mid)))all.push(mid);
   }
   return all.sort((u,v)=>u.x-v.x);
 }
 function segments(series,x,y,symbols){
   // Limit redundant symbols on long traces. Always mark a run's endpoints
   // so a single observation between two missing cells is still visible.
   return series.segments.map(segment=>{
     const points=segment.map(p=>({x:x(p.x),y:y(p.y)}));
     const stride=Math.max(1,Math.ceil((points.length-1)/symbols));
     const marks=points.filter((_,i)=>i%stride===0||i===points.length-1);
     return {points,marks};
   });
 }
 function model(d,raw={},measure=basicMeasure){
   const cfg=settings(raw),size=sizes[cfg.size],{w,font:f}=size;
   const margin=Math.ceil(f*1.35),gap=Math.ceil(f*.47),lane=Math.round(f*2.8);
   const narrow=cfg.size==='narrow';
   const swatch=narrow?32:Math.ceil(f*2.25);
   const tick=Math.round(f*.88),head=Math.round(f*1.38),headLine=Math.ceil(head*1.3);
   const scale=ticks(d,cfg.zero);
   const width=(s,font=f,bold=false)=>Math.ceil(measure(s,font,bold)+2);
   const block=(s,budget,font=f,bold=false)=>L.fold(s,budget,v=>width(v,font,bold));
   const title=block(cfg.title,w-2*margin,head,true);
   const credit=block(cfg.credit,w-2*margin,tick);
   const left=Math.max(f*2.5,...scale.grid.map(v=>width(D.value(d,v),tick)))+margin;
   const track=narrow?Math.round(w*.287):Math.round(w*.222);
   const tag=track-swatch-gap;
   const space=Math.max(Math.ceil(f*1.33),f+6);
   const rows=d.series.map(g=>{
     const value=cfg.values?' · '+D.value(d,g.last.y):'';
     const lines=value&&width(g.name+value,f,true)>tag?
       [...block(g.name,tag,f,true),...block(D.value(d,g.last.y),tag,f,true)]:block(g.name+value,tag,f,true);
     const pos=g.edge?[]:block('@ '+D.label(d,g.last.x),tag,f);
     return {id:g.id,edge:g.edge,lines,pos,h:(lines.length+pos.length)*space};
   });
   const zone=Math.min(track,Math.max(swatch+gap+f*3,
     ...rows.flatMap(row=>[...row.lines,...row.pos].map(l=>width(l,f,true)+swatch+gap+3))));
   const slides=cfg.facets&&cfg.size==='slide';
   const perRow=n=>Math.floor((w-(n-1)*gap)/n);
   const room=n=>perRow(n)-margin-Math.ceil(f*1.6)-left;
   const minWidth=Math.max(f*7,...[d.xs[0],d.xs.at(-1)].map(v=>width(D.label(d,v),tick)+tick));
   const preferred=slides&&d.series.length>=5?3:2;
   let colCount=cfg.facets&&!narrow&&d.series.length>1?preferred:1;
   while(colCount>1&&room(colCount)<minWidth)colCount--;
   const panelW=perRow(colCount);
   const right=panelW-margin-(cfg.facets?Math.ceil(f*1.6):zone+lane);
   const range=right-left;
   check(range>=f*7,'tooWide');
   const xLabel=block(cfg.x,slides?w-2*margin:range+f*2,f),yLabel=block(cfg.y,w-2*margin,f);
   const start=margin+title.length*headLine+(title.length?gap:0)+yLabel.length*space+(yLabel.length?gap:0);
   const foot=margin+credit.length*Math.ceil(tick*1.38)+(credit.length?gap:0);
   const below=Math.ceil(tick*1.95)+(slides?0:xLabel.length*space);
   const shared=slides?xLabel.length*space:0;
   const base=Math.max(size.base-start-foot-below,f*11);
   const x0=d.xs[0],x1=d.xs.at(-1);
   const x=v=>left+(v-x0)/(x1-x0)*range;
   const labels=xLabels(d,x,tick,measure,range,panelW,margin);
   let inner,tagHeight=0;
   if(cfg.facets){
     inner=(colCount===2?11:13)*f;
     for(const r of rows){
       const g=d.series[r.id];
       const extra=(cfg.values?' · '+D.value(d,g.last.y):'')+(g.edge?'':' @ '+D.label(d,g.last.x));
       r.full=block(g.name+extra,panelW-2*margin-swatch-gap,f,true);
       tagHeight=Math.max(tagHeight,r.full.length*space+gap);
     }
   }else inner=Math.ceil(Math.max(base,L.need(rows,gap)));
   const nRows=cfg.facets?Math.ceil(rows.length/colCount):1;
   const cellGap=Math.ceil(f*1.2);
   const fixed=start+foot+shared+nRows*(tagHeight+below)+cellGap*(nRows-1);
   // Keep a 16:9 slide when possible. If text needs more room, grow the
   // canvas instead of shrinking the font or hiding part of a series.
   if(slides)inner=Math.max(f*5.5,(size.base-fixed)/nRows);
   const cell=tagHeight+inner+below;
   const height=fixed+inner*nRows;
   check(height<10000&&w*height<=9000000,'height');
   const gridStep=inner/(scale.grid.length-1);
   const skip=Math.max(1,Math.ceil(tick*1.35/gridStep));
   const ticksShown=scale.grid.filter((v,i,a)=>i===0||i===a.length-1||(i%skip===0&&a.length-1-i>=skip));
   const frame=d.series.map((g,i)=>{
     const j=cfg.facets?i:0;
     const dx=(j%colCount)*(panelW+gap),top=start+Math.floor(j/colCount)*(cell+cellGap)+tagHeight;
     const y=v=>top+(scale.hi-v)/(scale.hi-scale.lo)*inner;
     const grid=ticksShown.map(v=>({value:D.value(d,v),y:y(v)}));
     const paths=segments(g,x,y,cfg.facets?6:10);
     return {id:g.id,dx,top,bottom:top+inner,grid,paths,pen:L.pen(g.id,cfg.ink),
       end:{x:x(g.last.x),y:y(g.last.y)},labels,head:rows[i].full};
   });
   const items=rows.map((p,i)=>({...p,y:frame[i].end.y}));
   const placed=cfg.facets?[]:L.place(items,start,start+inner,gap);
   return {cfg,w,height,mm:size.mm,f,tick,head,headLine,space,swatch,gap,margin,tagHeight,title,credit,
     start,foot,shared,inner,panelW,left,right,lane,xLabel,yLabel,x0,x1,scale,frame,placed,report:L.inspect(placed)};
 }
 return {model,browserMeasure,basicMeasure,ticks,sizes,defaults,settings,family};
})();
if(typeof module==='object')module.exports=LineShape;
