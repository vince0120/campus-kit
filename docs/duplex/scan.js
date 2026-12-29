'use strict';
// Small visual signals are review aids. They never remove or reorder scans.
const SheetScan=(()=>{
 const GRID=24,N=GRID*GRID;
 function describe(image){
   const {data,width:w,height:h}=image;
   const sum=new Float64Array(N),count=new Uint32Array(N);
   let strong=0,weak=0,cx=0,cy=0,mass=0;
   const marks=new Float32Array(w*h);
   for(let y=0,i=0;y<h;y++){
     const r=Math.floor(y*GRID/h)*GRID;
     for(let x=0;x<w;x++,i+=4){
       const luminance=(data[i]*77+data[i+1]*150+data[i+2]*29)/256;
       const ink=(255-luminance)*(data[i+3]/255);
       if(ink>44)strong++;
       if(ink>13)weak++;
       const k=r+Math.floor(x*GRID/w);
       const dark=Math.max(0,ink-11);
       count[k]++;sum[k]+=dark;
       if(dark){
         marks[i/4]=dark;
         mass+=dark;cx+=dark*x;cy+=dark*y;
       }
     }
   }
   let amount=0;
   const thumb=new Float32Array(N);
   for(let i=0;i<N;i++){
     thumb[i]=sum[i]/(count[i]||1);amount+=thumb[i];
   }
   const sparse=strong/(w*h)<.002&&weak/(w*h)<.012;
   // A second grid relative to the ink centroid tolerates small feed
   // shifts. Pad it on all sides so a corner note is never clipped.
   cx=mass?cx/mass:(w-1)/2;cy=mass?cy/mass:(h-1)/2;
   const pitch=2*GRID,center=new Float32Array(pitch*pitch);
   if(!sparse&&mass){
     for(let y=0,i=0;y<h;y++){
       const r=(GRID+Math.floor((y-cy)*GRID/h))*pitch;
       for(let x=0;x<w;x++,i++){
         if(marks[i])center[r+GRID+Math.floor((x-cx)*GRID/w)]+=marks[i]*N/(w*h);
       }
     }
   }
   return {sparse,amount,thumb,center,cx:(cx+.5)/w,cy:(cy+.5)/h,weight:mass*N/(w*h),
     aspect:w/h,strong:strong/(w*h),weak:weak/(w*h)};
 }
 // Scale the distance by the total contrast of the two pages. Blank pairs
 // are handled separately. The score is not a probability of identity.
 function distance(a,b,stop=1){
   if(a.sparse||b.sparse||!a.amount||!b.amount||Math.abs(Math.log(a.aspect/b.aspect))>.04)return 1;
   function compare(x,y,ma,mb,limit){
     const total=ma+mb;
     if(!total||Math.abs(ma-mb)>total*limit)return 1;
     let error=0;
     for(let k=0;k<x.length;k++){
       error+=Math.abs(x[k]-y[k]);
       if(error>total*limit)return 1;
     }
     return error/total;
   }
   const direct=compare(a.thumb,b.thumb,a.amount,b.amount,stop);
   if(!direct||Math.max(Math.abs(a.cx-b.cx),Math.abs(a.cy-b.cy))>.03)return direct;
   return Math.min(direct,compare(a.center,b.center,a.weight,b.weight,Math.min(direct,stop)));
 }
 function similar(pages,cut=.095){
   const near=new Map(),results=[];
   for(let i=1;i<pages.length;i++){
     let best=cut,match=null;
     const a=pages[i];
     for(let j=0;j<i;j++){
       const b=pages[j],d=distance(a.ink,b.ink,best);
       if(d<=best){best=d;match=b;if(!d)break;}
     }
     if(match){
       const pair={a:match.id,b:a.id,delta:best};
       near.set(a.id,match.id);if(!near.has(match.id))near.set(match.id,a.id);
       results.push(pair);
     }
   }
   return {near,results};
 }
 function label(value){
   const v=value.normalize('NFKC').trim().replace(/\s+/gu,'');
   const m=/^(?:(?:[Pp](?:age)?\.?|PAGE|第)|[-–—·])?([1-9]\d{0,2})(?:页|[-–—·])?(?:(?:\/|of|共|[（(]共)([1-9]\d{0,2})(?:页)?\)?)?$/i.exec(v);
   if(!m||m[2]&&Number(m[2])<Number(m[1]))return null;
   return Number(m[1]);
 }
 // Accept an isolated number in a margin. Keep uncertain or conflicting
 // candidates unset. Applying any detected numbers requires a user action.
 function footer(tokens){
   const hints=new Set();
   for(const half of [0,1]){
     const byY=tokens.filter(t=>t.text.trim()&&t.x>=0&&t.x<=1&&(half?t.y>=.88&&t.y<=1:t.y>=0&&t.y<=.12))
       .sort((a,b)=>a.y-b.y);
     const lines=[];
     for(const token of byY){
       const prev=lines.at(-1);
       if(prev&&Math.abs(token.y-prev[0].y)<.008)prev.push(token);
       else lines.push([token]);
     }
     for(const row of lines){
       const s=row.sort((a,b)=>a.x-b.x).map(t=>t.text).join(' ');
       const n=label(s);
       if(n!==null)hints.add(n);
     }
   }
   return hints.size===1?[...hints][0]:null;
 }
 function proposal(pages,side,count){
   const values=pages.map(p=>p.number),known=values.filter(n=>n!==null);
   if(known.length<2)return null;
   if(known.some(n=>!Number.isInteger(n)||n<1||n>count*2||(n-1)%2!==side))return null;
   const asc=known.every((n,i)=>!i||n>known[i-1]);
   const desc=known.every((n,i)=>!i||n<known[i-1]);
   if(!asc&&!desc)return null;
   const entries=values.map(n=>n===null?null:Math.ceil(n/2));
   return {reverse:desc,entries:desc?entries.reverse():entries,known:known.length};
 }
 function difference(a,b){
   if(a.width!==b.width||a.height!==b.height)return Infinity;
   let diff=0;
   for(let i=0;i<a.data.length;i+=4)for(let k=0;k<3;k++)diff+=Math.abs(a.data[i+k]-b.data[i+k]);
   return diff/(a.width*a.height*255*3);
 }
 // Draw a separate edge-aligned preview. Input rasters and exported
 // page data are never modified. A hotspot helps find a tiny answer.
 function changes(a,b){
   const {width:w,height:h}=a;
   if(w!==b.width||h!==b.height)throw RangeError('preview size');
   const data=new Uint8ClampedArray(a.data.length),zones=new Uint32Array(N);
   let marked=0,peak=0,best=0;
   const first=a.data,second=b.data;
   for(let y=0,i=0;y<h;y++){
     const r=Math.floor(y*GRID/h)*GRID;
     for(let x=0;x<w;x++,i+=4){
       const d=Math.max(Math.abs(first[i]-second[i]),Math.abs(first[i+1]-second[i+1]),Math.abs(first[i+2]-second[i+2]));
       if(d>22){
         data[i]=194;data[i+1]=23;data[i+2]=87;marked++;
         const k=r+Math.floor(x*GRID/w);
         if(++zones[k]>peak){peak=zones[k];best=k;}
       }else{
         const faint=176+(first[i]*.3+first[i+1]*.6+first[i+2]*.1)*.31;
         data[i]=data[i+1]=data[i+2]=faint;
       }
       data[i+3]=255;
     }
   }
   const hotspot=peak?{x:(best%GRID+.5)*w/GRID,y:(Math.floor(best/GRID)+.5)*h/GRID}:null;
   return {data,marked,hotspot};
 }
 return {changes,difference,describe,distance,similar,footer,label,proposal};
})();
if(typeof module==='object')module.exports=SheetScan;
