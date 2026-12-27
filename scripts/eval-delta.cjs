'use strict';
// End-to-end stress test. Synthetic decks only, no course files or network.
// Dependencies: local Playwright Chromium, sharp and the vendored pdf-lib.
const fs=require('node:fs/promises'),path=require('node:path'),os=require('node:os'),{pathToFileURL}=require('node:url');
const {chromium}=require('playwright'),sharp=require('sharp');
const {PDFDocument,StandardFonts,rgb}=require('../docs/handout/vendor/pdf-lib.js');
const root=path.resolve(__dirname,'..');
const rng=seed=>()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
function shuffle(values,random){
 const result=values.slice();
 for(let i=result.length-1;i>0;i--){
   const j=Math.floor(random()*(i+1));
   [result[i],result[j]]=[result[j],result[i]];
 }
 return result;
}
const range=(n,f=i=>i)=>Array.from({length:n},(_,i)=>f(i));
const topics=['Vector','Thermal','Elastic','Discrete','Rotating','Sparse','Linear','Gaussian','Resonant','Transient'];
const things=['waves','matrices','fields','signals','circuits','polynomials','states','cells','filters','sensors'];
async function makeDeck(ids,version,kind,seed){
 const pdf=await PDFDocument.create({updateMetadata:false});
 const bold=await pdf.embedFont(StandardFonts.HelveticaBold);
 const normal=await pdf.embedFont(StandardFonts.Helvetica);
 const ink=rgb(.12,.23,.24),key=rgb(.14,.49,.44);
 for(const [k,id] of ids.entries()){
   const page=pdf.addPage([720,405]);
   const random=rng(Math.imul(id+13,8191)+seed);
   const color=()=>rgb(random()*.48,random()*.45+.27,random()*.5+.15);
   const change=version&&id%3===1;
   const text=(label,x,y,size,heavy=false,c=ink)=>page.drawText(label,{x,y,size,font:heavy?bold:normal,color:c});
   const rect=(x,y,width,height,color)=>page.drawRectangle({x,y,width,height,color});
   if(kind==='raster'||kind==='scan-offset'){
     const dx=version?(id%4)*(kind==='raster'?2:6):0;
     const layer=range(7,i=>{
       const x=60+Math.round(random()*500),y=54+Math.round(random()*196);
       const w=Math.round(60+random()*100),h=Math.round(19+random()*70)+(i===2&&change?24:0);
       return '<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="7" fill="hsl('+Math.floor(random()*360)+',56%,57%)"/>';
     }).join('');
     const svg='<svg xmlns="http://www.w3.org/2000/svg" width="720" height="405"><rect width="720" height="405" fill="#fff"/>'+
        '<rect width="720" height="24" fill="#225555"/><path d="M32 360H688" stroke="#152d38" stroke-width="2"/>'+
        '<g transform="translate('+dx+',0)">'+layer+'</g></svg>';
     const buffer=await sharp(Buffer.from(svg)).jpeg({quality:version?(kind==='raster'?71:55):97}).toBuffer();
     const img=await pdf.embedJpg(buffer);page.drawImage(img,{x:0,y:0,width:720,height:405});
   }else{
     rect(0,380,720,25,key);text('EXERCISES     /     WEEK 09',30,345,14,true,key);
     if(kind==='progressive'||kind==='short'){
       const group=Math.floor(id/6),size=id%6;
       text(kind==='short'?'Exercise':('Example '+group+'    |    '+things[group%10]),30,292,27,true);
       text('Write the next step for this derivation.',30,247,16);
       for(let j=0;j<=size;j++){
         const constant=group*2+j+(change&&j===size?1:0);
         text('f(x) = '+(j+1)+' x + '+constant,52,216-29*j,18);
       }
     }else{
       text(topics[id%10]+' '+things[Math.floor(id/10)%10],30,292,27,true);
       const digits=range(8,()=>Math.floor(random()*99)+1);
       if(change)digits[2]+=20;
       text('Check the measurements in row '+(id+2)+' before rounding.',30,249,16);
       text('Observed values    '+digits.join('    '),30,211,16);
       for(let j=0;j<8;j++)rect(40+j*78,55,48,digits[j]+24,color());
     }
     if(kind!=='exact')text('Lab notes   /   '+(k+1),585,23,13);
   }
 }
 return Buffer.from(await pdf.save());
}
async function run(page,seed,kind,n){
 const random=rng(seed);
 const left=range(n);
 const offset=seed%10;
 const remaining=left.filter(i=>(i+offset)%10!==0);
 const added=range(Math.floor(n/10)+2,i=>i+n);
 const right=shuffle(remaining.concat(added),random);
 const a=await makeDeck(left,false,kind,seed);
 const b=await makeDeck(right,kind!=='exact',kind,seed);
 await page.setInputFiles('#decks',[a,b].map((buffer,i)=>({buffer,name:'d'+i+'.pdf',mimeType:'application/pdf'})));
 const mapping=await page.evaluate(async()=>{
   const {files,data}=await DeltaPdf.load(document.getElementById('decks').files,()=>{});
   const links=DeltaMatch.match(data).map(r=>({i:r.i,j:r.j,automatic:!r.needs}));
   await DeltaPdf.release(files);
   return links;
 });
 const pairs=mapping.filter(r=>r.i>=0&&r.j>=0);
 const wrong=pairs.filter(r=>left[r.i]!==right[r.j]);
 const correct=pairs.length-wrong.length;
 const automatic=pairs.filter(r=>r.automatic);
 return {kind,n,common:remaining.length,correct,falsePairs:wrong.length,missed:remaining.length-correct,
   auto:automatic.length,wrongAuto:wrong.filter(r=>r.automatic).length,
   positional:right.filter((id,k)=>id===left[k]).length,additions:added.length,deletions:n-remaining.length};
}
async function main(){
 const seed=Number(process.argv[2]||73515);
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),'campus-delta-'));
 const harness=path.join(dir,'pages.html');
 const browser=await chromium.launch({channel:process.env.CHANNEL||undefined});
 try{
   await fs.writeFile(harness,'<!doctype html><html><meta charset="utf-8"><body><input id="decks" type="file" multiple></body></html>');
   const p=await browser.newPage();await p.context().setOffline(true);
   await p.goto(pathToFileURL(harness).href);
   for(const file of ['folio/vendor/pdfjs','folio/reader','delta/match','delta/pdf']){
     await p.addScriptTag({path:path.join(root,'docs',file+'.js')});
   }
   const rows=[];
   for(const kind of ['exact','revised','raster','progressive','scan-offset','short']){
     for(let r=0;r<2;r++){
       const result=await run(p,seed+r,kind,['raster','scan-offset'].includes(kind)?40:60);
       rows.push(result);console.log(JSON.stringify(result));
     }
   }
   if(rows.some(r=>r.wrongAuto||r.kind==='exact'&&r.correct!==r.common))throw Error('Review automatic matches');
 }finally{await browser.close();await fs.unlink(harness);await fs.rmdir(dir);}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
