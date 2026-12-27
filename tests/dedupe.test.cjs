'use strict';
const test=require('node:test'),a=require('node:assert/strict');
const I=require('../docs/dedupe/read.js'),M=require('../docs/dedupe/match.js');
const D=require('../docs/dedupe/desk.js'),W=require('../docs/dedupe/write.js');
const sample=require('../docs/dedupe/sample.js');
const pack=(source,name='test.ris')=>[{name,source}];
const open=rows=>D.open(pack(JSON.stringify(rows),'refs.json'));
const row=(title,DOI='',year=2026,author='王甲')=>({title,DOI,year,author:[{literal:author}],abstract:'示例',type:'article-journal'});
const merge=(ids,base=ids[0],picks={},confirmed=false)=>({kind:'merge',ids,base,picks,confirmed});

test('RIS picks aliases per record, including blank and conflicting values and continuation lines',()=>{
 const s=['TY  - JOUR','TI  - 记录甲','AB  - first line','  second line','AU  - Lin, N.','AU  - Wang, A.','PY  - 2021',
   'SP  - 10','EP  - 16','DO  - https://doi.org/10.1234/ABC%2Fxyz','ER  - ','',
   'TY  - CPAPER','T1  - 记录乙','N2  - 第二份摘要','Y1  - 2023/01/01','A1  - 陈雨','UR  - https://doi.org/10.9999/test','ER  - ',
   'TY  - JOUR','TI  - ','T1  - 备用','N2  - 待核对','AB  - 正文','DO  - not a DOI','ER  - ',
   'TY  - RPRT','AB  - 保留我','ER  - '].join('\r\n');
 const {records}=I.parse(pack('\ufeff'+s));
 a.equal(records.length,4);
 const [x,y,z,m]=records;
 a.equal(x.abstract,'first line second line');a.equal(x.pages,'10-16');
 a.deepEqual(x.authors,['Lin, N.','Wang, A.']);a.equal(x.doi,'10.1234/ABC/xyz');
 a.equal(y.title,'记录乙');a.equal(y.abstract,'第二份摘要');a.equal(y.year,'2023');a.equal(y.doi,'10.9999/test');
 a.equal(z.title,'备用');a.equal(z.abstract,'正文');a.ok(z.alerts.some(s=>s.includes('摘要有不同值')));
 a.equal(M.signature(z).doi,'');
 a.ok(m.alerts.includes('缺题名'));
 for(const text of ['TI  - x','TY  - JOUR','TY  - JOUR\nTY  - BOOK\nER  -','TY  -\nER  -','ER  -','%0 Journal Article'])
   a.throws(()=>I.parse(pack(text)));
});

test('author parsing retains braced corporate names, CSL particles, subtitles and spreadsheet rows',()=>{
 const bib='@article{a,title={A {GPU} study},author={{Research and Education} and Chen, Ya},year=2026,doi={10.1234/a\\_b},journal=jname}';
 const csl={id:17,title:'A GPU study',subtitle:'What matters',type:'article-journal',author:[{given:'Al',family:'Vries','non-dropping-particle':'de'},{literal:'图书馆'}],
   issued:{'date-parts':[[2024,7,3]]},'container-title':'Demo'};
 const csv='题名,作者,摘要,年份,DOI\n"Article, A",甲;乙,"多行\n摘要",2023,10.1234/C';
 const {records:[b,c,d]}=I.parse([...pack(bib,'a.bib'),...pack(JSON.stringify(csl),'a.json'),...pack(csv,'a.csv')]);
 a.deepEqual(b.authors,['Research and Education','Chen, Ya']);a.equal(b.title,'A GPU study');a.equal(b.doi,'10.1234/a_b');
 a.ok(b.alerts.some(t=>t.includes('宏 journal')));
 a.equal(c.title,'A GPU study: What matters');a.equal(c.year,'2024');a.equal(c.key,'17');
 a.deepEqual(c.authors,['de Vries, Al','图书馆']);
 a.equal(d.abstract,'多行 摘要');a.equal(d.title,'Article, A');a.deepEqual(d.authors,['甲','乙']);
 const t=I.parse(pack('title\tdoi\nD\t10.1234/test','t.tsv'));
 a.equal(t.records[0].title,'D');
 a.throws(()=>I.parse(pack('foo,bar\nx,y','t.csv')),/表头/);
 a.throws(()=>I.parse(pack('{"message":"unknown"}','t.json')),/CSL/);
 a.throws(()=>I.parse(pack('bad','t.txt')),/格式/);
 a.throws(()=>I.parse(pack('a\ufffd')),/UTF-8/);
 a.throws(()=>I.parse(Array(31).fill(null)),/30/);
});

