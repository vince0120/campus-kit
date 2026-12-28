'use strict';
const a=require('node:assert/strict'),fs=require('node:fs'),run=require('./browser.cjs');
const {PDFDocument,StandardFonts,rgb,degrees}=require('../docs/handout/vendor/pdf-lib.js');
const ready=p=>p.waitForSelector('#workspace[aria-busy=false] #paper:not([hidden])',{timeout:25000});
const label=(p,k)=>p.locator('#'+k).innerText();
const file=(name,buffer,mimeType)=>({name,mimeType,buffer});
async function download(p,button){
 const [out]=await Promise.all([p.waitForEvent('download',{timeout:20000}),p.click('#'+button)]);
 const data=fs.readFileSync(await out.path());
 return {name:out.suggestedFilename(),data};
}
async function exercise(p,hit){
 await p.click('#reveal');await p.waitForSelector('#grade:not([hidden])');
 await p.click(hit?'#know':'#miss');await ready(p);
}
async function save(p,id){
 await p.click('#save');
 const result=await download(p,id);if(await p.isVisible('#modal'))await p.click('#close');
 return result;
}
async function digest(p){
 return p.evaluate(async()=>{
   const sheet=document.querySelector('#sheet');
   const all=sheet.getContext('2d').getImageData(0,0,sheet.width,sheet.height);
   const hash=await crypto.subtle.digest('SHA-256',all.data);
   return Array.from(new Uint8Array(hash)).join('-');
 });
}
async function stroke(p,x,y,u,v){
 const r=await p.locator('#sheet').boundingBox();
 await p.mouse.move(r.x+x*r.width,r.y+y*r.height);
 await p.mouse.down();
 await p.mouse.move(r.x+u*r.width,r.y+v*r.height,{steps:6});
 await p.mouse.up();
}
async function fixture(first,second){
 const doc=await PDFDocument.create(),font=await doc.embedFont(StandardFonts.Helvetica);
 for(let i=0;i<2;i++){
   const page=doc.addPage([460,310]);
   page.setCropBox(15,18,417,260);
   if(i)page.setRotation(degrees(90));
   const word=(txt,x,y)=>page.drawText(txt,{x,y,font,size:16});
   word('Study page '+(i+1),40,250);word('One',45,184);word('Two',45,84);
   for(const [id,x,y,color] of [[first,165,182,[1,.8,0]],[second,165,82,[.1,.8,.5]]]){
     const shade=Number(id)%2?rgb(.17,.3,.9):rgb(.94,.1,.2);
     page.drawRectangle({x,y,width:121,height:23,color:shade});
     word('Answer '+id,x+6,y+5);
     const [l,b,r,t]=[x-3,y-3,x+125,y+26];
     page.node.addAnnot(doc.context.register(doc.context.obj({
       Type:'Annot',Subtype:'Highlight',Rect:[l,b,r,t],QuadPoints:[l,t,r,t,l,b,r,b],C:color,F:4
     })));
   }
   page.node.addAnnot(doc.context.register(doc.context.obj({Type:'Annot',Subtype:'Text',Rect:[40,130,75,165]})));
 }
 return Buffer.from(await doc.save({useObjectStreams:false}));
}
run(async({page,base,offline,fits})=>{
 const p=await page(1366);
 p.setDefaultTimeout(11000);
 await p.goto(base+'mask/');await ready(p);await fits(p);
 a.match(await label(p,'overview'),/2 页 · 9 个框 · 8 道题/);
 a.equal(await label(p,'count'),'第 1 / 8 题');
 a.equal(await p.locator('main canvas').count(),1);
 const before=await digest(p);
 await p.keyboard.press('1');a.equal(await digest(p),before);
 await p.keyboard.press('Space');await p.waitForSelector('#grade:not([hidden])');
 a.notEqual(await digest(p),before);
 a.equal(await p.locator('#detail canvas').count(),1);
 await p.keyboard.press('1');await ready(p);a.equal(await p.locator('#detail canvas').count(),0);
 a.equal(await label(p,'again'),'没记住 1');
 for(let i=2;i<=7;i++)await exercise(p,true);
 a.match(await label(p,'instruction'),/2 个框/);
 a.equal(await label(p,'pageLabel'),'第 2 / 2 页');
 await p.click('#reveal');a.equal(await p.locator('#detail canvas').count(),2);await p.click('#miss');
 a.ok(await p.isVisible('#finished'));a.match(await label(p,'retry'),/2 道错题/);
 await p.click('#retry');await ready(p);
 a.equal(await label(p,'count'),'第 1 / 2 题');a.equal(await digest(p),before);
 await exercise(p,true);
 a.equal(await label(p,'ask'),'8 号框里是什么？');
 await exercise(p,true);a.ok(await p.isHidden('#retry'));
 await p.click('#restart');await ready(p);
 const original=await save(p,'getSample'),map=await save(p,'saveMap');
 const layout=JSON.parse(map.data);
 a.equal(layout.marks.length,8);a.equal(layout.marks.at(-1).boxes.length,2);
 a.equal(layout.source,require('node:crypto').createHash('sha256').update(original.data).digest('hex'));
 a.doesNotMatch(map.data.toString(),/neuron|Synapse|\.pdf|filename|contentsObj|score/i);
 await p.click('#edit');
 await p.locator('#colors input').first().uncheck();
 a.match(await label(p,'start'),/4 题/);
 await p.click('#undo');
 await p.selectOption('#padding','10%');
 await p.click('#undo');a.equal(await p.inputValue('#padding'),'5%');
 await p.locator('#only').check();a.match(await label(p,'start'),/5 题/);
 await p.click('#next');await ready(p);a.match(await label(p,'start'),/3 题/);
 await p.click('#start');await ready(p);a.equal(await label(p,'ask'),'6 号框里是什么？');
 await exercise(p,false);await p.click('#edit');await p.click('#stay');
 a.equal(await label(p,'ask'),'7 号框里是什么？');
 await p.click('#edit');await p.click('#confirm');await p.waitForSelector('#editor:not([hidden])');
 await p.locator('#only').uncheck();
 await p.click('#prev');await ready(p);
 await p.click('#plus');a.equal(await label(p,'fit'),'150%');
 await p.click('#fit');await p.click('#pan');
 await stroke(p,.08,.04,.21,.12);a.match(await label(p,'start'),/8 题/);
 await p.click('#pen');
 await stroke(p,.08,.04,.21,.12);a.match(await label(p,'start'),/9 题/);
 await p.check('#attach');await stroke(p,.45,.06,.68,.16);
 a.match(await label(p,'start'),/9 题/);
 await p.click('#split');a.match(await label(p,'start'),/10 题/);
 await p.click('#undo');a.match(await label(p,'start'),/9 题/);
 await p.locator('#sheet').focus();
 await p.keyboard.press('ArrowRight');await p.keyboard.press('Shift+ArrowDown');
 const edited=JSON.parse((await save(p,'saveMap')).data);
 a.equal(edited.marks.length,9);
 a.equal(edited.marks.at(-1).boxes.length,2);
 a.ok(edited.marks.at(-1).boxes[1][3]>.16);
 await p.click('#remove');a.match(await label(p,'start'),/9 题/);
 await p.keyboard.press('Control+z');
 await p.setInputFiles('#mapFile',file(map.name,map.data,'application/json'));
 if(await p.isVisible('#confirm'))await p.click('#confirm');
 await p.waitForFunction(()=>document.querySelector('#start').textContent.includes('8 题'));
 await p.click('#language');await ready(p);a.equal(await p.getAttribute('html','lang'),'en');
 await p.click('#help');a.match(await label(p,'body'),/sticky notes/);await p.click('#close');
 await p.setInputFiles('#file',file('invalid.pdf',Buffer.from('no content'),'application/pdf'));
 await p.waitForSelector('#alert:not([hidden])');a.match(await label(p,'alert'),/PDF/);
 a.equal(await label(p,'start'),'Start · 8 prompts');
 const hidden=[],shown=[];
 for(const pair of [[1,1],[2,1],[1,2]]){
   const input=await fixture(...pair);
   await p.setInputFiles('#file',file('private.pdf',input,'application/pdf'));await ready(p);
   a.equal(await label(p,'start'),'Start · 4 prompts');
   await p.click('#start');await ready(p);hidden.push(await digest(p));
   a.equal(await p.locator('main canvas').count(),1);
   a.doesNotMatch(await p.innerText('body'),/Answer [12]/);
   await p.click('#reveal');shown.push(await digest(p));await p.click('#know');
   a.equal(await p.locator('#detail canvas').count(),0);
 }
 a.equal(new Set(hidden).size,1,'substituting either answer must not change a single masked pixel');
 a.equal(shown[0],shown[2]);a.notEqual(shown[0],shown[1]);
 const prompt=await save(p,'practicePDF'),key=await save(p,'answerPDF');
 a.notEqual(prompt.name,key.name);
 for(const output of [prompt,key]){
   const doc=await PDFDocument.load(output.data);a.equal(doc.getPageCount(),2);
   a.ok(doc.getPage(0).getWidth()>doc.getPage(0).getHeight());
   a.ok(doc.getPage(1).getWidth()<doc.getPage(1).getHeight());
   for(const pg of doc.getPages())a.ok(!pg.node.Annots()?.size());
   a.doesNotMatch(output.data.toString('latin1'),/private\.pdf|\/Highlight|\/JavaScript|\/EmbeddedFiles/);
 }
 a.ok(!prompt.data.equals(key.data));
 await p.setInputFiles('#mapFile',file(map.name,map.data,'application/json'));
 await p.waitForSelector('#alert:not([hidden])');
 a.match(await label(p,'alert'),/different file/);
 await p.setInputFiles('#mapFile',file('bad.json',Buffer.from('{x'),'application/json'));
 await p.waitForFunction(()=>document.querySelector('#alert').textContent.includes('invalid'));
 await p.close();
 const q=await page(320);q.setDefaultTimeout(15000);await q.context().setOffline(true);
 await q.goto(offline('mask')+'?lang=en');await ready(q);await fits(q);
 a.equal(await label(q,'count'),'1 / 8');
 await q.tap('#reveal');await fits(q);
 await q.tap('#miss');a.match(await label(q,'again'),/Again 1/);
 await q.tap('#edit');await q.tap('#confirm');await q.waitForSelector('#editor:not([hidden])');await fits(q);
 const image=await q.evaluate(()=>{
   const s=document.createElement('canvas');s.width=600;s.height=300;
   const c=s.getContext('2d');c.fillStyle='#feb';c.fillRect(0,0,600,300);
   c.fillStyle='black';c.font='30px sans-serif';c.fillText('Practice',200,160);
   return s.toDataURL().split(',')[1];
 });
 await q.setInputFiles('#file',file('demo.png',Buffer.from(image,'base64'),'image/png'));await ready(q);
 a.ok(await q.isDisabled('#start'));await fits(q);
 const r=await q.locator('#sheet').boundingBox();
 const cdp=await q.context().newCDPSession(q);
 const touch=(type,x=0,y=0)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x:r.x+r.width*x,y:r.y+r.height*y,id:1}]});
 await touch('touchStart',.29,.37);await touch('touchMove',.62,.6);await touch('touchEnd');
 a.equal(await label(q,'start'),'Start · 1 prompt');
 await q.locator('#start').evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
 await q.tap('#start');await q.waitForSelector('#quiz:not([hidden])',{timeout:2300});await ready(q);await fits(q);
 const loc=await q.locator('#sheet').boundingBox();
 await q.touchscreen.tap(loc.x+loc.width*.4,loc.y+loc.height*.5);
 await q.waitForSelector('#detail canvas');await fits(q);
 await q.tap('#know');a.ok(await q.isVisible('#finished'));
 await save(q,'saveMap');await q.close();
 console.log('Recall Sheet: file-bound layouts, hidden-pixel equality, PDF exports, practice, retries, edits, touch and offline passed');
}).catch(e=>{console.error(e);process.exitCode=1;});
