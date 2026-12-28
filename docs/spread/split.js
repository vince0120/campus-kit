'use strict';
// All ratios are in the visible, upright PDF.js viewport after any user
// rotation. Source indices are zero based. Exported page numbers start at 1.
const SplitPlan=(()=>{
 const clamp=(x,lo,hi)=>Math.max(lo,Math.min(hi,x));
 const check=(ok,code='file')=>{if(!ok)throw Object.assign(Error(code),{code});};
 const eps=1e-7;
 const round=x=>Math.round(x*10000)/10000;
 const sizeOK=(w,h)=>Number.isFinite(w+h)&&Math.min(w,h)>=12&&Math.max(w,h)<=14400&&Math.max(w/h,h/w)<=12;
 function gray(data,w,h){
   const values=new Uint8Array(w*h);
   for(let i=0,j=0;i<values.length;i++,j+=4)
     values[i]=(77*data[j]+150*data[j+1]+29*data[j+2])>>8;
   return values;
 }
 const median=list=>list.slice().sort((a,b)=>a-b)[Math.floor(list.length/2)];
 // On a copy stand the book can fill just the bottom half of the image.
 // Locate the long bright band first. Rulers and color cards are shorter.
 // Its edges give an independent hint about where the binding should be.
 function backdrop(lum,w,h){
   const start=Math.floor(w*.17),end=w-start;
   const runs=[];
   let a=-1,last=-1;
   for(let y=0;y<h;y++){
     let lit=0;
     for(let x=start;x<end;x++)if(lum[y*w+x]>=118)lit++;
     if(lit>.55*(end-start)){
       if(a<0||y-last>Math.max(4,.017*h)){
         if(a>=0)runs.push([a,last]);a=y;
       }
       last=y;
     }
   }
   if(a>=0)runs.push([a,last]);
   const band=runs.sort((a,b)=>b[1]-b[0]-(a[1]-a[0]))[0];
   if(!band)return null;
   const [top,bottom]=band,dy=bottom-top;
   if(dy<h*.24||dy>h*.982)return null;
   const y0=top+Math.ceil(dy*.069),y1=bottom-Math.ceil(dy*.069);
   const bright=new Float64Array(w);
   for(let x=0;x<w;x++){
     for(let y=y0;y<=y1;y++)if(lum[y*w+x]>112)bright[x]++;
     bright[x]/=y1-y0+1;
   }
   // Ignore minor dark lines inside the book. A genuine edge has a dark
   // band on one side and a consistently bright interior on the other.
   const edge=sign=>{
     const n=Math.ceil(w*.009);
     const v=i=>bright[sign>0?i:w-1-i]||0;
     for(let i=Math.floor(w*.32);i>=n;i--){
       if(v(i)<.46)continue;
       let outside=0,inside=0;
       for(let k=0;k<n;k++){outside+=v(i-1-k);inside+=v(i+k);}
       if(outside<n*.29&&inside>n*.39&&inside-outside>n*.24)return sign>0?i:w-i;
     }
     return null;
   };
   const l=edge(1),r=edge(-1);
   if(!l||!r||r-l<.59*w||(r-l)/dy<1.03)return null;
   const outside=[];
   for(let y=y0;y<=y1;y+=3)for(const x of [l-Math.floor(w*.01),r+Math.floor(w*.01)-1])
     if(x>=0&&x<w)outside.push(lum[y*w+x]);
   // A gray background with text running off an edge is often a partial
   // scan. Do not infer two complete pages from an interior frame.
   if(!outside.length||median(outside)>100)return null;
   const center=(l+r)/2;
   const frame=[clamp(l/w-.022,0,1),clamp(top/h-.03,0,1),
     clamp(r/w+.022,0,1),clamp(bottom/h+.03,0,1)].map(round);
   // A printed vertical border may be darker than the actual crease. Look
   // near the physical middle for a persistent shadow in strips down the page.
   const span=Math.ceil(w*.021);
   let best=null;
   for(let x=Math.ceil(center-.039*w);x<=center+.039*w;x++){
     const stats=[];
     for(let k=0;k<15;k++){
       let diff=0,n=0;
       const inset=Math.ceil(dy*.02),begin=top+inset,end=bottom-inset;
       for(let y=begin+Math.floor((end-begin)*k/15);y<begin+(end-begin)*(k+1)/15;y++){
         const j=y*w+x;
         const t=(lum[j-1]+2*lum[j]+lum[j+1])/4;
         const sides=Math.max(lum[j-span],lum[j+span]);
         diff+=sides-t;n++;
       }
       if(n)stats.push(diff/n);
     }
     // A border of the text block usually stops well before the page ends.
     // A crease often survives in the top and bottom margins.
     const ends=Math.min(stats[0],stats[14]);
     stats.sort((a,b)=>a-b);
     const weight=.55*stats[1]+.12*median(stats)+.33*ends;
     const score=weight-530*Math.abs(x-center)/w;
     if(!best||score>best.score)best={x,weight,score};
   }
   const visible=best?.score>8&&best.weight>12;
   const cut=round((visible?best.x:center)/w);
   if(cut<.32||cut>.68)return null;
   return {mode:visible?'both':'whole',kind:visible?'book':'backdrop',cut,pending:!visible,frame};
 }
 function analyze(lum,w,h){
   check(lum.length===w*h&&Number.isInteger(w)&&Number.isInteger(h)&&Math.min(w,h)>=8,'dimensions');
   const whole=(kind,pending=true,cut=.5)=>({mode:'whole',kind,pending,cut:round(cut)});
   // Missing oversized images can also look empty on upright *single*
   // pages. Ask for review before trusting the orientation shortcut.
   let tinted=0;
   for(let i=0;i<lum.length&&tinted<32;i++)if(lum[i]<242)tinted++;
   if(tinted<32)return whole('blank');
   if(w/h<1.04)return whole('portrait',false);
   if(w<100||h<72)return whole('narrow');
   const photo=backdrop(lum,w,h);
   if(photo)return photo;
   // Estimate the page background from its light areas. Ignore thin scan
   // borders so black edges cannot dominate the interior ink statistics.
   const y0=Math.floor(h*.064),y1=h-y0,H=y1-y0,margin=Math.floor(w*.048);
   const hist=new Uint32Array(256);
   for(let y=y0;y<y1;y++)for(let x=margin;x<w-margin;x++)hist[lum[y*w+x]]++;
   let paper=255,light=0;
   while(paper>0&&(light+=hist[paper])<.19*H*(w-2*margin))paper--;
   const threshold=Math.max(35,paper-44);
   const ink=new Float64Array(w),magnitude=new Float64Array(w),edge=new Float64Array(w);
   for(let x=margin;x<w-margin;x++){
     let dark=0,shading=0,texture=0;
     for(let y=y0;y<y1;y++){
       const i=y*w+x,v=lum[i];
       if(v<threshold)dark++;
       shading+=Math.max(0,paper-v);
       if(Math.abs(v-lum[i+w])>29)texture++;
     }
     ink[x]=dark/H;magnitude[x]=shading/(255*H);edge[x]=texture/H;
   }
   const mean=(arr,from,to)=>{
     const l=clamp(Math.floor(from),0,w),r=clamp(Math.ceil(to),0,w);
     if(r<=l)return 0;
     let total=0;for(let i=l;i<r;i++)total+=arr[i];
     return total/(r-l);
   };
   if(paper<130)return whole('dark');
   if(mean(ink,margin,w-margin)<.003)return whole('blank');
   const lo=Math.floor(w*.325),hi=w-lo;
   const bilateral=x=>Math.min(mean(edge,.08*w,x-w*.035),mean(edge,x+w*.035,w*.92))>.007;
   // A binding shadow persists across rows even in an unprinted margin.
   // Compare it to adjacent bands to reject a broad photograph or gray paper.
   let ridge=null;
   for(let i=lo;i<=hi;i++){
     const center=mean(magnitude,i-1,i+2);
     const bg=Math.max(mean(magnitude,i-w*.073,i-w*.035),mean(magnitude,i+w*.035,i+w*.073));
     const contrast=center-bg;
     const line=mean(ink,i-1,i+2),rough=mean(edge,i-1,i+2);
     if(contrast<.15||line<.62||rough>.16)continue;
     const score=contrast-.75*rough-.34*Math.abs(i/w-.5);
     if(!ridge||score>ridge.score)ridge={score,center,bg,i};
   }
   if(ridge){
     const {center,bg,i}=ridge;
     const required=bg+(center-bg)*.62;
     let l=i,r=i;
     while(l>lo&&magnitude[l-1]>=required)l--;
     while(r<hi&&magnitude[r+1]>=required)r++;
     const mid=(l+r+1)/2,cut=round(mid/w);
     const width=(r-l+1)/w;
     const ok=width>=.004&&width<.09&&bilateral(mid)&&
       Math.abs(cut-.5)<.132&&w/h<2.25;
     if(ok)return {mode:'both',cut,kind:'binding',pending:false};
     return whole('uncertain',true,cut);
   }
   // Find a run of quiet columns bounded on both sides by printed material.
   // Repeated full-height interruptions or sparse pages require a human.
   const quiet=x=>mean(ink,x-1,x+2)<.013&&mean(edge,x-1,x+2)<.019;
   const candidates=[];
   for(let x=Math.floor(w*.22);x<.78*w;){
     if(!quiet(x)){x++;continue;}
     const start=x;
     while(x<w*.78&&quiet(x))x++;
     const end=x,width=(end-start)/w,mid=(start+end)/2;
     if(mid<lo||mid>hi||width<.011||width>.29)continue;
     const activity=Math.min(mean(edge,start-.085*w,start),mean(edge,end,end+.085*w));
     if(activity<.012||!bilateral(mid))continue;
     const score=Math.min(width,.16)+Math.min(.05,activity*.55)-Math.abs(mid/w-.5)*.32;
     candidates.push({score,width,mid});
   }
   candidates.sort((a,b)=>b.score-a.score);
   const winner=candidates[0];
   if(!winner)return whole('uncertain');
   const cut=round(winner.mid/w);
   const clear=!candidates[1]||winner.score-candidates[1].score>.02;
   if(!clear||winner.width<.023||winner.width>.235||Math.abs(cut-.5)>.13||w/h>2.25)
     return whole('uncertain',true,cut);
   return {mode:'both',cut,kind:'gap',pending:false};
 }
 const modes=['whole','both','left','right','skip'];
 const full=[0,0,1,1];
 const crop=p=>p.box||full;
 function validate(p){
   check(sizeOK(p.w,p.h),'dimensions');
   check(modes.includes(p.mode)&&Number.isInteger(p.turn)&&[0,90,180,270].includes(p.turn),'settings');
   check(Number.isFinite(p.cut)&&p.cut>=.15&&p.cut<=.85,'cut');
   const box=crop(p);
   check(Array.isArray(box)&&box.length===4&&Array.from(box).every(x=>Number.isFinite(x)&&x>=0&&x<=1),'trim');
   const [l,t,r,b]=box;
   check(r-l>=.18-eps&&b-t>=.18-eps,'trim');
   if(p.mode!=='whole'&&p.mode!=='skip')check(p.cut-l>=.04-eps&&r-p.cut>=.04-eps,'cut');
 }
 function pages(rows,rtl=false){
   const out=[];
   rows.forEach((p,i)=>{
     validate(p);
     if(p.mode==='skip')return;
     const [l,t,r,b]=crop(p);
     const split=p.cut*p.w,left={left:l*p.w,width:split-l*p.w,side:'left'},right={left:split,width:r*p.w-split,side:'right'};
     let parts;
     switch(p.mode){
       case 'whole':parts=[{left:l*p.w,width:(r-l)*p.w,side:'whole'}];break;
       case 'both':parts=rtl?[right,left]:[left,right];break;
       default:parts=[p.mode==='left'?left:right];
     }
     for(const part of parts){
       check(part.width>eps,'dimensions');
       out.push({...part,source:i,n:out.length+1,top:t*p.h,height:(b-t)*p.h,turn:p.turn});
     }
   });
   return out;
 }
 function range(text,n){
   check(typeof text==='string'&&text.length<2400&&Number.isInteger(n)&&n>=1&&n<=1000,'range');
   const out=new Set();
   for(const token of text.trim().replace(/[，、]/g,',').split(',')){
     const m=token.match(/^\s*([1-9]\d{0,3})(?:\s*[-–]\s*([1-9]\d{0,3}))?\s*$/);
     check(m,'range');
     const a=Number(m[1]),b=Number(m[2]||a);
     check(a<=b&&b<=n,'range');
     for(let i=a-1;i<b;i++)out.add(i);
   }
   return [...out].sort((a,b)=>a-b);
 }
 function csv(items){
   return '\ufeffoutput,source,part,turn_clockwise,left_pt,top_pt,width_pt,height_pt\r\n'+
     items.map(q=>[q.n,q.source+1,q.side,q.turn,...[q.left,q.top,q.width,q.height].map(round)].join(',')).join('\r\n')+'\r\n';
 }
 return {clamp,check,sizeOK,round,gray,analyze,validate,modes,crop,pages,range,csv};
})();
if(typeof module!=='undefined')module.exports=SplitPlan;
