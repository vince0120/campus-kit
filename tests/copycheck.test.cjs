'use strict';
const test=require('node:test'),a=require('node:assert/strict'),crypto=require('node:crypto');
const M=require('../docs/copycheck/manifest'),A=require('../docs/copycheck/compare');
const R=require('../docs/copycheck/reader'),P=require('../docs/copycheck/paths'),O=require('../docs/copycheck/export');
const X=require('../docs/copycheck/example');
const digest=x=>crypto.createHash('sha256').update(x).digest('hex');
const make=entries=>M.make(entries.map(([path,x])=>({path,size:x===null?3:Buffer.byteLength(x),sha256:x===null?null:digest(x)})));
const compare=(l,r)=>A.compare(make(l),make(r));
const local=(name,bytes,path)=>Object.assign(new Blob([bytes]),{name,webkitRelativePath:path});
test('sample preserves precise paths before consuming remaining copies',()=>{
 for(const en of [false,true]){
   const [s,t]=X.demo(en);
   const q=A.compare(s.list,t.list);
   a.equal(q.total,6);a.equal(q.coverage,3);
   a.deepEqual(q.counts,{same:2,missing:3,changed:1,unread:0,extra:3});
   a.deepEqual(q.copies,{same:2,elsewhere:1,absent:2,short:1,unknown:0});
   a.equal(q.rows.filter(x=>x.canPack).length,3);
   const main=q.rows.find(x=>x.status==='changed');
   a.equal(main.a.size,main.b.size);a.ok(!main.canPack);
   const copy=q.rows.find(x=>x.copy==='short');
   a.equal(copy.want,2);a.equal(copy.have,1);
 }
});
test('stale file at required name and newer bytes elsewhere are separate facts',()=>{
 const q=compare([['lab/result.txt','52'],['rubric.txt','78']],[['lab/result.txt','35'],['backup.txt','52'],['rubric.txt','78']]);
 a.equal(q.coverage,2);a.equal(q.complete,false);
 const r=q.rows.find(x=>x.path==='lab/result.txt');
 a.equal(r.status,'changed');a.equal(r.copy,'elsewhere');a.equal(r.match.path,'backup.txt');
 a.equal(q.rows.find(x=>x.path==='backup.txt').supplies,'lab/result.txt');
 a.equal(q.counts.extra,1);
});
test('swapped names, repeated copies, additional files and order independence',()=>{
 const src=[['b','Y'],['a','X'],['c','X']],dest=[['a','Y'],['c','X'],['b','X']];
 const q=compare(src,dest);
 a.equal(q.counts.changed,2);a.equal(q.copies.elsewhere,2);a.ok(!q.complete);
 a.deepEqual(q,compare(src.slice().reverse(),dest.slice().reverse()));
 const e=compare(src,src.concat([['d','Z']]));
 a.ok(e.complete);a.ok(!e.identical);
 a.ok(compare(src,src).identical);
});
test('unreadable sources and plausible unreadable targets never count as a verified copy',()=>{
 const q=compare([['a',null],['b','XXX'],['c','Y']],[['a','Z'],['x',null],['other','Y']]);
 a.equal(q.failed,2);a.equal(q.copies.unknown,2);a.equal(q.copies.elsewhere,1);
 a.equal(q.coverage,1);a.equal(q.complete,false);
 const sum=M.parse(digest('Z')+'  file');
 a.equal(A.compare(sum,make([['maybe',null]])).copies.unknown,1);
 a.equal(compare([['a','Y']],[['x',null]]).copies.absent,1);
 a.equal(compare([['a','x']],[['a','x'],['extra',null]]).complete,false);
});
test('full hashes use incremental byte input with UTF-8, zeros and a partial tail across chunks',async()=>{
 const array=Uint8Array.from({length:R.chunk*2+19},(_,i)=>(i*31+7)&255);
 const items=[Buffer.from('研究与复习 ☺'),Buffer.alloc(0),Buffer.from(array),Buffer.alloc(R.chunk)];
 const input=items.map(x=>({file:new Blob([x])})),trace=[];
 const result=await R.scan(input,{step:p=>trace.push(p),keep:true});
 for(const [i,res] of result.entries()){
   a.equal(res.sha256,digest(items[i]));a.ok(items[i].equals(Buffer.from(await res.blob.arrayBuffer())));
 }
 a.equal(trace.at(-1).done,4);a.equal(trace.at(-1).completed,trace.at(-1).total);
});
test('short reads and vanished zero-byte files yield explicit read errors without halting other files',async()=>{
 const bad={size:5,slice:()=>new Blob(['oops'])};
 const gone={size:0,arrayBuffer:async()=>{throw Error('gone');}};
 const result=await R.scan([bad,gone,new Blob(['hi'])].map(file=>({file})));
 a.deepEqual(result.map(r=>r.sha256),[null,null,digest('hi')]);
 const c=new AbortController();
 await a.rejects(R.scan([{file:new Blob(['z'])}],{signal:c.signal,step:()=>c.abort()}),/cancel/);
 await a.rejects(R.scan([{file:bad}],{signal:c.signal}),/cancel/);
});
test('browser paths drop exactly one common top-level folder, never the subdirectories',()=>{
 const items=[local('a.txt','A','MySecretName/course1/a.txt'),local('a.txt','B','MySecretName/course2/a.txt')];
 const rows=M.choose(items,true);
 a.deepEqual(rows.map(r=>r.path),['course1/a.txt','course2/a.txt']);
 a.throws(()=>M.choose(items,false),/duplicate/);
 a.throws(()=>M.choose([items[0],local('a','a','Other/a')],true),/folder/);
 a.throws(()=>M.choose([local('a','A','')],true),/folder/);
 a.throws(()=>M.choose([local('a','A','root/b')],true),/folder/);
 a.throws(()=>M.choose([],true),/empty/);
});
test('standard sums and JSON round trips keep relative spaces, Unicode and failed rows',async()=>{
 const files=make([[' one/file name.txt','ok'],['中文/讲义.md',''],['name with space ','x']]);
 const sums=M.sums(files),j=M.json(files);
 a.deepEqual(M.parse(j),files);a.equal(M.sums(M.parse(sums)),sums);
 const mixed=M.parse('\ufeff'+digest('ok').toUpperCase()+' *./x y\r\n'+digest('')+'  z\r\n');
 a.equal(mixed.unknown,2);a.equal(mixed.rows[0].path,'x y');
 a.equal(A.compare(mixed,make([['x y','ok'],['z','']])).identical,true);
 a.equal((await M.file(new Blob([j]))).rows.length,3);
 const fail=make([['a',null]]);
 a.deepEqual(M.parse(M.json(fail)),fail);a.throws(()=>M.sums(fail),/partial/);
});
test('untrusted manifests reject duplicate, absolute, parent, escaped and malformed paths',()=>{
 const h=digest('abc');
 for(const key of ['/srv/test','C:notes.txt','./../x','x//y','x/./y','/','a\\b','x/','x\0z','x\rz','d/'.repeat(64)+'file']){
   a.throws(()=>M.parse(h+'  '+key),/path|sumLine/);
 }
 a.throws(()=>M.parse(h+'  foo\n'+h+'  ./foo'),/duplicate/);
 a.throws(()=>M.parse(h+'  foo/bar\n'+h+'  foo'),/nested/);
 a.throws(()=>M.parse(h+' wrong'),/sumLine/);
 a.throws(()=>M.parse('{"schema":"Unknown"}'),/format/);
 a.throws(()=>M.make([{path:'x',size:-1,sha256:h}]),/length/);
 a.throws(()=>M.make([{path:'x',size:1,sha256:'fake'}]),/digest/);
 a.throws(()=>M.make([{path:'x',size:3,sha256:h},{path:'y',size:4,sha256:h}]),/conflict/);
 a.throws(()=>A.compare(M.make([{path:'x',size:1,sha256:h}]),make([['x','abc']])),/conflict/);
});
test('case, composed accents and file against directory collisions remain visible without unsafe ZIP names',()=>{
 const q=compare([['e\u0301/notes','x'],['Labs/A','y'],['a/f','z'],['b/f','x']],[['é/notes','x'],['labs/a','y'],['a','z']]);
 a.equal(q.counts.same,0);a.equal(q.copies.elsewhere,3);a.equal(q.warningsTotal,6);
 a.deepEqual(q.rows.filter(x=>x.canPack).map(x=>x.path),['b/f']);
 for(const v of ['trim.','CON.txt','nUl','com1.a','LPT²','path/a:b.txt','.git/x','a\u202eb.txt','x*','x/ .hi','老'.repeat(91)])
   a.ok(P.inspect(v).warnings.size>0,v);
});
test('a CSV checklist protects spreadsheet-leading symbols and includes no hashes',()=>{
 const r=compare([['=memo,1.txt','secret value'],['＋fullwidth','data'],['next/test','ok']],[['"quoted"','ok']]);
 const out=O.csv(r);
 a.match(out,/"'=memo,1.txt"/);a.match(out,/"'＋fullwidth"/);a.match(out,/"""quoted"""/);
 a.doesNotMatch(out,/secret value|[a-f0-9]{64}/);
});
test('patch archive preserves verified bytes and missing paths. It rejects a same-size source change',async()=>{
 const [s,t]=X.demo(true);const q=A.compare(s.list,t.list);
 const missing=new Set(q.rows.filter(x=>x.canPack).map(x=>x.path));
 const data=Buffer.from(await (await O.archive(q,s.input,missing)).arrayBuffer());
 let pos=0,files=0;
 while(data.readUInt32LE(pos)===0x04034b50){
   const n=data.readUInt16LE(pos+26),len=data.readUInt32LE(pos+18),name=data.toString('utf8',pos+30,pos+30+n);
   a.ok(missing.has(name));pos+=30+n;
   a.equal(digest(data.subarray(pos,pos+len)),s.list.rows.find(p=>p.path===name).sha256);
   pos+=len;files++;
 }
 a.equal(files,3);
 const changed=q.rows.find(r=>r.status==='changed');
 await a.rejects(O.archive(q,s.input,new Set([changed.path])),/selection/);
 await a.rejects(O.archive(q,s.input,new Set(['other.txt'])),/selection/);
 await a.rejects(O.archive(q,[],missing),/source/);
 const first=s.input.find(x=>missing.has(x.path));
 first.file=new Blob([new Uint8Array(first.size)]);
 await a.rejects(O.archive(q,s.input,missing),/changed/);
});
test('incompatible names and file-directory conflicts cannot enter a patch even when requested',async()=>{
 const [s,t]=X.demo(true,true),q=A.compare(s.list,t.list);
 a.equal(q.failed,1);a.equal(q.warningsTotal,4);
 a.ok(q.rows.every(r=>!r.canPack));
 await a.rejects(O.archive(q,s.input,new Set(['Lab/a.txt'])),/selection/);
 await a.rejects(O.archive(q,s.input,new Set(['Talk/plan.md'])),/selection/);
});
test('folder variants with disjoint leaves warn on every affected side, even several levels in',()=>{
 const r=compare([['a/Lab/x/read','a'],['a/Lab/y','b'],['b/Lab/y','y'],['a/ok','ok']],[['a/lab/z','z']]);
 a.deepEqual(r.rows.filter(x=>x.warnings.includes('folderCase')).map(x=>x.path),['a/Lab/x/read','a/Lab/y','a/lab/z']);
 a.deepEqual(r.rows.filter(x=>x.canPack).map(x=>x.path),['a/ok','b/Lab/y']);
});
