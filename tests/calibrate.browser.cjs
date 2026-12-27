'use strict';
const run=require('./browser.cjs'),assert=require('node:assert/strict'),fs=require('node:fs/promises');
const {zip}=require('./changes-fixture.cjs');
async function workbook(){
 const ns='http://schemas.openxmlformats.org/spreadsheetml/2006/main',rel='http://schemas.openxmlformats.org/officeDocument/2006/relationships';
 const book='<workbook xmlns="'+ns+'" xmlns:r="'+rel+'"><sheets><sheet name="Notes" sheetId="1" r:id="r1"/><sheet name="Sensor" sheetId="2" r:id="r2"/></sheets></workbook>';
 const links='<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'+[1,2].map(n=>
   '<Relationship Id="r'+n+'" Type="'+rel+'/worksheet" Target="worksheets/sheet'+n+'.xml"/>').join('')+'</Relationships>';
 function sheet(rows){
   return '<worksheet xmlns="'+ns+'"><sheetData>'+rows.map((row,i)=>'<row r="'+(i+1)+'"'+(i===2?' hidden="1"':'')+'>'+
     row.map((v,k)=>'<c r="'+String.fromCharCode(65+k)+(i+1)+'" '+(Number.isFinite(v)?'><v>'+v+'</v>':'t="inlineStr"><is><t>'+v+'</t></is>')+'</c>').join('')+
     '</row>').join('')+'</sheetData></worksheet>';
 }
 const blob=await zip({'xl/workbook.xml':book,'xl/_rels/workbook.xml.rels':links,
   'xl/worksheets/sheet1.xml':sheet([['Instructions']]),'xl/worksheets/sheet2.xml':sheet([['Sensor test'],
     ['x','y1','y2','private'],[0,23,27,'omitted'],[2,110,108,'omitted'],[4,194,192,'omitted'],[6,277,279,'omitted']])});
 return Buffer.from(await blob.arrayBuffer());
}
async function download(p,id){
 const [file]=await Promise.all([p.waitForEvent('download'),p.click(id)]);
 return fs.readFile(await file.path(),'utf8');
}
async function fitModal(p){
 assert.deepEqual(await p.evaluate(()=>[...document.querySelectorAll('dialog[open],dialog .body,#content,#mapping,.two,.field,.actions,.axes,.stack,.checks')]
   .filter(e=>e.offsetWidth>0&&e.scrollWidth>e.clientWidth+1).map(e=>e.className||e.id)),[]);
}
run(async({base,page,offline,fits})=>{
 const p=await page();p.setDefaultTimeout(16000);
 await p.goto(base+'calibrate/');await fits(p);
 const text=s=>p.innerText(s);
 assert.match(await text('.big'),/5\.02512/);assert.match(await text('.bounds'),/4\.96175/);
 await p.click('#inspect');assert.match(await text('#content'),/只测 1 次/);await p.click('#close');
 await p.click('#trap');
 assert.match(await text('#diagnostic'),/0\.004044/);assert.match(await text('#diagnostic'),/直线可能不合适/);
 assert.match(await text('.bounds'),/—/);
 await p.click('[data-case="both"]');assert.match(await text('#duet'),/12 mV/);
 await p.selectOption('#active','1');assert.match(await text('#duet'),/− 反行程 = -12/);
 await p.selectOption('#active','0');await p.selectOption('#pick','2');assert.match(await text('#readout'),/区间跨出/);
 await p.selectOption('#pick','3');assert.match(await text('#readout'),/超出标定范围/);
 await p.click('#newX');await p.setInputFiles('#upload',{name:'private.xlsx',mimeType:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',buffer:await workbook()});
 await p.selectOption('#sheet','1');
 await p.waitForSelector('#first option[value="1"]',{state:'attached'});
 await p.selectOption('#first','1');
 await p.waitForSelector('#ack');
 assert.match(await text('#checks'),/隐藏/);
 await p.click('#apply');assert.match(await text('#error'),/勾选/);
 await p.check('#ack');await p.fill('#axis0','Position');await p.fill('#axis1','mm');
 await p.click('#apply');await p.waitForSelector('#modal',{state:'hidden'});
 assert.match(await text('#series'),/8 次/);
 assert.equal(await p.locator('#pick').count(),0);
 await p.click('#addSamples');await p.fill('#quickY','235, abc');assert.ok(await p.isDisabled('#apply'));
 await p.fill('#quickY','235，238 235');await p.fill('#quickX','5');await p.fill('#quickID','=2+2');
 assert.match(await text('#quickOut'),/95%/);await p.click('#apply');await p.waitForSelector('#pick');
 await p.click('#addSamples');await p.fill('#quickY','231');await p.fill('#quickID','=2+2');assert.ok(await p.isDisabled('#apply'));await p.click('#cancel');
 await p.click('#export');
 const csv=await download(p,'#results'),audit=await download(p,'#points'),json=await download(p,'#json'),md=await download(p,'#report'),svg=await download(p,'#image');
 assert.match(csv,/"'=2\+2"/);assert.match(csv,/235 \| 238 \| 235/);assert.match(audit,/internally_studentized/);
 assert.match(md,/线性标定记录/);assert.match(svg,/<svg xmlns/);
 for(const x of [csv,audit,json,md,svg])assert.doesNotMatch(x,/private\.xlsx|omitted|NaN|Infinity/);
 const backup=JSON.parse(json);assert.equal(backup.standards.points.length,8);assert.equal(backup.unknowns.samples.length,1);
 await p.evaluate(()=>{window.print=()=>window.dispatchEvent(new Event('beforeprint'));});
 await p.click('#print');await p.emulateMedia({media:'print'});
 assert.match(await text('#paper'),/Position/);assert.ok(await p.isHidden('main'));
 await p.emulateMedia({media:'screen'});
 await p.click('#undo');assert.equal(await p.locator('#pick').count(),0);
 await p.click('#edit');await p.setInputFiles('#backup',{name:'backup.json',mimeType:'application/json',buffer:Buffer.from(json)});
 await p.waitForSelector('#pick');
 await p.click('#newSample');
 await p.fill('#paste','label,y,ref\n<img src=x>,235,5\n<img src=x>,236,5');await p.click('#review');await p.click('#apply');
 assert.equal(await p.locator('main img').count(),0);assert.match(await text('#samples'),/<img src=x>/);
 await p.click('#export');
 assert.doesNotMatch(await download(p,'#image'),/<img src=x>/);
 await p.click('#close');
 const q=await page(320);q.setDefaultTimeout(12000);
 await q.context().setOffline(true);
 await q.goto(offline('calibrate')+'?lang=en#sweeps');await fits(q);
 assert.match(await q.innerText('#duet'),/12 mV/);
 await q.tap('#help');await fitModal(q);await q.tap('#close');
 await q.tap('#adjustX');await fitModal(q);await q.tap('#close');
 await q.tap('#addSamples');await q.fill('#quickY','235 236');await fitModal(q);
 await q.tap('#apply');await fits(q);await q.tap('#export');await fitModal(q);
 const english=await download(q,'#report');assert.match(english,/Linear calibration report/);
 await q.tap('#close');await q.tap('#lang');assert.match(await q.innerText('#title'),/反推/);
 await q.tap('#newX');await q.fill('#paste','0,1\n2,4\n4,9');await q.uncheck('#headers');await q.tap('#review');await fitModal(q);
 await q.tap('#apply');await fits(q);assert.match(await q.innerText('#diagnostic'),/没有同点重复/);
 assert.match(await q.innerText('#diagnostic'),/斜率不够明确/);
 assert.match(await q.innerText('.bounds'),/—/);
 console.log('Calibration browser · live repeats, two sweeps, XLSX warnings, audit, safe exports, print and offline bilingual touch passed');
}).catch(e=>{console.error(e);process.exitCode=1;});
