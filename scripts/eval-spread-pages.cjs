'use strict';
// Explicitly opt in with --fetch, or give a directory of <book>-<sheet>.jpg.
// These scans are from 『日本古典籍データセット』（国文研等所蔵） via CODH.
// https://codh.rois.ac.jp/pmjt/   https://creativecommons.org/licenses/by-sa/4.0/
// No image is distributed with CampusKit or written by this script.
const {chromium}=require('playwright'),fs=require('node:fs/promises'),path=require('node:path');
const {createHash}=require('node:crypto'),assert=require('node:assert/strict');
const {setTimeout:pause}=require('node:timers/promises');
const source=process.argv[2];
const table=require('../research/spread-checks.json');
async function image(key,digest){
  assert.match(key,/^\d{9}-\d{2}$/);
  let bytes;
  if(source==='--fetch'){
    const [book,sheet]=key.split('-');
    const url='https://codh.rois.ac.jp/pmjt/iiif/'+book+'/'+book+'_'+sheet.padStart(5,'0')+'.tif/full/800,/0/default.jpg';
    await pause(500);
    const r=await fetch(url,{signal:AbortSignal.timeout(30000),redirect:'error'});
    assert.ok(r.ok,key+' HTTP '+r.status);
    bytes=Buffer.from(await r.arrayBuffer());
  }else bytes=await fs.readFile(path.join(source,key+'.jpg'));
  assert.equal(createHash('sha256').update(bytes).digest('hex'),digest,'Image bytes changed for '+key);
  return bytes.toString('base64');
}
(async()=>{
 if(!source)throw Error('Specify a local image folder or --fetch to retrieve 40 CODH thumbnails.');
 const b=await chromium.launch({channel:process.env.CHANNEL||undefined});
 try{
  const p=await b.newPage();await p.context().setOffline(true);
  await p.addScriptTag({path:path.resolve(__dirname,'../docs/spread/split.js')});
  const errors=[],groups={};
  let held=0,falseSplit=0,missed=0;
  assert.equal(table.rows.length,40);
  for(const [key,x,mode,reason,cut,digest] of table.rows){
    const row=await p.evaluate(async data=>{
      const img=new Image();img.src='data:image/jpeg;base64,'+data;await img.decode();
      const canvas=document.createElement('canvas'),w=canvas.width=img.naturalWidth,h=canvas.height=img.naturalHeight;
      const g=canvas.getContext('2d');g.drawImage(img,0,0);
      return SplitPlan.analyze(SplitPlan.gray(g.getImageData(0,0,w,h).data,w,h),w,h);
    },await image(key,digest));
    if(row.mode!==mode||row.kind!==reason||Math.abs(row.cut-cut)>.001)
      console.warn('Prediction differs from reference',key,row.mode,row.kind,row.cut);
    groups[row.kind]=(groups[row.kind]||0)+1;
    if(x===null){
      if(row.mode==='whole'&&row.pending)held++;else falseSplit++;
    }else if(row.mode==='both')errors.push(Math.abs(x/207-row.cut)*800);
    else missed++;
  }
  console.log({groups,suggested:errors.length,held,falseSplit,missed,
    maxApproxErrorOf800:Math.max(...errors),meanApproxErrorOf800:errors.reduce((a,b)=>a+b,0)/errors.length});
  assert.equal(held,12);assert.equal(errors.length,28);assert.ok(Math.max(...errors)<16);
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
