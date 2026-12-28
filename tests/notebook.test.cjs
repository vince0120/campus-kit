'use strict';
const test=require('node:test'),a=require('node:assert/strict');
const P=require('../docs/notebook/paths.js'),Y=require('../docs/notebook/parser.js'),
 D=require('../docs/notebook/document.js'),K=require('../docs/notebook/pack.js'),S=require('../docs/notebook/demo.js'),
 Z=require('../docs/deck/package.js'),A=require('../docs/collect/zip.js');
const nb=(lines)=>({nbformat:4,nbformat_minor:5,metadata:{},cells:lines.map((source,i)=>({
 cell_type:'code',source,execution_count:i+1,outputs:[],metadata:{},id:'code_'+i
}))});
const doc=(...lines)=>D.inspect(JSON.stringify(nb(lines)),'course.ipynb');
const file=(name='x.csv',data='a,b\n1,2')=>new File([data],name);
const selected=p=>new Map(p.rows.filter(i=>!i.block).map(i=>[i.key,file(i.name)]));
test('static Python strings, aliases, variable shadowing and paths',()=>{
 const d=doc("import pandas as pd\nfrom pathlib import Path as Folder\nfrom os.path import join as j",
   "prefix='data'\nbase=Folder(prefix)\ndf=pd.read_csv(base / 'course.csv')",
   "from numpy import loadtxt as load\nload(fname=j('results','test.tsv'))\nbase.joinpath('other.csv')",
   "open(r'C:\\lab\\x.csv',mode='rb')\nopen('output.csv','w')\nprint('open(ghost)') # open('ghost.csv')",
   "pd=None\npd.read_json('/tmp/ignore.json')\nopen=print\nopen('ghost2.csv')");
 a.deepEqual(d.readers.map(i=>i.value),['data/course.csv','results/test.tsv','C:\\lab\\x.csv']);
 a.deepEqual(d.readers.map(i=>i.cell),[2,3,4]);
 a.deepEqual(d.modules,['numpy','os','pandas','pathlib']);
 a.equal(P.decodeLiteral('"x\\u4E2D\\x61\\141"'),'x中aa');
 a.equal(P.decodeLiteral('"\\U0001F31F"'),'🌟');
 a.equal(P.decodeLiteral("'\\UFFFFFFFF'"),null);
 a.equal(P.decodeLiteral('f"{x}"'),null);
 a.equal(P.decodeLiteral('b"abc"'),null);
});
test('uncertain cells and dynamic calls never gain automatic edits',()=>{
 const d=doc("from pathlib import Path","x = '/work/x.csv'\nopen(x)","open(f'{prefix}/x.csv')",
   "open('data.csv',mode=kind)","def f():\n    return open('/work/inputs.csv')",
   "%cd /tmp","open('/new/path.csv')","x = (");
 a.ok(d.readers.every(r=>!r.edit));
 a.deepEqual(d.notices.map(i=>i.kind),['dynamic','dynamic','magic','parse']);
 a.equal(K.plan(d).rows.length,0);
 const e=doc('import os\nos.chdir("data")\nopen("x.csv")');
 a.equal(e.notices[0].kind,'cwd');a.equal(e.readers[0].kind,'manual');
 const env=Y.state();
 Y.scan('%matplotlib inline\nimport pandas as pd\npd.read_csv("x.csv")',1,env);
 a.equal(env.readers[0].line,3);
});
test('generated images and wildcard candidates require manual checks',()=>{
 const d=doc("prefix='../../source/'\nfrom datascience import *\nTable.read_table(prefix + 'test.csv')",
   "def draw():\n    fig.savefig('plot.png')\n    from matplotlib.image import imread\n    return imread('plot.png')");
 const p=K.plan(d);
 a.equal(p.rows[0].confirm,true);a.equal(p.rows[0].path,'source/test.csv');
 a.equal(p.notebook,'work/part2/course.ipynb');
 a.equal(K.suggest(p,[file('test.csv')]).matches.size,0);
 a.equal(p.manual[0].kind,'generated');a.deepEqual(p.manual[0].writer,{cell:2,line:2});
});
test('unknown languages, repeated keys, repeated IDs and invalid inputs stop early',async()=>{
 const source=nb(['print(1)','print(2)']);
 source.cells[1].id=source.cells[0].id;
 a.throws(()=>D.parse(JSON.stringify(source)),{code:'cellId'});
 const other=nb(['print(1)']);other.metadata.language_info={name:'R'};
 a.throws(()=>D.parse(JSON.stringify(other)),{code:'language'});
 const raw=JSON.stringify(nb(['x=1']));
 a.throws(()=>D.inspect(raw.replace('"nbformat":4','"nbformat":4,"nbf\\u006frmat":4'),'x.ipynb'),{code:'duplicate'});
 a.throws(()=>D.parse('{invalid'),{code:'json'});
 a.throws(()=>doc('x'.repeat(120001)),{code:'largeCell'});
 await a.rejects(()=>D.load(file('bad.ipynb',new Uint8Array([255,1,254]))),{code:'json'});
 await a.rejects(()=>D.load({name:'huge.ipynb',size:P.MAX_BOOK+1}),{code:'size'});
});
test('partial packs only edit the input that was chosen, leaving unselected paths and metadata intact',async()=>{
 const base=nb([["v=open('/home/a/test.csv')\n","p=open('/home/b/test.csv')"],"open('existing.csv')"]);
 base.metadata.note='保留 🌱';base.cells[0].outputs=[{output_type:'stream',name:'stdout',text:'saved'}];
 const raw=JSON.stringify(base,null,2).replace('"note":','"exact":9007199254740993, "precise": 1.234567890123456789,"note":');
 const d=D.inspect(raw,'inputs.ipynb'),p=K.plan(d);
 a.deepEqual(p.rows.map(v=>v.path),['data/test.csv','data-2/test.csv','existing.csv']);
 a.equal(K.suggest(p,[file('test.csv')]).matches.size,0);
 a.equal(K.suggest(p,[file('existing.csv'),file('existing.csv')]).matches.size,0);
 const bundle=await K.build(d,p,new Map([['f1',file('chosen.csv')]]),false);
 a.equal(bundle.changed,1);a.equal(bundle.open,2);
 const out=await bundle.book.text();
 a.match(out,/9007199254740993/);a.match(out,/1\.234567890123456789/);
 a.match(out,/\/home\/a\/test.csv/);a.doesNotMatch(out,/\/home\/b\/test.csv/);
 a.match(out,/data-2\/test.csv/);a.match(out,/saved/);
 a.equal((await Z.open(bundle.zip)).entries.size,2);
 a.equal(D.rewrite(d,[],false),raw);
 a.ok(Array.isArray(JSON.parse(out).cells[0].source));
});
test('nested parent references are resolved inside the ZIP with no traversal segments',async()=>{
 const d=doc("from pathlib import Path\nbase=Path('../../assets')\n(base/'data.tsv').read_text()",
  "open('../names.txt')\nopen('current.txt')\nopen('/lab/score.csv')");
 const p=K.plan(d),bundle=await K.build(d,p,selected(p),true),zip=await Z.open(bundle.zip);
 a.deepEqual([...zip.entries.keys()],['work/part2/course.ipynb','assets/data.tsv','work/names.txt','work/part2/current.txt','work/part2/data/score.csv']);
 const raw=await bundle.book.text();a.match(raw,/data\/score\.csv/);a.match(raw,/\.\.\/\.\.\/assets/);
 for(const [idx,r] of D.inspect(raw,p.notebook).readers.entries())a.equal(Z.relative(p.notebook,r.value),p.rows[idx].path);
});

