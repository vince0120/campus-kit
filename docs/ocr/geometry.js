'use strict';
const ScanGeometry=((ScanIndex)=>{
 const {check}=ScanIndex;
 const defaults=()=>({turn:0,tilt:0,zone:[0,0,1,1],layout:'block',split:.5,lang:'chi_sim+eng'});
 function validate(o){
   check(o&&[0,90,180,270].includes(o.turn)&&Number.isFinite(o.tilt)&&Math.abs(o.tilt)<=5,'turn');
   check(['block','auto','dual','sparse','line'].includes(o.layout)&&Number.isFinite(o.split)&&o.split>=.2&&o.split<=.8,'layout');
   check(['chi_sim+eng','eng','chi_sim'].includes(o.lang),'language');
   check(Array.isArray(o.zone)&&o.zone.length===4&&Array.from(o.zone).every(x=>Number.isFinite(x)&&x>=0&&x<=1),'box');
   const [l,t,r,b]=o.zone;check(r-l>=.035&&b-t>=.012,'box');
 }
 function rectangles(opts,w,h){
   validate(opts);
   const [l,t,r,b]=opts.zone;
   const x=Math.round(w*l),y=Math.round(h*t),width=Math.round(w*r)-x,height=Math.round(h*b)-y;
   check(width>=24&&height>=14,'box');
   const left={x,y,w:width,h:height,width:w,height:h};
   return ScanIndex.columns(left,opts.layout==='dual'?opts.split:null);
 }
 function size(w,h,angle){
   const a=Math.abs(angle*Math.PI/180),c=Math.cos(a),s=Math.sin(a);
   return [Math.ceil(w*c+h*s-1e-8),Math.ceil(h*c+w*s-1e-8)];
 }
 // The horizontal projection should concentrate when printed baselines
 // are level. Use high-contrast pixels and compare several nearby slopes.
 function angle(rgba,w,h){
   check(rgba.length===4*w*h&&w*h<=1600000,'image');
   if(w<120||h<56)return 0;
   const hist=new Uint32Array(256),lum=new Uint8Array(w*h);
   for(let j=0;j<w*h;j++){
     const i=4*j,k=(77*rgba[i]+150*rgba[i+1]+29*rgba[i+2])>>8;
     lum[j]=k;hist[k]++;
   }
   let mid=0,n=0;
   while(mid<255&&(n+=hist[mid])<w*h*.5)mid++;
   const polarity=mid<120?-1:1;
   const coords=[];
   const x0=Math.ceil(w*.04),y0=Math.ceil(h*.035);
   for(let y=y0;y<h-y0;y++)for(let x=x0;x<w-x0;x++){
     const i=y*w+x,k=lum[i];
     if((mid-k)*polarity<54)continue;
     if(Math.max(Math.abs(lum[i-w]-k),Math.abs(lum[i+w]-k))<40)continue;
     coords.push(x-w/2,y);
   }
   if(coords.length<260||coords.length>w*h*.57)return 0;
   const margin=Math.ceil(w*.062)+3;
   const bins=new Float64Array(h+margin*2);
   const stride=2*Math.max(1,Math.ceil(coords.length/72000));
   const power=d=>{
     const a=Math.tan(d*Math.PI/180);bins.fill(0);
     for(let i=0;i<coords.length;i+=stride){
       const y=coords[i+1]+a*coords[i]+margin;
       const j=Math.floor(y),frac=y-j;
       bins[j]+=1-frac;bins[j+1]+=frac;
     }
     let e=0;
     for(let i=1;i<bins.length-1;i++){
       const level=(bins[i-1]+2*bins[i]+bins[i+1])/4;
       // Grow linearly past the cutoff. A hard cap would give a *higher*
       // score when a thick baseline is smeared across neighboring bins.
       const cap=w*.16;
       e+=level<=cap?level*level:cap*(2*level-cap);
     }
     return e;
   };
   const zero=power(0);
   let best=0,high=zero;
   for(let i=-20;i<=20;i++){
     const score=power(i*.25);
     if(score>high){best=i*.25;high=score;}
   }
   const seed=best;
   for(let i=-4;i<=4;i++){
     const d=seed+i*.05;if(Math.abs(d)>5)continue;
     const score=power(d);if(score>high){best=d;high=score;}
   }
   return high>1.085*zero&&Math.abs(best)>.18&&Math.abs(best)<4.99?Math.round(best*20)/20:0;
 }
 // Estimate the common printed line height from horizontal ink bands.
 // Ignore solid margins, tiny dots and tall figures. Uniform background
 // regions contribute no useful evidence about the appropriate scale.
 function lineHeight(rgba,w,h){
   check(rgba.length===4*w*h,'image');
   const hist=new Uint32Array(256),lum=new Uint8Array(w*h);
   for(let j=0;j<w*h;j++){
     const i=4*j;lum[j]=(rgba[i]+2*rgba[i+1]+rgba[i+2])>>2;hist[lum[j]]++;
   }
   let paper=0,n=0;while(paper<255&&(n+=hist[paper])<w*h*.57)paper++;
   const dark=paper<120,heights=[];
   let start=-1,last=-1;
   const finish=()=>{
     const length=last-start+1;
     if(start>=0&&length>=5&&length<=144)heights.push(length);
     start=-1;
   };
   for(let y=0;y<h;y++){
     let ink=0;
     for(let i=y*w;i<(y+1)*w;i++)if(dark?lum[i]>paper+63:lum[i]<paper-63)ink++;
     if(ink>=Math.max(2,w*.009)&&ink<.85*w){
       if(start<0)start=y;
       last=y;
     }else if(start>=0&&y-last>=2)finish();
   }
   finish();heights.sort((a,b)=>a-b);
   return heights.length?heights[Math.floor(heights.length/2)]:0;
 }
 function scale(ink,w,h){
   const s=ink&&ink<20?28/ink:ink>42?34/ink:1;
   return Math.min(Math.max(.45,Math.min(s,2.55)),3280/Math.max(w,h),Math.sqrt(7400000/(w*h)));
 }
 return {defaults,validate,rectangles,angle,size,lineHeight,scale};
})(typeof module!=='undefined'?require('./indexer.js'):ScanIndex);
if(typeof module!=='undefined')module.exports=ScanGeometry;
