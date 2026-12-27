'use strict';
// Cross-renderer check on PDFs you may use. Poppler supplies source images,
// the student tool uses its bundled PDF.js. No input or image is published.
// Dependencies: pdftoppm on PATH and Playwright with Chromium.
const {chromium}=require('playwright'),{execFileSync}=require('node:child_process');
const fs=require('node:fs/promises'),path=require('node:path'),os=require('node:os');
const {createHash}=require('node:crypto'),{pageForTest}=require('./eval-cue.cjs');
const assert=require('node:assert/strict');
async function verify(browser,arg){
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),'ck-slide-'));
 const file=path.resolve(arg);
 const page=await pageForTest(browser);
 try{
   const bytes=await fs.readFile(file);
   const info=await page.evaluate(async b64=>{
     const file=new File([Uint8Array.from(atob(b64),s=>s.charCodeAt(0))],'deck.pdf');
     const model=await CueInput.deck(file);
     globalThis.refs=model.pages.map(p=>p.vector);
     globalThis.aspect=model.aspect;
     globalThis.read=CueInput.sampler();
     CueInput.drop(model.pages);
     return {count:refs.length,aspect,mixed:model.mixed};
   },bytes.toString('base64'));
   console.log(path.basename(file),createHash('sha256').update(bytes).digest('hex'),info);
   execFileSync('pdftoppm',['-scale-to','1280','-png',file,path.join(dir,'p')],{timeout:150000});
   const renders=(await fs.readdir(dir)).filter(x=>/^p-\d+\.png$/.test(x)).sort((a,b)=>a.localeCompare(b,'en',{numeric:true}));
   assert.equal(renders.length,info.count);
   const answers=[];
   for(const [j,name] of renders.entries()){
     const b64=(await fs.readFile(path.join(dir,name))).toString('base64');
     const cases=await page.evaluate(async({b64,j})=>{
       const blob=new Blob([Uint8Array.from(atob(b64),c=>c.charCodeAt(0))],{type:'image/png'});
       const img=await createImageBitmap(blob);
       const check=vector=>{
         const m=SlideMatch.match(vector,refs);
         return [m.page,m.picks[0]?.page,m.kind,Number(m.score.toFixed(3))];
       };
       const other=refs.map((x,i)=>i===j?null:x).filter(Boolean);
       const raw=read(img,0,0,img.width,img.height);
       const a=check(raw);
       const c=CueInput.canvas(848,480),g=c.getContext('2d');
       g.fillStyle='#202128';g.fillRect(0,0,848,480);
       const roi=SlideMatch.area([0,0,1,1],848,480,aspect,true);
       g.drawImage(img,...roi);
       g.fillStyle='#ee7722';g.beginPath();g.arc(roi[0]+roi[2]*(.15+(j%8)*.09),210+6*(j%25),7,0,Math.PI*2);g.fill();
       const jpeg=await createImageBitmap(await new Promise(resolve=>c.toBlob(resolve,'image/jpeg',.70)));
       const b=check(read(jpeg,...roi));
       const missing=SlideMatch.match(raw,other);
       img.close();jpeg.close();
       return [a,b,missing.page===null?null:{page:missing.page>j?missing.page+1:missing.page,score:+missing.score.toFixed(3),margin:+missing.margin.toFixed(3),support:missing.picks[0].support,coverage:missing.picks[0].coverage,active:raw.active}];
     },{b64,j});
     answers.push(cases);
   }
   for(const [k,kind] of ['full','small JPEG with pointer'].entries()){
     const metrics={correct:0,wrong:0,held:0,firstChoice:0};
     const wrong=[];
     for(const [i,row] of answers.entries()){
       const [page,first]=row[k];
       if(first===i+1)metrics.firstChoice++;
       if(!page)metrics.held++;else if(page===i+1)metrics.correct++;else{
         metrics.wrong++;wrong.push([i+1,row[k]]);
       }
     }
     console.log(kind,metrics,'wrong source pages',wrong);
   }
   console.log('With true page removed, still assigned to another page',answers.map((r,i)=>r[2]?{source:i+1,...r[2]}:null).filter(Boolean));
 }finally{
   await page.close();
   const files=await fs.readdir(dir);
   for(const name of files)if(/^p-\d+\.png$/.test(name))await fs.unlink(path.join(dir,name));
   await fs.rmdir(dir);
 }
}
async function main(args){
 if(!args.length)throw Error('Provide one or more PDF files');
 const browser=await chromium.launch({channel:process.env.CHANNEL||undefined});
 try{for(const file of args)await verify(browser,file);}finally{await browser.close();}
}
main(process.argv.slice(2)).catch(e=>{console.error(e);process.exitCode=1;});
