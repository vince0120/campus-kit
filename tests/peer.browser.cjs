'use strict';
const run=require('./browser.cjs'),a=require('node:assert/strict'),fs=require('node:fs');
const L=require('../docs/peer/ledger.js'),P=require('../docs/peer/match.js');
function unpack(bytes){
 const files=new Map();let p=0;
 while(bytes.readUInt32LE(p)===0x04034b50){
   const length=bytes.readUInt32LE(p+18),names=bytes.readUInt16LE(p+26),extra=bytes.readUInt16LE(p+28);
   const name=bytes.toString('utf8',p+30,p+30+names);
   a.match(name,/^互评-P0[1-8]\.txt$/);a.ok(!files.has(name));
   const start=p+30+names+extra,data=bytes.subarray(start,start+length);
   a.equal(require('node:zlib').crc32(data),bytes.readUInt32LE(p+14));
   files.set(name,data.toString('utf8'));p=start+length;
 }
 a.equal(bytes.readUInt32LE(p),0x02014b50);return files;
}
run(async({base,page,offline,fits})=>{
 const p=await page(1366);await p.goto(base+'peer/');await fits(p);
 p.setDefaultTimeout(12000);
 async function download(tab,id,suffix){
   const [file]=await Promise.all([tab.waitForEvent('download'),tab.click(id)]);
   a.ok(file.suggestedFilename().endsWith(suffix));return fs.readFileSync(await file.path());
 }
 const store=async()=>L.restore((await download(p,'#save','.json')).toString('utf8'));
 await p.evaluate(()=>Object.defineProperty(navigator,'clipboard',{value:{writeText:async x=>window.copy=x},configurable:true}));
 a.equal(await p.locator('.entry').count(),8);a.equal(await p.locator('.pieces button').count(),16);
 await p.click('#dispatch');a.match(await p.innerText('#quantity'),/6 人 · 10 项/);
 await p.fill('#instructions','请在周三前提交 <b>具体建议</b>');
 a.equal(await p.locator('#partyPreview b').count(),0);
 await p.selectOption('#recipient','P02');await p.click('#copyTicket');
 a.equal(await p.evaluate(()=>window.copy),'课程互评 · P02\r\n\r\n1. 作品 P07\r\n\r\n请在周三前提交 <b>具体建议</b>\r\n');
 const files=unpack(await download(p,'#zip','.zip'));a.equal(files.size,6);
 for(const item of L.tickets(L.sample(),'请在周三前提交 <b>具体建议</b>','open')){
   a.equal(files.get(item.name),'\uFEFF'+item.body);
 }
 await p.selectOption('#scope','active');a.match(await p.innerText('#quantity'),/13 项/);
 await p.selectOption('#scope','all');a.match(await p.innerText('#quantity'),/16 项/);await p.click('#close');
 a.equal((await store()).plan.totals.open,10);
 await p.click('[data-person="P07"] .end button');await p.click('#absent');
 a.match(await p.innerText('#dialog'),/保留 14 项，新增 0 项，撤下 2 项/);
 await p.click('#decline');a.equal((await store()).plan.gap,null);
 await p.click('[data-person="P07"] .end button');await p.click('#absent');await p.click('#accept');
 a.match(await p.innerText('#alert'),/还缺 2/);
 for(const offer of ['P03','P04']){
   await p.selectOption('#offer',offer);await p.click('#addOne');await p.click('#accept');
 }
 a.ok(await p.isHidden('#alert'));
 const saved=await download(p,'#save','.json');
 const {plan}=L.restore(saved.toString());
 a.equal(plan.links.length,16);a.equal(P.diff(L.sample().links,plan.links).kept.length,14);
 await p.click('#undo');a.match(await p.innerText('#alert'),/缺 1/);
 await p.click('[data-tab="out"]');await p.click('[data-person="P01"] .pieces button:first-child');
 await p.click('#phase-open');await p.click('#accept');a.equal((await store()).plan.totals.done,2);
 await p.click('#new');if(await p.isVisible('#accept'))await p.click('#accept');
 await p.setInputFiles('#json',{name:'progress.json',mimeType:'application/json',buffer:saved});
 await p.waitForSelector('#tasks');a.deepEqual((await store()).plan,plan);
 await p.fill('#rules','P01 P04');a.ok(await p.isDisabled('#save'));a.ok(await p.locator('#results').getAttribute('inert')!==null);
 await p.click('#solve');a.match(await p.innerText('#error'),/冲突/);await p.click('#discard');
 a.deepEqual((await store()).plan,plan);
 await p.click('#pin');await p.fill('#pins','P01 P02 完成');await p.click('#pinApply');a.match(await p.innerText('#modalError'),/回避|上限/);
 await p.fill('#pins','P02 P07 完成');await p.click('#pinApply');await p.click('#accept');
 a.equal((await store()).plan.totals.done,4);await p.click('#csv');
 const csv=(await download(p,'#accept','.csv')).toString('utf8');
 a.match(csv,/"P02","P07","完成"/);a.ok(!csv.includes('请在周三'));
 await p.click('[data-tab="incoming"]');await p.fill('#find','P07');
 a.equal(await p.locator('.entry').count(),1);a.ok(await p.isVisible('[data-person="P07"] .done'));
 await p.fill('#find','');await p.selectOption('#filter','short');a.equal(await p.locator('.entry').count(),0);
 await p.click('#dispatch');await p.selectOption('#scope','open');await p.click('#markAll');await p.click('#accept');
 a.equal((await store()).plan.totals.open,0);
 await p.setInputFiles('#json',{name:'bad.json',mimeType:'application/json',buffer:Buffer.from('{}')});
 await p.waitForSelector('#error');a.equal((await store()).plan.totals.open,0);
 const q=await page(320);await q.context().setOffline(true);await q.goto(offline('peer'));await fits(q);
 await q.click('#help');await fits(q);await q.click('#close');
 await q.fill('#roster','A\nB\nC\nD');await q.click('#solve');await q.click('#accept');
 a.ok(await q.isHidden('#demo'));a.equal(await q.inputValue('#rules'),'');
 a.equal(await q.locator('.open').and(q.locator('[data-task]')).count(),8);
 const roster=Array.from({length:26},(_,i)=>'TestLongNumber'+(1090+i)+',G'+(i%5)).join('\n');
 await q.setInputFiles('#file',{name:'class.csv',mimeType:'text/csv',buffer:Buffer.from('代号,组别\n'+roster)});
 await q.click('#accept');await q.click('#solve');await fits(q);await q.click('#accept');
 a.equal(await q.locator('.entry').count(),12);await fits(q);
 await q.click('#next');await q.click('#next');a.equal(await q.locator('.entry').count(),2);
 await q.click('#dispatch');await fits(q);await q.click('#close');
 await q.click('#reshuffle');await q.click('#accept');
 await q.fill('#rules','<img src=x>');await q.click('#solve');a.ok(await q.isVisible('#error'));a.ok(!await q.isVisible('img'));
 await q.click('#discard');const data=await download(q,'#save','.json');
 a.equal(L.restore(data.toString()).plan.links.length,52);await fits(q);
 a.equal(await q.evaluate(()=>location.hash),'');
 console.log('Peer: locked recovery, 2 replacements, personal tickets, ZIP, CSV, rejected conflicts, mobile offline class import passed');
}).catch(e=>{console.error(e);process.exitCode=1;});
