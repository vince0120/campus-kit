'use strict';
// Pass a local directory with the 30 byte-matched comparison workbooks.
// Only fixture names and geometry are recorded. No workbook is saved here.
const a=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {createHash}=require('node:crypto'),{pathToFileURL}=require('node:url');
const {chromium}=require('playwright'),cases=require('../research/stack-cases.json');
(async()=>{
 const folder=process.argv[2];
 if(!folder)throw Error('Give the folder of test inputs. See research/stack-study.md');
 const browser=await chromium.launch({channel:process.env.CHANNEL||undefined});
 try{
   const page=await browser.newPage(),errors=[];
   page.on('pageerror',e=>errors.push(e.message));
   page.on('request',r=>{if(/^https?:/.test(r.url()))errors.push('network');});
   await page.goto(pathToFileURL(path.resolve(__dirname,'../docs/stack/index.html')).href);
   await page.waitForSelector('#work[aria-busy=false]');
   let cellCount=0,floatingCount=0,sheets=0;
   for(const item of cases){
     const file=path.basename(item.url),raw=fs.readFileSync(path.join(folder,file));
     a.equal(createHash('sha256').update(raw).digest('hex'),item.sha256,file);
     const result=await page.evaluate(async input=>{
       const book=await ExamSheet.workbook(new Blob([Uint8Array.from(atob(input),x=>x.charCodeAt(0))]));
       const cells=[],floating=[];
       for(const [i,s] of book.sheets.entries()){
         const t=await StackPhotos.sheet(book,i);
         for(const pic of t.pictures){
           const address=ExamSheet.colName(pic.col)+pic.line;
           const data=await book.zip.bytes(pic.path);
           const normalized=await StackPhotos.encode(new Blob([data]));
           if(pic.inCell){
             const image=await createImageBitmap(normalized);
             const c=Sheets.canvas(1,1),g=c.getContext('2d');
             g.drawImage(image,0,0,1,1);image.close();
             const color=[...g.getImageData(0,0,1,1).data].slice(0,3).map(x=>{
               if(x<12)return '00';
               if(x>243)return 'ff';
               throw Error('Unexpected color');
             }).join('');
             cells.push([s.name,address,color]);
           }else floating.push([s.name,address,await Sheets.sha256(data)]);
         }
       }
       return {cells,floating,sheets:book.sheets.length};
     },raw.toString('base64'));
     a.deepEqual(result.floating.sort(),item.floating.sort(),file);
     a.deepEqual(result.cells.sort(),item.cells.sort(),file);
     cellCount+=result.cells.length;floatingCount+=result.floating.length;sheets+=result.sheets;
   }
   a.deepEqual(errors,[]);
   console.log({workbooks:cases.length,sheets,cellCount,floatingCount});
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
