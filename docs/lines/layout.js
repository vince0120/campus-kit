'use strict';
const LineLayout=(()=>{
 const check=(x,key='fit')=>{if(!x)throw Error(key);};
 // Actors are ordered by their true final y. The height of a label can
 // vary (e.g. a second line when the last value was measured earlier).
 //
 // Minimize sum((center - target)^2) at the required separations. Subtract
 // the cumulative spacings. The resulting positions must be nondecreasing.
 // Pool adjacent violators and clamp to the common feasible interval.
 function place(items,top,bottom,gap){
   check([top,bottom,gap].every(Number.isFinite)&&bottom>top&&gap>=0);
   check(items.every(v=>Number.isFinite(v.y)&&Number.isFinite(v.h)&&v.h>0));
   const rows=items.map((v,i)=>({...v,index:i})).sort((x,y)=>x.y-y.y||x.index-y.index);
   if(!rows.length)return [];
   let cursor=0;
   const blocks=[];
   for(let i=0;i<rows.length;i++){
     const row=rows[i];
     row.base=cursor+row.h/2;
     cursor+=row.h+(i===rows.length-1?0:gap);
     blocks.push({start:i,n:1,m:row.y-row.base});
     while(blocks.length>1){
       const a=blocks.at(-2),b=blocks.at(-1);
       if(a.m<=b.m)break;
       a.m+=(b.m-a.m)*(b.n/(a.n+b.n));
       a.n+=b.n;blocks.pop();
     }
   }
   check(cursor<=bottom-top+1e-7);
   for(const {start,n,m} of blocks){
     const pooled=Math.max(top,Math.min(bottom-cursor,m));
     for(let i=start;i<start+n;i++){
       const r=rows[i],pos=pooled+r.base;
       r.center=pos;r.top=pos-r.h/2;r.bottom=pos+r.h/2;
       r.delta=pos-r.y;
     }
   }
   return rows;
 }
 function need(rows,gap){
   return rows.reduce((s,r)=>s+r.h,0)+Math.max(0,rows.length-1)*gap;
 }
 // Equal endpoints share one true anchor. Parallel leaders depart from
 // the edge only at observed points. Early endings get a time stamp and
 // a matching symbol instead of a fictitious extension to the last x.
 function inspect(rows){
   let raw=0,overlap=0,cross=0,ties=0,shift=0,loss=0;
   for(let i=0;i<rows.length;i++){
     const a=rows[i];
     shift=Math.max(shift,Math.abs(a.delta));
     loss+=a.delta*a.delta;
     for(let j=0;j<i;j++){
       const b=rows[j];
       if(Math.abs(a.y-b.y)<(a.h+b.h)/2-1e-6)raw++;
       if(Math.abs(a.center-b.center)<(a.h+b.h)/2-1e-6)overlap++;
       if(a.edge&&b.edge){
         if((a.center-b.center)*(a.y-b.y)<-1e-6)cross++;
         if(a.y===b.y)ties++;
       }
     }
   }
   return {raw,overlap,cross,ties,shift,loss};
 }
 const palette=['#006b60','#b53d19','#3158b2','#93366a','#715810','#5141a3',
   '#01658e','#963431','#4c671e','#1b4576','#77419c','#715143'];
 const dashes=['','9 5','3 5','11 4 2 4','15 5','5 4 1 4','2 4 7 4 2 6','14 4 3 4 3 4','5 4','18 5 2 5','2 6','8 3 2 3 2 3'];
 const symbols=['circle','square','up','diamond','plus','down','cross','left','star','right','hex','hourglass'];
 function pen(i,ink){
   check(Number.isInteger(i)&&i>=0&&i<symbols.length);
   return {stroke:ink?'#191919':palette[i],dash:dashes[i],shape:symbols[i]};
 }
 function luminance(hex){
   check(/^#[0-9a-f]{6}$/i.test(hex));
   const f=i=>{
     const x=parseInt(hex.slice(i,i+2),16)/255;
     return x<=.04045?x/12.92:((x+.055)/1.055)**2.4;
   };
   return .2126*f(1)+.7152*f(3)+.0722*f(5);
 }
 const contrast=hex=>1.05/(luminance(hex)+.05);
 function fold(raw,maxWidth,width){
   const lines=[];
   let current='';
   for(const word of String(raw).split(/([ \t]+)/u)){
     if(!word)continue;
     if(current&&width(current+word)>maxWidth){
       lines.push(current.trimEnd());current='';
     }
     const token=current?word:word.trimStart();
     if(width(token)<=maxWidth)current+=token;
     else{
       // Code points for long CJK names and identifiers. Avoid splitting
       // surrogate pairs. Whitespace is a preferred line break, if present.
       for(const ch of token){
         if(current&&width(current+ch)>maxWidth){lines.push(current);current='';}
         current+=ch;
       }
     }
   }
   if(current.trim())lines.push(current.trimEnd());
   return lines.filter(Boolean);
 }
 return {place,need,inspect,pen,contrast,fold};
})();
if(typeof module==='object')module.exports=LineLayout;
