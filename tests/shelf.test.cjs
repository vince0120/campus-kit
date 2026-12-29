'use strict';
const test=require('node:test'),a=require('node:assert/strict'),zlib=require('node:zlib');
const M=require('../docs/shelf/parse'),P=require('../docs/shelf/paths'),R=require('../docs/shelf/reader');
const D=require('../docs/shelf/demo'),C=require('../docs/shelf/check'),V=require('../docs/shelf/preview');
const Z=require('../docs/deck/package'),Packet=require('../docs/collect/zip');
const enc=s=>new TextEncoder().encode(s);
const folder=entries=>R.folder(Object.entries(entries).map(([name,data])=>new File([data],name)),'demo');
async function check(md,files={},name='README.md',list){
 const project=R.select(folder({...files,[name]:md}));
 return C.report(await R.read(project,name),list?R.tracked(list):null);
}
const keys=r=>r.rows.map(t=>t.key);
const fix=async(r,i,path)=>{const t=r.rows[i];return (await C.suggest(r,t,path??t.actual)).patch;};
const altered=(r,...patches)=>C.edit(r,new Map(patches.map(p=>[p.id,p])));
test('the two course examples separate missing, ambiguous, case, headings, space and Git issues',async()=>{
 for(const en of [false,true]){
   const docs=D.records(en),s=docs.get('README.md');
   const r=await check(s,{...Object.fromEntries(docs),'assets/Lunch.png':'PNG'},'README.md',
     [...docs.keys(),'assets/Lunch.png'].filter(x=>x!=='survey.txt').join('\n'));
   a.deepEqual(keys(r),['case','space','anchor','moved','missing','untracked','ok','ok','external']);
   a.deepEqual(r.counts,{check:6,ok:2,skip:1});
   a.equal((await fix(r,0)).next,'assets/Lunch.png');
   a.equal((await fix(r,1)).next,'docs/Field%20Notes.md');
   a.equal(r.rows[2].sections.length,4);
   a.equal(r.rows[3].actual,undefined);a.equal(r.rows[3].choices.length,2);
   a.equal(await fix(r,3),undefined);a.equal(await fix(r,4),undefined);
   const p=[await fix(r,0),await fix(r,1),C.propose(r,r.rows[2],'docs/notes.md',en?'method':'记录方法'),
     await fix(r,3,'data/week2/daily.csv')];
   const after=altered(r,...p);
   a.match(after,/week2\/daily/);a.match(after,/assets\/map.png/);
   a.equal(altered(r),s);
 }
});
test('source positions skip fenced and inline code, comments and literal examples inside HTML blocks',()=>{
 const s=['~~~md','[fake](1.png)','~~~','','`[fake](2.png)`','','<!-- [fake](3.png) -->','',
   '<pre><a href="4.png">example</a></pre>','','    [fake](5.png)','','[![example](img.png)](doc.md)',''].join('\n');
 const {targets}=M.parse(s);a.deepEqual(targets.map(x=>x.raw),['img.png','doc.md']);
 for(const x of targets)a.equal(s.slice(x.from,x.to),x.raw);
});
test('shared definitions change once while protecting angle brackets, labels, title, UTF-8 BOM and CRLF bytes',async()=>{
 const s='\ufeff![one][f] and ![two][F]\r\n\r\n[f]: <old/a b.PNG> "caption"\r\n';
 const r=await check(s,{'old/a b.png':'x'});
 a.equal(r.rows.length,1);a.equal(r.rows[0].link.line,3);a.deepEqual(r.rows[0].link.uses,[1,1]);
 const patch=await fix(r,0);a.equal(altered(r,patch),s.replace('old/a b.PNG','old/a%20b.png'));
 a.throws(()=>altered(r,{...patch,next:'other'}),/overlap/);
});
test('the URL after a link label wins over any URL-like label, and shared HTML attributes retain their bytes',async()=>{
 const s='[a@example.org](mailto:a@example.org) and <b@example.org>\n\n<div>\n  <img data-src="a" src=\'docs/FIG.png\' alt=">">\n  <a href="docs/p.md#unit">read</a>\n</div>';
 const r=await check(s,{'docs/fig.png':'ok','docs/p.md':'# Unit'});
 a.deepEqual(keys(r),['external','external','case','ok']);
 a.equal(r.rows[0].link.raw,'mailto:a@example.org');
 a.equal(r.rows[1].link.value,'mailto:b@example.org');
 a.equal(altered(r,await fix(r,2)),s.replace('FIG.png','fig.png'));
});
test('nonempty repeated titles, setext, rich text, explicit anchors and plain HTML headings',async()=>{
 const src=['# **Test** [term](a) &amp; 字节!','# Test term & 字节!','',
  'Data 01','------','','<h4>👉 <i>Hello</i>!</h4>','','<a name="custom"></a>'].join('\n');
 const {anchors}=M.parse(src);
 a.deepEqual(anchors.map(x=>x.id),['test-term--字节','test-term--字节-1','data-01','-hello','custom']);
 const r=await check('[1](B.md#DATA-01) [2](B.md#test-term--字节-1) [3](B.md#custom) [4](B.md#old)',{'B.md':src});
 a.deepEqual(keys(r),['anchor','ok','ok','anchor']);
 a.equal((await fix(r,0)).next,'B.md#data-01');
 a.equal(await fix(r,3),null);
 a.equal(C.propose(r,r.rows[3],'B.md','missing'),null);
});
test('resolve against the document or root and distinguish encoded special names and out-of-tree paths',async()=>{
 const body=['/images/a.png','./images/a.png','../images','../../secret','/images/x%23a.png',
  '..%2Fimg.png','%zz','../images/a.png?raw=true','../images/a.png?q=1','//elsewhere/','file:///home/student/a.png',
  'data:text/plain,hello','img\\v.txt','../img(1).png','../images/a.png/','C:\\work\\a.png'].map((x,i)=>'['+i+']('+x+')').join('\n');
 const r=await check(body,{'images/a.png':'','images/x#a.png':'','docs/img/v.txt':'','img(1).png':''},'docs/readme.md');
 a.deepEqual(keys(r),['ok','moved','ok','escapeRoot','ok','escape','escape','ok','partial','external','machine','scheme','slashes','ok','trailing','machine']);
 for(const [i,dest] of [[1,'../images/a.png'],[10,'../images/a.png'],[12,'img/v.txt'],[14,'../images/a.png'],[15,'../images/a.png']]){
   const p=await fix(r,i);a.equal(p.next,dest);a.ok(altered(r,p).includes(dest));
 }
});
test('unknown sections stay unresolved and a general query or external URL never becomes an automatic edit',async()=>{
 const r=await check('[p](doc.pdf#page=2) [x](z.md#absent) [p](doc.pdf?token=1) [x](https://x/y)',
   {'doc.pdf':'','z.md':new Uint8Array([0xff,0xff])});
 a.deepEqual(keys(r),['partial','partial','partial','external']);
 for(const row of r.rows)a.equal(C.eligible(row),false);
});
test('Git list is exact, covers directories and does not erase missing files',async()=>{
 const r=await check('[ok](doc/) [hidden](doc/a.csv) [gone](b.csv)',{'doc/a.csv':'a','doc/c.csv':'c'},'README.md','doc/c.csv\r\n');
 a.deepEqual(keys(r),['ok','untracked','missing']);a.ok(r.noDoc);
 a.throws(()=>R.tracked('../outside'),/tracked/);
 a.throws(()=>R.tracked('"backslashed"'),/tracked/);
});
test('Unicode names, literal hash, percent, parentheses and question mark survive the second parse',async()=>{
 for(const v of ['普通 文件.md','v%2x.csv','data?.txt','a#b.csv','🫖.png','（一）(1).png','a&b.png',"a'b.png"]){
   const path='new/'+v,r=await check('[x](old.txt)',{[path]:'x'},'sub/README.md');
   const p=await fix(r,0,path),s=altered(r,p);
   a.equal(decodeURIComponent(s.slice(4,-1)),'../'+path);
 }
 const r=await check('[x](Café.md)',{'Café.md':'text'});
 a.equal(r.rows[0].key,'case');a.equal(altered(r,await fix(r,0)),'[x](Café.md)');
});
test('empty, undefined, malformed and repeated anchor destinations cannot be silently repaired',async()=>{
 const r=await check('![missing]() [bad][b] [broken](x y no closing\n\n<a name="p"></a> <a name="p"></a> [jump](#p)');
 a.deepEqual(keys(r),['empty','undefined','syntax','duplicate']);a.ok(r.rows.every(row=>!C.eligible(row)));
});
test('bounded text, folder, Git and ZIP inputs fail with explicit conditions',async()=>{
 a.throws(()=>M.parse('a'.repeat(8193)),/size/);a.throws(()=>M.parse('a\0b'),/encoding/);
 a.throws(()=>M.parse('[a](b)\n'.repeat(901)),/items/);
 a.throws(()=>folder({'../x.md':'x'}),/paths/);a.throws(()=>folder({'README.md':'','R\u202eed.md':''}),/paths/);
 a.throws(()=>folder({'.git/README.md':''}),/nodoc/);
 await a.rejects(()=>check(new Uint8Array([0xff,0xff])),/encoding/);
 await a.rejects(()=>R.archive(new Blob(['wrong'])),/zip/);
 await a.rejects(()=>R.archive({size:Z.MAX_FILE+1}),/zipSize/);
 const f=R.select(folder({'README.md':'','node_modules/x.md':'','a/README.md':'','é/notes.md':''}));
 a.equal(f.files.size,3);a.equal(f.docs[0],'README.md');a.equal(f.source.skipped,1);
});
async function archive(raw,method=8,symlink=false){
 const name=Buffer.from('course-main/README.md'),payload=Buffer.from(raw);
 const local=Buffer.alloc(30),central=Buffer.alloc(46),end=Buffer.alloc(22);
 const data=method===8?zlib.deflateRawSync(payload):payload;
 local.writeUInt32LE(0x04034b50);local.writeUInt16LE(20,4);local.writeUInt16LE(method,8);
 local.writeUInt32LE(await Packet.crc(new Blob([payload])),14);local.writeUInt32LE(data.length,18);
 local.writeUInt32LE(payload.length,22);local.writeUInt16LE(name.length,26);
 central.writeUInt32LE(0x02014b50);local.copy(central,6,4,30);if(symlink)central.writeUInt32LE(0xa0000000,38);
 end.writeUInt32LE(0x06054b50);end.writeUInt16LE(1,8);end.writeUInt16LE(1,10);
 end.writeUInt32LE(46+name.length,12);end.writeUInt32LE(30+name.length+data.length,16);
 return Buffer.concat([local,name,data,central,name,end]);
}
test('a GitHub wrapper can be kept or removed, STORE and DEFLATE validate before reading',async()=>{
 for(const m of [0,8]){
   const b=await archive('# Markdown',m),p=await R.archive(new Blob([b]));
   a.equal(p.root,'course-main/');a.equal(R.select(p,'').docs[0],'course-main/README.md');
   a.equal((await R.read(R.select(p))).text,'# Markdown');
 }
 const bad=await archive('# Markdown',0);bad[51]^=1;
 await a.rejects(async()=>R.read(R.select(await R.archive(new Blob([bad])))),/crc/);
 await a.rejects(async()=>R.archive(new Blob([await archive('test',0,true)])),/special/);
});
test('OPC names stay strict and preview ignores markup disguised as an image',async()=>{
 const zip=await Packet.archive([{name:'a#b.md',file:new Blob(['# Hello'])}]);
 await a.rejects(()=>Z.open(zip),/zip/);
 const r=await R.archive(zip);a.equal(R.select(r).docs[0],'a#b.md');
 a.deepEqual(V.header(enc('<svg><script>alert(1)</script></svg>')),{});
 a.deepEqual(V.header(new Uint8Array([255,216,255,192,0,8,8,0,20,0,11,1])),{type:'image/jpeg',w:11,h:20});
});
