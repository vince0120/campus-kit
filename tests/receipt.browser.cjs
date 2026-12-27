'use strict';
const run=require('./browser.cjs'),a=require('node:assert/strict'),fs=require('node:fs');
const R=require('../docs/receipt/match.js');
function syntheticPDF(){
 const s='BT /F1 14 Tf 18 170 Td (TEST DATA ONLY) Tj 0 -35 Td (Invoice number: SAMPLE0022) Tj 0 -35 Td (Invoice total: CNY 18.50) Tj ET';
 const objs=['<< /Type /Catalog /Pages 2 0 R >>','<< /Type /Pages /Count 1 /Kids [3 0 R] >>',
  '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 350 210] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>',
  '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>','<< /Length '+s.length+' >>\nstream\n'+s+'\nendstream'];
 let body='%PDF-1.4\n',ref='0000000000 65535 f \n';
 objs.forEach((obj,i)=>{
   ref+=String(body.length).padStart(10,'0')+' 00000 n \n';
   body+=i+1+' 0 obj\n'+obj+'\nendobj\n';
 });
 return Buffer.from(body+'xref\n0 6\n'+ref+'trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n'+body.length+'\n%%EOF\n');
}
const asPDF=(name='demo.pdf')=>({name,mimeType:'application/pdf',buffer:syntheticPDF()});
const download=async(p,selector)=>{
 const [d]=await Promise.all([p.waitForEvent('download'),p.click(selector)]);
 return fs.readFileSync(await d.path());
};
function readZip(bytes){
 let pos=0;
 const out=new Map();
 while(bytes.readUInt32LE(pos)===0x04034b50){
   const size=bytes.readUInt32LE(pos+18),n=bytes.readUInt16LE(pos+26),extra=bytes.readUInt16LE(pos+28);
   const name=bytes.subarray(pos+30,pos+30+n).toString();
   a.equal(bytes.readUInt16LE(pos+8),0);
   pos+=30+n+extra;
   out.set(name,bytes.subarray(pos,pos+size));pos+=size;
 }
 a.equal(bytes.readUInt32LE(pos),0x02014b50);return out;
}
run(async({page,base,offline,fits})=>{
 const p=await page();p.setDefaultTimeout(17000);
 const click=s=>p.click(s),get=s=>p.innerText(s);
 await p.goto(base+'receipt/');await fits(p);
 a.match(await get('#totals'),/255\.80/);a.match(await get('#slip'),/I8/);
 a.equal(await p.locator('.active').count(),3);
 await click('#confirm');a.equal(await p.locator('.group').count(),2);
 a.ok(await p.isDisabled('#confirm'));a.match(await get('#options'),/有多解/);
 await click('[data-option="4,11"]');await click('#confirm');
 a.ok(await p.isEnabled('#confirm'));a.match(await get('#slip'),/文具/);
 await click('[data-move="up"][data-index="2"]');
 a.match(await p.locator('.group').nth(1).innerText(),/茶歇/);
 await click('[data-move="split"][data-index="1"]');a.match(await get('#slip'),/茶歇/);
 await click('#undo');a.equal(await p.locator('.group').count(),3);
 await click('#redo');a.equal(await p.locator('.group').count(),2);
 await click('#lang');a.match(await get('#slip'),/Snacks/);
 await click('#start');await p.fill('#newName','Demo <not markup>');await click('#create');
 a.equal(await p.locator('.item').count(),0);a.match(await get('#name'),/<not markup>/);
 await click('#pasteButton');
 await p.fill('#raw','item,amount,reference\nPoster,18.555,A1');
 a.ok(await p.isDisabled('#import'));a.match(await get('#err'),/18|CNY/);
 await p.fill('#raw','item,amount,reference\nPoster,18.50,A1\nSpare,27.50,A1');
 a.ok(await p.isDisabled('#import'));a.match(await get('#err'),/Duplicate/);
 await p.fill('#raw','item,amount,reference\nPoster,18.50,A1\nSpare,27.50,A2');
 await click('#import');a.equal(await p.locator('.item').count(),2);
 await click('[data-add="i"]');
 await p.setInputFiles('#proof',asPDF());await p.waitForSelector('#preview canvas');await click('#useHint');
 a.equal(await p.inputValue('#amount'),'18.50');a.equal(await p.inputValue('#ref'),'SAMPLE0022');
 await p.fill('#item','Print');await click('#apply');a.ok(await p.isEnabled('#confirm'));
 const image=async color=>({name:'same-name.png',mimeType:'image/png',buffer:Buffer.from(await p.evaluate(color=>{
   const c=document.createElement('canvas');c.width=46;c.height=18;
   const x=c.getContext('2d');x.fillStyle=color;x.fillRect(2,2,40,12);
   return c.toDataURL().split(',')[1];
 },color),'base64')});
 const order=await image('#4355ee'),pay=await image('#098766');
 await click('[data-edit="1"]');await p.setInputFiles('#proof',asPDF('renamed.pdf'));
 await p.waitForSelector('#err');a.match(await get('#err'),/already attached/);
 await p.setInputFiles('#proof',pay);await p.waitForSelector('#preview img');
 await p.selectOption('#role','order');await p.setInputFiles('#proof',order);
 await p.waitForSelector('[data-show="1"]');await click('#apply');await click('#confirm');
 await click('[data-edit="3"]');a.ok(await p.isDisabled('#amount'));await click('#close');
 const state=await download(p,'#save');a.equal(R.restore(state.toString()).groups.length,1);
 a.ok(!state.toString().includes('same-name.png')&&!state.toString().includes('blob:'));
 await click('#export');a.ok(await p.isDisabled('#zip'));a.ok(!(await download(p,'#csv')).toString().includes('SAMPLE0022'));
 await p.check('#withRef');a.match((await download(p,'#csv')).toString(),/SAMPLE0022/);await p.check('#ack');
 const zipBytes=await download(p,'#zip'),zip=readZip(zipBytes);
 a.deepEqual([...zip.keys()],['00-list.csv','01-1-invoice-001-I3.pdf','01-2-order-001-P1.png','01-3-payment-001-P1.png']);
 a.ok(!zip.get('00-list.csv').toString().includes('Spare'));
 a.ok(zip.get('01-1-invoice-001-I3.pdf').equals(syntheticPDF()));
 a.ok(zip.get('01-2-order-001-P1.png').equals(order.buffer));
 a.ok(zip.get('01-3-payment-001-P1.png').equals(pay.buffer));
 await click('#close');
 const q=await page(320);q.setDefaultTimeout(18000);await q.context().setOffline(true);
 await q.goto(offline('receipt')+'?lang=en');await fits(q);
 await q.click('#open');await q.setInputFiles('#project',{name:'project.json',mimeType:'application/json',buffer:state});
 await q.waitForSelector('#relink');await fits(q);
 await q.click('#export');await q.check('#ack');a.ok(await q.isDisabled('#zip'));await q.click('#close');
 await q.click('#relink');await q.setInputFiles('#originals',[asPDF('another.pdf'),order]);
 await q.waitForFunction(()=>document.querySelector('#progress')?.textContent.includes('1 missing'));
 await q.setInputFiles('#originals',[pay]);await q.waitForSelector('#modal',{state:'hidden'});
 a.ok(await q.isHidden('#relink'));
 await q.click('[data-edit="3"]');await q.waitForSelector('#preview canvas');await fits(q);
 a.ok(await q.locator('#modal').evaluate(d=>d.clientWidth+1>=d.scrollWidth));await q.click('#close');
 await q.click('#export');await q.check('#withRef');await q.check('#ack');const again=await download(q,'#zip');
 a.ok(again.equals(zipBytes));
 const restored=readZip(again);
 for(const [key,bytes] of zip)a.ok(restored.get(key).equals(bytes));
 await q.click('#close');await q.click('#lang');await q.click('#help');await fits(q);
 console.log('Receipt Match: review, grouping, local PDF hints, distinct files with same name, verified restore, offline ZIP passed');
});
