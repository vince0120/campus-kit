'use strict';
// Intercept every request, including the report destination. These checks
// cannot add synthetic activity to the production dataset.
const {chromium}=require('playwright');
const fs=require('node:fs'),path=require('node:path'),a=require('node:assert/strict');
const dir=path.resolve(__dirname,'../docs');
const origin='https://vince0120.github.io',base=origin+'/campus-kit/';
const dest='https://campus-kit-metrics-vince0120.glad-moose-5423.chatgpt.site/api/count';
const types={'.html':'text/html','.js':'application/javascript','.css':'text/css','.svg':'image/svg+xml','.json':'application/json','.webp':'image/webp'};
const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const until=async(check,desc)=>{for(let i=0;i<160;i++){if(check())return;await pause(50);}a.fail(desc);};

async function fixture(browser,width=1240,init){
 const ctx=await browser.newContext({viewport:{width,height:870},serviceWorkers:'block'});
 const payloads=[],unsafe=[],external=[],errors=[];
 let offline=false;
 await ctx.addInitScript(()=>{Object.defineProperty(navigator,'clipboard',{value:{writeText:async()=>{}},configurable:true});});
 if(init)await ctx.addInitScript(init);
 await ctx.route('**/*',async r=>{
   const req=r.request(),url=req.url();
   if(url===dest){
     const body=req.postData(),headers=await req.allHeaders();
     if(req.method()!=='POST'||headers.origin!==origin||headers.referer||headers.cookie||headers.authorization||
       !/^text\/plain/i.test(headers['content-type']||'')||!/^1\|[a-z0-9-]{1,20}\|(view|use|out|ask|star|share|repo)\|(0|1|3|5|7|15)\|(0|1|3|5|7|15)$/.test(body))unsafe.push([req.method(),body]);
     payloads.push(body);
     if(offline)return r.abort();
     return r.fulfill({status:204,headers:{'access-control-allow-origin':origin,'cache-control':'no-store'}});
   }
   if(url==='https://github.com/vince0120/campus-kit')return r.fulfill({status:200,body:'mock GitHub'});
   if(!url.startsWith(base)){external.push(url);return r.abort();}
   const f=new URL(url).pathname.slice('/campus-kit/'.length);
   const file=path.resolve(dir,f+(f===''||f.endsWith('/')?'index.html':''));
   if(!file.startsWith(dir+path.sep)||!fs.existsSync(file))return r.fulfill({status:404,body:''});
   return r.fulfill({path:file,contentType:types[path.extname(file)]||'application/octet-stream'});
 });
 ctx.on('page',p=>{p.setDefaultTimeout(9500);p.on('pageerror',e=>errors.push(e.message));});
 const page=await ctx.newPage();
 const clean=async()=>{
    await ctx.close();
    a.deepEqual(unsafe,[]);a.deepEqual(external,[]);a.deepEqual(errors,[]);
 };
 return {page,ctx,payloads,clean,unplug(){offline=true;}};
}
const settings='#ck-preference button',ok='[data-choice="on"]',off='[data-choice="off"]';
const fits=async p=>a.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'mobile overflow');