test('title matching handles Chinese punctuation and full width, missing titles remain distinct',()=>{
 const z=open([row('考试　指南（Ａ）'),row('考试指南 A'),row(''),row(''),row('Untitled'),row('untitled'),row('C++ 导论'),row('C# 导论')]);
 a.deepEqual(z.groups.map(g=>g.ids),[[0,1],[6,7]]);
 a.ok(z.groups[1].risks.includes('标题符号有差异'));
 a.ok(z.groups.every(g=>!g.exact));
 a.equal(D.collect(z).output.length,8);
 a.equal(I.doi('doi:10.1234/abc(E)'), '10.1234/abc(E)');
 a.equal(I.doi('https://doi.org/10.1234/a%20b'),'');
 a.equal(I.doi('https://example.org/10.1234/a'),'');
});

test('near titles require overlapping names and neighboring years, preserve repeated bigrams',()=>{
 a.equal(M.dice(M.grams('aaab'),M.grams('aab')),4/5);
 const t='Classroom transitions around a large campus';
 const z=open([row(t),row(t+'s','',2025),row(t+'es','',2025,'另一人'),row(t+'es! version','',2018)]);
 a.deepEqual(z.groups.map(g=>g.ids),[[0,1]]);
 a.match(M.reason(z.sig[0],z.sig[1])[0],/近似/);
 const many=Array.from({length:68},(_,i)=>row(t+i));
 const b=open([...many,row(t+33)]);
 a.equal(b.skipped,1);a.deepEqual(b.groups.map(g=>g.ids),[[33,68]]);
});

test('transitive candidates are never automatic folds, conflicts need consent and unrelated metadata cannot enter',()=>{
 const z=open([row('A longer text','10.1234/a'),row('The second title','10.1234/A'),row('The second title','10.1234/b'),row('Unrelated')]);
 a.deepEqual(z.groups[0].ids,[0,1,2]);
 a.deepEqual(M.reason(z.sig[0],z.sig[2]),[]);
 a.throws(()=>D.change(z,0,merge([0,1])),/不同版本/);
 a.throws(()=>D.change(z,0,merge([0,1],0,{title:2},true)),/字段/);
 a.throws(()=>D.change(z,0,merge([0,0],0,{},true)),/重复/);
 a.throws(()=>D.change(z,0,merge([0,3],0,{},true)),/跨组/);
 a.equal(z.groups[0].actions.length,0);
 D.change(z,0,merge([0,1],0,{title:1},true));
 const {output,audit}=D.collect(z);
 a.deepEqual(output.map(v=>v.ids),[[0,1],[2],[3]]);
 a.equal(output[0].record.title,'The second title');
 a.ok(audit[1].fields.includes('title'));a.equal(audit[2].decision,'分别保留');
 a.throws(()=>D.change(z,0,{kind:'keep'}),/已处理/);
 D.change(z,0,null);
 a.equal(D.counts(z).remaining,1);
});

