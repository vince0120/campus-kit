'use strict';
// Self-contained SVG. Every layout coordinate and style comes from the
// numeric model. User-entered strings are text nodes, never markup or CSS.
const LineDraw=(()=>{
 const D=typeof module==='undefined'?LineData:require('./data.js');
 const S=typeof module==='undefined'?LineShape:require('./shape.js');
 const L=typeof module==='undefined'?LineLayout:require('./layout.js');
 const h=x=>String(x).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
 const n=x=>Math.round(x*1000)/1000;
 const ink='#1b1b1b',gray='#505050';
 const dash=pen=>pen.dash?' stroke-dasharray="'+pen.dash+'"':'';
 const path=(d,attrs)=>'<path d="'+d+'" '+attrs+'/>';
 const line=(x,y,x2,y2,color,w,other='')=>path('M'+n(x)+' '+n(y)+'L'+n(x2)+' '+n(y2),
   'stroke="'+color+'" fill="none" stroke-width="'+n(w)+'" '+other);
 function dot(pen,x,y,r){
   // Outlined symbols retain the white paper center in a monochrome print.
   const shapes={
     up:'M0 -6L5.7 4H-5.7Z',down:'M0 6L5.7 -4H-5.7Z',diamond:'M0 -6L6 0L0 6L-6 0Z',
     left:'M-6 0L4 -5.6V5.6Z',right:'M6 0L-4 -5.6V5.6Z',square:'M-4.5 -4.5H4.5V4.5H-4.5Z',
     hex:'M-5.5 0L-2.8 -4.8H2.8L5.5 0L2.8 4.8H-2.8Z',hourglass:'M-5 -5H5L-5 5H5Z',
     plus:'M0 -5V5M-5 0H5',cross:'M-4 -4L4 4M-4 4L4 -4',
     star:'M0 -6.5L2 -2.1L6.2 -2L3 1.3L3.8 5.5L0 3.3L-3.8 5.5L-3 1.3L-6.2 -2L-2 -2.1Z'
   };
   const glyph=pen.shape==='circle'?'<circle r="4.7"/>':path(shapes[pen.shape],'');
   return '<g transform="translate('+n(x)+' '+n(y)+') scale('+n(r/5)+')" fill="#fff" stroke="'+pen.stroke+
     '" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round">'+glyph+'</g>';
 }
 function swatch(pen,x,y,w,font){
   return line(x,y,x+w,y,pen.stroke,font*.15,dash(pen))+dot(pen,x+w/2,y,font*.30);
 }
 function key(i,mono){
   return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 44 20" width="44" height="20" aria-hidden="true">'+
     swatch(L.pen(i,mono),1,10,42,17)+'</svg>';
 }
 function text(x,y,s,size,bold=false,anchor='start',color=ink){
   return '<text x="'+n(x)+'" y="'+n(y+size*.34)+'" fill="'+color+'" font-size="'+size+
     '" text-anchor="'+anchor+'"'+(bold?' font-weight="bold"':'')+'>'+h(s)+'</text>';
 }
 const stack=(items,x,y,size,dist,bold=false,anchor='start',color=ink)=>
   items.map((s,i)=>text(x,y+i*dist,s,size,bold,anchor,color)).join('');
 function alt(d,m,en){
   const {cfg}=m;
   const t=(cn,eg)=>en?eg:cn;
   const x=cfg.x||d.xName,y=cfg.y||d.yName;
   const range=D.label(d,d.xs[0])+' – '+D.label(d,d.xs.at(-1));
   const head=t('折线图，','Line chart. ')+x+' '+range+t('，',', ')+(y?y+' · ':'')+d.series.length+t(' 条曲线。',' series.');
   const missing=d.holes?t('空值保留断点。',' Gaps mark explicit missing observations.'):'';
   const info=d.series.map(g=>g.name+' '+D.value(d,g.first.y)+t(' 至 ',' to ')+D.value(d,g.last.y)+' ('+
     D.label(d,g.first.x)+' → '+D.label(d,g.last.x)+')').join(en?', ':'，');
   return [cfg.title,head+missing,t('首末实测值为 ','First and last observations are ')+info+t('。','.')].filter(Boolean).join(' ');
 }
 function axes(m,p){
   const {left,right,f,gap,tick,xLabel,space}=m;
   const {top,bottom,labels,grid}=p;
   let out='';
   for(const v of grid){
     out+=line(left,v.y,right,v.y,'#dedede',1);
     out+=text(left-gap,v.y,v.value,tick,false,'end',gray);
   }
   out+=line(left,top,left,bottom,gray,1.3)+line(left,bottom,right,bottom,gray,1.3);
   for(const v of labels){
     out+=line(v.x,bottom,v.x,bottom+5,gray,1.3);
     out+=text(v.at,bottom+tick*1.15,v.text,tick,false,'middle',gray);
   }
   return m.shared?out:out+stack(xLabel,(left+right)/2,bottom+tick*1.95+space*.5,f,space,false,'middle',gray);
 }
 function trace(p,m){
   const {pen,paths}=p;
   const w=m.f*.146;
   let out='';
   for(const {points,marks} of paths){
     if(points.length>1)out+=path('M'+points.map(q=>n(q.x)+' '+n(q.y)).join('L'),
       'fill="none" stroke="'+pen.stroke+'" stroke-width="'+n(w)+'" stroke-linejoin="round" stroke-linecap="round"'+dash(pen));
     for(const m of marks)out+=dot(pen,m.x,m.y,w*1.83);
   }
   return out;
 }
 function leader(m,row){
   const {f,right,space,gap,lane,swatch:w}=m;
   const {pen}=m.frame[row.id];
   const x=right+lane,y=row.center;
   const lead=row.edge?line(right+f*.42,row.y,x-5,y,pen.stroke,Math.max(1.3,f*.083),'data-leader="'+row.id+'"'):'';
   return lead+swatch(pen,x,y,w,f)+
     stack(row.lines,x+w+gap,row.top+space*.5,f,space,true)+
     stack(row.pos,x+w+gap,row.top+space*(row.lines.length+.5),f,space,false,'start',gray);
 }
 function svg(d,m,en=false){
   const {cfg,w,height,f,head,headLine,space,tick,gap,margin,frame}=m;
   const name=cfg.title||cfg.y||(en?'Line chart':'折线图');
   const a=['<svg xmlns="http://www.w3.org/2000/svg" role="img" aria-labelledby="lineTitle lineDescription" width="'+w+
     '" height="'+height+'" viewBox="0 0 '+w+' '+height+'" font-family="'+h(S.family)+'">',
     '<title id="lineTitle">'+h(name)+'</title><desc id="lineDescription">'+h(alt(d,m,en))+'</desc>',
     '<rect width="'+w+'" height="'+height+'" fill="#fff"/>',
     stack(m.title,margin,margin+headLine*.46,head,headLine,true),
     stack(m.yLabel,margin,m.start-gap-m.yLabel.length*space+space*.5,f,space,true,'start',gray)];
   for(const p of frame){
     const g=d.series[p.id];
     if(cfg.facets||p.id===0)a.push('<g transform="translate('+p.dx+' 0)">'+axes(m,p)+'</g>');
     a.push('<g data-trace="'+p.id+'" transform="translate('+p.dx+' 0)"><title>'+h(g.name)+'</title>');
     if(cfg.facets){
       const top=p.top-m.tagHeight;
       a.push(swatch(p.pen,margin,top+space*.5,m.swatch,f));
       a.push(stack(p.head,margin+m.swatch+gap,top+space*.5,f,space,true));
     }
     a.push(trace(p,m),'</g>');
   }
   for(const row of m.placed){
     a.push('<g data-label="'+row.id+'">',leader(m,row),'</g>');
   }
   const dy=Math.ceil(tick*1.38);
   if(m.shared)a.push(stack(m.xLabel,w/2,height-m.foot-m.shared+space*.5,f,space,false,'middle',gray));
   a.push(stack(m.credit,margin,height-margin-dy*(m.credit.length-.5),tick,dy,false,'start',gray),'</svg>');
   return a.join('');
 }
 return {svg,alt,key,dot,h};
})();
if(typeof module==='object')module.exports=LineDraw;
