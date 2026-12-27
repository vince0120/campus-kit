'use strict';
const {deflateRawSync}=require('node:zlib'),{crc}=require('../docs/collect/zip.js');
async function zip(entries){
 const parts=[],index=[];
 let offset=0;
 for(const [key,body] of Object.entries(entries)){
   const name=Buffer.from(key),bytes=Buffer.from(body),compressed=deflateRawSync(bytes),sum=await crc(new Blob([bytes]));
   const h=Buffer.alloc(30);h.writeUInt32LE(0x04034b50);h.writeUInt16LE(20,4);h.writeUInt16LE(8,8);
   h.writeUInt32LE(sum,14);h.writeUInt32LE(compressed.length,18);h.writeUInt32LE(bytes.length,22);h.writeUInt16LE(name.length,26);
   const entry=Buffer.alloc(46);entry.writeUInt32LE(0x02014b50);entry.writeUInt16LE(20,4);
   h.copy(entry,6,4,30);entry.writeUInt32LE(offset,42);
   parts.push(h,name,compressed);index.push(entry,name);offset+=h.length+name.length+compressed.length;
 }
 const tail=Buffer.alloc(22),all=Buffer.concat(index);
 tail.writeUInt32LE(0x06054b50);tail.writeUInt16LE(index.length/2,8);tail.writeUInt16LE(index.length/2,10);
 tail.writeUInt32LE(all.length,12);tail.writeUInt32LE(offset,16);
 return new Blob([...parts,all,tail]);
}
async function compressed({changed=false,base1904=false,fault=false}={}){
 const ns='http://schemas.openxmlformats.org/spreadsheetml/2006/main',rel='http://schemas.openxmlformats.org/officeDocument/2006/relationships';
 const style='<styleSheet xmlns="'+ns+'"><numFmts count="1"><numFmt numFmtId="166" formatCode="000"/></numFmts><cellXfs count="4"><xf numFmtId="0"/><xf numFmtId="14"/><xf numFmtId="20"/><xf numFmtId="166"/></cellXfs></styleSheet>';
 const sst='<sst xmlns="'+ns+'">'+['Code','Section','Date','Time','Room','Z301','Z302','Z304'].map(t=>'<si><t>'+t+'</t></si>').join('')+'</sst>';
 const header='<row r="2">'+[...'ABCDE'].map((c,i)=>'<c r="'+c+'2" t="s"><v>'+i+'</v></c>').join('')+'</row>';
 const d=46100-(base1904?1462:0);
 const sheet='<worksheet xmlns="'+ns+'"><sheetData><row r="1"><c r="A1" t="inlineStr"><is><r><t>Test</t></r><r><t>Only</t></r></is></c></row>'+header+
  '<row r="3"><c r="A3" t="inlineStr"><is><t>CS12</t></is></c><c r="B3" s="3"><v>1</v></c><c r="C3" s="1"><v>'+d+'</v></c><c r="D3" s="2"><v>0.375</v></c><c r="E3" t="s"><v>'+(changed?7:5)+'</v></c></row>'+
  '<row r="4" hidden="1"><c r="B4" s="3"><v>2</v></c><c r="C4" s="1"><v>'+d+'</v></c><c r="D4" s="2"><f>9/24</f>'+(fault?'':'<v>0.375</v>')+'</c><c r="E4" t="s"><v>6</v></c></row>'+
  '</sheetData><mergeCells count="2"><mergeCell ref="A1:E1"/><mergeCell ref="A3:A4"/></mergeCells></worksheet>';
 const book='<workbook xmlns="'+ns+'" xmlns:r="'+rel+'"><workbookPr date1904="'+(base1904?1:0)+'"/><sheets><sheet name="Exam" sheetId="1" r:id="r1"/><sheet name="Copy" sheetId="2" state="hidden" r:id="r2"/></sheets></workbook>';
 const links='<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="r1" Type="'+rel+'/worksheet" Target="/xl/worksheets/sheet1.xml"/><Relationship Id="r2" Type="'+rel+'/worksheet" Target="worksheets/sheet2.xml"/></Relationships>';
 return zip({'xl/workbook.xml':book,'xl/_rels/workbook.xml.rels':links,'xl/worksheets/sheet1.xml':sheet,'xl/worksheets/sheet2.xml':sheet,'xl/sharedStrings.xml':sst,'xl/styles.xml':style});
}
module.exports={compressed,zip};
