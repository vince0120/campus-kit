'use strict';
// Run from the repo root after building dist. Inspect actual PDF JPEG objects,
// then shrink invitation PNGs with Canvas before attempting to read their QR.
const a=require('node:assert/strict'),{chromium}=require('playwright');
const fs=require('node:fs'),path=require('node:path');
(async()=>{
 const b=await chromium.launch({channel:process.env.CHANNEL||undefined});
 try{
   const p=await b.newPage({offline:true}),errors=[];
   p.on('pageerror',e=>errors.push(e.message));p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push('network');});
   await p.goto(require('node:url').pathToFileURL(path.resolve('dist/CampusKit-loop.html')).href);
   await p.waitForSelector('#work[data-ready=yes]');
   const result=await p.evaluate(async()=>{
     const X=LoopExamples,P=LoopPaper,{PDFDocument,PDFName}=PDFLib;
     const check=(ok,msg)=>{if(!ok)throw Error(msg);};
     const dst=(w,h)=>LoopInk.canvas(w,h);
     const load=async(canvas,type='image/png')=>createImageBitmap(await P.blob(canvas,type));
     const read=(c,x,y,w,h,url)=>{
       const data=c.getImageData(x,y,w,h);
       const scan=LinkCards.decode({rgba:data.data,w,h});
       return LinkCards.matches(scan,url);
     };
     const pdfs=[],images=[],pictures=[],failed=[];
     let raster=0;
     for(const name of X.names)for(const en of [false,true]){
       const d=X.sample(name,en);
       for(const size of ['A4','Letter'])for(const kind of ['cards','poster','key','slips']){
         const cfg={size,kind,en,teams:17},bytes=await P.pdf(d,cfg);
         const book=await PDFDocument.load(bytes),pages=book.getPageCount();
         const expected=kind==='poster'?d.items.length:kind==='slips'?3:2;
         check(pages===expected,'page count');
         let decoded=0;
         for(const [i,page] of book.getPages().entries()){
           check(Math.abs(page.getWidth()-(size==='A4'?595.28:612))<.01,'size');
           const xobj=page.node.Resources().lookup(PDFName.of('XObject'));
           const objects=xobj.entries().map(([,r])=>book.context.lookup(r));
           check(objects.length===1&&objects[0].dict.get(PDFName.of('Filter')).toString()==='/DCTDecode','PDF image stream');
           const img=await createImageBitmap(new Blob([objects[0].contents],{type:'image/jpeg'}));
           const c=dst(img.width,img.height);
           c.drawImage(img,0,0);img.close();raster++;
           const {marks,canvas}=P.draw(d,cfg,i);
           check(canvas.width===c.canvas.width&&canvas.height===c.canvas.height,'dimensions');
           canvas.width=1;
           for(const m of marks){
             const station=decoded++,wanted=X.invite(name,1,station,en);
             check(read(c,m.x,m.y,m.w,m.w,wanted),'code in '+[name,kind,size,en,station]);
           }
           c.canvas.width=1;
         }
         check(decoded===(['cards','poster'].includes(kind)?d.items.length:0),'unexpected code count');
         pdfs.push({kind,size,pages,decoded});
       }
       for(let i=0;i<d.items.length;i++){
         const {canvas,mark}=LoopInvite.draw(d,i,en),img=await load(canvas);
         const widths=i===0&&name==='morning'?[1440,960,768,660,540,414,390,360,320]:[1440,768,540];
         for(const w of widths){
           const h=Math.round(w*img.height/img.width),c=dst(w,h);
           c.imageSmoothingQuality='high';c.drawImage(img,0,0,w,h);
           if(!read(c,0,0,w,h,mark.url))failed.push({name,en,i,w});
           images.push(w);
         }
         img.close();
         if(i===0&&name==='morning')pictures.push(canvas.toDataURL());
       }
     }
     const long=LoopSet.make('社'.repeat(42),LoopRoute.ids(24).map((_,i)=>({
       q:('题'.repeat(180)+i).slice(-180),a:('答'.repeat(36)+i).slice(-36),why:'详'.repeat(220)})));
     let extreme=0;
     for(const kind of ['cards','poster','slips','key'])for(const size of ['A4','Letter']){
       const cfg={kind,size,teams:48,en:true};
       for(let i=0;i<P.count(long,kind,48);i++){
         const {canvas,marks}=P.draw(long,cfg,i);canvas.width=1;
         check(!marks.length,'No preset code on custom sheets');extreme++;
       }
     }
     return {pdfs:pdfs.length,pages:raster,codes:pdfs.reduce((s,z)=>s+z.decoded,0),images:images.length,failed,pictures,extreme};
   });
   a.deepEqual(errors,[]);
   const {pictures,...info}=result;console.log(JSON.stringify(info));
   a.equal(info.codes,112);a.deepEqual(info.failed,[]);
   if(process.argv.includes('--write')){
     for(const [i,s] of pictures.entries())fs.writeFileSync('research/loop-invite'+(i?'-en':'')+'.png',Buffer.from(s.split(',')[1],'base64'));
   }
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
