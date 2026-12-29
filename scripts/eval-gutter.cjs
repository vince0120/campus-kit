'use strict';
// Run the production PDF.js and pdf-lib code from the tool page, offline.
// Usage and source credits are in research/gutter-study.md.
const path=require('node:path'),fs=require('node:fs'),{pathToFileURL}=require('node:url');
const assert=require('node:assert/strict');
const {createHash}=require('node:crypto');
const {chromium}=require('playwright');
const cases=require('./gutter-sources.json');
const B=require('../docs/gutter/engine.js');
const {mm}=B,{PDFDocument,PDFName,PDFNumber,rgb,degrees,StandardFonts}=require('../docs/handout/vendor/pdf-lib.js');
const runner=pathToFileURL(path.resolve(__dirname,'../docs/gutter/index.html'));
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
async function fetchPDFs(root,allow){
 for(const d of cases){
   const file=path.resolve(root,d.key+'.pdf');
   if(!fs.existsSync(file)&&allow){
     const url='https://raw.githubusercontent.com/'+d.repo+'/'+d.sha+'/'+d.file.split('/').map(encodeURIComponent).join('/');
     const request=await fetch(url,{signal:AbortSignal.timeout(60000)});
     assert.equal(request.status,200,d.key);
     const bytes=Buffer.from(await request.arrayBuffer());
     assert.equal(hash(bytes),d.hash);
     fs.writeFileSync(file,bytes,{flag:'wx'});
   }
   assert.ok(fs.existsSync(file),'Missing '+d.key+'.pdf. Supply --fetch or place the pinned files in the input directory.');
   const bytes=fs.readFileSync(file);
   assert.equal(bytes.length,d.size);
   assert.equal(hash(bytes),d.hash,d.key);
 }
}
// A non-zero page origin, a crop, a mark outside it, four page rotations,
// three physical unit scales, two polarities and an existing blank.
async function makeMarks(){
 const pdf=await PDFDocument.create({updateMetadata:false}),font=await pdf.embedFont(StandardFonts.HelveticaBold);
 let n=0;
 for(const size of [[210,297],[279.4,215.9],[148,210],[392,198]])for(const unit of [1,2,5])for(const turn of [0,90,180,270]){
   for(const flip of [false,true]){
     n++;
     const [w,h]=size,u=mm/unit,start=flip?-27:17,base=flip?51:-34;
     const p=pdf.addPage([(w+26)*u,(h+26)*u]);
     p.setMediaBox(start-13*u,base-13*u,(w+26)*u,(h+26)*u);
     p.setCropBox(start,base,w*u,h*u);
     p.setRotation(degrees(turn));
     p.node.set(PDFName.of('UserUnit'),PDFNumber.of(unit));
     const x=flip?3:31,y=4+n%19;
     const right=flip?36:5,top=5+(n%17);
     const mark=(l,b,width,height,col)=>p.drawRectangle({x:start+l*u,y:base+b*u,width:width*u,height:height*u,color:col});
     mark(-10,0,4,16,rgb(1,0,1));
     mark(x,y,3,1.8,rgb(.1,.2,.3));mark(w-right-3,h-top-2,3,2,rgb(.21,.64,.74));
     mark(x,h-top-4,22,4,rgb(.05,.44,.31));mark(w-right-6,y,6,9,rgb(.94,.55,.22));
     mark(x+8,y+11,3,5,rgb(.94,.94,.94));
     p.drawText('Ink test '+String(n).padStart(3,'0'),{x:start+u*(x+5),y:base+(h-50)*u,size:8*u,font,color:rgb(.1,.2,.3)});
     if(n%15===0)pdf.addPage([210*mm,297*mm]);
   }
 }
 return pdf.save();
}
async function main(){
 const args=process.argv.slice(2);
 assert.ok(args[0]&&!args[0].startsWith('-')&&args.slice(1).every(s=>s==='--fetch'||s==='--marks-only'),
   'Usage: node scripts/eval-gutter.cjs NEW-OUTPUT-DIR [--fetch | --marks-only]');
 const root=path.resolve(args[0]);
 fs.mkdirSync(root,{recursive:true});
 const selected=args.includes('--marks-only')?[]:cases;
 const out=path.join(root,'proofs');
 assert.ok(!fs.existsSync(out),'Choose a directory without a proofs subdirectory');
 if(selected.length)await fetchPDFs(root,args.includes('--fetch'));
 fs.mkdirSync(out);
 fs.writeFileSync(path.resolve(out,'marks.pdf'),await makeMarks());
 fs.writeFileSync(path.resolve(out,'manifest.json'),JSON.stringify([...selected,{key:'marks',pages:102}],null,1));
 const b=await chromium.launch({channel:process.env.CHANNEL||'chrome'});
 try{
 const p=await b.newPage(),errors=[];
 p.on('pageerror',e=>errors.push(e.message));
 p.on('request',req=>{if(/^https?:/.test(req.url()))throw Error('Unexpected network connection');});
 p.on('console',msg=>{if(msg.type()==='error')console.log(msg.text().slice(0,150));});
 await p.context().setOffline(true);await p.goto(runner.href);
 await p.waitForSelector('#work[data-ready=yes] .folio');
 await p.evaluate(()=>{const el=document.createElement('input');el.type='file';el.id='evalInput';el.hidden=true;document.body.append(el);});
 console.log('file pages empty risk candidate gain smart-review frame-review time');
 for(const {key:k,pages} of [...selected,{key:'marks',pages:102}]){
   const start=performance.now();
   await p.setInputFiles('#evalInput',path.resolve(k==='marks'?out:root,k+'.pdf'));
   const got=await p.evaluate(async()=>{
     const f=document.getElementById('evalInput').files[0],book=await InkScan.open(f);
     try{
       const raw=Binding.plan(book.pages),alts=Binding.suggestions(raw),best=alts[0];
       const shown=Binding.recommendation(raw),starts=shown?[shown.n]:[];
       const cover=book.pages.length<2?null:Binding.plan(book.pages,{starts:[2]}).risk.map(r=>r.n);
       const out={pages:book.pages,risk:raw.unsafe.map(r=>r.n),near:raw.close.map(r=>r.n),empty:raw.empty.map(r=>r.n),best,starts,cover};
       for(const mode of ['smart','frame']){
         const z=Binding.plan(book.pages,{starts,mode});
         const {data,list}=await BindPress.compose(await f.arrayBuffer(),z);
         const review=await InkScan.verify(data,list,z.c);
         const rows=list.map(f=>f.n?{n:f.n,side:f.side,front:f.front,e:f.e,box:f.ink,turn:f.turn,x:f.x,y:f.y,s:f.s,clip:f.crop,changed:f.changed,down:f.shrink,initial:f.raw.fail}:null);
         const url=await new Promise((resolve,reject)=>{
           const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=reject;
           reader.readAsDataURL(new Blob([data]));
         });
         out[mode]={bytes:url.split(',')[1],review,rows};
       }
       return out;
     }finally{await Reader.close(book.doc);}
   });
   assert.equal(got.pages.length,pages);
   for(const mode of ['smart','frame']){
     fs.writeFileSync(path.resolve(out,k+'-'+mode+'.pdf'),Buffer.from(got[mode].bytes,'base64'));
     delete got[mode].bytes;
   }
   fs.writeFileSync(path.resolve(out,k+'.json'),JSON.stringify(got,null,1));
   console.log(k,got.pages.length,got.empty.length,got.risk.length,got.best?.n,got.best?.net,got.smart.review.length,got.frame.review.length,Math.round((performance.now()-start)/1000)+'s');
 }
 if(errors.length)throw Error(errors.join('\n'));
 }finally{await b.close();}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