test('archives reject invalid and alias paths without changing the flat collector API',async()=>{
 const f=file();
 await a.rejects(()=>A.archive([{name:'nested/a.csv',file:f}]));
 for(const name of ['../a.txt','root//a.txt','C:/data.csv','x\uFF0Fy/z.csv','test/aux.csv','a/./x','~/../test','docs/\u202eabc.png','foo. /a.csv']){
   await a.rejects(()=>A.tree([{name,file:f}]));
 }
 for(const name of ['data/input.csv','Data']){
   await a.rejects(()=>A.tree([{name:'data',file:f},{name,file:f}]));
 }
 for(const v of ['.env','a.exe','../../../../../../../data.csv','data/../a.csv','CON.csv','file.bin/../k.csv'])a.equal(P.classify(v),'manual',v);
 const d=doc("open('Score.csv')\nopen('score.csv')\nopen('https://example.org/private.csv')");
 const p=K.plan(d);a.equal(p.rows[1].block,'conflict');a.equal(p.manual[0].kind,'remote');
 a.throws(()=>K.validate(p.rows[1],file()),{code:'conflict'});
 a.throws(()=>K.validate(p.rows[0],file('s.png')),{code:'format'});
 a.throws(()=>K.validate(p.rows[0],file('x.csv','')),{code:'dataSize'});
 a.throws(()=>K.suggest(p,Array(121).fill(f)),{code:'many'});
});
test('sample pack checkpoints, paths, CRCs, preserved source and raw output reset',async()=>{
 const original=S.original(),d=await D.load(original),p=K.plan(d),files=S.data();
 a.deepEqual(d.cells.map(c=>c.flags),[[],['gap'],['order'],['unrun']]);
 const chosen=K.suggest(p,files).matches;
 const {zip,book,changed,open}=await K.build(d,p,chosen,true),archive=await Z.open(zip);
 a.equal(changed,1);a.equal(open,0);
 a.deepEqual([...archive.entries.keys()],['shuttle.ipynb','data/waits.csv','notes/stop.txt']);
 for(const [i,path] of ['data/waits.csv','notes/stop.txt'].entries())a.deepEqual(await archive.read(path),await Z.bytes(files[i]));
 const output=await book.text();
 a.equal(await archive.text('shuttle.ipynb'),output);
 const after=JSON.parse(output).cells;
 a.ok(after.slice(1).every(c=>!c.outputs.length&&c.execution_count===null));
 a.deepEqual(after[0],d.nb.cells[0]);a.match(D.textOf(after[2]),/data\/waits.csv/);
 a.equal(await original.text(),d.raw);a.equal(d.nb.cells[2].execution_count,5);
});
test('deserialization will not run code or evaluate output templates',()=>{
 const fixture=nb(["print('hi')"]);
 fixture.cells[0].source="raise RuntimeError('fixture')";fixture.cells[0].outputs=[
   {output_type:'error',ename:'RuntimeError',evalue:'fixture',traceback:[]}
 ];
 const d=D.inspect(JSON.stringify(fixture),'test.ipynb');
 a.deepEqual(d.cells[0].flags,['error']);
 a.deepEqual(JSON.parse(D.rewrite(d,[],true)).cells[0].outputs,[]);
});
