'use strict';
const run=require('./browser.cjs'),fs=require('node:fs/promises'),a=require('node:assert/strict');
const {parse}=require('../docs/scrub/inspect.js');
const text=(p,s)=>p.locator(s).innerText();
async function picture(p,format,color,width=520,height=260){
 const b64=await p.evaluate(({format,color,width,height})=>{
   const c=document.createElement('canvas');c.width=width;c.height=height;
   const g=c.getContext('2d');g.fillStyle=color;g.fillRect(0,0,c.width,c.height);
   g.fillStyle='#fff';g.fillRect(22,15,17,10);
   return c.toDataURL(format,.98).split(',')[1];
 },{format,color,width,height});
 return {name:'source.'+format.split('/')[1],mimeType:format,buffer:Buffer.from(b64,'base64')};
}
async function pixel(p,i=.5,j=.5,selector='#output'){
 return p.locator(selector).evaluate((c,[i,j])=>[...c.getContext('2d').getImageData(Math.floor(c.width*i),Math.floor(c.height*j),1,1).data],[i,j]);
}
async function drag(p,a,b){
 const c=p.locator('#sourceCanvas');await c.scrollIntoViewIfNeeded();
 const box=await c.boundingBox(),at=([x,y])=>[box.x+x*box.width,box.y+y*box.height];
 await p.mouse.move(...at(a));await p.mouse.down();await p.mouse.move(...at(b),{steps:6});await p.mouse.up();
}
async function save(p,format,filename){
 await p.click('#export');await p.selectOption('#format',format);
 a.ok(await p.isDisabled('#download'));await p.check('#reviewed');
 const [d]=await Promise.all([p.waitForEvent('download'),p.click('#download')]);
 a.equal(d.suggestedFilename(),filename);
 return fs.readFile(await d.path());
}
async function decoded(p,bytes){
 return p.evaluate(async raw=>{
   const data=Uint8Array.from(atob(raw),ch=>ch.charCodeAt(0));
   const bmp=await createImageBitmap(new Blob([data]));
   const c=document.createElement('canvas');c.width=bmp.width;c.height=bmp.height;
   const g=c.getContext('2d');g.drawImage(bmp,0,0);bmp.close();
   return [.1,.45,.53,.86].map(t=>[...g.getImageData(Math.round(t*c.width),Math.round(.45*c.height),1,1).data]);
 },bytes.toString('base64'));
}
run(async({base,page,offline,fits})=>{
 const p=await page(1366);p.setDefaultTimeout(18000);
 await p.goto(base+'board/');await fits(p);
 a.equal(await p.locator('#film .frame').count(),2);
 a.match(await text(p,'#credits'),/A · 80%/);
 await p.click('#origin');await p.click('#diff');a.match(await text(p,'#summary'),/橙色/);
 await p.click('#merged');
 const before=await pixel(p,.70,.5);await p.click('#clear');
 const after=await pixel(p,.70,.5);a.notDeepEqual(after,before);
 await p.click('#undo');a.deepEqual(await pixel(p,.70,.5),before);
 await p.click('#redo');await drag(p,[.56,.23],[.83,.999]);
 a.deepEqual(await pixel(p,.70,.5),before);
 await p.click('#zoom');await p.click('#pixel');await p.click('#sourceView');
 await p.click('#normal');await p.click('#close');
 await p.click('#next');a.match(await text(p,'.frame:first-child'),/B/);await p.click('#undo');
 await p.click('[data-frame="1"]');await p.click('#corners');await p.click('#align');
 a.equal(await p.locator('#useAdjust').count(),0);await p.click('#close');
 await p.click('#auto');await p.click('#align');
 a.ok(await p.isVisible('#useAdjust'));a.match(await text(p,'#details'),/px/);
 await p.click('#useAdjust');a.ok(await p.isDisabled('#mask'));await p.click('#confirm');
 await p.click('[data-frame="0"]');
 await p.click('#corners');await p.click('#auto');a.ok(await p.isHidden('#error'));
 await p.click('#confirm');await p.selectOption('#mode','chalk');
 const pdf=await save(p,'pdf','board-notes.pdf');
 a.ok(pdf.toString('ascii',0,8).startsWith('%PDF-1.4'));a.equal((pdf.toString('latin1').match(/\/Subtype \/Image/g)||[]).length,1);
 const red=await picture(p,'image/png','#c3211a'),blue=await picture(p,'image/jpeg','#174ac7');
 await p.setInputFiles('#files',[red,blue]);await p.waitForSelector('#demo',{state:'hidden'});
 a.ok(await p.isDisabled('#mask'));await p.click('#export');a.match(await text(p,'#error'),/逐张/);
 await p.click('#full');await p.click('#confirm');await drag(p,[.30,.15],[.70,.80]);
 a.ok((await pixel(p))[2]>185);await p.click('#export');
 a.match(await text(p,'#sourceName'),/B/);
 await p.click('#full');await p.click('#confirm');await drag(p,[.5,.15],[.7,.95]);
 a.deepEqual(await pixel(p,.53,.45),[255,255,255,255]);
 const png=await save(p,'png','board-notes.png'),info=parse(png);
 a.deepEqual([info.width,info.height,info.fields.length],[520,260,0]);
 const [x,y,z,w]=await decoded(p,png);
 a.deepEqual(x,[195,33,26,255]);a.ok(y[2]>185&&y[0]<30);a.deepEqual(z,[255,255,255,255]);a.deepEqual(w,x);
 const map=await decoded(p,await save(p,'map','board-sources.png'));
 a.deepEqual(map.map(v=>v.slice(0,3)),[[27,127,110],[56,114,200],[243,233,224],[27,127,110]]);
 await p.setInputFiles('#files',{name:'private-name.png',mimeType:'image/png',buffer:Buffer.from('invalid')});
 await p.waitForSelector('#error:not([hidden])');
 a.doesNotMatch(await text(p,'#error'),/private-name/);
 a.deepEqual(await pixel(p,.53,.45),z);
 await p.click('#reset');await p.click('#clearAll');a.ok(await p.isDisabled('#export'));
 const q=await page(320);q.setDefaultTimeout(18000);await q.context().setOffline(true);
 await q.goto(offline('board')+'?lang=en');await fits(q);
 const single=await picture(q,'image/webp','#876544',360,510);
 await q.setInputFiles('#files',single);await q.waitForSelector('#demo',{state:'hidden'});
 await q.click('#full');await q.click('[data-point="1"]');await q.keyboard.press('ArrowLeft');
 await q.click('[data-tweak="2"]');await q.click('#rotate');await fits(q);
 await q.click('#confirm');await q.selectOption('#mode','white');await q.selectOption('#ratio','1');
 await q.click('#lang');await q.click('#lang');await fits(q);
 await drag(q,[.1,.1],[.8,.8]);a.deepEqual(await pixel(q),[255,255,255,255]);
 await q.click('#export');
 a.ok(await q.locator('#modal').evaluate(d=>d.scrollWidth<=d.clientWidth+1));
 await q.click('#close');await q.click('#delete');await q.click('#remove');a.ok(await q.isVisible('#blank'));
 console.log('Board Merge · demo, resampling, JPEG/PNG/WebP, exclusion priority, provenance, PDF, mobile offline and undo passed');
});
