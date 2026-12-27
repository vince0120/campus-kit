'use strict';
const run=require('./browser.cjs'),a=require('node:assert/strict'),fs=require('node:fs/promises');
const file=(name,raw)=>({name,mimeType:'text/plain',buffer:Buffer.from(raw)});
async function download(p,trigger){
 const [d]=await Promise.all([p.waitForEvent('download'),p.click(trigger)]);
 return fs.readFile(await d.path(),'utf8');
}
run(async({base,page,offline,fits})=>{
 const p=await page();await p.goto(base+'survey/');await fits(p);
 a.match(await p.textContent('#stats'),/0\.876/);
 a.match(await p.textContent('#pending'),/4 份/);
 await p.click('[data-distribution="2"]');a.match(await p.textContent('dialog'),/已反向/);await p.click('#close');
 await p.selectOption('[data-col="3"]','forward');
 a.match(await p.textContent('#reasons'),/负相关/);a.match(await p.textContent('#stats'),/0\.073/);
 await p.selectOption('[data-col="3"]','back');
 await p.click('[data-view="15"]');a.match(await p.textContent('#dialog'),/8 → 值异常/);await p.click('#close');
 await p.click('[data-keep="17"]');a.match(await p.textContent('#pending'),/3 份/);
 await p.click('[data-keep="16"]');a.match(await p.textContent('[data-keep="16"]'),/撤销/);
 await p.click('[data-keep="16"]');a.match(await p.textContent('#pending'),/4 份/);
 const plot=await download(p,'#plot');
 a.ok(await p.evaluate(s=>{
   const doc=new DOMParser().parseFromString(s,'image/svg+xml');
   return doc.documentElement.tagName==='svg'&&doc.querySelectorAll('rect').length>15&&!doc.querySelector('parsererror');
 },plot));
 a.doesNotMatch(plot,/常被打断|A01|答卷编号/);
 await p.click('[data-filter="all"]');await p.click('#next');a.match(await p.textContent('#pageNum'),/2 \/ 2/);await p.click('#prev');
 await p.click('#paste');await p.fill('#raw','Q1,Q1\n1,2');await p.click('#accept');a.match(await p.textContent('#message'),/重复列名/);
 const raw='ID\tQ1\tQ2\t备注\n000013\t1\t同意\tPRIVATE-1\n000014\t2\t中立\tPRIVATE-2\n000015\t3\t不同意\t私人备注\n000016\t4\t99\tXYZ';
 await p.fill('#raw',raw);await p.click('#accept');a.match(await p.textContent('#pending'),/4 份/);
 await p.click('#config');await p.fill('#high','3');await p.fill('#labels','不同意,中立,同意');await p.fill('#missing','1');
 await p.click('#applySettings button');a.match(await p.textContent('#message'),/重合/);
 await p.fill('#missing','99');await p.click('#applySettings button');await p.selectOption('[data-col="2"]','back');
 a.match(await p.textContent('#pending'),/1 份/);a.match(await p.textContent('#stats'),/1\.000/);
 await p.click('#saveRule');const template=await download(p,'#downloadRule');
 a.equal(JSON.parse(template).items[1].reverse,true);a.doesNotMatch(template,/PRIVATE|00001|私人备注/);
 const report=await download(p,'#report');
 a.match(report,/题间平均相关 \| 1.000/);
 await p.click('#detail');a.match(await p.textContent('#dialog'),/重新对应/);
 const csv=await download(p,'#downloadRows');
 a.match(csv,/2,是,完整,,2,1.000000,1,1/);a.match(csv,/缺答 T02；值异常 T01/);
 for(const text of [csv,report])a.doesNotMatch(text,/PRIVATE|00001|私人备注|XYZ|同意/);
 await p.click('#none');a.ok(await p.isHidden('#results'));a.ok(await p.isDisabled('#saveRule'));
 await p.click('#reset');await p.click('#confirm');a.ok(await p.isVisible('#empty'));a.ok(!((await p.textContent('body')).includes('00001')));
 await p.click('#example');a.match(await p.textContent('#stats'),/0\.876/);
 const m=await page(320);await m.context().setOffline(true);await m.goto(offline('survey'));await fits(m);
 const swapped='Q2,备注,ID,Q1\n同意,PRIVATE-1,000013,1\n中立,PRIVATE-2,000014,2\n不同意,私人备注,000015,3\n99,XYZ,000016,4';
 await m.setInputFiles('#file',file('data.csv',swapped));await m.waitForSelector('#demo',{state:'hidden'});
 await m.setInputFiles('#rulesFile',file('rules.json',template));await m.waitForFunction(()=>document.querySelector('#stats').textContent.includes('1.000'));
 a.equal(await download(m,'#report'),report);
 await m.click('#detail');a.equal(await download(m,'#downloadRows'),csv);await fits(m);
 await m.setInputFiles('#rulesFile',file('bad.json',template.replace('Q1','Q9')));
 await m.waitForSelector('#error:not([hidden])');a.match(await m.textContent('#error'),/缺少/);
 a.equal(await download(m,'#report'),report);
 await m.click('#paste');await m.fill('#raw','Q1,Q2,<img src=x onerror=alert(1)>\n2,<svg>,1\n3,4,2');await m.click('#accept');
 await m.click('[data-view="2"]');a.match(await m.textContent('#dialog'),/<svg>/);
 a.equal(await m.locator('#pool img').count(),0);a.equal(await m.locator('.answer svg').count(),0);await m.click('#close');await fits(m);
 await m.click('#help');await fits(m);await m.click('#close');
 a.equal(await m.evaluate(()=>localStorage.length+sessionStorage.length),0);
 if(process.env.SURVEY_REFERENCE){
   await p.setInputFiles('#file',process.env.SURVEY_REFERENCE);await p.waitForFunction(()=>document.querySelector('#stats').textContent.includes('0.839'));
   a.match(await p.textContent('#stats'),/60\/ 60/);a.match(await p.textContent('#stats'),/0\.567/);
   console.log('UCLA reference, 60 x 4: raw alpha 0.839 and mean r 0.567');
 }
 console.log('Survey: duplicate decisions, reversal, complete cases, SVG/CSV/report privacy, reordered offline template, safe text and mobile passed');
});
