const fs=require('node:fs'),path=require('node:path'),a=require('node:assert/strict');
const root=path.resolve(__dirname,'..');
function readPack(){
 const zip=fs.readFileSync(path.join(root,'dist','CampusKit-offline.zip'));
 const files=new Map();let i=0;
 while(zip.readUInt32LE(i)===0x04034b50){
   const flags=zip.readUInt16LE(i+6),method=zip.readUInt16LE(i+8),size=zip.readUInt32LE(i+18);
   const nameSize=zip.readUInt16LE(i+26),extra=zip.readUInt16LE(i+28),crc=zip.readUInt32LE(i+14);
   const name=zip.toString('utf8',i+30,i+30+nameSize);
   a.match(name,/^(?:index\.html|tour\.html|(?:START-HERE|LICENSE|PDFJS-NOTICES|PDF-LIB-NOTICES|QR-NOTICES|LEZER-NOTICES|OCR-NOTICES|SQLJS-NOTICES|HIGHS-NOTICES|POSTAL-MIME-NOTICES|SHA256-NOTICES|MARKDOWN-NOTICES)\.txt|CampusKit-[a-z0-9-]+\.html)$/);
   a.ok(!files.has(name));a.equal(flags,2048);a.equal(method,0);
   i+=30+nameSize+extra;
   const data=zip.subarray(i,i+size);
   a.equal(data.length,size);a.equal(require('node:zlib').crc32(data),crc);
   files.set(name,data);i+=size;
 }
 a.equal(zip.readUInt32LE(i),0x02014b50);
 a.equal(zip.readUInt32LE(zip.length-22),0x06054b50);
 a.equal(zip.readUInt16LE(zip.length-12),files.size);
 return files;
}
module.exports=readPack;
