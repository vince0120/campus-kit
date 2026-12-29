'use strict';
const path=require('node:path'),a=require('node:assert/strict');
const {chromium}=require('playwright');
(async()=>{
 const b=await chromium.launch({channel:process.env.CHANNEL||undefined});
 try{
   const p=await b.newPage({offline:true}),errors=[];
   p.on('pageerror',e=>errors.push(e.message));p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push('network');});
   await p.goto(require('node:url').pathToFileURL(path.resolve('dist/CampusKit-backrow.html')).href);
   await p.waitForSelector('#work[data-ready=yes]');
   const trial=await p.evaluate(async()=>{
     const {PDFDocument,StandardFonts,rgb,degrees}=PDFLib;
     const d=await PDFDocument.create(),font=await d.embedFont(StandardFonts.Helvetica);
     for(const rot of [0,90,180,270]){
       const page=d.addPage([1000,620]);
       page.setCropBox(20,40,960,540);page.setRotation(degrees(rot));
       page.drawRectangle({x:415,y:387,width:136,height:28,color:rgb(.98,.12,.12)});
       page.drawText('DATA 218',{x:430,y:396,size:11,font});
       page.drawRectangle({x:80,y:50,width:120,height:65,color:rgb(.14,.56,.26)});
     }
     const data=await d.save();const book=await RowMedia.load(new File([data],'rotations.pdf',{type:'application/pdf'}));
     const list=[],rows=[],s=RowGeometry.screen(RowGeometry.base);
     const count=c=>{
       const pixels=c.getContext('2d').getImageData(0,0,c.width,c.height).data;
       let red=0,green=0,black=0;
       for(let i=0;i<pixels.length;i+=4){
         if(pixels[i]>215&&pixels[i+1]<65)red++;
         if(pixels[i]<60&&pixels[i+1]>112)green++;
         if(pixels[i]<15&&pixels[i+1]<15&&pixels[i+2]<15)black++;
       }
       return [red,green,black];
     };
     for(const [index,v] of book.pages.entries()){
       const area=RowGeometry.focus(v,s,v.runs[0]);
       const raw=await RowMedia.surface(v,s);const z=await RowMedia.surface(v,s,area);
       list.push({index,area});
       rows.push([index,v.w,v.h,v.runs[0].em,RowGeometry.project(v,s,area).gain,count(raw),count(z)]);
       RowMedia.release(z);RowMedia.release(raw);
     }
     const pdf=await RowMedia.pdf(book,list,s);const review=await RowMedia.load(new File([pdf],'check.pdf'));
     const check=[];
     for(const page of review.pages){
       const c=await RowMedia.surface(page,s);check.push(count(c));RowMedia.release(c);
     }
     await RowMedia.dispose(book);await RowMedia.dispose(review);
     return {rows,bytes:pdf.size,check};
   });
   console.log(JSON.stringify(trial));
   a.equal(trial.rows.length,4);a.equal(trial.check.length,8);
   for(const [idx,w,h,em,gain,x,y] of trial.rows){
     a.ok(gain>=1.99);a.ok(x[0]>0&&x[1]>0&&x[2]>0);a.ok(y[0]>x[0]&&y[1]===0&&y[2]>x[2]);
     a.ok(trial.check[idx*2][1]>0&&trial.check[idx*2+1][0]>0&&trial.check[idx*2+1][1]===0);
   }
   a.deepEqual(errors,[]);
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
