'use strict';
// Local stress test for Oxford VGG Affine Covariant Features.
// Supply an extracted root with bikes/img1.ppm, bikes/H1to2p etc.
// No dataset copies are distributed with CampusKit.
const fs=require('node:fs/promises'),path=require('node:path'),{chromium}=require('playwright'),assert=require('node:assert/strict');
function pnm(bytes){
 let cursor=0;
 function token(){
   while(cursor<bytes.length){
     if(bytes[cursor]===35){while(cursor<bytes.length&&bytes[cursor]!==10)cursor++;}
     else if(bytes[cursor]<=32)cursor++;else break;
   }
   const start=cursor;
   while(cursor<bytes.length&&bytes[cursor]>32)cursor++;
   return bytes.toString('ascii',start,cursor);
 }
 const fmt=token(),w=Number(token()),h=Number(token()),max=Number(token());
 assert(['P6','P5'].includes(fmt));assert(max===255&&w>0&&h>0);
 const rgb=fmt==='P6',raw=bytes.subarray(cursor+1);
 assert.equal(raw.length,w*h*(rgb?3:1));
 return {rgb,w,h,b64:raw.toString('base64')};
}
(async()=>{
 const dir=process.argv[2];
 if(!dir)throw Error('Expected local VGG image sequence folder');
 const sets=['bikes','trees','leuven','ubc','graf','wall','bark','boat'];
 const browser=await chromium.launch({channel:process.env.CHANNEL||undefined});
 try{
   const p=await browser.newPage();await p.context().setOffline(true);
   for(const s of ['bind/engine','collect/zip','scrub/inspect','scrub/render','burst/group','burst/detail','burst/choices','burst/files'])
     await p.addScriptTag({path:'docs/'+s+'.js'});
   await p.evaluate(()=>{window.sets=[];});
   for(const set of sets){
     const rows=[];
     for(let i=1;i<=6;i++){
       const image=pnm(await fs.readFile(path.join(dir,set,'img'+i+(set==='boat'?'.pgm':'.ppm'))));
       const H=i===1?[]:(await fs.readFile(path.join(dir,set,'H1to'+i+'p'),'utf8')).trim().split(/\s+/).map(Number);
       assert(i===1||H.length===9);
       rows.push({...image,H});
     }
     await p.evaluate(async({rows,set})=>{
       const items=[];
       for(const src of rows){
         const {rgb,w,h,b64,H}=src,buf=atob(b64);
         const canvas=BurstFiles.canvas(w,h),ctx=canvas.getContext('2d');
         const pixels=ctx.createImageData(w,h);
         for(let i=0;i<w*h;i++){
           for(let k=0;k<3;k++)pixels.data[4*i+k]=buf.charCodeAt(rgb?3*i+k:i);
           pixels.data[4*i+3]=255;
         }
         ctx.putImageData(pixels,0,0);
         const file=await new Promise(r=>canvas.toBlob(r,'image/png'));
         items.push({...await BurstFiles.inspect(file,items.length),set,H});
       }
       window.sets.push(items);
     },{set,rows});
   }
   const result=await p.evaluate(async()=>{
     const items=window.sets.flat(),matrix=await BurstGroup.matrix(items);
     const groups=BurstGroup.groups(matrix,.83);
     const wrong=groups.filter(g=>new Set(g.map(i=>items[i].set)).size>1);
     const rows=[];
     for(const [t,series] of window.sets.entries()){
       const left=series[0],A=await BurstFiles.bitmap(left),errors=[];
       let tries=0;
       for(const [j,right] of series.entries()){
         if(!j)continue;
         const B=await BurstFiles.bitmap(right);
         const h=right.H,guess=matrix[t*6][t*6+j];
         for(const u of [.3,.5,.7])for(const v of [.3,.5,.7]){
           const x=u*left.w,y=v*left.h,d=h[6]*x+h[7]*y+h[8];
           const px=(h[0]*x+h[1]*y+h[2])/d,py=(h[3]*x+h[4]*y+h[5])/d;
           if(px<0||py<0||px>=right.w||py>=right.h)continue;
           tries++;
           const r=BurstDetail.align(A,B,{x:u,y:v},{x:u+guess.dx,y:v+guess.dy});
           if(r.ok)errors.push(Math.hypot(r.target.x*B.width-px,r.target.y*B.height-py));
         }
         B.close();
       }
       A.close();errors.sort((a,b)=>a-b);
       const parts=groups.map(g=>g.filter(i=>items[i].set===left.set)).filter(g=>g.length);
       rows.push({name:left.set,parts:parts.map(g=>g.length).join('+'),pairs:parts.reduce((n,g)=>n+g.length*(g.length-1)/2,0),
         tries,matched:errors.length,within3:errors.filter(e=>e<=3).length,median:errors[Math.floor(errors.length/2)]?.toFixed(2),max:errors.at(-1)?.toFixed(2)});
     }
     return {wrong,rows};
   });
   console.log(browser.version(),'Mixed groups',result.wrong);
   console.table(result.rows);
 }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
