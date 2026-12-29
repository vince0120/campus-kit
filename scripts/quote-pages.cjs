'use strict';
const a=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {pathToFileURL}=require('node:url'),{chromium}=require('playwright');
(async()=>{
 const b=await chromium.launch({channel:process.env.CHANNEL||undefined});
 try{
   const dir=path.resolve(process.argv[2]);
   const t=JSON.parse(fs.readFileSync(path.join(dir,'quote-private-cases.json'),'utf8'));
   for(const task of t)a.match(task.file,/^\d{4}\.[a-z0-9.-]+\.\d+\.pdf$/);
   const p=await b.newPage({offline:true,viewport:{width:390,height:845},hasTouch:true}),fail=[];
   p.setDefaultTimeout(21000);p.on('request',r=>{if(/^https?:/.test(r.url()))fail.push('network');});
   p.on('pageerror',()=>fail.push('page error'));p.on('console',m=>{if(m.type()==='error')fail.push('console error')});
   await p.goto(pathToFileURL(path.resolve('dist/CampusKit-quote.html')).href);
   await p.click('#open');await p.setInputFiles('#pdfInput',t.map(v=>path.join(dir,v.file)));await p.waitForSelector('#manual4');
   for(const i of [3,4]){await p.check('#manual'+i);await p.fill('#printed'+i,String(t[i].first));}
   const q=[];
   for(const [i,s] of t.entries()){
     const labels=[];
     for(const kind of ['line','wrap','gap','digit']){
       const [k,number,label,v]=s.entries.find(e=>e[0]===kind&&!labels.includes(e[1])&&e[1]>1);
       q.push({i,k,number,label,query:s.key+':'+label+'\t'+v});
       labels.push(number);
     }
   }
   await p.fill('#quotes',q.map(v=>v.query).join('\n'));await p.click('#run');
   await p.waitForSelector('#modal',{state:'hidden'});
   let marks=0,location=0,leads=0,rendered=0;
   for(const [j,r] of q.entries()){
     await p.selectOption('#select',String(j));
     if(await p.isVisible('#sourceName'))leads++;
     await p.tap('#view');await p.waitForSelector('#paper canvas');
     rendered++;
     if((await p.inputValue('#goPage'))===String(r.number)&&(await p.innerText('#address')).includes(String(r.label)))location++;
     const yes=await p.locator('#paper canvas').evaluate(c=>{
       const d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;
       let colors=0;
       for(let i=0;i<d.length;i+=4)if(d[i]>230&&d[i+1]>190&&d[i+1]<246&&d[i+2]<203)colors++;
       return colors>100;
     });
     if(yes)marks++;
     await p.click('#exit');await p.click(r.k==='digit'?'#revise':'#checked');
     a.ok(await p.evaluate(()=>innerWidth>=document.body.scrollWidth));
   }
   await p.click('#export');const short=await p.innerText('#receipt');
   a.ok(!t.some(v=>short.includes(v.file)));a.match(short,/20 \/ 20/);
   await p.check('#full');const detail=await p.innerText('#receipt');a.ok(t.every(v=>detail.includes(v.file)));
   a.deepEqual(fail,[]);a.deepEqual([leads,rendered,marks,location],[20,20,20,20]);console.log({leads,rendered,marks,location,fail});
 }finally{await b.close();}
})().catch(e=>{console.error(e.stack.slice(0,565));process.exitCode=1;});
