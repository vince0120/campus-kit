'use strict';
const test=require('node:test'),a=require('node:assert/strict');
const A=require('../docs/cite/audit.js');
const audit=(bib,tex)=>A.analyze([{name:'refs.bib',source:bib},...(tex===undefined?[]:[{name:'章.tex',source:tex}])]);
const keys=z=>z.refs.map(x=>x.key);
const issues=(z,kind)=>z.issues.filter(x=>x.kind===kind);
const apply=(z,q)=>A.apply(z,A.edits(z,q));
const piece=(z,r)=>z.docs[r.file].source.slice(r.start,r.end);

test('BibTeX parses balanced braces, parentheses, quoted values and explicit concatenations',()=>{

 const z=audit([
  '% @book{ignore,year=1998}','@comment{Example @book{ignored,title={Test}}}',
  '@preamble{"Demo"}','@string{short = "Demo"}',
  '@Article( A.2020:Li ,TITLE = "Studying {the {GPU}}: {\"quote\"}" # { (Part 2)},',
  ' author={Li, Jr. and Wu, C.}, year=20 # 20, doi={doi:10.0000/ABC\\_DEF},)',
  '@misc{B,title=short # { Examples},month = jan,year=2021}'
 ].join('\r\n'));
 a.equal(z.entries.length,2);
 const [e,b]=z.entries;
 a.equal(e.line,5);
 a.equal(e.key,'A.2020:Li');
 a.equal(e.type,'article');a.equal(A.field(e,'year'),'2020');
 a.equal(A.title(e),'Studying the GPU: "quote" (Part 2)');
 a.equal(A.doi(e),'10.0000/abc_def');
 a.equal(A.title(b),'');
 a.match(z.warnings[0].text,/未展开/);
 a.equal(issues(z,'unused').length,0);
 a.ok(issues(z,'notice').some(x=>x.title.includes('正文')));
 a.equal(piece(z,e).at(-1),')');
});

test('nested LaTeX optional arguments, multicites, escaped percent signs and code blocks keep precise locations',()=>{
 const tex=[
  '\\citep*[see {pp. [2]}][p.~3]{  a, % foo \\cite{not}',
  '  b ,c} \\textcite{d}.',
  '20\\% \\Citet{e} % hide \\cite{not}',
  '\\verb*|\\cite{not}| \\lstinline[language=TeX]+\\cite{not}+ \\lstinline{\\cite{not}} \\footcite{f}',
  ...['verbatim','verbatim*','lstlisting','minted','Verbatim','comment','filecontents*'].map(env=>
   '\\begin{'+env+'}\r\n\\cite{not}\r\n\\end{'+env+'}'),
  '\\cites(see)(now)[v.1]{g}[v.2]{h, i}',
  '\\citetext{see \\citeauthor{j}, \\citeyearpar{k}}',
  '\\\\cite{not} \\end{document} \\cite{not}'
 ].join('\r\n');
 const z=audit('@misc{a}',tex);
 a.deepEqual(keys(z),[...'abcdefghijk']);
 a.deepEqual(z.refs.slice(0,6).map(r=>r.line),[1,2,2,2,3,4]);
 a.deepEqual(z.refs.map(r=>piece(z,r)),keys(z));
 a.equal(z.warnings.length,0);
 a.equal(A.context(z,z.refs[0]).focus,'a');
 a.ok(A.context(z,z.refs[1]).after.includes('c}'));
});

test('nocite star includes everything, but a missing explicit key is still flagged',()=>{
 const z=audit('@book{__proto__}@misc{constructor}@article{Ω}');
 const w=audit(z.docs[0].source,'\\nocite{*}\\cite{constructor,__proto__,Missing}');
 a.equal(w.wildcard,true);
 a.equal(issues(w,'unused').length,0);
 a.deepEqual(issues(w,'missing').map(x=>x.title),['Missing']);
 a.equal(w.byKey.get('__proto__')[0].id,0);
 a.match(A.report(w,[]),/nocite/);
});

test('linked BibLaTeX records traverse cycles once and only reach relevant sources',()=>{
 const bib='@book{a,crossref={b}}@misc{b,xdata="c, d"}@misc{c,related={a}}@misc{d}@misc{e,xref={f}}@misc{f}';
 const z=audit(bib,'\\parencite{a}');
 a.deepEqual([...z.inUse],['a','b','c','d']);
 a.deepEqual(issues(z,'unused').map(q=>q.title),['e','f']);
 const out=apply(z,{action:'rename',from:1,to:'B2'});
 a.equal(out[0].source,bib.replace('ref={b}','ref={B2}').replace('{b,x','{B2,x'));
 a.equal(out[1].source,z.docs[1].source);
 a.equal(issues(A.analyze(out),'missing').length,0);
});

test('missing-key repair is explicit for each reference, unique, and rejects a self-reference',()=>{
 const z=audit('@book{A,crossref={a}}@misc{dup}@book{dup}','\\cite{a}\\cite{a,dup}');
 a.match(issues(z,'missing')[0].detail,/大小写/);
 const q={action:'missing',from:'a',to:'A',refs:[1]};
 a.equal(apply(z,q)[1].source,'\\cite{A}\\cite{a,dup}');
 for(const opts of [{refs:[]},{refs:[0]},{refs:[3]},{to:'dup'},{to:'absent'}])a.throws(()=>A.edits(z,{...q,...opts}));
 const w=audit('@book{Ａ}@misc{a}@misc{a-2}','\\cite{a-3}');
 a.equal(issues(w,'collision').length,1);a.equal(A.fresh(w,w.entries[1]),'a-4');
 for(const to of ['A','a-3','1 bad','abc%','a'.repeat(101)])a.throws(()=>A.edits(w,{action:'rename',from:1,to}));
});

