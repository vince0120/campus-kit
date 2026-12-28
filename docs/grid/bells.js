'use strict';
const GridBells=(({check,clamp})=>{
 function suggest(canvas,scale,cards){
   if(!scale)return {x:0,y:.16,w:.105,h:.72,first:1,count:8};
   const left=clamp(scale.left,.04,.93);
   const y=clamp(scale.top,0,.85);
   const width=clamp(Math.min(scale.dx,1.14*scale.dy*canvas.height/canvas.width),.04,left);
   const stop=Math.max(1,...cards.filter(c=>!c.ignore&&!c.fixed).map(c=>c.last||0));
   const rail=scale.rail;
   if(rail&&rail.start===1&&rail.ys.length>=stop&&!scale.segments?.length){
     const ys=rail.ys.slice(0,stop);
     if(ys.some((v,i)=>i&&v-ys[i-1]>rail.pitch*1.22)){
       const spans=ys.map((v,i)=>{
         const a=Math.max(0,v-.5*rail.pitch,i?(v+ys[i-1])/2:0);
         const b=Math.min(1,v+.5*rail.pitch,i+1<ys.length?(v+ys[i+1])/2:1);
         return {y:a,h:b-a};
       });
       const first=spans[0].y,end=spans.at(-1);
       return {x:left-width,y:first,w:width,h:end.y+end.h-first,first:1,count:stop,spans};
     }
   }
   const count=clamp(Math.min(stop,Math.floor((1.005-y)/scale.dy)),1,30);
   return {x:left-width,y,w:width,h:Math.min(1-y,count*scale.dy),first:1,count};
 }
 function cells(b,w,h){
   check(Number.isInteger(b.first)&&Number.isInteger(b.count)&&b.first>=1&&b.count>=1&&b.first+b.count<=31,'box');
   check([b.x,b.y,b.w,b.h].every(Number.isFinite)&&b.x>=0&&b.y>=0&&b.x+b.w<=1.000001&&b.y+b.h<=1.000001,'box');
   check(b.w*w>=18&&b.h*h/b.count>=16,'box');
   if(b.spans){
     let next=b.y;
     check(b.spans.length===b.count,'box');
     return b.spans.map(v=>{
       check(Number.isFinite(v.y)&&Number.isFinite(v.h)&&v.y>=next-.000001&&v.y+v.h<=b.y+b.h+.000001&&v.h*h>=16,'box');
       next=v.y+v.h;
       return {x:b.x,y:v.y,w:b.w,h:v.h};
     });
   }
   return Array.from({length:b.count},(_,j)=>({x:b.x,y:b.y+j*b.h/b.count,w:b.w,h:b.h/b.count}));
 }
 const min=x=>Number(x.split(':')[0])*60+Number(x.split(':')[1]);
 function times(text){
   const raw=text.normalize('NFKC').replaceAll('：',':').replace(/([0-9])\s*:\s*(?=[0-9])/g,'$1:');
   const pattern=/(?<!\d)([01]?\d|2[0-3]):([0-5]\d)(?!\d)/g;
   const items=Array.from(raw.matchAll(pattern),m=>m[1].padStart(2,'0')+':'+m[2]);
   const ok=items.length===2&&min(items[0])<min(items[1]);
   return {raw,from:ok?items[0]:'',to:ok?items[1]:'',single:items.length===1?items[0]:''};
 }
 function inspect(values){
   let previous=-1,index=-1;
   const flags=values.map(()=>new Set());
   for(const [i,r] of values.entries()){
     const valid=times(r.from+' '+r.to);
     if(!valid.from||!valid.to){flags[i].add('missing');continue;}
     const a=min(valid.from),z=min(valid.to);
     if(a<previous){flags[i].add('overlap');flags[index].add('overlap');}
     if(z>previous){previous=z;index=i;}
     if(z-a>120||z-a<20)flags[i].add('length');
   }
   return flags;
 }
 async function read(src,cell,worker){
   const c=GridRead.prepare(src,cell);
   try{
     const lines=ScanIndex.parse(await worker.read(c,6),{w:c.width,h:c.height});
     return times(lines.map(l=>l.text).join(' '));
   }finally{ScanFiles.free(c);}
 }
 return {suggest,cells,times,read,inspect};
})(typeof module!=='undefined'?require('../ocr/indexer.js'):ScanIndex);
if(typeof module!=='undefined')module.exports=GridBells;
