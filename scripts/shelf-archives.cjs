'use strict';
// Run after scripts/shelf-zips.py and scripts/offline.cjs. No external requests.
const path=require('node:path'),fs=require('node:fs/promises'),{pathToFileURL}=require('node:url');
const a=require('node:assert/strict'),{chromium}=require('playwright');
const R=require('../docs/shelf/reader'),C=require('../docs/shelf/check');
async function main(){
 const folder=process.argv[2],page=pathToFileURL(path.resolve('dist/CampusKit-shelf.html')).href;
 const browser=await chromium.launch({channel:process.env.CHANNEL||undefined});
 const problems=[];
 try{
   const p=await browser.newPage({viewport:{width:320,height:820},hasTouch:true});
   await p.context().setOffline(true);
   p.on('request',r=>{if(/^https?:/.test(r.url()))problems.push('network');});
   p.on('pageerror',e=>problems.push(e.message));p.setDefaultTimeout(14500);
   for(const slug of ['AI-ML-Track-GDG-on-Campus-TUM','awesome-design-md','demolab','ml_class_stroke']){
     const file=path.resolve(folder,slug+'.zip'),raw=await fs.readFile(file);
     const zip=await R.archive(new Blob([raw])),project=R.select(zip);
     const report=await C.report(await R.read(project));
     await p.goto(page+'?lang=en');await p.waitForSelector('#photo canvas');
     await p.tap('#open');await p.setInputFiles('#archive',file);await p.waitForSelector('#doc');
     a.equal(await p.inputValue('#doc'),'README.md');
     await p.tap('#run');await p.waitForSelector('#modal',{state:'hidden'});
     await p.waitForSelector('#filters');a.equal(await p.textContent('#counter'),report.rows.length+' total');
     const labels=['check','ok','skip'];
     for(const k of labels){
       a.equal(Number(await p.textContent('#tab'+k+' b')),report.counts[k]);
       if(!report.counts[k])continue;
       await p.tap('#tab'+k);await p.waitForSelector('#select');
       a.equal(await p.locator('#select option').count(),report.counts[k]);
       a.ok(await p.evaluate(()=>document.body.scrollWidth<=innerWidth));
     }
     console.log(slug,project.files.size,report.counts,report.rows.filter(r=>r.group==='check').map(r=>[r.key,r.link.line]).slice(0,9));
     if(slug==='ml_class_stroke'){
       await p.tap('#tabcheck');
       a.deepEqual(report.rows.filter(r=>r.key==='missing').map(t=>t.link.line),[91,104,108,146]);
       for(const row of report.rows.filter(r=>r.key==='missing')){
         await p.selectOption('#select',String(row.id));
         a.match(await p.textContent('#intro'),/Missing file/);
         a.equal(await p.locator('#accept').count(),0);
       }
     }
   }
   a.deepEqual(problems,[]);
 }finally{await browser.close();}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