test('equal DOI merges an explicitly selected copy and rewrites only recognized uses',()=>{
 const z=audit('@book{A,title={One},doi={10.1000/Ab.C}}\n@misc{B,title={Two},doi="https://dx.doi.org/10.1000/ab.c"}@misc{C,crossref={B}}',
  '\\cite{B,A}\\verb|\\cite{B}| % \\cite{B}');
 a.equal(issues(z,'similar').length,1);a.ok(A.canMerge(...z.entries));
 const r=apply(z,{action:'merge',from:1,to:0});
 a.equal(r[1].source,'\\cite{A,A}\\verb|\\cite{B}| % \\cite{B}');
 a.ok(r[0].source.endsWith('@misc{C,crossref={A}}'));
 a.equal(A.analyze(r).entries.length,2);
 const x=audit('@book{A,doi={10.0000/example},xref={B}}@book{B,doi={10.0000/example}}');
 a.throws(()=>A.edits(x,{action:'merge',from:1,to:0}),/自身/);
});

test('similar title requires author and year and cannot override conflicting, repeated or unresolved DOI',()=>{
 const base='@misc{a,title={{Test} title},author={A. B},year=2022,doi={10.1000/one}}';
 const start='@misc{b,title={TEST TITLE!},author={A B},year=2022';
 for(const tail of ['doi={10.1000/two}','doi={wrong}','doi=doiString','doi={10.1000/one},doi={10.1000/two}']){
   const z=audit(base+start+','+tail+'}');
   a.ok(issues(z,'similar').length);
   a.equal(A.canMerge(...z.entries),false);
   a.throws(()=>A.edits(z,{action:'merge',from:1,to:0}),/证据/);
 }
 a.ok(A.canMerge(...audit(base+start+'}').entries));
 for(const change of [start.replace('2022','2023'),start.replace('A B','A C')])a.equal(A.canMerge(...audit(base+change+'}').entries),false);
 const dup=audit(base+start+'}@misc{a}');
 a.throws(()=>A.edits(dup,{action:'merge',from:1,to:0}),/重名/);
});

test('unsupported markup, aliases and malformed inputs are surfaced without executing code',()=>{
 const z=audit('@misc{p,ids={alias},xref=part # {b}}','\\cite{\\dynamic,a}\\mycite{b}\\cite{unfinished');
 a.deepEqual(keys(z),['a']);a.equal(z.warnings.length,5);
 a.match(A.report(z,[]),/未解析命令/);
 a.throws(()=>audit('\r\n% test\r\n@article{a,title={Test} year=2023}'),/refs.bib 第 3 行/);
 a.throws(()=>audit('@article{a,title="oops}'),/缺少/);
 a.throws(()=>audit('@misc{a}\0'),/UTF-8/);
 a.throws(()=>A.analyze([{name:'t.tex',source:''}]),/文献库/);
 for(const name of ['../private.bib','con.bib','D:\\x.bib','foo/.bib','foo.aux','／foo.bib','\u202et.bib']){
   a.throws(()=>A.analyze([{name,source:''}]));
 }
 a.throws(()=>A.analyze([{name:'ab.bib',source:''},{name:'Ａb.BIB',source:''}]),/重名/);
 a.throws(()=>audit('@misc{a}','\\cite{'+'a,'.repeat(50001)+'}'),/50000/);
});

test('300 generated edits preserve the original spelling, line endings, BOM, comments and unrelated text',()=>{
 let seed=20261227;
 const rnd=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)>>>16);
 for(let i=0;i<300;i++){
   const key='Li:'+i,changed='Revised'+i;
   const bib='\ufeff@article{'+key+', title={'+key+'}}\r\n@book{'+key+', title={Book '+key+'}}';
   const line=i%2?'\r\n':'\n',rows=[],want=[],refs=[];
   const n=2+rnd()%24;
   for(let j=0;j<n;j++){
     const head='🦉 章节 '+j+' \\'+['cite','citep*[][p.2]','textcite','autocite','nocite'][rnd()%5]+'{   ';
     const tail=' } & '+key+' \\verb!\\cite{'+key+'}!';
     const end=(rnd()%4===0?' % \\cite{'+key+'}'+line:'  ');
     rows.push(head+key+tail+end);
     const choose=rnd()%2;
     if(choose)refs.push(j);
     want.push(head+(choose?changed:key)+tail+end);
   }
   const z=audit(bib,rows.join(''));
   a.equal(z.refs.length,n);
   const ops=A.edits(z,{action:'rename',from:1,to:changed,refs});
   const out=A.apply(z,ops);
   a.equal(out[0].source,bib.replace('@book{'+key,'@book{'+changed));
   a.equal(out[1].source,want.join(''));
   a.equal(z.docs[0].source,bib);
   a.equal(ops.length,refs.length+1);
   a.throws(()=>A.apply(z,[...ops,ops[0]]),/重叠/);
 }
});
