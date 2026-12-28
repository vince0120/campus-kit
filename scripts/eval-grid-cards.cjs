'use strict';
// Development check using publicly documented sample timetables. Supply
// your own local copies of the screenshots named in research/grid-study.md.
// This script neither fetches the images nor redistributes OCR output.
const path=require('node:path'),fs=require('node:fs/promises'),crypto=require('node:crypto'),{chromium}=require('playwright');
const cases=[
 {
  "id": "cakeni/CourseSchedule/schedule-light.png",
  "sha": "8c4f41bce68e058e3c3c950f2450720acbaf629c40faa7e84ecb9d1e7fee21e9",
  "key": 0
 },
 {
  "id": "cakeni/CourseSchedule/schedule-dark.png",
  "sha": "09dc38b72e03224d722ffa5004488e105b25f36bca2537304d0829fe9821c6eb",
  "key": 0
 },
 {
  "id": "lcymxm/classflow/screenshot-week.png",
  "sha": "060df9493b4390523e65fcec450d2e5b36acf17af850065827fd1a0912f6a9e9",
  "key": 1
 },
 {
  "id": "HertaSta/QingJian-CourseTable/shot_01_课表.png",
  "sha": "60f7b548025ef21778ce1ebeeefa5c30205f276020a344c0dfde28f4d5586e9b",
  "key": 2
 },
 {
  "id": "HertaSta/QingJian-CourseTable/shot_21_课表深色.png",
  "sha": "bdc0d5aab601b22a097b346350b05ea18598ef76e0c6c2c0680c22ac7680bbfd",
  "key": 2
 },
 {
  "id": "HertaSta/QingJian-CourseTable/shot_22_当周无课.png",
  "sha": "d62a2683e46c9aed23c7a78bad2cae33601c70353285fc6e924e4d05f8b7121f",
  "key": 3
 },
 {
  "id": "HertaSta/QingJian-CourseTable/shot_23_主题色_海天.png",
  "sha": "b2fb131bb876b4d34849ddecad835de4b73ec761e7abe711d9c58678d21113ee",
  "key": 2
 },
 {
  "id": "HertaSta/QingJian-CourseTable/shot_24_主题色_琥珀.png",
  "sha": "c76a82135a2d91b3dec381f0260844dd022d84331873417ca2206b51c5404425",
  "key": 2
 }
];
// Manually transcribed day, first period and alphanumeric room token.
// These four arrangements recur across the eight screenshots. Apart from
// the one marked *, each reference includes an alphanumeric room number.
const references=[
 '11A101 31D401 51C105 23C302 43A203 15B205 46B307 37* 57:202',
 '11:401 41:302 23:302 33:401 53:108 15:205 27:302 37:2 47:205 57:201',
 '11A101 41E501 51A101 13D402 23B203 33E501 43A101 53E501 25A101 35C305 55B203 27C305',
 '21C305 41E501 33E501 43A101 15C305 25B203 35C305'
];
const times=[
 '08000845 08500935 09501035 10401125 11301215 14301515 15201605 16201705',
 '08000845 08550940 10001045 10551140 14001445 14551540 16001645 16551740',
 '08300915 09251010 10301115 11251210 14101455 15051550 16101655 17051750'
];
const token=text=>text.normalize('NFKC').toUpperCase().replace(/[^A-Z0-9]/g,'');
function compare(ref,result){
 const slots=references[ref].split(' '),expected=times[Math.min(2,ref)].split(' ');
 const scores={trueCards:slots.length,boxes:result.rows.length,when:0,roomCount:0,room:0,anyRoom:0,
   first8:expected.length,complete:0,clock:0,flagged:0,wrongUnflagged:0};
 const unmatched=result.rows.slice();
 for(const key of slots){
   const room=key.slice(2).replace(/^:/,'');
   if(room!=='*')scores.roomCount++;
   const index=unmatched.findIndex(r=>r.day===Number(key[0])&&r.first===Number(key[1])&&r.last===Number(key[1])+1);
   if(index===-1)continue;
   const row=unmatched.splice(index,1)[0];scores.when++;
   if(room!=='*'&&token(row.room)===room)scores.room++;
   if(room!=='*'&&[row.room,row.alt].some(x=>x&&token(x)===room))scores.anyRoom++;
 }
 for(const [i,t] of expected.entries()){
   const row=result.clock[i];
   if(!row?.to)continue;
   scores.complete++;
   if(row.flagged)scores.flagged++;
   if(token(row.from+row.to)===t)scores.clock++;
   else if(!row.flagged)scores.wrongUnflagged++;
 }
 return scores;
}
async function main(){
 const folder=process.argv[2];
 if(!folder)throw Error('Pass a folder containing the eight example images.');
 const ids=new Map(cases.map(v=>[v.sha,v]));
 const paths=new Map();
 for(const f of await fs.readdir(folder)){
   if(!f.endsWith('.png'))continue;
   const source=path.join(folder,f);
   if((await fs.stat(source)).size>16*1024*1024)continue;
   const hash=crypto.createHash('sha256').update(await fs.readFile(source)).digest('hex');
   if(ids.has(hash))paths.set(hash,source);
 }
 if(paths.size!==cases.length)throw Error('Missing reference image. See research/grid-study.md for the list of revisions.');
 const browser=await chromium.launch({channel:process.env.CHANNEL||undefined});
 try{
   const p=await browser.newPage();await p.context().setOffline(true);
   await p.setContent('<input type="file">');
   for(const file of ['shared/common','shared/calendar','audit/rules','scrub/inspect','ocr/vendor/tess','ocr/engine','ocr/indexer','ocr/geometry','ocr/scan','grid/detect','grid/read','grid/model','grid/bells'])
     await p.addScriptTag({path:path.resolve(__dirname,'../docs',file+'.js')});
   const totals={};
   for(const v of cases){
     await p.setInputFiles('input',paths.get(v.sha));
     const result=await p.evaluate(async()=>{
       const f=document.querySelector('input').files[0];
       const img=(await ScanFiles.original((await ScanFiles.open([f])).rows[0],0)).canvas;
       const raw=img.getContext('2d').getImageData(0,0,img.width,img.height);
       const boxes=GridDetector.boxes(raw.data,img.width,img.height);
       const scale=GridDetector.infer(boxes,raw.data,img.width,img.height)?.scale;
       const engine=ScanEngine.start(),rows=[],clock=[];
       try{
         for(const box of boxes){
           const lines=await GridRead.read(img,box,engine,'chi_sim');
           rows.push({...GridDetector.locate(box,scale),room:GridModel.suggest(lines).room,lines});
         }
         await engine.boot('eng');
         for(const [i,row] of rows.entries()){
           if(!/[\da-z]/i.test(row.room))continue;
           row.alt=await GridRead.alternative(img,boxes[i],engine,row.lines,row.room);
         }
         const b=GridBells.suggest(img,scale,rows);
         for(const part of GridBells.cells(b,img.width,img.height))clock.push(await GridBells.read(img,part,engine));
         GridBells.inspect(clock).forEach((v,i)=>{clock[i].flagged=v.size>0;});
         return {rows:rows.map(({lines,...row})=>row),clock};
       }finally{engine.close();ScanFiles.free(img);}
     });
     const counts=compare(v.key,result);
     for(const [key,n] of Object.entries(counts))totals[key]=(totals[key]||0)+n;
     console.log(v.id,JSON.stringify(counts));
   }
   console.log('Total',JSON.stringify(totals));
 }finally{await browser.close();}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
