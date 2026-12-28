'use strict';
// Small, non-animated details from our own recorded example runs. Run from
// the repository root with Playwright and sharp installed. The examples only
// request the displayed image and a small thumbnail for each tool.
const path=require('node:path'),fs=require('node:fs/promises'),assert=require('node:assert/strict'),sharp=require('sharp');
const out=path.resolve('docs/tour');
const plans={
 grid:[[2,28,217,661,526],[13,184,290,814,297],[18,728,166,428,350]],
 views:[[0,19,16,457,389],[12,19,16,457,389],[24,19,16,457,389]],
 cue:[[0,17,102,550,306],[2,17,102,550,306],[20,17,102,550,306]],
 spread:[[0,16,69,701,539],[2,16,69,701,539],[10,16,69,701,539]],
 ocr:[[0,47,250,555,378],[6,216,109,638,538],[10,47,250,555,378]],
 fit:[[0,17,66,631,513],[2,17,66,631,513],[6,17,66,631,513]],
 burst:[[0,34,160,932,308],[8,34,160,459,308],[8,506,160,459,308]]
};
// Use full-resolution pixels for the lead comparison. The result, source
// map and original come from the same canvas in three different modes.
async function board(){
 const {chromium}=require('playwright'),{pathToFileURL}=require('node:url');
 const browser=await chromium.launch({channel:process.env.CHANNEL||undefined});
 let bytes=0;
 try{
   const p=await browser.newPage({viewport:{width:1366,height:910}});
   await p.context().setOffline(true);
   await p.goto(pathToFileURL(path.resolve('docs/board/index.html')).href);
   await p.waitForSelector('#output');
   for(const [n,id] of [[2,'#merged'],[1,'#origin'],[0,'#merged']]){
     await p.click(id);if(!n)await p.click('#clear');
     const src=await p.locator('#output').evaluate(c=>c.toDataURL().split(',')[1]);
     const data=Buffer.from(src,'base64');
     const {width,height}=await sharp(data).metadata();
     assert.ok(width>=900&&width/height>1.95&&width/height<2.05);
     const pic=await sharp(data).resize({width:1280,withoutEnlargement:true}).webp({quality:91,smartSubsample:true,effort:6}).toBuffer();
     await fs.writeFile(path.join(out,'board-'+n+'.webp'),pic);bytes+=pic.length;
     if(n===2){
       const thumb=await sharp(data).resize(160,104).webp({quality:86,effort:6}).toBuffer();
       await fs.writeFile(path.join(out,'board-thumb.webp'),thumb);bytes+=thumb.length;
     }
   }
 }finally{await browser.close();}
 return bytes;
}
async function make(){
 await fs.mkdir(out,{recursive:true});
 let size=await board();
 for(const [slug,shots] of Object.entries(plans)){
   for(const en of [false,true]){
     if(en&&['cue','burst'].includes(slug))continue;
     const input='research/'+slug+'-demo'+(en?'-en':'')+'.gif';
     const meta=await sharp(input,{animated:true}).metadata();
     for(const [i,[index,left,top,width,height]] of shots.entries()){
       let page=index;
       if(slug==='grid'&&en&&page>2)page-=2;
       assert.ok(meta.delay[page]>=600,slug+' check recordings');
       const photo=await sharp(input,{page}).extract({left,top,width,height}).webp({quality:93,effort:6,smartSubsample:true}).toBuffer();
       const id=slug+'-'+(en?'en-':'')+i;
       await fs.writeFile(path.join(out,id+'.webp'),photo);
       size+=photo.length;
       if(!en&&i===2){
         const thumb=await sharp(photo).resize(160,104,{fit:'cover'}).webp({quality:86,effort:6}).toBuffer();
         await fs.writeFile(path.join(out,slug+'-thumb.webp'),thumb);
         size+=thumb.length;
       }
     }
   }
 }
 console.log(Object.keys(plans).length+1,'examples,',size,'bytes');
}
make().catch(e=>{console.error(e);process.exitCode=1;});
