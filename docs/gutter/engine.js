'use strict';
// Measurements use millimetres from the top left of the visible PDF page.
// A "face" is one printed side. A spread shows the back of one leaf and
// the front of the next. A proof sheet contains both sides of ONE leaf.
const Binding=(()=>{
 const mm=72/25.4;
 const paper={A4:[210,297],A5:[148,210],B5:[176,250],Letter:[215.9,279.4],Legal:[215.9,355.6]};
 const limits={pages:360,bytes:80*1048576,output:160*1048576,mm:1600,min:6,thumb:340};
 const defaults={paper:'A4',inner:25,outer:12,top:12,bottom:12,flip:'left',mode:'plain',land:'left',starts:[]};
 const sides=['left','right','top','bottom'];
 const near=(a,b)=>Math.abs(a-b)<=1e-6;
 const clamp=(x,a,b)=>Math.max(a,Math.min(x,b));
 function need(ok,key='invalid'){
   if(!ok)throw Object.assign(Error(key),{reason:key});
 }
 function anchors(value,n){
   need(Number.isInteger(n)&&n>0&&n<=limits.pages,'pages');
   if(Array.isArray(value)){
     need(value.length<=n&&value.every(p=>Number.isInteger(p)&&p>=1&&p<=n),'starts');
     return [...new Set(value)].sort((a,b)=>a-b);
   }
   need(typeof value==='string'&&value.length<=3000,'starts');
   const str=value.trim();
   if(!str)return [];
   const entries=str.replace(/[０-９]/g,s=>String(s.charCodeAt(0)-0xff10)).replace(/[，、]/g,',').split(',');
   const a=[];
   for(const entry of entries){
     const parts=entry.trim().split(/\s+/);
     for(const part of parts){
       need(/^[1-9]\d{0,2}$/.test(part)&&+part<=n,'starts');
       a.push(+part);
     }
   }
   return anchors([...new Set(a)],n);
 }
 function config(input,n){
   const c={...defaults,...input};
   need(Object.hasOwn(paper,c.paper)&&typeof c.paper==='string','paper');
   need(['left','right','single'].includes(c.flip)&&['left','right','none'].includes(c.land),'flip');
   need(['plain','smart','frame'].includes(c.mode),'mode');
   for(const k of ['inner','outer','top','bottom']){
     need(Number.isFinite(c[k])&&c[k]>=0&&c[k]<=80&&near(c[k]*10,Math.round(c[k]*10)),'margin');
   }
   const [w,h]=paper[c.paper];
   need(w-c.inner-c.outer>=25&&h-c.top-c.bottom>=25,'space');
   c.starts=anchors(c.starts,n);
   return {...c,w,h};
 }
 function checkSource(p){
   need(p&&[p.w,p.h].every(a=>Number.isFinite(a)&&a>=limits.min&&a<=limits.mm),'size');
   if(p.ink===null)return;
   const r=p.ink;
   need(r&&[r.l,r.t,r.r,r.b].every(Number.isFinite)&&r.l>=0&&r.t>=0&&r.l<r.r&&r.t<r.b&&
     r.r<=p.w+1e-6&&r.b<=p.h+1e-6,'bounds');
 }
 // Include isolated dots and pale strokes. No optical margin recognition:
 // a header, page number, watermark or scanner shadow also counts as ink.
 function measure(image,w,h){
   const {width:cols,height:rows,data:a}=image;
   need(Number.isInteger(cols)&&Number.isInteger(rows)&&cols>0&&rows>0&&cols*rows<=8000000&&a?.length===4*cols*rows,'pixels');
   let l=cols,r=-1,t=rows,b=-1,count=0,at=0;
   for(let y=0;y<rows;y++){
     let first=cols,last=-1;
     for(let x=0;x<cols;x++,at+=4){
       if(a[at]>247&&a[at+1]>247&&a[at+2]>247)continue;
       if((255-Math.min(a[at],a[at+1],a[at+2]))*a[at+3]<8*255)continue;
       if(first>x)first=x;
       last=x;count++;
     }
     if(last===-1)continue;
     if(t===rows)t=y;
     b=y+1;
     l=Math.min(l,first);r=Math.max(r,last+1);
   }
   const ink=count?{l:w*l/cols,t:h*t/rows,r:w*r/cols,b:h*b/rows}:null;
   return {ink,count,step:Math.max(w/cols,h/rows)};
 }
 function rotated(p,land){
   const turn=p.w>p.h+0.2?(land==='left'?-90:land==='right'?90:0):0;
   if(!turn)return {w:p.w,h:p.h,ink:p.ink,turn};
   const {ink:i,w,h}=p;
   const ink=!i?null:turn<0?{l:i.t,t:w-i.r,r:i.b,b:w-i.l}:{l:h-i.b,t:i.l,r:h-i.t,b:i.r};
   return {w:h,h:w,ink,turn};
 }
 function edges(c,front){
   const spine=(front!==(c.flip==='right'))?'left':'right';
   return {spine,left:spine==='left'?c.inner:c.outer,right:spine==='right'?c.inner:c.outer,top:c.top,bottom:c.bottom};
 }
 function project(ink,x,y,s){
   return ink?{l:x+ink.l*s,r:x+ink.r*s,t:y+ink.t*s,b:y+ink.b*s}:null;
 }
 function check(ink,c,e){
   if(!ink)return {ink:null,margin:null,fail:[],loss:0};
   const margin={left:ink.l,right:c.w-ink.r,top:ink.t,bottom:c.h-ink.b};
   let loss=0;
   const fail=sides.filter(s=>{
     if(margin[s]>=e[s]-1e-6)return false;
     loss+=e[s]-margin[s];return true;
   });
   return {ink,margin,fail,loss};
 }
 function layout(p,c,front){
   const {w,h,ink,turn}=rotated(p,c.land),e=edges(c,front);
   const factor=Math.min(c.w/w,c.h/h,1);
   const center=s=>[(c.w-w*s)/2,(c.h-h*s)/2];
   const [cx,cy]=center(factor);
   const raw={x:cx,y:cy,s:factor,...check(project(ink,cx,cy,factor),c,e)};
   let s=factor,x=cx,y=cy;
   // An untouched page keeps its current placement. A frame fit reserves
   // the four margins for the entire visible rectangle, even with no ink.
   if(c.mode==='frame'||c.mode==='smart'&&(raw.fail.length||!ink)){
     const content=c.mode==='smart'&&ink;
     const box=content||{l:0,t:0,r:w,b:h};
     const extra=content?Math.max(.8,(p.step||0)*1.5*factor):0;
     const left=e.left+extra,top=e.top+extra,right=c.w-e.right-extra,bottom=c.h-e.bottom-extra;
     s=Math.min(factor,(right-left)/(box.r-box.l),(bottom-top)/(box.b-box.t));
     need(s>0&&Number.isFinite(s),'space');
     const [a,b]=center(s);
     x=clamp(a,left-s*box.l,right-s*box.r);
     y=clamp(b,top-s*box.t,bottom-s*box.b);
   }
   const now=check(project(ink,x,y,s),c,e);
   // A guide within two sample pixels is worth inspecting on paper. Keep
   // the actual threshold test separate from this measurement caution.
   const tolerance=Math.max(.5,(p.step||0)*2*s);
   const close=now.margin?sides.filter(k=>Math.abs(now.margin[k]-e[k])<=tolerance):[];
   const crop=x<-.001||y<-.001||x+w*s>c.w+.001||y+h*s>c.h+.001;
   const shifted=!near(x,(c.w-w*s)/2)||!near(y,(c.h-h*s)/2);
   return {front,turn,w,h,e,x,y,s,raw,...now,crop,shifted,close,tolerance,shrink:s<factor-1e-6,changed:!near(x,cx)||!near(y,cy)||!near(s,factor),
     oddSize:Math.abs(w-c.w)>1||Math.abs(h-c.h)>1};
 }
 function plan(pages,input={}){
   need(Array.isArray(pages)&&pages.length>0&&pages.length<=limits.pages,'pages');
   const c=config(input,pages.length),duplex=c.flip!=='single';
   const starts=new Set(c.starts),rows=[],faces=[];
   for(const [i,p] of pages.entries()){
     checkSource(p);
     const n=i+1;
     if(duplex&&starts.has(n)&&faces.length%2===1){
       faces.push({side:faces.length+1,sheet:(faces.length+1)/2,front:false,n:0,before:n});
     }
     const side=faces.length+1,front=!duplex||side%2===1;
     const sheet=duplex?Math.ceil(side/2):side;
     const row={n,side,sheet,source:p,marked:starts.has(n),...layout(p,c,front)};
     rows.push(row);faces.push(row);
   }
   const blanks=faces.filter(f=>!f.n);
   const unsafe=rows.filter(r=>r.raw.fail.length),risk=rows.filter(r=>r.fail.length);
   const shifted=rows.filter(r=>r.changed),reduced=rows.filter(r=>r.shrink);
   const turned=rows.filter(r=>r.turn),crop=rows.filter(r=>r.crop);
   const empty=rows.filter(r=>!r.ink);
   const odd=rows.filter(r=>r.oddSize);
   const sheets=rows.at(-1).sheet;
   return {c,duplex,faces,rows,blanks,unsafe,risk,shifted,reduced,turned,crop,empty,odd,sheets,close:rows.filter(r=>r.close.length)};
 }
 // Try one more required front, without changing any existing requirements.
 // Parity differs only until the next marked original. Score the WHOLE
 // affected interval, counting newly introduced edge problems as well.
 function suggestions(z){
   const {c,duplex,rows}=z;
   if(!duplex||!z.unsafe.length)return [];
   const top=[];
   let fixed=0,broken=0,clear=0,saved=0,end=rows.length,added=1;
   for(let i=rows.length-1;i>=0;i--){
     const r=rows[i];
     if(r.marked){
       fixed=0;broken=0;clear=0;saved=0;end=i;
       // A marked page preceded by a front already needed a blank.
       added=rows[i-1]?.front?0:2;
       continue;
     }
     const other=layout(r.source,c,!r.front).raw;
     saved+=r.raw.loss-other.loss;
     if(r.raw.fail.length&&!other.fail.length){
       fixed++;
       const band=Math.max(.5,(r.source.step||0)*2*r.raw.s);
       if(r.raw.fail.some(k=>r.e[k]-r.raw.margin[k]>band))clear++;
     }
     if(!r.raw.fail.length&&other.fail.length)broken++;
     if(r.front||fixed<=broken)continue;
     top.push({n:r.n,end,fixed,broken,net:fixed-broken,clear,saved,blanks:added});
   }
   return top.sort((a,b)=>b.net-a.net||a.broken-b.broken||b.saved-a.saved||a.n-b.n);
 }
 function recommendation(z){
   return suggestions(z).find(row=>row.clear-row.broken>=2);
 }
 function sheet(z,n){
   const r=z.rows[n-1];
   need(r,'page');
   return z.faces.filter(f=>f.sheet===r.sheet);
 }
 function spreads(z){
   if(!z.duplex)return z.faces.map(f=>[f]);
   const pairs=[];
   for(let i=0;i<=z.faces.length;i+=2){
     const pair=[z.faces[i-1]||null,z.faces[i]||null];
     pairs.push(z.c.flip==='right'?pair.reverse():pair);
   }
   return pairs;
 }
 function origin(p,frame){
   // Source /Rotate is clockwise. Our landscape turn is also clockwise
   // when positive. Convert the top-left preview anchor to PDF coordinates.
   const turn=((p.rotation+frame.turn)%360+360)%360;
   need([0,90,180,270].includes(turn),'rotation');
   const w=frame.w*frame.s,h=frame.h*frame.s;
   return {turn,x:frame.x+([180,270].includes(turn)?w:0),
     down:frame.y+([0,270].includes(turn)?h:0),factor:frame.s*(p.unit||1)};
 }
 return {mm,sides,paper,limits,defaults,anchors,config,measure,rotated,layout,plan,suggestions,recommendation,sheet,spreads,origin};
})();
if(typeof module!=='undefined')module.exports=Binding;
