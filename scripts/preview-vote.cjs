'use strict';
// Capture the built-in example through its actual pixel reader and review buttons.
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url'),path=require('node:path'),assert=require('node:assert/strict');
(async()=>{
 const b=await chromium.launch({channel:process.env.CHANNEL||undefined});
 try{
   for(const en of [false,true]){
     const p=await b.newPage({viewport:{width:1140,height:960},reducedMotion:'reduce'});
     await p.context().setOffline(true);
     await p.goto(pathToFileURL(path.resolve('docs/vote/index.html')).href+(en?'?lang=en':''));
     await p.evaluate(()=>document.fonts.ready);
     const prefix='research/vote'+(en?'-en':'');
     await p.click('#readDemo');await p.waitForSelector('#accept');
     if(!en)await p.locator('#photo').screenshot({path:prefix+'-scan.png'});
     await p.click('#accept');await p.click('#next');await p.click('#revote');
     await p.click('#readDemo');await p.click('#accept');await p.click('#next');
     assert.deepEqual(await p.locator('.totals strong').allTextContents(),['10','7','3']);
     await p.waitForSelector('#toast',{state:'hidden'});
     await p.locator('#workspace').screenshot({path:prefix+'-summary.png',animations:'disabled'});
     await p.close();
   }
 }finally{await b.close();}
})();
