'use strict';
const GridRead=(()=>{
 const {check,clamp}=ScanIndex,S=ScanFiles;
 function cut(src,b,margin=0){
   const l=Math.max(0,Math.round(src.width*(b.x-margin*b.w))),u=Math.max(0,Math.round(src.height*(b.y-margin*b.h)));
   const r=Math.min(src.width,Math.round(src.width*(b.x+(1+margin)*b.w))),d=Math.min(src.height,Math.round(src.height*(b.y+(1+margin)*b.h)));
   check(r-l>=12&&d-u>=10,'small');
   const v=S.make(r-l,d-u);
   v.ctx.drawImage(src,-l,-u);
   return v.canvas;
 }
 function prepare(src,b){
   // Compare glyphs against the median interior luminance of each card.
   // The row heights set the scale for both light and dark timetables.
   const img=cut(src,b),w=img.width,h=img.height;
   const ctx=img.getContext('2d'),pixels=ctx.getImageData(0,0,w,h);
   const {data}=pixels;
   const offset=Math.max(1,Math.round(w*.04));
   const lum=new Uint8Array(w*h),hist=new Uint32Array(256);
   const top=Math.max(1,Math.round(Math.min(h,w)*.04)),bottom=h-top;
   for(let i=0;i<lum.length;i++){
     const j=i*4;lum[i]=(data[j]*77+data[j+1]*150+data[j+2]*29)>>8;
   }
   let n=0;
   for(let y=top;y<bottom;y++)for(let x=offset;x<w-offset;x++){hist[lum[y*w+x]]++;n++;}
   function percentile(p){
     let count=0;
     for(let i=0;i<hist.length;i++){count+=hist[i];if(count>=p*n)return i;}
     return 255;
   }
   const bg=percentile(.5),low=bg-percentile(.02),high=percentile(.98)-bg;
   const bright=high>low,range=Math.max(35,bright?high:low);
   const rows=[];
   let start=-1,last=-1;
   const finish=()=>{
     if(start>=0&&last-start>=3)rows.push([start,last+1]);
     start=-1;last=-1;
   };
   for(let y=0;y<h;y++){
     let ink=0;
     for(let x=0;x<w;x++){
       const i=y*w+x;
       const diff=(bright?lum[i]-bg:bg-lum[i]);
       const v=x>=offset&&x<w-offset&&y>=top&&y<bottom?clamp(Math.round(290-360*diff/range),0,255):255;
       data[i*4]=data[i*4+1]=data[i*4+2]=v;
       if(v<155)ink++;
     }
     if(ink>=Math.max(2,w*.02)&&ink<=w*.88){
       if(start<0)start=y;
       last=y;
     }else if(start>=0&&y-last>=2)finish();
   }
   finish();
   ctx.putImageData(pixels,0,0);
   const heights=rows.map(([a,z])=>z-a).sort((l,r)=>l-r);
   const median=heights[Math.floor(heights.length/2)]||30;
   const ratio=Math.min(clamp(31/median,.5,4),1800/Math.max(w,h));
   const target=S.make(Math.round(w*ratio)+32,Math.round(h*ratio)+32);
   target.ctx.drawImage(img,16,16,target.canvas.width-32,target.canvas.height-32);
   S.free(img);
   return target.canvas;
 }
 async function read(src,b,engine,lang){
   const input=prepare(src,b);
   try{
     await engine.boot(lang);
     const tsv=await engine.read(input,6);
     const lines=ScanIndex.parse(tsv,{w:input.width,h:input.height});
     return lines.map(l=>({text:l.text,score:l.score,low:l.low,box:l.box}));
   }finally{S.free(input);}
 }
 async function alternative(src,b,engine,lines,room){
   const compact=v=>v.normalize('NFKC').replace(/\s/g,'');
   const code=v=>/^(?=[a-z0-9-]{2,14}$)[a-z]{0,4}-?\d{2,6}[a-z]?$/i.test(v);
   const row=lines.find(l=>{
     const token=compact(l.text);
     return l.box&&code(token)&&room.includes(token);
   });
   await engine.boot('eng');
   if(row){
     // Use exactly the glyphs of a standalone room token. Keep building
     // names and other lines. Always offer a choice, never auto-correct.
     const input=prepare(src,b);
     try{
       const rect=row.box;
       const w=Math.round(rect.w*input.width),h=Math.round(rect.h*input.height);
       const x=Math.round(rect.x*input.width),y=Math.round(rect.y*input.height);
       const padding=14,edge=Math.min(4,Math.floor(.09*h));
       const sample=S.make(w+2*padding,h+2*padding);
       try{
         sample.ctx.drawImage(input,x-edge,y-edge,w+2*edge,h+2*edge,
           padding-edge,padding-edge,w+2*edge,h+2*edge);
         const text=ScanIndex.parse(await engine.read(sample.canvas,7),{w:sample.canvas.width,h:sample.canvas.height});
         const word=compact(text.map(l=>l.text).join(''));
         if(code(word)&&word!==compact(row.text)){
           const alt=room.replace(compact(row.text),word);
           if(alt.length<=128)return alt;
         }
       }finally{S.free(sample.canvas);}
     }finally{S.free(input);}
   }
   if(!/^[a-z0-9 -]{2,16}$/i.test(room))return '';
   const pick=GridModel.suggest(await read(src,b,engine,'eng')).room;
   return code(compact(pick))&&pick!==room?pick:'';
 }
 return {cut,prepare,read,alternative};
})();
