'use strict';
const GridDetector=(()=>{
 const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
 const mid=xs=>xs.slice().sort((a,b)=>a-b)[Math.floor(xs.length/2)];
 const area=b=>b.w*b.h;
 const cx=b=>b.x+b.w/2,cy=b=>b.y+b.h/2;
 const overlap=(a,b)=>Math.max(0,Math.min(a.x+a.w,b.x+b.w)-Math.max(a.x,b.x))*
   Math.max(0,Math.min(a.y+a.h,b.y+b.h)-Math.max(a.y,b.y));
 // Course cards tend to have a single connected colour field around
 // several disconnected text lines. Keep the geometry, never the colour.
 function fields(rgb,w,h,tolerance=8){
   if(!Number.isInteger(w)||!Number.isInteger(h)||w<40||h<40||w*h>8000000||rgb.length!==4*w*h)throw Error('image');
   const visits=new Uint8Array(w*h),stack=new Int32Array(w*h);
   const list=[];
   function visit(i,a){
     if(visits[i])return;
     const b=i*4;
     if(Math.abs(rgb[a]-rgb[b])>tolerance||Math.abs(rgb[a+1]-rgb[b+1])>tolerance||Math.abs(rgb[a+2]-rgb[b+2])>tolerance)return;
     visits[i]=1;stack[size++]=i;
   }
   let size;
   const mw=Math.max(12,w*.049),mh=Math.max(12,h*.014);
   for(let k=0;k<w*h;k++){
     if(visits[k])continue;
     let lo=w,hi=0,top=h,bottom=0,head=0;
     visits[k]=1;stack[0]=k;size=1;
     while(head<size){
       const i=stack[head++],x=i%w,y=(i-x)/w,a=i*4;
       lo=Math.min(lo,x);hi=Math.max(hi,x);top=Math.min(top,y);bottom=Math.max(bottom,y);
       if(x>0)visit(i-1,a);
       if(x<w-1)visit(i+1,a);
       if(y>0)visit(i-w,a);
       if(y<h-1)visit(i+w,a);
     }
     const bw=hi+1-lo,bh=bottom+1-top;
     if(bw<mw||bw>w*.285||bh<mh||bh>h*.68||bh/bw<.21||bh/bw>8)continue;
     const fill=size/(bw*bh);
     if(fill<.32)continue;
     let inset=0,contrast=0,r=0,g=0,b=0;
     for(let j=0;j<size;j+=Math.max(1,Math.ceil(size/120))){
       const i=stack[j]*4;
       r+=rgb[i];g+=rgb[i+1];b+=rgb[i+2];inset++;
     }
     r/=inset;g/=inset;b/=inset;
     const chroma=Math.max(r,g,b)-Math.min(r,g,b);
     let dark=0,light=0;
     for(let y=top+2;y<bottom-1;y++){
       for(let x=lo+2;x<hi-1;x++){
         const i=(y*w+x)*4;
         const d=(rgb[i]-r)*.26+(rgb[i+1]-g)*.63+(rgb[i+2]-b)*.11;
         if(d< -32)dark++;else if(d>32)light++;
       }
     }
     contrast=Math.max(dark,light)/(bw*bh);
     if(contrast<.001||contrast>.63)continue;
     list.push({x:lo,y:top,w:bw,h:bh,fill,contrast,chroma,dark:dark>light});
     if(list.length>550)return [];
   }
   return list;
 }

 function axis(values,seed,limit=.2){
   // Robust to most courses only meeting on alternate columns or rows.
   const steps=[];
   for(let i=0;i<values.length;i++)for(let j=0;j<i;j++){
     const d=Math.abs(values[j]-values[i]),n=Math.round(d/seed);
     if(n>=1&&n<32&&Math.abs(d/seed-n)<limit)steps.push(d/n);
   }
   return steps.length?mid(steps):seed;
 }
 const normal=(b,w,h)=>({x:b.x/w,y:b.y/h,w:b.w/w,h:b.h/h});
 function group(rects,w,h){
   const colored=rects.filter(b=>b.chroma>=42);
   const strong=colored.length>=3&&colored.length>=rects.length*.30;
   const pool=strong?colored:rects;
   let score=0,kept=[];
   for(const center of pool){
     const near=pool.filter(b=>Math.abs(b.w-center.w)<=Math.max(3,center.w*.076));
     const s=near.reduce((t,r)=>t+Math.min(1.4,Math.sqrt(r.h/r.w))*(1+Math.min(.5,r.chroma/140)),0);
     if(s>score){score=s;kept=near;}
   }
   if(kept.length<2||kept.length>150)return [];
   const bw=mid(kept.map(b=>b.w));
   // Recenter on the observed width so a slightly wider weekday label
   // cannot exclude the narrowest member of a course column.
   kept=pool.filter(b=>Math.abs(b.w-bw)<=Math.max(3,bw*.074));
   if(kept.length<2||kept.length>150)return [];
   const bh=mid(kept.map(b=>b.h));
   const pitch=axis(kept.map(cx),bw*1.09);
   const firstTall=Math.min(...kept.filter(b=>b.h>=bh*.78).map(b=>b.y));
   // A highlighted weekday in the header and a narrow time rail are
   // common lookalikes. Do not remove a genuine short class solely for
   // being shorter than the others.
   const list=kept.filter(b=>{
     if(b.y+b.h<firstTall&&b.h<bh*.68){
       const sameLine=kept.filter(a=>Math.abs(cy(a)-cy(b))<b.h*.15);
       if(sameLine.length>=4&&b.h/b.w<.72)return false;
       if(b.h<bh*.46&&b.w>bw*1.04)return false;
       if(strong&&b.chroma<mid(kept.map(x=>x.chroma))*.4)return false;
     }
     if(cx(b)<pitch*.65&&b.w<bw*.99)return false;
     return true;
   });

   if(strong&&list.length>=2){
     // In a mixed palette, pastel cards can be almost grey. Recover
     // matching widths aligned with the grid of stronger colours.
     const x0=cx(list[0]),left=Math.min(...list.map(cx));
     for(const b of rects){
       if(b.chroma>=42||Math.abs(b.w-bw)>bw*.076||b.h<bh*.4||b.h>bh*3.1)continue;
       const column=(cx(b)-x0)/pitch;
       if(Math.abs(column-Math.round(column))>.09)continue;
       if(cx(b)<pitch*.85&&left>pitch&&b.w<bw*.995)continue;
       if(b.y+b.h<=firstTall&&b.h<bh*.7)continue;
       list.push(b);
     }
   }
   list.sort((a,b)=>a.y-b.y||a.x-b.x);
   return list.filter((b,i)=>!list.slice(0,i).some(r=>overlap(b,r)>.58*Math.min(area(b),area(r)))).slice(0,84);
 }
 function boxes(rgb,w,h){
   const found=group(fields(rgb,w,h,8),w,h);
   // JPEG edges can become narrow bridges between adjacent cards or
   // the page background. A second, stricter pass fills empty cells
   // without adding a second copy of an already occupied rectangle.
   const strict=group(fields(rgb,w,h,4),w,h);
   const width=found.length>=3?mid(found.map(b=>b.w)):null;
   for(const b of strict){
     if(width&&Math.abs(b.w-width)>Math.max(4,.074*width))continue;
     if(found.some(a=>overlap(a,b)>.18*Math.min(area(a),area(b))))continue;
     found.push(b);
   }
   return found.sort((a,b)=>a.y-b.y||a.x-b.x).slice(0,84).map(r=>normal(r,w,h));
 }
 // All guessed days and periods are proposals. Let the user calibrate
 // against one real card before checking each entry.
 function calibrate(boxes,index=0,weekday=1,first=1,last=2,prior=null){
   const ref=boxes[index];
   if(!ref||![weekday,first,last].every(Number.isInteger)||weekday<1||weekday>7||first<1||last<first||last>30)throw Error('anchor');
   const seedX=mid(boxes.map(b=>b.w))*1.1;
   const dx=axis(boxes.map(cx),seedX,.24);
   const pad=clamp(dx-mid(boxes.map(b=>b.w)),0,.22*dx);
   const seedY=(ref.h*1.065)/(last-first+1);
   // Refine a row step using an integer lattice of card edges.
   const dy=axis(boxes.map(b=>b.y).concat(boxes.map(b=>b.y+b.h)),seedY,.36);
   const gap=clamp((last-first+1)*dy-ref.h,0,.35*dy);
   const left=cx(ref)-dx*(weekday-.5),top=ref.y-gap/2-dy*(first-1);
   const next={dx,dy,left,top,gap,pad};
   if(prior?.rail){
     const slots=coverage(ref,prior.rail);
     // Adjust the period origin if a crop starts mid-day. A contradictory
     // duration means the new manual alignment supersedes the rail.
     if(slots.length===last-first+1){
       next.rail={...prior.rail,start:first-slots[0]};
       next.dy=prior.rail.pitch;
       next.top=next.rail.ys[0]-(next.rail.start-.5)*next.dy;
     }
   }
   return next;
 }
 function fromHere(prior,next,anchor){
   // A segment is selected by the *top* of a class. A long class starting
   // before this row must stay on its original scale even if it spans it.
   const y=Math.max(0,anchor.y-.24*next.dy);
   const before=prior?prior.segments?.filter(s=>s.y<y)||[]:[];
   return {y,scale:prior?{...prior,segments:[...before,{y,scale:next}]}:next};
 }
 function coverage(b,rail){
   const epsilon=.03*rail.pitch;
   return rail.ys.flatMap((y,i)=>y>b.y+epsilon&&y<b.y+b.h-epsilon?[i]:[]);
 }
 function locate(b,scale){
   const segment=scale.segments?.findLast(s=>s.y<=b.y);
   if(segment)scale=segment.scale;
   const {dx,dy,top,left,gap}=scale;
   const x=(cx(b)-left)/dx+.5,a=(b.y-top-gap/2)/dy+1,z=(b.y+b.h-top+gap/2)/dy;
   const day=Math.round(x);
   let first=Math.round(a),last=Math.max(first,Math.round(z));
   let err=Math.max(Math.abs(x-day),Math.abs(a-first),Math.abs(z-last));
   const rail=scale.rail;
   if(rail){
     const slots=coverage(b,rail);
     if(slots.length){
       const i=slots[0],j=slots.at(-1);
       first=i+rail.start;last=j+rail.start;
       err=Math.max(Math.abs(x-day),Math.abs(rail.ys[i]-b.y-.5*dy)/dy,
         Math.abs(b.y+b.h-rail.ys[j]-.5*dy)/dy);
     }else err=1;
   }
   return {day:day>=1&&day<=7?day:null,first:first>0&&first<=30?first:null,last:last>0&&last<=30?last:null,loose:err>.22};
 }
 // Read vertical text positions only. Do not interpret a glyph as a
 // period number or assume a label exists for a cropped-out row.
 function markers(rgb,w,h,scale,list){
   const end=Math.floor((scale.left-.012*scale.dx)*w);
   const begin=Math.max(0,Math.floor(end-1.14*scale.dx*w));
   if(end>Math.min(.33*w,w-1)||end-begin<12)return null;
   const bands=[],hist=new Uint32Array(32),luma=new Uint8Array(end-begin);
   let lo=0;
   for(let y=0;y<=h;y++){
     let dark=0;
     if(y<h){
       hist.fill(0);
       for(let x=begin;x<end;x++){
         const k=(y*w+x)*4;
         const v=(rgb[k]*3+rgb[k+1]*6+rgb[k+2])/10;
         luma[x-begin]=v;hist[v>>3]++;
       }
       let bin=0;
       for(let i=1;i<hist.length;i++)if(hist[i]>hist[bin])bin=i;
       const bg=8*bin+4;
       for(let j=0;j<luma.length;j++)if(Math.abs(luma[j]-bg)>45)dark++;
     }
     if(dark>=Math.max(1,luma.length*.015)&&dark<.62*luma.length)continue;
     if(y-lo>=3&&y-lo<h*.095)bands.push({y:(y+lo)/2,h:y-lo});
     lo=y+1;
   }
   if(bands.length<5||bands.length>155)return null;
   const high=mid(bands.map(b=>b.h));
   const text=bands.filter(b=>b.h>=.52*high&&b.h<=1.55*high);
   const equivalent=(x,y)=>Math.abs(x-y)<=Math.max(2,.12*y);
   let best=null,score=0;
   // A period may be marked with a number alone, with start/end times,
   // or with all three stacked. Ignore a possible title and trailing UI.
   for(let n=1;n<=3;n++)for(let skip=0;skip<Math.min(7,text.length);skip++){
     const rows=[];
     for(let i=skip;i+n<=text.length;i+=n){
       const a=text[i],b=text[i+n-1];
       rows.push({y:(a.y+b.y)/2,h:b.y-a.y+(a.h+b.h)/2});
     }
     if(rows.length<5)continue;
     const delta=rows.slice(1).map((r,i)=>r.y-rows[i].y);
     const step=mid(delta);
     if(step<Math.max(high*2.12,.019*h)||step>.19*h)continue;
     if(step<scale.dy*h*.46||step>scale.dy*h*2.4)continue;
     let last=0,breaks=0;
     for(;last<delta.length;last++){
       const d=delta[last];
       if(!equivalent(d,step)&&(d<step||d>step*3||++breaks>3))break;
     }
     if(last<4||last>=30||breaks>last*.36)continue;
     const used=rows.slice(0,last+1);
     if(used.some(b=>b.h>step*.94))continue;
     const rail={ys:used.map(b=>b.y/h),pitch:step/h,start:1};
     const errors=[];
     for(const box of list){
       const ids=coverage(box,rail);
       if(!ids.length||ids.length>6){errors.push(1);continue;}
       const u=rail.ys[ids[0]],v=rail.ys[ids.at(-1)];
       const e=Math.abs((u+v)*.5-cy(box))/rail.pitch;
       const bound=Math.max(Math.abs(u-box.y-.5*rail.pitch),Math.abs(box.y+box.h-v-.5*rail.pitch))/rail.pitch;
       errors.push(Math.max(e,bound*.5));
     }
     if(mid(errors)>.16||errors.filter(x=>x>.26).length>errors.length*.18)continue;
     // Prefer a repeated internal pattern. Two adjacent text bands may
     // form a plausible row even when the true pattern has three bands.
     const height=mid(used.map(r=>r.h));
     const jitter=used.reduce((sum,r)=>sum+Math.abs(r.h-height),0)/(step*used.length);
     const pitchPenalty=Math.abs(Math.log(step/(scale.dy*h)));
     const value=1-errors.reduce((sum,x)=>sum+Math.min(1,x),0)/errors.length+
       (last+1)*n/text.length*.12-breaks*.016-jitter*.55-pitchPenalty*.06;
     if(value>score){score=value;best=rail;}
   }
   return best;
 }
 function infer(list,rgb,w,h){
   if(!list.length)return null;
   const dx=axis(list.map(cx),mid(list.map(b=>b.w))*1.1,.24);
   const top=Math.min(...list.map(b=>b.y)),left=Math.min(...list.map(cx));
   const x0=left-dx/2;
   const days=Math.max(1,Math.round((Math.max(...list.map(cx))-left)/dx)+1);
   const expected=dx>.153?5:7;
   const full=x0<dx*2.7&&expected*dx>.77;
   const start=full?clamp(1+Math.round((x0-Math.max(0,1-expected*dx))/dx),1,Math.max(1,expected-days+1)):1;
   const index=list.indexOf(list.filter(b=>b.y<=top+.15*mid(list.map(b=>b.h))).sort((a,b)=>a.x-b.x)[0]);
   const day=clamp(start+Math.round((cx(list[index])-left)/dx),1,7);
   const count=clamp(Math.round(list[index].h/mid(list.map(b=>b.h))*2),1,6);
   const scale=calibrate(list,index,day,1,count);
   const rail=rgb&&markers(rgb,w,h,scale,list);
   if(rail){
     scale.rail=rail;scale.top=rail.ys[0]-rail.pitch/2;scale.dy=rail.pitch;
     const pos=locate(list[index],scale);
     return {index,day,first:pos.first,last:pos.last,scale};
   }
   return {index,day,first:1,last:count,scale};
 }
 return {fields,boxes,infer,calibrate,locate,fromHere,overlap,area};
})();
if(typeof module!=='undefined')module.exports=GridDetector;
