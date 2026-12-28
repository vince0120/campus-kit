// Synthetic fixtures for eval-spread.py. All files go to its new temporary directory.
'use strict';
const fs=require('node:fs/promises'),path=require('node:path'),{pathToFileURL}=require('node:url'),{chromium}=require('playwright');
const root=process.argv[2];if(!root)throw Error('Run python scripts/eval-spread.py');
const dest=f=>path.resolve(root,f);
(async()=>{
 const b=await chromium.launch({channel:process.env.CHANNEL||undefined});
 try{
 const page=await b.newPage();
 await page.context().setOffline(true);
 await page.goto(pathToFileURL(path.resolve(__dirname,'../docs/spread/index.html')).href);
 await page.exposeFunction('output',async(name,data)=>{
   if(!['orig','img','vec','plan'].includes(name))throw Error('name');
   if(name==='plan')await fs.writeFile(dest('plan.json'),JSON.stringify(data));
   else await fs.writeFile(dest(name+'.pdf'),Buffer.from(data,'base64'));
 });
 await page.evaluate(async ()=>{
  const {PDFDocument,StandardFonts,PDFName,PDFNumber,rgb,degrees}=PDFLib;
  const doc=await PDFDocument.create();
  const font=await doc.embedFont(StandardFonts.HelveticaBold);
  const save=async(key,blob)=>{
    const reader=new FileReader();
    await new Promise((res,rej)=>{reader.onload=res;reader.onerror=rej;reader.readAsDataURL(blob);});
    await output(key,reader.result.split(',')[1]);
  };
  for(let t=0;t<4;t++)for(let k=0;k<4;k++){
    const p=doc.addPage([568,416]);
    const x=(t%2)?-30:8,y=(k%2)?-13:18;
    p.setMediaBox(x,y,560,412);p.setCropBox(x+20,y+16,520,380);
    p.setRotation(degrees(k*90));if((t+k)%2)p.node.set(PDFName.of('UserUnit'), PDFNumber.of(1.5));
    for(let j=0;j<4;j++){
      const dx=x+20+j%2*260,dy=y+16+Math.floor(j/2)*190;
      p.drawRectangle({x:dx,y:dy,width:260,height:190,color:[rgb(.5,.8,.9),rgb(.7,.3,.1),rgb(.5,.2,.9),rgb(.3,.9,.6)][j]});
      p.drawText('S'+(4*t+k+1)+'-'+j,{x:dx+36,y:dy+83,size:30,font});
      p.drawLine({start:{x:dx+15,y:dy+25},end:{x:dx+201,y:dy+65},thickness:6,color:rgb(.3,.14,.25)});
    }
  }
  doc.addPage([500,410]);
  const input=new File([await doc.save()],'test.pdf',{type:'application/pdf'});await save('orig',input);
  const book=await SpreadPdf.open(input,()=>{});
  for(let i=0;i<16;i++){
    const p=await SpreadPdf.inspect(book.doc,i,90*Math.floor(i/4));
    book.rows[i]={...p,mode:'both',cut:[.45,.5,.55,.6][i%4],box:i%3?[.05,.1,.95,.9]:null};
  }
  book.rows[16].mode='whole';
  const plan=SplitPlan.pages(book.rows,true);
  await output('plan',plan);
  for(const b of [false,true]){
    const out=await SpreadPdf.write(book,plan,b,()=>{});
    await save(b?'img':'vec',out);
  }
  await Reader.close(book.doc);
 });
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
