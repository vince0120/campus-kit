'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs/promises');
const run=require('./browser.cjs'),{zip,compressed}=require('./changes-fixture.cjs');
const Sheet=require('../docs/changes/workbook.js');
const rosterStats=p=>p.locator('[data-stat] b').evaluateAll(nodes=>nodes.map(n=>Number(n.textContent)));
const stats=p=>p.locator('.numbers strong').evaluateAll(nodes=>nodes.map(n=>n.textContent));
async function fit(p){
 const info=await p.locator('#modal').evaluate(el=>[el.scrollWidth,el.clientWidth]);
 assert.ok(info[0]<=info[1]+1,'Dialog overflow '+JSON.stringify(info));
}
async function done(p){await p.waitForSelector('#busy',{state:'hidden'});}
async function download(p,id,filename){
 const [d]=await Promise.all([p.waitForEvent('download'),p.click(id)]);
 assert.equal(d.suggestedFilename(),filename);
 return fs.readFile(await d.path());
}
const file=(name,buffer)=>({name,buffer:Buffer.from(buffer),mimeType:'application/octet-stream'});
async function workbook(){
 const ns='http://schemas.openxmlformats.org/spreadsheetml/2006/main',rel='http://schemas.openxmlformats.org/officeDocument/2006/relationships';
 const cases=[
   [['Topic','Title','Seats','Pool'],['W','Wetlands &amp; birds','1','SECRETLAB'],['V','Museum &lt;Hall&gt;','1','SECRETLAB']],
   [['Student','Choice 1','Choice 2'],['Private01','W=V'],['Private02','V','W'],['None03']],
   [['Pool','Limit'],['SECRETLAB','1']]
 ];
 const sheets=cases.map((rows,index)=>'<sheet name="Tab '+index+'" sheetId="'+(index+1)+'" r:id="r'+index+'"/>');
 const links=cases.map((rows,index)=>'<Relationship Id="r'+index+'" Type="'+rel+'/worksheet" Target="worksheets/sheet'+index+'.xml"/>');
 const parts={
   'xl/workbook.xml':'<workbook xmlns="'+ns+'" xmlns:r="'+rel+'"><sheets>'+sheets.join('')+'</sheets></workbook>',
   'xl/_rels/workbook.xml.rels':'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'+links.join('')+'</Relationships>'
 };
 for(const [i,rows] of cases.entries()){
   parts['xl/worksheets/sheet'+i+'.xml']='<worksheet xmlns="'+ns+'"><sheetData>'+rows.map((items,j)=>
     '<row r="'+(j+1)+'">'+items.map((value,k)=>'<c r="'+String.fromCharCode(65+k)+(j+1)+'" t="inlineStr"><is><t>'+value+'</t></is></c>').join('')+'</row>').join('')+'</sheetData></worksheet>';
 }
 return file('field-projects.xlsx',await (await zip(parts)).arrayBuffer());
}
run(async({page,base,offline,fits})=>{
 const p=await page(1366);p.setDefaultTimeout(12500);
 await p.goto(base+'rank/');await fits(p);
 assert.deepEqual(await rosterStats(p),[11,9,1,1]);
 assert.deepEqual(await stats(p),['1.22','3','1.33','2']);
 await p.click('[data-rule="sum"]');await p.click('#compare');await fit(p);
 assert.equal(await p.locator('.delta:not(.head)').count(),3);
 await p.click('#done');await p.click('[data-rule="worst"]');
 await p.click('[data-stat="waiting"]');
 assert.equal(await p.locator('.student').count(),1);
 assert.match(await p.innerText('.student'),/S03/);
 await p.click('.student');await p.click('[data-alt="0"]');
 assert.match(await p.innerText('#witness'),/S03/);
 assert.match(await p.innerText('#witness'),/1\.33/);
 await p.click('#done');await p.click('#all');
 await p.click('#showCut');assert.match(await p.innerText('#panel'),/4 人 − 3 席 = 1 人/);
 await p.click('#extraMore');assert.match(await p.innerText('#panel'),/夜间照明/);await p.click('#done');
 await p.click('#limits');await p.fill('#findCap','降雨');
 assert.equal(await p.locator('.adjust input:visible').count(),1);
 await p.fill('.adjust input:visible','3');await p.click('#calculate');await done(p);
 assert.match(await p.innerText('#panel'),/没有变化/);await p.click('#done');
 assert.deepEqual(await rosterStats(p),[11,9,1,1]);
 await p.click('#back');await p.click('#addOne');await done(p);await fit(p);
 assert.equal(await p.locator('.delta:not(.head)').count(),2);
 assert.match(await p.innerText('.changeGrid'),/S04/);
 await p.click('#done');assert.deepEqual(await rosterStats(p),[11,10,0,1]);
 await p.selectOption('#filter','moved');assert.equal(await p.locator('.student').count(),2);
 await p.click('#language');assert.deepEqual(await rosterStats(p),[11,10,0,1]);
 assert.equal(await p.innerText('h1'),'Topic Match');
 await p.click('#export');await p.click('#private');assert.ok(await p.isVisible('#warning'));
 await p.check('#agree');const bytes=await download(p,'#private','CampusKit-topic-private.zip');await done(p);
 const archive=await Sheet.archive(new Blob([bytes]));
 const json=await archive.read('plan.json');
 assert.equal(JSON.parse(json).changes[0].cap,4);
 assert.match(await archive.read('changes-worst.csv'),/S03,,.*,A,1/);
 assert.match(await archive.read('roster-sum.csv'),/S11/);
 assert.doesNotMatch(await archive.read('preview.html'),/S03|S11|LAB|River sensors|roster-sum/);
 await p.click('#back');await p.click('#edit');await fit(p);
 await p.setInputFiles('#snapshot',file('plan.json',json));await done(p);
 assert.deepEqual(await rosterStats(p),[11,10,0,1]);
 assert.ok(await p.isHidden('#demo'));
 await p.click('#edit');await p.click('#blankAll');assert.doesNotMatch(await p.inputValue('#data-topics'),/River sensors/);
 await p.click('#blankAll');assert.match(await p.inputValue('#data-topics'),/River sensors/);
 const templates=await Sheet.archive(new Blob([await download(p,'#template','CampusKit-topic-template.zip')]));
 assert.match(await templates.read('topics.csv'),/River sensors/);
 await p.setInputFiles('#file',file('bad.xlsx',await (await compressed()).arrayBuffer()));
 await done(p);await p.waitForSelector('#warning');assert.match(await p.innerText('#warning'),/formulas/);
 const book=await workbook();
 for(const [i,k] of ['topics','people','pools'].entries()){
   await p.click('[data-tab="'+k+'"]');await p.setInputFiles('#file',book);await done(p);
   assert.equal(await p.locator('#sheet option').count(),3);
   assert.ok(await p.isDisabled('#run'));await p.selectOption('#sheet',String(i));await p.click('#import');
   await done(p);assert.ok(await p.isEnabled('#run'));
 }
 await p.click('#run');await done(p);
 assert.deepEqual(await rosterStats(p),[3,1,1,1]);
 assert.ok(await p.isHidden('#demo'));
 await p.click('#export');const summary=(await download(p,'#summary','CampusKit-topic-summary.html')).toString('utf8');
 assert.match(summary,/Class allocation/);
 assert.doesNotMatch(summary,/Private0|None03|SECRETLAB|Museum|Wetlands|field-projects|<script/i);
 const preview=await page(320);await preview.setContent(summary);await fits(preview);
 assert.equal(await preview.locator('table tr').count(),3);await preview.close();
 await p.click('#addOne');await done(p);await p.click('#done');
 assert.deepEqual(await rosterStats(p),[3,2,0,1]);
 assert.match(await p.innerText('#rows'),/Museum <Hall>/);
 assert.equal(await p.locator('#rows hall').count(),0);
 await p.fill('#search','PRIVATE02');assert.equal(await p.locator('.student').count(),1);
 await p.click('#edit');await p.click('[data-tab="people"]');
 await p.setInputFiles('#file',file('bad.csv','Student,Choice 1\nA,Q\nB,W'));await done(p);
 await p.click('#run');await done(p);assert.match(await p.innerText('#warning'),/topic code/);
 await p.click('#close');assert.deepEqual(await rosterStats(p),[3,2,0,1]);
 assert.doesNotMatch(p.url(),/Private|SECRETLAB|None03/);
 await p.close();

 for(const width of [320,390,790,840]){
   const m=await page(width);m.setDefaultTimeout(12500);await m.context().setOffline(true);
   await m.goto(offline('rank')+'?lang=en');await fits(m);
   for(const trigger of ['#help','#explain','#showCut','#extra','#compare','#edit','#limits','#export']){
     await m.click(trigger);assert.ok(await m.isVisible('dialog#modal[open]'),trigger+' '+width+' '+(await m.innerText('#error')));await fit(m);await m.click('#close');
   }
   await m.click('[data-stat="waiting"]');await m.click('.student');
   await m.click('[data-alt="0"]');await fit(m);await m.click('#done');
   await m.click('#addOne');await done(m);await fit(m);await m.click('#done');
   await fits(m);assert.deepEqual(await rosterStats(m),[11,10,0,1]);
   await m.click('#language');assert.equal(await m.innerText('h1'),'选题试分');
   await m.click('#back');await m.click('#edit');await m.click('#blankAll');
   const long='Project0123456789012345';
   for(const [k,data] of [
     ['topics',long+',城市观察'+'示'.repeat(47)+',1,POOL\nB,第二题,1,POOL'],
     ['people','STUDENT000000000000012,'+long+'=B\nSTUDENT000000000000023,B\nStudent03,B\nSTUDENT009'],
     ['pools','POOL,1']]){
     await m.click('[data-tab="'+k+'"]');await m.fill('#data-'+k,data);
   }
   await m.fill('#seed','987');await m.click('#run');await done(m);
   assert.deepEqual(await rosterStats(m),[4,1,2,1]);await fits(m);
   await m.click('[data-person="1"]');await fit(m);await m.click('#close');
   await m.click('#limits');await fit(m);await m.click('#close');
   await m.click('#reset');await m.click('#replace');assert.deepEqual(await rosterStats(m),[11,9,1,1]);
   await m.close();
 }
 console.log('Rank · capacity trials, alternative witnesses, workbook selection, privacy, backup and 4 offline widths passed');
}).catch(e=>{console.error(e);process.exitCode=1;});
