const run=require('./browser.cjs'),a=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const fixture=require('./handout-fixture.cjs'),{PDFDocument}=require('../docs/handout/vendor/pdf-lib.js');
run(async({base,page,offline,fits})=>{
 const p=await page();
 p.setDefaultTimeout(18000);
 const ready=async tab=>{await tab.waitForSelector('#page:not([hidden])');await tab.waitForSelector('#save:enabled');};
 const totals=()=>p.locator('#totals strong').allTextContents();
 const save=async(selector,name,n)=>{
   const [download]=await Promise.all([p.waitForEvent('download'),p.click(selector)]);
   const bytes=fs.readFileSync(await download.path());
   a.match(download.suggestedFilename(),/^CampusKit-.*\.pdf$/);
   a.equal((await PDFDocument.load(bytes)).getPageCount(),n);
   if(process.env.HANDOUT_QA_DIR)await download.saveAs(path.join(process.env.HANDOUT_QA_DIR,name+'.pdf'));
   return bytes;
 };
 const read=async bytes=>p.evaluate(async base64=>{
   const doc=await Reader.open(new Blob([Uint8Array.from(atob(base64),c=>c.charCodeAt(0))]));
   const text=[];
   try{for(let n=1;n<=doc.numPages;n++)text.push(await Reader.read(doc,n));}
   finally{await Reader.close(doc);}
   return text;
 },bytes.toString('base64'));
 await p.goto(base+'handout/');await ready(p);await fits(p);
 a.deepEqual(await totals(),['8','1','4','2']);
 const demo=await save('#save','demo',4);
 const lines=await read(demo);
 a.match(lines[0],/函数的极限/);a.equal(lines[1],'');a.match(lines[2],/B\s*-\s*1/);
 await p.click('#next');await p.waitForSelector('#page[aria-label*="补白"]');
 a.ok(await p.evaluate(()=>{const c=document.getElementById('page');return c.getContext('2d').getImageData(0,0,c.width,c.height).data.every(b=>b===255);}));
 await p.click('#zoom');a.ok(await p.isVisible('#sheet.big'));await p.click('#zoom');
 await p.click('[data-face="3"]');await p.waitForSelector('#page[aria-label*="B-1"]');await p.click('#split');
 for(const [part,index] of [['front',[0,2]],['back',[1,3]],['back-reverse',[3,1]]]){
   const bytes=await save('[data-part="'+part+'"]','demo-'+part,2);
   a.deepEqual(await read(bytes),index.map(i=>lines[i]));
 }
 await p.click('#close');await p.fill('.item:first-child input','2-1,2');
 a.match(await p.innerText('#error'),/重复/);a.ok(await p.isDisabled('#save'));a.ok(await p.isDisabled('#build'));
 await p.fill('.item:first-child input','３，１');await p.selectOption('#start','flow');
 a.deepEqual(await totals(),['7','0','3','2']);a.ok(await p.isDisabled('#save'));
 await p.click('.item:first-child .down');a.equal(await p.inputValue('.item:last-child input'),'３，１');
 await p.click('#build');await ready(p);
 await p.click('#split');a.match(await p.innerText('#dialog'),/补一面空白/);
 const odd=await read(await save('[data-part="back-reverse"]','odd-reverse',2));
 a.equal(odd[0],'');a.match(odd[1],/A\s*-\s*4/);
 await p.click('#close');
 const file={name:'slides <b>unsafe</b>.pdf',mimeType:'application/pdf',buffer:await fixture()};
 await p.setInputFiles('#file',file);await p.waitForSelector('#demo',{state:'hidden'});
 a.equal(await p.locator('.item').count(),1);a.equal(await p.locator('.item .title b').count(),0);
 a.ok(await p.isDisabled('#save'));
 await p.setInputFiles('#file',[file,{...file,buffer:Buffer.from('not a pdf')}]);await p.waitForSelector('#error');
 a.equal(await p.locator('.item').count(),1);a.match(await p.innerText('#error'),/第 2 份/);
 await p.selectOption('#pattern','grid4');a.ok(await p.isDisabled('#lines'));
 await p.selectOption('#duplex','single');await p.fill('.item input','1-4');
 await p.click('#build');await ready(p);a.ok(await p.isDisabled('#split'));
 a.match(await p.innerText('#note'),/1 页含批注/);
 const text=await read(await save('#save','vector',1));a.match(text[0],/TOP 270/);
 const pixels=()=>p.evaluate(()=>{
   const c=document.getElementById('page'),ctx=c.getContext('2d'),values=[];
   const z=Handout.plan([{range:'1-4',count:5}],{layout:'grid4',duplex:false});
   const g=z.faces[0].geometry;
   for(const {box} of g.slots){
     const x=box.x+box.w/2,y=box.y+box.h/2;
     for(const [u,v] of [[-1,1],[1,1],[-1,-1],[1,-1]])
       values.push(Array.from(ctx.getImageData((x+u*35)/g.w*c.width,(g.h-y-v*35)/g.h*c.height,1,1).data).slice(0,3));
   }
   return values;
 });
 const before=await pixels();
 for(const [n,i] of [0,1,2,3,2,0,3,1,3,2,1,0,1,3,0,2].entries()){
   const expected=[[242,92,48],[31,105,217],[46,184,115],[247,191,56]][i];
   a.ok(expected.every((v,k)=>Math.abs(v-before[n][k])<5),'turn: '+n+' '+before[n]);
 }
 await p.selectOption('#format','bitmap');
 await p.evaluate(()=>{document.getElementById('build').click();document.getElementById('cancel').click();});
 await p.waitForSelector('#build:enabled');a.ok(await p.isDisabled('#save'));
 await p.click('#generate');await ready(p);
 const after=await pixels();
 a.ok(before.flat().every((x,i)=>Math.abs(after.flat()[i]-x)<6));
 a.doesNotMatch((await read(await save('#save','bitmap',1)))[0],/TOP/);
 await p.click('#clear');await p.click('#keep');a.ok(await p.isEnabled('#save'));
 await p.click('#clear');await p.click('#ok');a.equal(await p.locator('.item').count(),0);a.ok(await p.isDisabled('#save'));
 const q=await page(320);q.setDefaultTimeout(18000);await q.context().setOffline(true);
 await q.goto(offline('handout'));await ready(q);await fits(q);await q.click('#help');await fits(q);await q.click('#close');
 await q.click('#split');await fits(q);await q.click('#close');
 await q.selectOption('#pattern','grid9');await q.selectOption('#start','flow');await q.selectOption('#paper','Letter');
 await q.fill('.item:first-child input','5-1');await q.click('#generate');await ready(q);await fits(q);
 await q.goto(offline('folio'));await q.waitForSelector('.position');
 await q.setInputFiles('#file',{name:'result.pdf',mimeType:'application/pdf',buffer:demo});
 await q.waitForSelector('#demo',{state:'hidden'});
 await q.fill('#outline','函数的极限');await q.click('#search');await q.waitForSelector('.position');
 a.match(await q.innerText('[data-i="0"] span'),/A · 1/);
 console.log('Handout: real PDF round trip, blank duplex order, vector/raster colors, offline lecture index');
}).catch(e=>{console.error(e);process.exitCode=1;});
