'use strict';
const a=require('node:assert/strict'),fs=require('node:fs'),{createHash}=require('node:crypto');
const run=require('./browser.cjs'),{zip}=require('./changes-fixture.cjs');
const {PDFDocument,rgb}=require('../docs/handout/vendor/pdf-lib.js');
const E=require('../docs/changes/workbook.js'),R=require('../docs/mask/recall.js');
const init=require('../docs/stack/vendor/sql.js');
const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAUAAAAECAIAAADJUWIXAAAACXBIWXMAAAPoAAAD6AG1e1JrAAAAEElEQVQImWOQSPRERgwk8gHhew8pLuJQEwAAAABJRU5ErkJggg==','base64');
const file=(name,buffer,mimeType='application/octet-stream')=>({name,buffer,mimeType});
const ready=p=>p.waitForSelector('#work[aria-busy=false] .item');
const text=(p,id)=>p.locator('#'+id).innerText();
async function fitBox(p){
 a.ok(await p.locator('#modal').evaluate(b=>b.scrollWidth<=b.clientWidth+1));
}
async function save(p){
 const [download]=await Promise.all([p.waitForEvent('download'),p.click('#pack')]);
 a.match(download.suggestedFilename(),/\.apkg$/);
 const bytes=fs.readFileSync(await download.path());
 const zip=await E.archive(new Blob([bytes]));
 const sqlite=await init(),db=new sqlite.Database(await zip.bytes('collection.anki2'));
 try{
   const notes=db.exec('SELECT flds FROM notes ORDER BY id')[0].values.map(([f])=>f);
   const media=Object.values(JSON.parse(await zip.read('media')));
   for(const [i,name] of media.entries()){
     a.match(name,/^ck_[a-f\d]{40}\.jpg$/);
     const raw=await zip.bytes(String(i));a.equal(raw[0],255);a.equal(raw[1],216);
     a.ok(notes.some(row=>row.includes(name)));
   }
   return {notes,media,bytes};
 }finally{db.close();}
}
// Minimal in-memory OOXML parts. All names, shapes, links and values below
// are test data. A row can have no drawing, and relationships are not ordered.
async function parts(){
 const ref='http://schemas.openxmlformats.org/officeDocument/2006/relationships';
 const rels=rows=>'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'+rows.map(([id,kind,path,ext])=>
   '<Relationship Id="'+id+'" Type="'+ref+'/'+kind+'" Target="'+path+'"'+(ext?' TargetMode="External"':'')+'/>').join('')+'</Relationships>';
 const row=(n,values,hidden=false)=>'<row r="'+n+'"'+(hidden?' hidden="1"':'')+'>'+
   values.map((v,i)=>'<c r="'+E.colName(i)+n+'" '+(v.startsWith('<f>')?'t="n">'+v:'t="inlineStr"><is><t>'+v+'</t></is>')+'</c>').join('')+'</row>';
 const anchor=(n,id,options={})=>{
   const elem=options.span?'twoCellAnchor':'oneCellAnchor';
   return '<x:'+elem+'><x:from><x:col>3</x:col><x:row>'+(n-1)+'</x:row></x:from>'+
    (options.span?'<x:to><x:col>4</x:col><x:row>'+n+'</x:row><x:rowOff>10</x:rowOff></x:to>':'')+
    '<x:pic><x:blipFill><a:blip r:embed="'+id+'"/>'+(options.crop?'<a:srcRect l="9200"/>':'')+
    '</x:blipFill></x:pic></x:'+elem+'>';
 };
 const ns='http://schemas.openxmlformats.org/spreadsheetml/2006/main';
 const book='<workbook xmlns="'+ns+'" xmlns:r="'+ref+'"><sheets><sheet name="Private" sheetId="1" state="veryHidden" r:id="h"/>'+
   '<sheet name="Physics" sheetId="2" r:id="s"/></sheets></workbook>';
 const raw=await zip({
   'xl/workbook.xml':book,
   'xl/_rels/workbook.xml.rels':rels([['h','worksheet','worksheets/hidden.xml'],['s','worksheet','worksheets/tasks.xml']]),
   'xl/worksheets/tasks.xml':'<worksheet xmlns="'+ns+'" xmlns:r="'+ref+'"><cols><col min="5" max="5" hidden="1"/></cols><sheetData>'+
     row(1,['ID','Prompt','Answer','FrontImage','Tags'])+row(2,['01','two','<f>1+1</f><v>2</v>','','secret-col'])+
     row(3,['02','secret-row','bad'],true)+row(5,['03','crop','three'])+row(6,['04','linked','four'])+
     row(7,['05','blank','<f>9-4</f>'])+row(8,['06','last','six'])+
     '<row r="9"><c r="A9" t="str"><v>07</v></c><c r="B9" t="str"><v>cell</v></c><c r="C9" t="str"><v>seven</v></c><c r="D9" t="e" vm="1"><v>#VALUE!</v></c></row>'+
     '</sheetData><drawing r:id="ref1"/></worksheet>',
   'xl/metadata.xml':'<metadata><metadataTypes><metadataType name="XLRICHVALUE"/></metadataTypes>'+
     '<futureMetadata name="XLRICHVALUE"><bk><rvb i="1"/></bk></futureMetadata><valueMetadata><bk><rc t="1" v="0"/></bk></valueMetadata></metadata>',
   'xl/richData/rdrichvaluestructure.xml':'<rvStructures><s t="_localImage"><k n="CalcOrigin"/><k n="_rvRel:LocalImageIdentifier"/></s></rvStructures>',
   'xl/richData/rdrichvalue.xml':'<rvData><rv s="0"><v>5</v><v>0</v></rv><rv s="0"><v>5</v><v>1</v></rv></rvData>',
   'xl/richData/richValueRel.xml':'<richValueRels xmlns:r="'+ref+'"><rel r:id="unrelated"/><rel r:id="actual"/></richValueRels>',
   'xl/richData/_rels/richValueRel.xml.rels':rels([['actual','image','../media/figure.png'],['unrelated','image','../media/unrelated.png']]),
   'xl/worksheets/_rels/tasks.xml.rels':rels([['ref1','drawing','../drawings/figure.xml']]),
   'xl/drawings/figure.xml':'<x:wsDr xmlns:r="'+ref+'" xmlns:x="http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main">'+
     anchor(5,'a',{crop:true})+anchor(2,'a',{span:true})+anchor(3,'b')+anchor(6,'b')+anchor(8,'a')+'</x:wsDr>',
   'xl/drawings/_rels/figure.xml.rels':rels([['a','image','/xl/media/figure.png'],['b','image','https://invalid.example/image.png',true]]),
   'xl/media/figure.png':png
 });
 return Buffer.from(await raw.arrayBuffer());
}
async function recallInput(){
 const pdf=await PDFDocument.create(),page=pdf.addPage([400,300]);
 page.drawRectangle({x:50,y:150,width:90,height:60,color:rgb(1,0,0)});
 page.drawRectangle({x:250,y:150,width:90,height:60,color:rgb(0,0,1)});
 const bytes=Buffer.from(await pdf.save());
 const boxes=[[.105,.28,.38,.53],[.6,.28,.88,.53]];
 const map=R.encode({marks:boxes.map(b=>({page:1,boxes:[b],color:null})),skip:[],margin:5},createHash('sha256').update(bytes).digest('hex'),1);
 return {bytes,map:Buffer.from(map)};
}
async function colors(p,side){
 return p.locator('#'+side+'Picture img').evaluate(async img=>{
   await img.decode();
   const c=document.createElement('canvas');c.width=400;c.height=300;
   const g=c.getContext('2d');g.drawImage(img,0,0,400,300);
   return [90,300].map(x=>[...g.getImageData(x,120,1,1).data].slice(0,3));
 });
}
run(async({page,base,offline,fits})=>{
 const p=await page(1366);
 p.setDefaultTimeout(14000);
 await p.goto(base+'stack/');await ready(p);await fits(p);
 a.equal(await p.locator('.item').count(),6);
 await p.click('#flip');a.match(await text(p,'answer'),/波长/);
 await p.click('#frontPicture');await p.click('#actual');await fitBox(p);await p.click('#close');
 const demo=await save(p);
 a.equal(demo.notes.length,6);a.equal(demo.media.length,4);
 await p.click('#fromTable');await p.click('#pasteTab');
 await p.fill('#paste','id,Front,Back,FrontImage\np1,一,A,图.png\np1,"<img src=x>","line 1\nline 2",\np3,Third,Answer,missing.png');
 await p.click('#read');await p.waitForSelector('#cols:not([hidden])');
 await p.setInputFiles('#photos',file('图.png',png,'image/png'));
 await p.click('#apply');await p.waitForSelector('#modal',{state:'hidden'});
 await p.fill('#name','练习');
 a.match(await text(p,'issues'),/3/);
 a.ok(await p.isDisabled('#pack'));a.ok(await p.isVisible('#frontPicture'));
 await p.click('[data-index="1"]');await p.click('#edit');await p.fill('#f-id','p2');
 await p.click('#done');a.equal(await text(p,'question'),'<img src=x>');
 await p.click('#flip');a.equal(await text(p,'answer'),'line 1\nline 2');
 await p.click('#issues');a.match(await text(p,'problems'),/题图/);
 await p.click('#edit');await p.click('#select-front');await p.click('#images button');
 a.ok(await p.isEnabled('#pack'));await p.click('#done');
 const local=await save(p);
 a.equal(local.media.length,1);a.equal(local.notes.length,3);
 await p.click('#drafts');
 const [zip]=await Promise.all([p.waitForEvent('download'),p.click('#saveDraft')]);
 a.equal(zip.suggestedFilename(),'CampusKit-Flashcards.zip');
 await p.click('#fresh');await p.click('#drafts');
 await p.setInputFiles('#draftFile',file('wrong.zip',local.bytes));
 await p.click('#openDraft');await p.waitForSelector('#warning:not([hidden])');
 await p.setInputFiles('#draftFile',file('work.zip',fs.readFileSync(await zip.path())));
 await p.click('#openDraft');await p.waitForSelector('#modal',{state:'hidden'});
 a.equal(await p.inputValue('#name'),'练习');
 const reopened=await save(p);
 a.deepEqual(reopened.media,local.media);a.deepEqual(reopened.notes,local.notes);
 a.doesNotMatch(local.notes[1],/<img/);a.match(local.notes[1],/line 1<br>line 2/);
 a.ok(!local.bytes.includes(Buffer.from('missing.png')));
 await p.click('#fromTable');await p.setInputFiles('#file',file('tasks.xlsx',await parts()));
 await p.click('#read');await p.waitForSelector('#cols:not([hidden])');
 a.equal(await p.locator('#sheet option').count(),1);
 a.equal(await p.inputValue('#col-tags'),'-1');
 await p.click('#apply');await p.waitForSelector('#modal',{state:'hidden'});await p.fill('#name','试题');
 a.equal(await p.locator('.item').count(),6);
 a.match(await text(p,'problems'),/跨行/);a.match(await text(p,'problems'),/公式/);
 await p.click('#flip');a.equal(await text(p,'answer'),'2');
 await p.click('#accept');
 await p.click('[data-index="1"]');a.match(await text(p,'problems'),/裁剪/);
 a.ok(await p.isHidden('#frontPicture'));await p.uncheck('#keep');
 await p.click('[data-index="2"]');a.match(await text(p,'problems'),/链接/);await p.uncheck('#keep');
 await p.click('[data-index="3"]');a.match(await text(p,'problems'),/留空/);
 await p.click('#accept');a.ok(await p.isDisabled('#pack'));
 await p.click('#edit');await p.fill('#f-back','5');await p.click('#done');
 await p.click('[data-index="4"]');await p.click('#accept');
 await p.click('[data-index="5"]');a.match(await text(p,'problems'),/单元格内/);
 a.ok(await p.isVisible('#frontPicture'));await p.click('#accept');
 const xl=await save(p);
 a.equal(xl.notes.length,4);a.equal(xl.media.length,1);
 a.doesNotMatch(xl.notes.join(' '),/secret-|#NO_CACHE|linked|crop|invalid\.example/);
 await p.close();
 const m=await page(320);
 m.setDefaultTimeout(14000);
 await m.goto(offline('stack')+'?lang=en');await ready(m);
 await fits(m);a.match(await text(m,'question'),/crests/);
 await m.click('#fromTable');await m.click('#pasteTab');
 await m.fill('#paste','#separator:Tab\n#html:false\nA\tB 〔Test · 00:12〕');
 await m.click('#read');await m.waitForSelector('#header');await fitBox(m);
 a.equal(await m.inputValue('#header'),'-1');
 await m.click('#apply');await m.waitForSelector('#modal',{state:'hidden'});
 await m.fill('#name','Replay');await m.click('#flip');a.match(await text(m,'answer'),/00:12/);
 a.equal((await save(m)).notes.length,1);
 await m.click('#fromMask');await fitBox(m);
 const {bytes,map}=await recallInput();
 await m.setInputFiles('#layout',file('Recall-Sheet.json',map));
 await m.setInputFiles('#original',file('wrong.png',png,'image/png'));
 await m.click('#makeMask');await m.waitForSelector('#warning:not([hidden])');
 a.match(await text(m,'warning'),/different/);
 await m.setInputFiles('#original',file('page.pdf',bytes,'application/pdf'));
 await m.click('#makeMask');await m.waitForSelector('#modal',{state:'hidden'});
 await m.fill('#name','Regions');
 const red=([r,g,b])=>r>220&&g<40&&b<40,blue=([r,g,b])=>r<40&&g<40&&b>220;
 for(const k of [0,1]){
   await m.click('[data-index="'+k+'"]');
   const front=await colors(m,'front');
   a.ok(!red(front[0])&&!blue(front[1]));
   await m.click('#flip');const back=await colors(m,'back');
   a.equal(red(back[0]),k===0);a.equal(blue(back[1]),k===1);await fits(m);
 }
 const masks=await save(m);
 a.equal(masks.notes.length,2);a.equal(masks.media.length,4);
 a.ok(!masks.bytes.includes(Buffer.from('%PDF-')));
 await m.click('#fresh');await m.fill('#name','Personal');
 await m.fill('#f-front','test');await m.fill('#f-back','response');await m.click('#swap');
 a.equal(await m.inputValue('#f-back'),'test');
 await m.click('#language');a.equal(await m.inputValue('#f-front'),'response');
 await fits(m);await m.click('#again');await m.click('#stay');
 a.equal(await m.inputValue('#f-back'),'test');await m.close();
 console.log('Flashcard Pack · APKG, mapping, local media, hidden fields, cropped drawings, actual PDF masks and offline replay passed');
}).catch(e=>{console.error(e);process.exitCode=1;});
