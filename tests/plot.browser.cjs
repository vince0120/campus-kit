'use strict';
const run=require('./browser.cjs'),a=require('node:assert/strict'),fs=require('node:fs/promises');
const {parse}=require('../docs/scrub/inspect.js');
const text=(p,s)=>p.locator(s).innerText();
const input=(p,b)=>p.setInputFiles('#json',{name:'record.json',mimeType:'application/json',buffer:b});
async function download(p,selector){
 const [d]=await Promise.all([p.waitForEvent('download'),p.click(selector)]);
 return fs.readFile(await d.path());
}
async function tap(p,u,v,touch=false){
 const c=p.locator('#pic');await c.scrollIntoViewIfNeeded();
 const b=await c.boundingBox(),x=b.x+u*b.width,y=b.y+v*b.height;
 if(touch)await p.touchscreen.tap(x,y);else await p.mouse.click(x,y);
}
async function image(p,fill){
 const data=await p.evaluate(color=>{
   const c=document.createElement('canvas');c.width=1200;c.height=720;
   const g=c.getContext('2d');g.fillStyle=color;g.fillRect(0,0,1200,720);
   g.fillStyle='#126752';g.fillRect(600,358,18,4);
   return c.toDataURL('image/png').split(',')[1];
 },fill);
 return {name:'grid.png',mimeType:'image/png',buffer:Buffer.from(data,'base64')};
}
run(async({page,base,offline,fits})=>{
 const p=await page(1366);
 p.setDefaultTimeout(12000);
 await p.goto(base+'plot/');
 a.equal(await text(p,'#n'),'3');a.match(await text(p,'.values'),/74/);
 await p.click('[data-mode=color]');
 a.match(await text(p,'#stats'),/41 \/ 41/);a.equal(await p.inputValue('#series'),'B');
 await p.check('#skipEdges');a.match(await text(p,'#stats'),/39 \/ 41/);await p.uncheck('#skipEdges');
 await p.fill('#t1','202');a.ok(await p.isDisabled('#take'));await p.fill('#t1','41');
 await p.click('#take');a.equal(await text(p,'#n'),'44');
 const initial=await download(p,'#csv');
 const lines=initial.toString().trim().split(/\r?\n/);
 a.equal(lines.length,45);
 for(let i=0;i<=40;i++){
   const cells=lines[4+i].split(',');
   a.equal(cells[1],'"B"');a.ok(Math.abs(Number(cells[2])-i/4)<1e-8);
   // Butt caps at the first and last column truncate the stroke. Bound their
   // error by the physical half-width. Interior samples must be within 1 px.
   const limit=(i===0||i===40) ? .55 : .17;
   a.ok(Math.abs(Number(cells[3])-(6+57*(1-Math.exp(-i*7.5/137))))<limit,'trace '+i);
 }
 await p.click('#undo');a.equal(await text(p,'#n'),'3');
 await p.click('#redo');a.equal(await text(p,'#n'),'44');
 await p.click('#undo');
 await p.click('[data-mode=cal]');
 await p.selectOption('#scalex','log');a.ok(await p.isDisabled('#confirmCal'));
 await p.fill('#value0','1');a.ok(await p.isEnabled('#confirmCal'));await p.click('#cancelCal');
 await p.click('#lang');a.equal(await p.getAttribute('html','lang'),'en');
 await p.click('[data-mode=check]');
 await p.fill('#known0','6');await p.fill('#known1','40');
 await tap(p,.611,.56);
 a.equal(await p.locator('.check').count(),1);
 await p.click('[data-mode=read]');
 await p.click('[data-point="2"]');
 await p.click('#export');
 await p.fill('#source','=SUM(1,2)');await p.selectOption('#meaning','SE');
 const record=await download(p,'#giveJson'),state=JSON.parse(record.toString());
 a.equal(state.meaning,'SE');a.equal(state.checks.length,1);a.ok(record.length<2200);
 const saved=await download(p,'#csv');
 a.ok(saved.toString().includes('"\'=SUM(1,2)"'));a.ok(saved.toString().includes('"SE"'));
 await p.click('#export');
 const png=await download(p,'#givePng'),info=parse(png);
 a.equal(info.width,1360);a.equal(info.height,820);a.equal(info.fields.length,0);
 await p.click('#reset');await p.click('#yes');await input(p,record);
 a.equal((await download(p,'#csv')).toString()===saved.toString(),true);
 const other=structuredClone(state);
 other.cal.y=[10,110,'linear'];
 other.checks=[];
 other.points.reverse();
 await p.click('#compare');
 await p.setInputFiles('#pairFile',{name:'independent.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(other))});
 await p.waitForSelector('#reviewData .sheet');
 a.equal(await text(p,'#reviewData .tag'),'Paired 3');
 a.equal(await p.locator('#reviewData td.offset').count(),3);
 await p.fill('#radius','0');a.ok(await p.isDisabled('#saveReview'));await p.fill('#radius','8');
 const pairs=(await download(p,'#saveReview')).toString().trim().split(/\r?\n/);
 a.equal(pairs.length,4);a.equal(Number(pairs[1].split(',')[10]),0);
 a.ok(Math.abs(Number(pairs[1].split(',')[13])-10)<1e-8);
 await p.click('[data-review="2"]');
 a.ok((await download(p,'#csv')).equals(saved));
 await fits(p);

 const pic=await image(p,'#ebf6f2');
 await p.setInputFiles('#image',pic);
 await p.waitForSelector('#confirmCal');a.ok(await p.isDisabled('[data-mode=read]'));
 for(const pt of [[.1,.1],[.9,.1],[.9,.9],[.1,.9]])await tap(p,...pt);
 await p.click('#confirmCal');await tap(p,.5,.5);
 a.equal(await text(p,'#n'),'1');a.ok(Math.abs(Number(await text(p,'.values strong >> nth=0'))-5)<.05);
 a.ok(Math.abs(Number(await text(p,'.values strong >> nth=1'))-50)<.35);
 await p.click('[data-part=up]');await tap(p,.5,.7);a.ok(await p.isVisible('#inline'));
 await tap(p,.5,.34);await tap(p,.5,.58);
 const row=await p.locator('tbody tr td').allInnerTexts();
 a.ok(Math.abs(Number(row[4])-40)<.4);a.ok(Math.abs(Number(row[5])-70)<.4);
 await p.click('#in');a.equal(await text(p,'#fit'),'160%');await p.click('#fit');
 const x=Number(await text(p,'.values strong >> nth=0'));await p.focus('#pic');await p.keyboard.press('ArrowRight');
 a.ok(Number(await text(p,'.values strong >> nth=0'))>x);await p.keyboard.press('Control+z');
 a.equal(Number(await text(p,'.values strong >> nth=0')),x);
 await p.click('#export');const data=await download(p,'#giveJson');
 a.match(JSON.parse(data.toString()).image.id,/^[0-9a-f]{64}$/);
 await p.setInputFiles('#image',await image(p,'#efefef'));await p.click('#yes');
 await input(p,data);await p.waitForSelector('#error:not([hidden])');
 a.match(await text(p,'#error'),/file ID/);a.equal(await text(p,'#n'),'0');
 const q=await page(320);q.setDefaultTimeout(12000);await q.context().setOffline(true);
 await q.goto(offline('plot')+'?lang=en');
 for(const m of ['read','check','color','cal']){
   await q.click('[data-mode='+m+']');await fits(q);
 }
 await q.click('#cancelCal');
 await q.setInputFiles('#image',pic);await q.waitForSelector('#confirmCal');
 await input(q,data);await q.click('#yes');a.equal(await text(q,'#n'),'1');
 await q.click('#lang');a.equal(await q.getAttribute('html','lang'),'zh-CN');
 await tap(q,.33,.44,true);a.equal(await text(q,'#n'),'2');
 await q.click('#compare');await q.setInputFiles('#pairFile',{name:'peer.json',mimeType:'application/json',buffer:data});
 await q.waitForSelector('#reviewData .sheet');await fits(q);a.match(await text(q,'#reviewData'),/已配对 1/);
 await q.click('#close');
 await fits(q);await q.click('#help');a.ok(await q.isVisible('dialog ol'));
 await q.click('#close');await q.click('#export');await fits(q);await q.click('#close');
 console.log('Plot Reader: 41 calibrated color picks, vertical bars, check point, PNG, CSV, image-bound restore and offline bilingual touch passed');
});