async function exercise(b){
 const {page:p,payloads:h,clean,unplug}=await fixture(b,375);
 await p.goto(base+'grade/?invitation=SECRET#private-data');
 await fits(p);await p.click('#ck-participate summary');await fits(p);
 await p.fill('#score','49');await p.click(off);await p.fill('#score','84');
 await p.reload();await p.waitForSelector(settings);
 a.equal(await p.locator(ok).count(),0);
 a.deepEqual(h,[]);
 await p.click(settings);await p.click(ok);
 await until(()=>h.length===1,'consent view');
 a.deepEqual(h,['1|grade|view|15|15']);
 await p.click('#help');await p.click('#close');a.equal(h.length,1);
 await p.fill('#score','49');await p.fill('#score','84');await p.fill('#score','79');
 await until(()=>h.length===2,'use');
 a.equal(h[1],'1|grade|use|15|15');
 await p.click('.shareTool');await until(()=>h.length===3,'share');
 a.equal(h[2],'1|grade|share|15|15');
 await p.evaluate(()=>{document.querySelector('#toast').hidden=true;});
 await Promise.all([p.waitForEvent('download'),p.click('#export')]);
 await p.waitForSelector('#ck-thanks a');await fits(p);
 await until(()=>h.length===5,'result and impression');
 a.deepEqual(h.slice(3),['1|grade|out|15|15','1|grade|ask|15|15']);
 const [popup]=await Promise.all([p.waitForEvent('popup'),p.click('#ck-thanks a')]);
 await popup.close();await until(()=>h.length>=7,'GitHub prompt click');
 a.deepEqual(h.slice(5).sort(),['1|grade|repo|15|15','1|grade|star|15|15']);
 await until(()=>h.length===7,'no duplicate click');
 await p.waitForFunction(()=>Object.keys(JSON.parse(localStorage.getItem('campuskit.days.v1')||'{}')).length===14);
 await p.reload();await until(()=>h.length===8,'second view');a.equal(h[7],'1|grade|view|0|0');
 await p.goto(base+'rally/?lang=en#no-share');await until(()=>h.length===9,'CSP allowed');
 a.equal(h[8],'1|rally|view|15|0');
 await p.goto(base+'uncertainty/?lang=en');await until(()=>h.length===10,'next tool');
 await p.click('#export');await p.click('#copy');
 await until(()=>h.length===12,'successful clipboard');
 a.deepEqual(h.slice(10).sort(),['1|uncertainty|out|15|0','1|uncertainty|use|15|0']);
 await p.click(settings);await p.click(off);
 a.equal(await p.evaluate(()=>localStorage.getItem('campuskit.days.v1')),null);
 await p.reload();await p.fill('#s0x0','-0.20');await pause(120);a.equal(h.length,12);
 unplug();await p.click(settings);await p.click(ok);await until(()=>h.length===13,'failed request');
 await p.goto(base+'grade/');await p.fill('#score','84');
 a.match(await p.textContent('#forecast'),/两端均达标/);
 await until(()=>h.length===15,'opted-in attempt with network down');await pause(140);
 await p.click(settings);a.match(await p.locator('#ck-participate .bar').innerText(),/无法送达/);
 await p.click(off);
 a.equal(await p.evaluate(()=>localStorage.getItem('campuskit.days.v1')),null);
 await clean();
}
async function limits(b){
 for(const f of [
    ()=>Object.defineProperty(navigator,'doNotTrack',{value:'1'}),
    ()=>Object.defineProperty(navigator,'globalPrivacyControl',{value:true}),
    ()=>Object.defineProperty(window,'localStorage',{get(){throw Error('blocked storage');}}),
 ]){
   const {page:p,payloads,clean}=await fixture(b,320,f);
   await p.goto(base+'grade/');await p.click(settings);a.equal(await p.locator(ok).count(),0);
   await p.fill('#score','84');await fits(p);a.match(await p.textContent('#forecast'),/两端均达标/);
   a.deepEqual(payloads,[]);await clean();
 }
 const {page:p,payloads,ctx,clean}=await fixture(b,320);
 await p.goto(base+'?lang=en');await p.waitForSelector(ok);await fits(p);
 await p.click(ok);await until(()=>payloads.length===1,'homepage');
 await p.waitForFunction(()=>localStorage.getItem('campuskit.days.v1'));
 await p.fill('#find','private query');
 await p.click('#shareHome');
 await until(()=>payloads.length===2,'homepage share');
 a.deepEqual(payloads,['1|home|view|15|15','1|home|share|15|15']);
 const q=await ctx.newPage(),r=await ctx.newPage();
 await Promise.all([q.goto(base+'grade/'),r.goto(base+'grade/index.html')]);
 await until(()=>payloads.length===4,'same origin tabs');
 a.deepEqual(payloads.slice(-2).sort(),['1|grade|view|0|0','1|grade|view|15|0']);
 await p.click(settings);await p.click(off);await r.fill('#score','84');
 await pause(140);a.equal(payloads.length,4);
 await clean();
}
async function run(){
 const b=await chromium.launch({channel:process.env.CHANNEL||undefined});
 try{await exercise(b);await limits(b);}
 finally{await b.close();}
 console.log('Usage · consent, withdrawal, private paths, copy and export, CSP, Star, concurrent tabs, DNT, GPC and network failures passed');
}
if(require.main===module)run().catch(e=>{console.error(e);process.exitCode=1;});
module.exports={fixture,base,fits};
