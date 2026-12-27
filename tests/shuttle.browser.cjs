'use strict';
const run=require('./browser.cjs'),a=require('node:assert/strict'),fs=require('node:fs/promises');
const {zip}=require('./changes-fixture.cjs');
const B=require('../docs/shuttle/records.js');
async function sheets(){
 const x='http://schemas.openxmlformats.org/spreadsheetml/2006/main';
 const rel='http://schemas.openxmlformats.org/officeDocument/2006/relationships';
 const types=['Cover','Times','Calc'];
 const book='<workbook xmlns="'+x+'" xmlns:r="'+rel+'"><sheets>'+types.map((name,i)=>'<sheet name="'+name+'" sheetId="'+(i+1)+'" r:id="r'+i+'"/>').join('')+'</sheets></workbook>';
 const links='<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'+types.map((_,i)=>'<Relationship Id="r'+i+'" Type="'+rel+'/worksheet" Target="worksheets/sheet'+i+'.xml"/>').join('')+'</Relationships>';
 const sheet=(rows,footer='')=>'<worksheet xmlns="'+x+'"><sheetData>'+rows.map((r,i)=>'<row r="'+(i+1)+'"'+(i===2?' hidden="1"':'')+'>'+
   r.map((v,k)=>'<c r="'+String.fromCharCode(65+k)+(i+1)+'" t="inlineStr"><is><t>'+v+'</t></is></c>').join('')+'</row>').join('')+
   '</sheetData>'+footer+'</worksheet>';
 const head=['Route','From','To','Days','Departures','Ride min'];
 const src=sheet([head,['U','West','East','*','08:08','17'],['','West','East','*','09:25','20']],'<mergeCells count="1"><mergeCell ref="A2:A3"/></mergeCells>');
 const f=await zip({'xl/workbook.xml':book,'xl/_rels/workbook.xml.rels':links,
   'xl/worksheets/sheet0.xml':sheet([['Notes']]),'xl/worksheets/sheet1.xml':src,
   'xl/worksheets/sheet2.xml':src.replace('<c r="F2" t="inlineStr"><is><t>17</t></is></c>','<c r="F2"><f>10+7</f><v>17</v></c>')});
 return Buffer.from(await f.arrayBuffer());
}
async function save(p,sel){
 const [out]=await Promise.all([p.waitForEvent('download'),p.click(sel)]);
 return fs.readFile(await out.path());
}
async function modal(p){
 a.deepEqual(await p.evaluate(()=>[...document.querySelectorAll('#box[open],#pane,#pane .duo,#pane .field,#pane .service,#preview')]
   .filter(el=>el.offsetWidth&&el.scrollWidth>el.clientWidth+1).map(el=>el.className||el.id)),[]);
}
async function change(p,k,v){
 await p.fill('#'+k,v);await p.locator('#'+k).dispatchEvent('change');
}
run(async({base,page,offline,fits})=>{
 const p=await page();p.setDefaultTimeout(7500);
 const text=s=>p.locator(s).innerText(),strong='.journey strong';
 await p.goto(base+'shuttle/');await fits(p);
 a.deepEqual(await p.locator(strong).allTextContents(),['08:06','08:58']);
 a.match(await text('#impact'),/08:39/);a.match(await text('#impact'),/09:25/);
 await p.focus('#delay');await p.keyboard.press('ArrowLeft');
 a.match(await text('#impact'),/还能换上/);a.match(await text('#impact'),/余 0 分钟/);
 await p.keyboard.press('ArrowRight');await p.click('#adopt');
 a.equal(await text(strong+':first-of-type >> nth=0'),'07:56');
 a.match(await text('#impact'),/08:47/);await p.click('#lastBus');
 await p.click('#alarm');await p.fill('#alarmMin','7');
 const cal=(await save(p,'#saveCal')).toString();
 a.match(cal,/TRIGGER:-PT7M/);a.match(cal,/DTSTART:20270308T000600Z/);a.match(cal,/模拟/);
 await p.click('#miss');a.match(await text('#pane'),/09:09/);
 await p.click('#replan');a.ok(await p.isHidden('#alarm'));a.match(await text('#ticket'),/没有满足/);
 await p.click('#undo');a.equal(await p.inputValue('#after'),'07:30');
 await p.click('#timetable');await p.click('[data-point="0"]');
 await p.fill('#pickName','西门');a.match(await text('#stopPreview'),/07:35/);
 await p.click('#addPickup');a.equal(await p.inputValue('#from'),'西门');
 a.match(await text('#ticket'),/08:05/);a.match(await text('#ticket'),/22 分钟/);
 await p.click('#undo');a.equal(await p.inputValue('#from'),'西区宿舍');
 await p.click('#reverse');await p.click('#applyBack');a.equal(await p.inputValue('#from'),'东校区');
 a.equal(await p.inputValue('#before'),'19:00');a.ok(await p.isVisible('#ticket'));
 await p.click('#undo');await p.click('#buffers');await p.fill('#fqueue','-4');
 await p.click('#setBuffers');a.ok(await p.isVisible('#warn'));await p.fill('#fqueue','5');
 await p.click('#setBuffers');a.match(await text('#buffers'),/候车 5/);
 await p.click('#undo');await p.click('#allBuses');await p.locator('#options button').last().click();
 a.ok(await p.isHidden('#alarm'));await p.click('#firstBus');a.match(await text('#ticket'),/07:31/);
 await p.click('#lastBus');await p.check('#direct');a.match(await text('#ticket'),/07:56/);
 await p.uncheck('#direct');await change(p,'date','2027-03-10');
 a.match(await text('#ticket'),/没有满足/);a.match(await text('#ticket'),/21:20/);a.ok(await p.isHidden('#alarm'));
 await p.selectOption('#from','艺术楼');await p.check('#direct');a.ok(await p.isVisible('#problem'));
 await p.selectOption('#from','西区宿舍');await p.uncheck('#direct');
 await change(p,'date','2027-03-08');await p.click('#timetable');await p.click('#editLabel');
 await p.fill('#starts','2027-03-09');await p.click('#applyLabel');
 a.match(await text('#problem'),/有效期/);await p.click('#undo');
 await p.click('#export');const owned=await save(p,'#personal');
 a.equal(B.restore(owned.toString()).trip.after,'07:30');await p.click('#shareTable');
 const share=await save(p,'#shareFile');a.ok(!B.restore(share.toString()).trip);await p.click('#close');
 await p.click('#importData');
 await p.setInputFiles('#file',{name:'campus.xlsx',mimeType:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',buffer:await sheets()});
 await p.waitForSelector('#warn');await p.selectOption('#sheet','1');await p.waitForSelector('#applyTable');
 a.match(await text('#preview'),/合并单元格/);a.match(await text('#preview'),/隐藏/);
 await p.selectOption('#sheet','2');await p.waitForSelector('#warn');a.match(await text('#warn'),/公式/);a.ok(await p.isHidden('#applyTable'));
 await p.selectOption('#sheet','1');await p.click('#applyTable');a.equal(await p.inputValue('#from'),'West');
 a.ok(await p.isHidden('#demo'));a.match(await text('#ticket'),/08:08/);
 await p.click('#timetable');await p.click('[data-edit="0"]');await p.fill('#etimes','08:12 08:12');
 await p.click('#saveLine');a.match(await text('#warn'),/重复/);await p.fill('#etimes','08:12');await p.click('#saveLine');
 a.match(await text('#ticket'),/08:12/);
 await p.click('#importData');await p.setInputFiles('#file',{name:'restore.json',mimeType:'application/json',buffer:owned});
 await p.click('#applyTable');a.ok(await p.isVisible('#demo'));a.match(await text('#ticket'),/08:06/);
 await p.click('#language');a.doesNotMatch((await text('main')).replace('中文',''),/\p{Script=Han}/u);a.equal(await p.inputValue('#from'),'West Hall');
 await p.click('#language');a.equal(await p.inputValue('#from'),'西区宿舍');
 await p.click('#importData');
 await p.setInputFiles('#file',{name:'broken.json',mimeType:'application/json',buffer:Buffer.from('{}')});await p.waitForSelector('#warn');
 a.ok(!await p.isVisible('#applyTable'));await p.click('#close');a.match(await text('#ticket'),/08:06/);
 const q=await page(320);await q.context().setOffline(true);await q.goto(offline('shuttle')+'?lang=en');await fits(q);
 const tap=id=>q.locator('#'+id).tap();
 await tap('help');await modal(q);await tap('close');await tap('buffers');await modal(q);await tap('close');
 await tap('importData');await modal(q);await tap('fresh');await modal(q);
 for(const [id,v] of Object.entries({tag:'Day',from:'Gate',to:'Faculty',times:'08:15',ride:'20',days:'*'}))await q.fill('#e'+id,v);
 await tap('saveLine');a.ok(await q.isHidden('#demo'));a.equal(await q.inputValue('#from'),'Gate');
 await change(q,'date','2027-03-14');
 await tap('timetable');await q.locator('[data-edit="0"]').tap();await q.fill('#edays','1-5');await tap('saveLine');
 a.match(await q.innerText('#problem'),/No service on these dates/);
 await tap('timetable');await modal(q);await tap('newLine');await modal(q);await tap('close');
 await tap('importData');
 const body='Route\tFrom\tTo\tDays\tDepartures\tRide min\nNight\tGate\tCenter\t*\t23:41\t19\nH\tCenter\tFaculty\t*\t00:08\t12';
 await q.fill('#paste',body);await tap('parseTable');await modal(q);
 await q.selectOption('#pickTo','Gate');await tap('applyTable');a.match(await q.innerText('#warn'),/different stops/);
 await q.selectOption('#pickTo','Faculty');await tap('applyTable');
 await change(q,'after','23:00');await change(q,'before','00:35');await q.check('#tomorrow');
 a.match(await q.innerText('#ticket'),/D\+1/);a.match(await q.innerText('#ticket'),/00:27/);
 await fits(q);await tap('alarm');await modal(q);
 a.match((await save(q,'#saveCal')).toString(),/TRIGGER:-PT5M/);
 await tap('language');await fits(q);
 await tap('importData');
 await q.fill('#paste',body.replace('Gate','<img src=x onerror=alert(1)>'));
 await tap('parseTable');a.equal(await q.locator('#preview img').count(),0);
 await q.fill('#paste','Missing');a.ok(!await q.isVisible('#applyTable'));await tap('close');
 console.log('Shuttle: changed connections, reminders, return, recovery, XLSX, exceptions, offline midnight and touch passed');
}).catch(e=>{console.error(e);process.exitCode=1;});
