'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const X=require('../docs/xref/core.js'),A=require('../docs/xref/alias.js');
function book(fn,kind='body'){
 const s=X.story({kind});s.openParagraph();
 const p=()=>{s.closeParagraph();s.openParagraph();};
 let i=0;
 function mark(name,content,extra={}){
   const ix=i++,props={ix,id:String(ix),direct:true,allowed:true,...extra};
   s.startMark({...props,name});
   if(typeof content==='function')content();else s.put(content);
   s.endMark(props);
 }
 const field=(code,txt='old',props={})=>{s.begin('simple',{code,...props});s.put(txt);s.end('simple');};
 fn({s,p,field,mark});
 return X.analyze([s.finish()]);
}
test('tokenize literal references and avoid treating an external fragment as a local bookmark',()=>{
 assert.equal(X.instruction(' REF "Fig_Four" \\h \\* MERGEFORMAT ').plain,true);
 assert.equal(X.instruction(' ref Fig_Four \\n ').plain,false);
 assert.equal(X.instruction(' PAGEREF "附录"\\h ').name,'附录');
 assert.equal(X.instruction(' NOTEREF "cut ').bad,true);
 assert.equal(X.instruction(' ref \\h ').bad,true);
 assert.equal(X.instruction(' HYPERLINK \\o "tip with spaces" \\l "Here" ').name,'Here');
 for(const code of ['HYPERLINK "https://example.org" \\l "Here"','HYPERLINK \\l "Here" "other.docx"','INCLUDETEXT "body.docx"','CITATION math','STYLEREF "Header"']){
   assert.equal(X.instruction(code).ignore,true);
 }
});
test('split codes and a paragraph boundary do not shift visible offsets',()=>{
 const b=book(({s,p,mark})=>{
   s.put('见');s.begin('complex');s.instr(' R');s.instr('EF "Old');s.instr('1" \\h ');
   s.separate();s.put('表');s.put(' 1');s.end('complex');s.put('。');p();
   s.begin('complex');s.instr('PAGEREF Old1');s.end('complex');
   p();mark('old1','表 2');
 });
 assert.deepEqual(b.refs.map(f=>[f.p,f.kind,f.stored,f.reason]),[[0,'REF','表 1','changed'],[1,'PAGEREF','','refresh']]);
 assert.equal(b.stories[0].text,'见表 1。\n\n表 2');
 assert.equal(b.groups.get('old1').length,2);
});
test('compare only directly stored text, not a numbered or locked result',()=>{
 const b=book(({field,mark,p})=>{
   mark('Title','第二章');p();
   field('REF Title \\r','2');field('REF Title','改名',{locked:true});
   field('REF Title','已改',{dirty:true});field('REF Title','Error! Reference source not found.');
   field('REF Title','第二章');field('PAGEREF Title','17');
 });
 assert.deepEqual(b.refs.map(f=>f.reason),['exists','locked','refresh','error','exists','exists']);
 assert.deepEqual(b.counts,[0,3,3]);
});
test('literal errors in English and Chinese are reported once including split text',()=>{
 const b=book(({s,p,field})=>{
   s.put('错误!未找到');s.put('引用源。');p();field('REF Lost','错误!未定义书签。');p();
   s.put('Figure 2. Error! Bookmark not defined.');p();s.put('錯誤！找不到參照來源');
 });
 assert.equal(b.refs.filter(f=>f.kind==='TEXT').length,3);
 assert.equal(b.refs.filter(f=>f.cachedError).length,4);
 assert.deepEqual(b.counts,[1,3,0]);
});
test('malformed, nested and generated fields do not qualify for a repair',()=>{
 const b=book(({s,field,p})=>{
   s.begin('complex');s.instr('REF ');field('REF Inside','Generated');s.separate();s.put('Cache');s.end('complex');p();
   s.begin('complex');s.instr('TOC \\o "1-2"');s.separate();field('PAGEREF Contents');s.end('complex');
   s.end('complex');s.instr('fragment');s.begin('complex');s.instr(' REF Tail ');
 });
 assert.ok(b.refs.some(f=>f.reason==='computed'));
 assert.ok(b.refs.some(f=>f.name==='Tail'&&f.reason==='syntax'));
 assert.deepEqual(b.issues.map(x=>x.reason),['end','code','unclosed']);
 assert.equal(X.proposal(b).links.get('contents').allowed,false);
});
test('duplicate names, unpaired markers and SET or ASK variables require review',()=>{
 const b=book(({s,p,field,mark})=>{
   mark('X','1');mark('x','2');p();field('REF x');
   s.startMark({name:'Short',id:'99'});s.endMark({id:'100'});
   field('REF Short');field('ASK Foo "Where?"');field('REF Foo');field('SET Bar "7"');field('REF bar');
 });
 assert.deepEqual(b.refs.map(f=>f.reason),['duplicate','pair','variable','variable']);
 assert.deepEqual(b.issues.map(i=>i.reason).sort(),['orphan','pair']);
 assert.equal(X.eligible(b).length,0);
});
test('only the ordinal may change, and a second number cannot replace the caption number',()=>{
 const old=book(({s,mark})=>{s.put('表 ');mark('Old','１');s.put('　加载 50 克时的位移');});
 const now=book(({s,field,mark,p})=>{
   field('REF Old','1');field('PAGEREF Old','3');p();
   s.put('表 ');mark('New','12');s.put(' 加载 ');mark('Weight','50');s.put(' 克时的位移');p();
   s.put('表 ');mark('Other','1');s.put(' 加载 60 克时的位移');
 });
 const rec=X.proposal(now,old).links.get('old');
 assert.equal(rec.count,2);assert.deepEqual(rec.match.map(m=>m.name),['New']);
 assert.equal(X.plan(now,old,new Map([['old','new']]))[0].count,2);
 assert.throws(()=>X.plan(now,old,new Map([['old','lost']])),/choose/);
 assert.throws(()=>X.plan(now,old,new Map([['old','new']]),true),/readonly/);
});
test('keep ties and omit short or imprecise titles',()=>{
 const before=book(({s,mark,p})=>{mark('Prior','Table 1');s.put(' Load at first bend');p();mark('Short','表 1');});
 const now=book(({s,mark,field,p})=>{
   field('REF Prior');field('REF Short');
   for(const i of [3,4]){p();mark('Target'+i,'Table '+i);s.put(' Load at first bend');}
   p();mark('Small','表 2');
 });
 const links=X.proposal(now,before).links;
 assert.equal(links.get('prior').match.length,2);assert.equal(links.get('short').match.length,0);
});
test('reject bare English labels and repeated older passages even if only one survives',()=>{
 const before=book(({s,mark,p})=>{
   mark('JustLabel','Table 1');p();mark('A','Figure 3');s.put(' Water temperature');p();mark('B','Figure 7');s.put(' Water temperature');
 });
 const now=book(({s,field,mark,p})=>{
   field('REF JustLabel');field('REF A');p();mark('More','Table 2');p();mark('New','Figure 4');s.put(' Water temperature');
 });
 const links=X.proposal(now,before).links;
 assert.deepEqual(links.get('justlabel').match,[]);
 assert.equal(links.get('a').ambiguous,true);assert.deepEqual(links.get('a').match,[]);
});
test('two older names around exactly the same text are a single location',()=>{
 const before=book(({s,mark})=>{
   s.startMark({id:'19',name:'_Toc531'});mark('Older','Experimental setup');s.endMark({id:'19'});
 });
 const now=book(({mark,p,field})=>{field('REF Older');p();mark('Setup','Experimental setup');});
 const link=X.proposal(now,before).links.get('older');
 assert.equal(link.ambiguous,false);assert.equal(link.match[0].name,'Setup');
});
test('disallow recursive targets, hidden navigation, constrained ranges and mixed groups',()=>{
 const b=book(({s,field,mark,p})=>{
   mark('Recursive',()=>field('REF Old','old'));
   mark('WithSequence',()=>{s.put('Figure ');field('SEQ Figure','3');});
   mark('_Toc112','Section');mark('Cell','Row',{allowed:false});p();
   field('REF Old','1',{locked:true});field('NOTEREF Note','3');field('REF _TocOffline');
   field('REF _Ref1001');field('REF Capital');field('REF capital');
 });
 assert.deepEqual(X.eligible(b).map(m=>m.name),['WithSequence']);
 assert.deepEqual([...X.proposal(b).links].filter(([k,v])=>v.allowed).map(([k])=>k),['_ref1001']);
 assert.throws(()=>X.plan(b,null,new Map([['_ref1001','recursive']])),/choose/);
 assert.throws(()=>X.plan(b,null,new Map([['old','withsequence']])),/choose/);
 assert.equal(X.plan(b,null,new Map([['_ref1001','withsequence']]))[0].name,'_Ref1001');
});
test('lexical insertions preserve every existing byte even when aliases share a range',()=>{
 const xml='\ufeff<?xml version="1.0"?><w:p><!-- <w:bookmarkStart/> --><w:bookmarkStart w:name="t" note=">" w:id="7"/><w:t><![CDATA[<w:bookmarkEnd/>]]>A&amp;𝛼</w:t><w:bookmarkEnd w:id="7" /></w:p>';
 const target={start:{ix:0},stop:{ix:0}};
 const counts={open:1,close:1};
 const changed=A.patch(xml,[{name:'First',target},{name:'_Ref7590',target}],8,counts);
 assert.equal(A.strip(changed.xml,changed.records),xml);
 assert.match(changed.xml,/First"\/><w:bookmarkStart w:id="9"/);
 assert.match(changed.xml,/End w:id="9"\/><w:bookmarkEnd w:id="8"\/>/);
 assert.throws(()=>A.strip(changed.xml.replace('First','Wrong'),changed.records),/markup/);
 for(const bad of ['a"b','123name','_Toc111','Name with space','a'.repeat(41)])assert.throws(()=>A.patch(xml,[{name:bad,target}],8,counts),/markup/);
 for(const variant of [xml.replace('w:id="7"/>','w:id="7"></w:bookmarkStart>'),xml.replaceAll('w:','q:'),'<!DOCTYPE w:p>'+xml]){
   assert.throws(()=>A.patch(variant,[{name:'Good',target}],8,counts),/markup/);
 }
});
test('CSV quotes user text and prefixes spreadsheet formula markers',()=>{
 assert.equal(X.csv([['A"B','\t=1+2','＠x','two\nlines']]),'\ufeff"A""B","\' =1+2","\'＠x","two lines"\r\n');
});
