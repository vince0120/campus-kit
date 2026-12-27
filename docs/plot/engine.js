'use strict';
// Use normalized source-image coordinates for every click, including check marks
// and bar tips. Recalibration never rewrites a recorded click.
const PlotMath=(()=>{
 const B=typeof module!=='undefined'?require('../board/pixels.js'):BoardPixels;
 const inside=p=>Array.isArray(p)&&p.length===2&&p.every(x=>Number.isFinite(x)&&x>=0&&x<=1);
 const valid=v=>Number.isFinite(v)&&Math.abs(v)<=1e140&&(v===0||Math.abs(v)>=1e-140);
 function axis(a){
   if(!Array.isArray(a)||a.length!==3||!['linear','log'].includes(a[2]))throw Error('axis');
   const [l,r,kind]=a;
   if(!valid(l)||!valid(r)||l===r||Math.abs(r-l)<1e-10*Math.max(Math.abs(l),Math.abs(r)))throw Error('axis');
   const log=kind==='log';
   if(log&&Math.min(l,r)<=0)throw Error('log');
   const scale=n=>log?Math.log(n):n;
   const start=scale(l),step=scale(r)-start;
   const unit=n=>(scale(n)-start)/step;
   function read(u){
     if(u<=0)return l;
     if(u>=1)return r;
     const v=start+step*u;
     return log?Math.exp(v):v;
   }
   return {unit,read};
 }
 const sub=(a,b)=>[a[0]-b[0],a[1]-b[1]];
 const cross=(a,b)=>a[0]*b[1]-a[1]*b[0];
 const mix=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];
 // Clip a picking square to the board. Projective coordinates are ratios
 // of linear functions with a fixed denominator sign on this convex polygon.
 // Their extrema, and those of a monotone log readout, occur at vertices.
 function clip(shape,quad){
   let p=shape;
   for(let i=0;i<4;i++){
     const a=quad[i],d=sub(quad[(i+1)%4],a);
     const side=b=>cross(d,sub(b,a));
     const points=[];
     for(let j=0;j<p.length;j++){
       const b=p[j],c=p[(j+1)%p.length],s=side(b),t=side(c);
       if(s>=0)points.push(b);
       if((s>0&&t<0)||(s<0&&t>0))points.push(mix(b,c,s/(s-t)));
     }
     p=points;
   }
   return p;
 }

 function calibrate({quad,x,y},w,h){
   if(!Number.isInteger(w)||!Number.isInteger(h)||w<20||h<20||w>8192||h>8192)throw Error('size');
   const m=B.matrix(quad),inv=B.invert(m);
   const X=axis(x),Y=axis(y);
   const project=(u,v)=>B.project(m,u,v);
   const raw=p=>B.project(inv,...p);
   const vector=(a,b)=>[(a[0]-b[0])*w,(a[1]-b[1])*h];
   const distance=(a,b)=>Math.hypot(...vector(a,b));
   const dot=(a,b)=>a[0]*b[0]+a[1]*b[1];
   function uv(p){
     if(!inside(p))throw Error('point');
     const q=raw(p);
     if(!q.every(t=>Number.isFinite(t)&&t>=-1e-10&&t<=1+1e-10))throw Error('outside');
     return q.map(t=>t<1e-12?0:t>1-1e-12?1:t);
   }
   function read(p){
     const [u,v]=uv(p);
     return [X.read(u),Y.read(1-v)];
   }
   function at(a,b){
     if(!valid(a)||!valid(b))throw Error('range');
     const u=X.unit(a),v=1-Y.unit(b);
     if(!inside([u,v]))throw Error('range');
     return project(u,v);
   }
   function sensitivity(p,px=1){
     if(!Number.isFinite(px)||px<=0||px>20)throw Error('pixel');
     const [a,b]=p,r=px/w,t=px/h;
     const shape=[[a-r,b-t],[a+r,b-t],[a+r,b+t],[a-r,b+t]];
     const vals=[read(p),...clip(shape,quad).map(read)];
     return [0,1].map(i=>[Math.min(...vals.map(pt=>pt[i])),Math.max(...vals.map(pt=>pt[i]))]);
   }
   function check(p,known){
     const actual=read(p),expected=at(...known);
     return {actual,expected,delta:sub(actual,known),pixels:distance(p,expected)};
   }
   // Constrain to the perspective image of a constant-X segment. Nearest
   // means Euclidean distance in image pixels, independent of zoom or DPR.
   function tip(p,q,bottom){
     if(!inside(q))throw Error('point');
     const [u,v]=uv(p),a=project(u,0),b=project(u,1),d=vector(b,a);
     const t=dot(vector(q,a),d)/dot(d,d);
     if(!Number.isFinite(t)||t< -1e-9||t>1+1e-9)throw Error('tipOutside');
     const hit=mix(a,b,B.clamp(t));
     const r=uv(hit)[1];
     if((bottom?r-v:v-r)<1e-8)throw Error('side');
     return {p:hit,value:Y.read(1-r),offset:distance(q,hit)};
   }
   function measure(pt){
     const [a,b]=read(pt.p),result={x:a,y:b,offset:0};
     for(const side of ['up','down']){
       if(!pt[side])continue;
       const t=tip(pt.p,pt[side],side==='down');
       result[side]=t;
       result.offset=Math.max(result.offset,t.offset);
       result[t.value>b?'high':'low']=t.value;
     }
     if(result.low!=null)result.minus=b-result.low;
     if(result.high!=null)result.plus=result.high-b;
     return result;
   }
   return {project,uv,read,at,sensitivity,check,tip,measure,distance,w,h};
 }

 // Cast a ray along each constant-X line. Only a single narrow connected
 // hit is a candidate. Do not bridge missing colors, or guess at crossings.
 function trace(model,rgba,color,tolerance=45,count=41,width=14){
   const {w,h,project,distance}=model;
   if(!(rgba instanceof Uint8ClampedArray||rgba instanceof Uint8Array)||rgba.length!==4*w*h)throw Error('image');
   if(!Array.isArray(color)||color.length!==3||!color.every(c=>Number.isInteger(c)&&c>=0&&c<=255)||
     !Number.isInteger(count)||count<3||count>201||!Number.isInteger(tolerance)||tolerance<0||tolerance>120||
     !Number.isInteger(width)||width<1||width>80)throw Error('trace');
   const hit=(a,b)=>{
     const i=Math.max(0,Math.min(w-1,Math.floor(a*w)));
     const j=Math.max(0,Math.min(h-1,Math.floor(b*h)));
     const k=4*(j*w+i);
     return Math.abs(rgba[k]-color[0])<=tolerance&&Math.abs(rgba[k+1]-color[1])<=tolerance&&
       Math.abs(rgba[k+2]-color[2])<=tolerance&&rgba[k+3]===255;
   };
   const columns=[],stats={single:0,missing:0,multiple:0,wide:0,clipped:0};
   for(let i=0;i<count;i++){
     const u=i/(count-1);
     const a=project(u,0),b=project(u,1),length=distance(a,b);
     // Traverse exactly the pixel cells crossed by the segment. Use the
     // entry and exit parameters, so even a one-pixel line is centered.
     const dx=(b[0]-a[0])*w,dy=(b[1]-a[1])*h;
     const next=(c,d)=>d>0?(Math.floor(c)+1-c)/d:d<0?(Math.ceil(c)-1-c)/d:Infinity;
     let tx=next(a[0]*w,dx),ty=next(a[1]*h,dy),s=0;
     const stepX=1/Math.abs(dx),stepY=1/Math.abs(dy);
     let first=-1,last=-1,reason='missing';
     for(let cell=0;s<1&&cell<=w+h+2;cell++){
       const e=Math.min(1,tx,ty),t=(s+e)/2;
       if(e-s>1e-12&&hit(a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t)){
         if(first<0)first=s;
         else if(s-last>1e-10){reason='multiple';break;}
         last=e;
         reason='single';
       }
       if(tx<=e)tx+=stepX;
       if(ty<=e)ty+=stepY;
       s=e;
     }
     if(reason==='single'&&(last-first)*length>width+1e-9)reason='wide';
     if(reason==='single'&&(first<1e-10||last>1-1e-10))reason='clipped';
     stats[reason]++;
     columns.push({u,reason,p:reason==='single'?mix(a,b,(first+last)/2):null});
   }
   return {columns,stats,color:color.slice(),tolerance,count,width};
 }

 const meanings=['unknown','SD','SE','CI','range','other'];
 const limit=1000;
 function safeText(a,n){return typeof a==='string'&&a.length<=n&&!/[\u0000-\u001f\u007f]/.test(a);}
 function verify(s,image){
   if(s?.type!=='ck-plot-1'||!image||s.image?.id!==image.id||s.image.w!==image.w||s.image.h!==image.h)throw Error('mismatch');
   if(!safeText(s.source,220)||![s.xlabel,s.ylabel].every(v=>safeText(v,64))||!meanings.includes(s.meaning)||
     !Array.isArray(s.points)||s.points.length>limit||!Array.isArray(s.checks)||s.checks.length>8||
     !Number.isSafeInteger(s.next)||s.next<1||s.next>1000000000)throw Error('file');
   const ids=new Set(),model=calibrate(s.cal,image.w,image.h);
   for(const row of s.points){
     if(!Number.isSafeInteger(row?.id)||row.id<1||row.id>=s.next||ids.has(row.id)||
       !safeText(row.series,48)||!row.series.trim()||!inside(row.p)||
       [row.up,row.down].some(p=>p!==undefined&&!inside(p)))throw Error('file');
     if(row.trace!==undefined){
       const a=row.trace;
       if(!Array.isArray(a)||a.length!==6||!a.every(Number.isInteger)||
         !a.slice(0,3).every(v=>v>=0&&v<=255)||a[3]<0||a[3]>120||a[4]<3||a[4]>201||a[5]<1||a[5]>80)throw Error('file');
     }
     ids.add(row.id);model.measure(row);
   }
   for(const row of s.checks){
     if(!inside(row?.p)||!Array.isArray(row.known)||row.known.length!==2)throw Error('file');
     model.check(row.p,row.known);
   }
   return model;
 }
 function restore(text,image){
   if(typeof text!=='string'||text.length>600000)throw Error('file');
   let s;
   try{s=JSON.parse(text);}catch{throw Error('file');}
   verify(s,image);
   const {type,next,source,xlabel,ylabel,meaning,cal:{quad,x,y}}=s;
   return {type,image:{...image},next,source,xlabel,ylabel,meaning,cal:{quad,x,y},
     points:s.points.map(({id,series,p,up,down,trace})=>({id,series,p,up,down,trace})),
     checks:s.checks.map(({p,known})=>({p,known}))};
 }
 function cell(x){
   if(x==null)return '';
   if(typeof x==='number')return Number(x.toPrecision(15)).toString();
   const s=/^[\s\uFEFF]*[=+\-@＝＋－＠]/u.test(x)?"'"+x:String(x);
   return '"'+s.replaceAll('"','""')+'"';
 }
 const table=rows=>rows.map(row=>row.map(cell).join(',')).join('\r\n')+'\r\n';
 function csv(s,model=verify(s,s.image)){
   const header=['id','series','x','y','y_low','y_high','minus','plus','interval_type','x_1px_min','x_1px_max','y_1px_min','y_1px_max',
     'pick_x_px','pick_y_px','tip_offset_px','method','x_label','y_label','source','image_id','calibration_checks','max_check_gap_px'];
   const gaps=s.checks.map(a=>model.check(a.p,a.known).pixels);
   return table([header,...s.points.map(a=>{
     const r=model.measure(a);
     return [a.id,a.series,r.x,r.y,r.low,r.high,r.minus,r.plus,(r.up||r.down)?s.meaning:null,
       ...model.sensitivity(a.p).flat(),a.p[0]*model.w,a.p[1]*model.h,(r.up||r.down)?r.offset:null,
       a.trace?'color':'manual',s.xlabel,s.ylabel,s.source,s.image.id,gaps.length,gaps.length?Math.max(...gaps):null];
   })]);
 }
 // Compare two independent reads without assuming click order or unique IDs.
 // Only match if both endpoints have degree one in the radius graph.
 function compare(a,b,radius=6){
   const A=verify(a,a.image),B=verify(b,a.image);
   if(!Number.isInteger(radius)||radius<1||radius>80)throw Error('radius');
   const prepare=(s,m)=>s.points.map(p=>({...m.measure(p),id:p.id,series:p.series,
     key:p.series.trim().normalize('NFC'),p:p.p,n:0,index:-1}));
   const left=prepare(a,A),right=prepare(b,B);
   for(const l of left)for(let j=0;j<right.length;j++){
     const r=right[j];
     if(l.key===r.key&&A.distance(l.p,r.p)<=radius+1e-8){l.index=j;l.n++;r.n++;}
   }
   const rows=[],meta=[];
   if(a.xlabel.trim()!==b.xlabel.trim()||a.ylabel.trim()!==b.ylabel.trim())meta.push('labels');
   if(a.meaning!==b.meaning)meta.push('meaning');
   if(['x','y'].some(k=>a.cal[k][2]!==b.cal[k][2]))meta.push('scale');
   let pairs=0;
   for(const l of left){
     const r=right[l.index];
     if(l.n!==1||r.n!==1){
       rows.push({l,kind:l.n?'ambiguousA':'onlyA'});continue;
     }
     pairs++;r.used=true;
     const row={l,r,kind:'pair',click:A.distance(l.p,r.p),dx:r.x-l.x,dy:r.y-l.y};
     try{row.grid=A.distance(r.p,A.at(r.x,r.y));}catch{row.grid=null;}
     row.tips=false;
     for(const side of ['low','high']){
       if((l[side]==null)!==(r[side]==null))row.tips=true;
       if(l[side]!=null&&r[side]!=null)row[side]=r[side]-l[side];
     }
     rows.push(row);
   }
   for(const r of right)if(!r.used)rows.push({r,kind:r.n?'ambiguousB':'onlyB'});
   return {rows,radius,pairs,meta};
 }
 function diffCsv(diff){
   return table([['series','id_A','id_B','match','candidates_A','candidates_B','x_A','y_A','x_B','y_B',
     'click_gap_px','B_grid_gap_on_A_px','delta_x','delta_y','delta_low','delta_high','tip_missing_one_side',
     'radius_px','metadata_differences'],...diff.rows.map(o=>{
       const {l,r}=o;
       return [l?.series??r.series,l?.id,r?.id,o.kind,l?.n,r?.n,l?.x,l?.y,r?.x,r?.y,o.click,o.grid,
         o.dx,o.dy,o.low,o.high,o.kind==='pair'?Number(o.tips):null,diff.radius,diff.meta.join('|')];
     })]);
 }
 return {axis,inside,calibrate,trace,verify,restore,csv,meanings,limit,compare,diffCsv};
})();
if(typeof module!=='undefined')module.exports=PlotMath;
