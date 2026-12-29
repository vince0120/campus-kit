'use strict';
// Exercise both export paths on the built-in synthetic example. Only the
// first-party demo is read. No camera, redirects or external requests.
const run=require('../tests/browser.cjs');
const assert=require('node:assert/strict'),path=require('node:path');
const folder=process.argv[2];
run(async({page,base})=>{
 for(const width of [1366,320]){
   const p=await page(width);
   await p.goto(base+'poster/');
   await p.waitForSelector('#work[data-ready=yes] .sheet',{timeout:12000});
   const download=async (name,id='save')=>{
     const [d]=await Promise.all([p.waitForEvent('download',{timeout:18000}),p.click('#'+id)]);
     await d.saveAs(path.join(folder,width+'-'+name+'.pdf'));
     await p.waitForSelector('#working',{state:'hidden'});
   };
   const prepare=async()=>{
     await p.click('#export');await p.check('#ok');
   };
   await prepare();await download('original');
   await p.click('#protect');await p.click('#scan');
   assert.equal(await p.innerText('#boxCount'),'1 / 12');
   await p.click('#useBoxes');
   await prepare();await download('map','saveMap');await download('protected');
   await prepare();await p.selectOption('#output','150');await download('raster');
   await p.click('#detail');await p.selectOption('#go','3');await p.click('#only');
   await p.check('#ok');await download('repair');
   await p.close();
 }
}).catch(e=>{console.error(e.message);process.exitCode=1;});
