'use strict';
// The parent script supplies a transient manifest of image files and
// normalized paragraph boxes. No benchmark text is passed to the engine.
const fs=require('node:fs/promises'),path=require('node:path'),{pathToFileURL}=require('node:url');
const {chromium}=require('playwright');
(async()=>{
 const work=process.argv[2];
 if(!work)throw Error('Run python scripts/eval-ocr.py with a local dataset.');
 const entries=JSON.parse(await fs.readFile(path.join(work,'input.json'),'utf8'));
 const b=await chromium.launch({channel:process.env.CHANNEL||undefined});
 try{
   const p=await b.newPage();
   await p.context().setOffline(true);
   await p.goto(pathToFileURL(path.resolve(work,'blank.html')).href);
   const root=path.resolve(__dirname,'../docs/ocr');
   for(const file of ['../scrub/inspect.js','vendor/tess.js','engine.js','indexer.js','geometry.js','scan.js'])
     await p.addScriptTag({path:path.join(root,file)});
   await p.evaluate(()=>{window.engine=ScanEngine.start();});
   const out=[];
   for(const [j,v] of entries.entries()){
     if(!/\.(png|jpg|jpeg)$/i.test(v.path))throw Error('Expected a still image');
     await p.setInputFiles('input',v.path);
     const row=await p.evaluate(async({box,model})=>{
       const [file]=document.querySelector('input').files;
       const result={};
       let book;
       try{
         book=await ScanFiles.open([file]);
         for(const k of ['crop','whole']){
           const cfg=ScanGeometry.defaults();
           if(model)cfg.lang=model;
           if(k==='crop')cfg.zone=box;
           const start=performance.now();
           try{
             const {result:r}=await ScanFiles.recognize(book.rows[0],cfg,engine);
             result[k]={lines:r.lines.map(l=>l.text),ms:Math.round(performance.now()-start),
               flagged:r.lines.filter(ScanIndex.needs).length};
           }catch(e){
             result[k]={error:e?.code||'other'};engine.close();window.engine=ScanEngine.start();
           }
         }
       }catch(e){result.open=e?.code||'file';}finally{await ScanFiles.close(book);}
       return result;
     },{box:v.box,model:v.model});
     out.push(row);
     if((j+1)%8===0)console.log('Scanned',j+1,'of',entries.length);
   }
   const scores=await p.evaluate(({texts,terms,langs})=>texts.map((v,i)=>{
     const lines=(v.whole?.lines||[]).map(text=>({text,column:0}));
     const exact=ScanIndex.hits(lines,terms[i]).length>0;
     const near=ScanIndex.hits(lines,terms[i],true).length>0;
     const extra=[0,0,0];
     for(let j=0;j<texts.length;j++){
       if(j===i||langs[i]!==langs[j])continue;
       extra[0]++;
       const hits=ScanIndex.hits(lines,terms[j],true);
       extra[1]+=Number(hits.some(h=>!h.guess));extra[2]+=Number(hits.length>0);
     }
     return {exact,near,extra};
   }),{texts:out,terms:entries.map(v=>v.term),langs:entries.map(v=>v.lang)});
   out.forEach((r,i)=>{Object.assign(r,scores[i]);delete r.whole?.lines;});
   await p.evaluate(()=>engine.close());
   await fs.writeFile(path.resolve(work,'output.json'),JSON.stringify(out));
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
