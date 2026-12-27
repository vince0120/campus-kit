'use strict';
const run=require('./browser.cjs'),assert=require('node:assert/strict'),fs=require('node:fs/promises');
const {zip}=require('./changes-fixture.cjs');
const {calendar}=require('../docs/shared/calendar.js'),{midnight}=require('../docs/shared/common.js');
async function fixtures(){
 const ns='http://schemas.openxmlformats.org/spreadsheetml/2006/main',rel='http://schemas.openxmlformats.org/officeDocument/2006/relationships';
 const book='<workbook xmlns="'+ns+'" xmlns:r="'+rel+'"><sheets><sheet name="Notice" sheetId="1" r:id="r1"/><sheet name="West" sheetId="2" r:id="r2"/></sheets></workbook>';
 const links='<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'+[1,2].map(n=>
   '<Relationship Id="r'+n+'" Type="'+rel+'/worksheet" Target="worksheets/sheet'+n+'.xml"/>').join('')+'</Relationships>';
 function sheet(rows){
   return '<worksheet xmlns="'+ns+'"><sheetData>'+rows.map((row,i)=>'<row r="'+(i+1)+'"'+(i===2?' hidden="1"':'')+'>'+
     row.map((v,k)=>'<c r="'+String.fromCharCode(65+k)+(i+1)+'" t="inlineStr"><is><t>'+v+'</t></is></c>').join('')+
     '</row>').join('')+'</sheetData></worksheet>';
 }
 const raw=await zip({'xl/workbook.xml':book,'xl/_rels/workbook.xml.rels':links,
   'xl/worksheets/sheet1.xml':sheet([['Note']]),'xl/worksheets/sheet2.xml':sheet([['Monday only'],
     ['Room','Building','Allowed','Use','14:00-15:00','15:00-17:00'],['204','West','08:00-17:00','Quiet','Busy','Free']])});
 return Buffer.from(await raw.arrayBuffer());
}
async function save(p,selector){
 const [d]=await Promise.all([p.waitForEvent('download'),p.click(selector)]);
 return [d.suggestedFilename(),await fs.readFile(await d.path())];
}
async function fitsModal(p){
 assert.deepEqual(await p.evaluate(()=>{
   const box=document.querySelector('dialog[open]');
   return [...box.querySelectorAll('.body,#content,#buttons,.actions,.field,.pair,.tri'),box]
     .filter(el=>el.offsetWidth>0&&el.scrollWidth>el.clientWidth+1).map(el=>el.className||el.id);
 }),[]);
}
run(async({base,page,offline,fits})=>{
 const p=await page();p.setDefaultTimeout(13000);
 await p.goto(base+'rooms/');
 const text=s=>p.locator(s).innerText();
 await fits(p);
 assert.equal(await text('.total h2 b'),'194');
 await p.click('[data-budget="0"]');
 assert.equal(await text('.total h2 b'),'147');
 assert.equal(await text('.where b'),'静读区');
 await p.click('[data-budget="2"]');
 await p.click('[data-stop="1"]');
 assert.equal(await text('#detail h2'),'E 406');
 await p.click('[data-act="skip"]');
 await p.fill('#arrived','15:20');await p.click('#replan');
 assert.match(await text('#window'),/15:20 东楼/);
 assert.ok(!(await text('#route')).includes('E 406'));
 await p.click('#undo');
 assert.equal(await text('.total h2 b'),'194');
 await p.click('[data-room="0"]');
 await p.click('[data-act="seat"]');
 await p.fill('#arrived','15:40');await p.click('#replan');
 assert.match(await text('#error'),/可用时段/);
 await p.fill('#arrived','13:42');await p.click('#replan');
 assert.match(await text('#detail'),/起点已锁/);
 assert.match(await text('#window'),/13:42 N 203/);
 await p.click('#export');await fitsModal(p);
 await p.addScriptTag({path:require.resolve('../docs/links/vendor/jsQR.js')});
 assert.equal(await p.evaluate(()=>{
   const c=document.getElementById('card'),g=c.getContext('2d');
   return jsQR(g.getImageData(0,0,c.width,c.height).data,c.width,c.height)?.data;
 }),'https://vince0120.github.io/campus-kit/rooms/');
 const [file,backup]=await save(p,'#json');
 assert.equal(JSON.parse(backup).budget,2);assert.equal(JSON.parse(backup).data.pin,'N 203');
 const [,png]=await save(p,'#png');assert.equal(png.readUInt32BE(16),1080);
 await p.selectOption('#alert','10');
 const [,ics]=await save(p,'#ics');assert.match(ics.toString(),/TRIGGER;RELATED=END:-PT10M/);
 const [,tsv]=await save(p,'#tsv');assert.match(tsv.toString(),/当天空闲/);
 await p.click('#finish');
 await p.click('#settings');
 await p.fill('#date','2027-03-17');await p.locator('#date').blur();
 await p.waitForSelector('#rollover');await p.click('#apply');
 assert.ok(await p.isVisible('.emptyRoute'));
 assert.equal(await p.locator('.available').count(),0);
 await p.click('#undo');
 assert.match(await text('#detail'),/起点已锁/);
 await p.click('#reset');await p.click('#clear');
 assert.equal(await p.locator('.roomRow').count(),0);assert.ok(!await p.isVisible('#undo'));
 await p.click('#load');
 await p.setInputFiles('#tableFile',{name:file,mimeType:'application/json',buffer:backup});
 await p.click('#applySource');
 assert.match(await text('#window'),/13:42 N 203/);
 assert.ok(await p.isVisible('#demo'));
 assert.equal(await p.getAttribute('#budget [aria-pressed=true]','data-budget'),'2');
 await p.click('[data-act="unpin"]');
 await p.click('#gaps');
 const midnightMs=midnight('2027-03-16');
 const table=calendar([[490,595],[730,865],[1060,1110]].map(([a,b])=>({
   start:midnightMs+a*60000,end:midnightMs+b*60000,title:'Do not retain',location:'Private location'
 })));
 await p.setInputFiles('#calendar',{name:'plan.ics',mimeType:'text/calendar',buffer:Buffer.from(table)});
 await p.click('[data-gap="1"]');
 assert.equal(await p.inputValue('#start'),'14:25');assert.equal(await p.inputValue('#end'),'17:40');
 await p.click('#apply');await p.click('#export');
 const [,back]=await save(p,'#json');assert.doesNotMatch(back.toString(),/Do not retain|Private location/);
 await p.click('#close');
 await p.click('#load');
 await p.setInputFiles('#tableFile',{name:'West.xlsx',mimeType:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',buffer:await fixtures()});
 await p.waitForSelector('#error');assert.ok(await p.isDisabled('#applySource'));
 await p.selectOption('#sheet','1');
 await p.waitForSelector('#applySource:enabled');
 assert.match(await text('#preview'),/隐藏/);
 await p.click('#applySource');
 assert.equal(await text('.where b'),'204');assert.ok(!await p.isVisible('#demo'));
 await p.check('#power');assert.ok(await p.isVisible('.emptyRoute'));
 await p.uncheck('#power');
 await p.click('[data-act="edit"]');await p.fill('#name','<b>Untrusted</b>');await p.click('#saveRoom');
 assert.equal(await text('#detail h2'),'<b>Untrusted</b>');
 assert.equal(await p.locator('#detail h2 b').count(),0);
 await p.click('[data-act="edit"]');await p.click('#delete');
 assert.equal(await p.locator('.roomRow').count(),0);await p.click('#undo');
 assert.equal(await p.locator('.roomRow').count(),1);
 const q=await page(320);q.setDefaultTimeout(11000);
 await q.context().setOffline(true);await q.goto(offline('rooms'));await fits(q);
 await q.click('#lang');assert.equal(await q.innerText('#title'),'Study Stops');
 await q.click('#help');await fitsModal(q);await q.keyboard.press('Escape');
 for(const selector of ['#settings','#gaps','#add','#export','[data-act="edit"]','[data-act="skip"]','#reset']){
   await q.click(selector);await fitsModal(q);await q.click('#close');
 }
 await q.click('#load');await q.click('#pasteBox summary');await q.click('#fillGrid');
 await fitsModal(q);
 assert.ok(await q.isEnabled('#applySource'));
 await q.fill('#paste','Room\tBuilding\tUse\tAllowed\tFree\nR1\tHouse\tBoth\t*\t09:30-23:50');
 assert.ok(await q.isDisabled('#applySource'));
 assert.equal(await q.inputValue('#from'),'');
 await q.click('#previewText');await q.click('#applySource');
 assert.equal(await q.innerText('.where b'),'R1');
 await q.click('#add');await q.fill('#name','R2');await q.fill('#area','House');await q.fill('#open','*');await q.fill('#free','?');
 await q.click('#saveRoom');await q.click('[data-room="1"]');
 assert.match(await q.innerText('#detail'),/No confirmed free time/);
 await q.click('[data-act="back"]');await q.click('#lang');
 await fits(q);assert.ok(!await q.isVisible('#demo'));
 assert.equal(await q.evaluate(()=>localStorage.length+sessionStorage.length),0);
 console.log('Rooms browser · import, ICS gaps, route, QR, alarm, backup, observations, replan, mobile & offline OK');
}).catch(e=>{console.error(e);process.exitCode=1;});
