'use strict';
// Run after scripts/offline.cjs. Capture the real local directory, save a
// selected ZIP, then open its extracted index with networking disabled.
const run=require('../tests/browser.cjs'),a=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {pathToFileURL}=require('node:url');
function localIndex(data){
 const n=data.readUInt16LE(26),size=data.readUInt32LE(18);
 a.equal(data.readUInt32LE(0),0x04034b50);a.equal(data.readUInt16LE(8),0);
 a.equal(data.toString('utf8',30,30+n),'index.html');
 return data.subarray(30+n,30+n+size);
}
run(async({base,page,fits})=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'campuskit-capture-'));
 const home=path.join(dir,'index.html');
 try{
   for(const en of [false,true]){
     const p=await page(390),t=(zh,eng)=>en?eng:zh;
     const shots=[];
     await p.setViewportSize({width:390,height:740});
     const snap=async selector=>{
       await fits(p);
       if(selector)await p.locator(selector).evaluate(b=>{b.style.outline='3px solid #ee9136';b.style.outlineOffset='1px';});
       shots.push('data:image/png;base64,'+(await p.screenshot({animations:'disabled'})).toString('base64'));
       if(selector)await p.locator(selector).evaluate(b=>{b.style.outline='';b.style.outlineOffset='';});
     };
     const lab='motion,swing,plot,calibrate,uncertainty,pair,cite,bind';
     await p.goto(base+(en?'?lang=en':'')+'#kit='+lab);
     await snap('#zipSet');await p.click('#zipSet');await p.click('#zipStart');
     await p.waitForSelector('#zipSave');await p.mouse.move(1,1);await snap('#zipSave');
     const [download]=await Promise.all([p.waitForEvent('download'),p.click('#zipSave')]);
     const data=fs.readFileSync(await download.path());
     const size=await p.innerText('.zipOverview strong');
     fs.writeFileSync(home,localIndex(data));
     await p.context().setOffline(true);await p.goto(pathToFileURL(home).href);
     a.equal(await p.locator('ol a:visible').count(),8);
     await snap();await p.close();
     const board=await page(1356);await board.setViewportSize({width:1356,height:984});await board.context().setOffline(true);
     const topics=[
       t('选好这节课要用的工具','Choose the tools for class'),
       t('生成后点「保存 ZIP」','Prepare and save the ZIP'),
       t('解压，打开 index.html','Extract and open index.html')
     ];
     await board.setContent('<!doctype html><html lang="'+(en?'en':'zh-CN')+'"><meta charset="utf-8"><style>'+
       '*{box-sizing:border-box}body{margin:0;padding:38px 52px 40px;background:#edf4ed;color:#124f43;font:600 20px system-ui,"Microsoft YaHei",sans-serif}'+
       'header,main,section div{display:flex;align-items:center}header,main{justify-content:space-between}'+
       'header{height:69px;border-bottom:1px solid #cadaCE;padding-bottom:22px;margin-bottom:23px;font-size:24px;font-weight:750}'+
       'h1{font-size:35px;letter-spacing:-.9px;margin:0}header b{font-size:22px;font-weight:700;color:#126752}header em{font-style:normal;font-weight:600;color:#3b6256}'+
       'section{width:390px}section div{font-size:21px;letter-spacing:-.15px;gap:12px;height:48px;white-space:nowrap}'+
       'i{font:700 17px/31px system-ui,sans-serif;width:31px;height:31px;background:#126752;color:#eefdc9;text-align:center;border-radius:50%}'+
       'img{display:block;width:390px;height:740px;margin-top:14px;border-radius:22px;box-shadow:0 9px 23px #163d3021;outline:1px solid #0d4a3214}</style>'+
       '<header><h1>'+t('一节实验课，带走 8 款工具','Eight tools for one lab class')+'</h1><b>CampusKit　<em>'+t('离线包','Offline ZIP')+' · '+size+'</em></b></header>'+
       '<main>'+topics.map((text,i)=>'<section><div><i>'+(i+1)+'</i>'+text+'</div><img alt="" src="'+shots[i]+'"></section>').join('')+'</main></html>');
     await board.evaluate(()=>Promise.all([...document.images].map(x=>x.decode())));
     a.ok(await board.evaluate(()=>[...document.querySelectorAll('section div,body')].every(x=>x.scrollWidth<=x.clientWidth)&&document.body.scrollHeight<=innerHeight));
     const target='research/offline-kit'+(en?'-en':'')+'.png';
     await board.screenshot({path:target});console.log(target,size,data.length,fs.statSync(target).size);
     await board.close();
   }
 }finally{if(fs.existsSync(home))fs.unlinkSync(home);fs.rmdirSync(dir);}
}).catch(e=>{console.error(e.stack.slice(0,610));process.exitCode=1;});
