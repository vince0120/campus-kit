'use strict';
const run=require('./browser.cjs'),a=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const order=require('../docs/directory').packer;
const source=k=>fs.readFileSync(path.resolve(__dirname,'../docs',k),'utf8');
const open=p=>p.click('#zipSet');
const ready=p=>p.waitForSelector('#zipStart',{timeout:10000});
run(async({base,page,fits})=>{
 const kit=base+'?lang=en#kit=bind,duplex,gutter,collect';
 // Stage the responses deliberately. The picker arrives before its size
 // formatter. A reference during top-level evaluation would poison the
 // script binding for the lifetime of the page, even after Retry.
 for(const failFirst of [false,true]){
   const p=await page(320),count=new Map(),routes=new Map();
   await p.goto(kit);
   await p.evaluate(()=>{window.kitLoaded=[];});
   let release;
   const all=new Promise(r=>{release=r;});
   for(const file of order)await p.route(base+file,async route=>{
     count.set(file,(count.get(file)||0)+1);
     if(count.get(file)>1)return route.continue();
     routes.set(file,route);
     if(routes.size===order.length)release();
   });
   await open(p);
   const timeout=new Promise((_,reject)=>setTimeout(()=>reject(Error('missing packer request')),6500).unref());
   await Promise.race([all,timeout]);
   for(const file of [...order].reverse()){
     if(failFirst&&file==='kit/shelf.js')await routes.get(file).abort('failed');
     else{
       await routes.get(file).fulfill({contentType:'text/javascript',body:source(file)+'\n;window.kitLoaded.push('+JSON.stringify(file)+');'});
       await p.waitForFunction(file=>window.kitLoaded.includes(file),file,{timeout:3500});
     }
   }
   if(failFirst){
     await p.waitForSelector('#zipAgain');await p.click('#zipAgain');
   }
   await ready(p);await fits(p);
   a.equal(await p.locator('#zipList li').count(),4);
   for(const key of order)a.equal(count.get(key),failFirst&&key==='kit/shelf.js'?2:1);
   await p.click('#zipClose');
   await p.goto(base+'?lang=en#kit=swing');
   await open(p);await ready(p);a.equal(await p.locator('#zipList li').count(),1);
   await p.click('#zipStart');await p.waitForSelector('#zipSave');
   for(const key of order)a.equal(count.get(key),failFirst&&key==='kit/shelf.js'?2:1);
   await p.close();
 }
 // Switching kits should cancel the old dialog but reuse in-flight scripts.
 const p=await page(390);await p.goto(kit);
 await p.route('**/kit/picker.js',route=>route.fulfill({contentType:'text/javascript',body:source('kit/picker.js')}));
 let release,loads=0;
 const gate=new Promise(r=>{release=r;});
 await p.route('**/kit/shelf.js',async route=>{loads++;await gate;await route.continue();});
 const pending=p.waitForRequest('**/kit/shelf.js');
 await open(p);await pending;await p.click('#zipClose');
 await p.goto(base+'?lang=en#kit=motion,swing');await open(p);
 release();await ready(p);a.equal(loads,1);
 a.equal(await p.locator('#zipList li').count(),2);
 await p.click('#zipStart');await p.waitForSelector('#zipSave');await fits(p);
 console.log('ZIP loader • reversed scripts, missing formatter, retry, in-flight selection change');
}).catch(e=>{console.error(e.stack.slice(0,600));process.exitCode=1;});