test('safe fill, undo, subset splits, exact-only bulk, private checkpoint validation and stable provenance',()=>{
 const lib=D.open(sample);
 a.deepEqual(D.counts(lib),{total:11,kept:11,groups:4,risky:2,folded:0,remaining:4,identical:1});
 const ids=lib.groups[0].ids,base=M.best(lib.sig,ids);
 const fill=D.options(lib,ids,base).fill;
 a.deepEqual(fill,{venue:4,volume:4,pages:4});
 D.change(lib,0,merge(ids,base,fill));D.change(lib,1,{kind:'keep'});
 a.deepEqual(D.bulk(lib),[3]);
 a.equal(D.counts(lib).kept,9);
 const restored=D.load(JSON.stringify(D.stored(lib)));
 a.deepEqual(W.bundle(restored),W.bundle(lib));
 const saved=JSON.parse(JSON.stringify(D.stored(lib)));
 saved.groups[0].actions[0].picks.venue=5;
 a.throws(()=>D.load(JSON.stringify(saved)),/字段/);
 const next=D.relink(lib,[7,9]);a.equal(next.groups.length,5);
 a.throws(()=>D.relink(next,[7,9]),/同一候选组/);
 a.throws(()=>D.relink(next,[0,9]),/撤回/);
 a.deepEqual(W.bundle(D.relink(next)),W.bundle(lib));
 const z=open(Array.from({length:5},()=>row('Identical people','10.1234/print')));
 D.change(z,0,merge([0,3]));a.equal(z.groups[0].closed,false);
 a.equal(D.collect(z).audit[1].decision,'待核对，独立保留');
 D.change(z,0,merge([2,4],4));a.equal(z.groups[0].closed,true);
 a.deepEqual(D.collect(z).output.map(x=>x.ids),[[0,3],[1],[2,4]]);
 D.change(z,0,null);a.equal(D.counts(z).kept,4);
});

test('RIS and CSV exports can be reloaded, formula-like cells are quoted defensively',()=>{
 const lib=D.open(sample);D.bulk(lib);
 const f=W.bundle(lib);
 for(const name of ['references.ris','references.csv']){
   const {records}=I.parse(pack(f[name],name));
   a.equal(records.length,10);
   for(const [i,x] of D.collect(lib).output.entries())for(const k of Object.keys(I.fields))
     a.deepEqual(records[i][k],x.record[k],name+' '+k+' '+i);
 }
 a.match(W.csv([[' ＝SUM(1,2)','+a','-X','@A',' quoted "value"']]),/"' ＝SUM\(1,2\)","'\+a","'-X","'@A"," quoted ""value"""/);
 const evil=D.open(pack('TY  - JOUR\nTI  - =SUM(1,2)\nAB  - ok\n   ER  -\nER  - ','+foo.ris'));
 const files=W.bundle(evil);
 a.match(files['sources.csv'],/"'\+foo.ris"/);
 a.equal(I.parse(pack(files['references.ris'])).records.length,1);
});

test('numeric HTML references, reordered author tokens and annual columns stay reviewable',()=>{
 const f=I.parse(pack('id,title,authors,year\n1,Advanced methods for a caf&#233; queue,"Andr&#233; A, Max West",2024\n2,Advanced method for a cafe queue,"Max West, André A",2024','names.csv'));
 a.equal(f.records[0].authors.length,1);
 a.equal(f.records[0].authors[0],'André A, Max West');
 a.equal(M.find(f.records).groups.length,1);
 const x=open([row('A monthly column','',2023),row('A monthly column','',2024),row('A monthly column','',2023),row('A monthly column','',2024)]);
 a.equal(x.recurring,1);a.deepEqual(x.groups.map(g=>g.ids),[[0,2],[1,3]]);
 a.ok(x.groups.every(g=>g.risks.length>0));
});

test('every source row appears once in a retained cluster, including partial decisions and restores',()=>{
 let seed=20261228;
 const next=n=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)%n);
 for(let k=0;k<240;k++){
   const size=2+next(21);
   const z=open(Array.from({length:size},(_,i)=>row('Shared title '+k,'10.1001/'+next(12),2024+next(3),'作者'+i)));
   const g=z.groups[0];
   while(!g.closed&&next(8)!==3){
     const ids=g.remaining.slice().sort((a,b)=>((a*7+k)%23)-((b*7+k)%23)).slice(0,2+next(g.remaining.length-1));
     D.change(z,0,merge(ids,ids[next(ids.length)],{},true));
   }
   const restored=D.load(JSON.stringify(D.stored(z)));
   const {output,audit}=D.collect(restored);
   a.equal(audit.length,size);a.equal(output.length,D.counts(z).kept);
   a.deepEqual(output.flatMap(item=>item.ids).sort((a,b)=>a-b),Array.from({length:size},(_,i)=>i));
   for(const item of output)for(const i of item.ids)a.equal(audit[i].base,item.record.id);
   a.deepEqual(D.collect(z),{output,audit});
 }
});
