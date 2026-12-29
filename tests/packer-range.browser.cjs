'use strict';
const run=require('./browser.cjs'),a=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
const P=require('../docs/kit/pack');
const asset='folio/vendor/pdfjs.js',file='CampusKit-duplex.html',cut=88337;
run(async({base,page,fits})=>{
 const p=await page(320);
 const data=Buffer.from(fs.readFileSync(path.join(process.cwd(),'docs',asset),'utf8').replace(/\r\n/g,'\n'));
 const ranges=[];
 const ids=['bind','duplex','gutter','collect'];
 await p.route(base+asset,async route=>{
   const req=route.request(),r=req.headers().range;
   if(!r)return route.continue();
   ranges.push(r);
   const [start,end]=r.slice(6).split('-').map(Number);
   return route.fulfill({status:206,contentType:'text/javascript',body:data.subarray(start,end+1),
     headers:{'Content-Range':'bytes '+start+'-'+end+'/'+data.length}});
 });
 await p.goto(base+'?lang=en#kit='+ids.join(','));
 // Make the very first response end in an interrupted stream. Subsequent
 // requests travel through the browser and the range handler above.
 await p.evaluate(({asset,cut})=>{
   const get=window.fetch;
   let armed=true;
   window.fetch=async(url,init)=>{
     const response=await get(url,init);
     if(!armed||!String(url).endsWith(asset))return response;
     armed=false;
     const bytes=new Uint8Array(await response.arrayBuffer());
     let first=true;
     return new Response(new ReadableStream({
       pull(ctrl){
         if(!first){ctrl.error(new TypeError('interrupted'));return;}
         ctrl.enqueue(bytes.slice(0,cut));first=false;
       }
     }));
   };
 },{asset,cut});
 await p.click('#zipSet');await p.click('#zipStart');
 await p.waitForSelector('#zipStep.error',{timeout:16000});
 a.ok(await p.isHidden('#zipSave'));
 a.match(await p.innerText('#zipStep'),/retry/i);
 await p.click('#zipStart');await p.waitForSelector('#zipSave',{timeout:16000});await fits(p);
 let expected=cut;
 for(const header of ranges){
   const [start,end]=header.slice(6).split('-').map(Number);
   a.equal(start,expected);a.ok(end-start+1<=524288);expected=end+1;
 }
 a.equal(expected,data.length);a.ok(ranges.length>1);
 const [dl]=await Promise.all([p.waitForEvent('download'),p.click('#zipSave')]);
 const bytes=fs.readFileSync(await dl.path());
 let found=false;
 for(let j=0;bytes.readUInt32LE(j)===0x04034b50;){
   const n=bytes.readUInt16LE(j+26),size=bytes.readUInt32LE(j+18),key=bytes.toString('utf8',j+30,j+30+n);
   j+=30+n;
   if(key===file){
     found=true;
     const truth=P.subset(P.asPart(fs.readFileSync(path.join(process.cwd(),'dist',file),'utf8')),ids);
     a.ok(bytes.subarray(j,j+size).toString()===truth);
   }
   j+=size;
 }
 a.ok(found);
 console.log('ZIP range recovery •',data.length,'bytes,',ranges.length,'ranges, exact rebuilt PDF tool');
}).catch(e=>{console.error(e.stack.slice(0,570));process.exitCode=1;});
