const test=require('node:test'),a=require('node:assert/strict');
const C=require('../docs/collect/check.js'),P=require('../docs/collect/zip.js');
const r=C.roster('姓名,学号\n李欣,001\n周山,1001\n李欣,003\n"Ann Lee",A11\n张文,010');
const items=C.rules('报告 pdf,docx\n源码 zip');
const inspect=(name,size)=>C.inspect({name,size},r,items);
function run(names,d,req=items){
 const f=C.fileNames(names);
 return C.summarize(f,r,req,C.inspectAll(f,r,req),d);
}
test('roster preserves leading zeros, supports two orders and blocks duplicate IDs',()=>{
 a.equal(r[0].id,'001');a.equal(r[3].name,'Ann Lee');
 a.deepEqual(C.roster('学号\t姓名\n００１\t小林'),[{id:'001',name:'小林'}]);
 for(const s of ['学号 姓名','001 小何\n001 小吴','小何','01 =hello','01 中 文','01 22'])a.throws(()=>C.roster(s));
 for(const s of ['报告','报告 exe','作业 pdf\n作业 zip'])a.throws(()=>C.rules(s));
 a.deepEqual(C.fileNames('"D:\\资料\\010_张文.pdf"\n/private/tmp/b.zip'),[{name:'010_张文.pdf'},{name:'b.zip'}]);
});
test('IDs match whole alphanumeric tokens and need consistent names',()=>{
 a.equal(inspect('1001_周山.pdf').person,1);
 a.equal(inspect('电话13800001001周山.pdf').reasons.length,1);
 a.equal(inspect('A1001周山.pdf').person,1);
 a.ok(inspect('A1001周山.pdf').reasons.length);
 a.deepEqual(inspect('010_李欣.PDF').reasons,['学号与姓名冲突']);
 a.ok(inspect('010_002001_张文.pdf').reasons.length);
 a.deepEqual(inspect('003李欣.PDF').reasons,[]);
 a.deepEqual(inspect('a11_Ann Lee.pdf').reasons,[]);
 a.ok(inspect('a11_Joann Lee.pdf').reasons.length);
 a.ok(inspect('~$010_张文.docx').reasons.length);
});
test('ambiguous files mark all involved students to review and cannot be silently packed',()=>{
 const s=run('李欣.pdf\n010_周山.docx\n未知.zip');
 a.deepEqual(s.status,['review','review','review','open','review']);
 a.equal(s.unhandled.length,3);a.ok(s.why);
 a.doesNotMatch(C.notice(s),/周山|001|李欣|\.zip/);
 a.equal(inspect('010_张文.docx',0).blocked,true);
 a.equal(inspect('010_张文.docx.exe').blocked,true);
 a.throws(()=>run('未知.exe',new Map([[0,{person:0,item:1}]])));
});
test('file types in a row are alternatives, different rows are required together',()=>{
 const s=run('001_李欣.pdf\n001_李欣.zip\n1001_周山.docx');
 a.deepEqual(s.counts,{ok:1,open:4,review:0});
 a.match(s.why,/文件名/);
 const req=C.rules('报告 PDF\n附录 .pdf');
 a.equal(run('010_张文.pdf',new Map(),req).unhandled.length,1);
 a.equal(run('010_张文报告.pdf\n010_张文附录.PDF',new Map(),req).counts.ok,1);
});
test('resubmission has no preferred version until reviewed',()=>{
 const files='001_李欣.pdf\n001_李欣新版.docx\n李欣.zip';
 const s=run(files);a.equal(s.entries[0].kind,'duplicate');a.equal(s.entries[1].kind,'duplicate');
 const done=run(files,new Map([[0,'skip'],[2,{person:0,item:1}]]));
 a.equal(done.counts.ok,1);a.equal(done.counts.open,4);
 a.deepEqual(done.packed.map(x=>x.name),['001_李欣_报告.docx','001_李欣_源码.zip']);
 a.throws(()=>run(files,new Map([[2,{person:1,item:0}]])));
});
test('CSV confines injected lines, quotes formulas and preserves id text',()=>{
 const csv=C.csv(run('=12+12.pdf\n@1.docx\n+1.pdf\n＃1.pdf\n001_李欣_副本".docx'),r,items);
 a.ok(csv.startsWith('\uFEFF'));a.match(csv,/"'001"/);
 for(const s of ['=12+12.pdf','@1.docx','+1.pdf'])a.ok(csv.includes("\"'"+s+'"'));
 a.ok(csv.includes('副本"".docx'));
});
test('ZIP bytes have the expected CRC, Unicode names and bounded paths',async()=>{
 const f=new Blob(['123456789']);
 a.equal(await P.crc(f),0xcbf43926);
 const part={file:f,name:'001_学号_报告.pdf'};
 const data=Buffer.from(await (await P.archive([part])).arrayBuffer());
 a.equal(data.readUInt32LE(0),0x04034b50);a.equal(data.readUInt16LE(6),0x800);
 a.equal(data.readUInt32LE(14),0xcbf43926);
 const pos=data.readUInt32LE(data.length-6);a.equal(data.readUInt32LE(pos),0x02014b50);
 a.equal(data.subarray(pos+46,-22).toString(),part.name);
 await a.rejects(P.archive([part,part]));await a.rejects(P.archive([{...part,name:'../bad'}]));
});
