'use strict';
const {test}=require('node:test'),a=require('node:assert/strict');
const M=require('../docs/notes/pair.js'),S=require('../docs/notes/sheet.js'),W=require('../docs/notes/word.js');
const Z=require('../docs/deck/package.js'),Zip=require('../docs/collect/zip.js');
const E=require('../docs/notes/example.js');
const measure=s=>[...s].reduce((n,c)=>n+(/[a-z]/i.test(c)?6:12),0);
const demo=()=>E.build(false),make=(src,s)=>S.build(src.slides,s,new Map(),false,measure);
const slides=['Confidential first slide','Student orientation on Tuesday','Workshop number 3','Workshop number 3','','The deadline for lab reports'];
const input=slides.map((text,i)=>({text,hidden:i===0}));
test('Order completion respects hidden conventions, manual text and conflicting matches',()=>{
 const same=M.measure(input,input),all=M.mapping(same);
 const full=M.ordered(input,same,all);
 a.ok(full.full);a.deepEqual(full.map.map(x=>x.j),[0,1,2,3,4,5]);a.ok(!all[4].manual);
 const visible=M.measure(input,input.slice(1)),map=M.mapping(visible);
 const plan=M.ordered(input,visible,M.change(map,3,-1,visible.m));
 a.ok(!plan.full);a.deepEqual(plan.map.map(x=>x.j),[-1,0,1,-1,3,4]);
 a.equal(M.ordered(input,visible,M.change(map,3,3,visible.m)),null);
 const short=M.measure(input,input.slice(2));
 a.equal(M.ordered(input,short,M.mapping(short)),null);
});
test('One-to-one slide mapping tolerates reordering, hidden slides and deleted or extra pages',()=>{
 const pages=[5,2,1,3,4].map(i=>input[i]);
 const m=M.measure(input,pages),map=M.mapping(m);
 a.equal(m.rows[1].j,2);a.equal(m.rows[5].j,0);
 a.equal(m.rows[1].reason,'');a.equal(m.rows[5].reason,'');
 for(const i of [0,2,3,4])a.ok(M.reason(m,map,i));
 a.equal(M.use(m,map,2),-1);
 const remap=M.change(map,2,2,pages.length);
 a.equal(M.use(m,remap,2),2);a.equal(M.reason(m,remap,1),'missing');
 a.equal(M.use(m,remap,1),-1);
 const text=M.change(remap,1,-1,pages.length);
 a.equal(M.reason(m,text,1),'');a.equal(M.use(m,text,1),-1);
 a.throws(()=>M.change(map,1,5,pages.length));
 a.throws(()=>M.checkMap([{j:0,manual:true},{j:0,manual:false}],2,2));
 a.throws(()=>M.measure(input,[]));
});
test('A shared course cover does not authorize an unrelated deck',()=>{
 const items=Array.from({length:10},(_,i)=>({text:'lecture '+i+' '+('XYZ'+i).repeat(7)}));
 const other=items.map((_,i)=>({text:'followup '+('abc'+i).repeat(6)}));
 other[1]=items[0];
 const m=M.measure(items,other),map=M.mapping(m);
 a.equal(m.anchors,1);a.ok(m.sparse);a.equal(m.rows[0].reason,'deck');
 a.equal(M.use(m,map,0),-1);a.equal(M.ordered(items,m,map),null);
 a.equal(M.use(m,M.change(map,0,1,m.m),0),1);
 other[0]=items[1];a.ok(M.measure(items,other).sparse);
 other[2]=items[2];a.ok(!M.measure(items,other).sparse);
 a.ok(!M.measure([items[0]],[items[0]]).sparse);
});
test('Blank or nearly empty pages never get automatic approval, even with equal counts',()=>{
 const pages=[{text:''},{text:'Lab'},{text:'微积分'},{text:'第二次课程设计作业提交日期与说明'},{text:'Sample long words at the end'}];
 const m=M.measure(pages,pages),map=M.mapping(m);
 for(let i=0;i<3;i++)a.equal(M.use(m,map,i),-1);
 a.equal(m.rows[0].reason,'position');
 a.equal(M.use(m,map,3),3);
 const src=Array.from({length:90},(_,i)=>({text:'Page '+i+' '+'abcdef'+(i*57347).toString(36).repeat(6)}));
 const shuffled=src.map((_,i)=>src[(i*7)%90]);
 const result=M.measure(src,shuffled);
 a.equal(result.rows.filter(r=>!r.reason).length,90);
 for(const [i,r] of result.rows.entries())a.equal(shuffled[r.j],src[i]);
});
test('A draft requires the same file identifier and does not restore hidden selections',()=>{
 const src=demo(),s=S.initial(src.slides,'image');s.items[2].include=true;
 s.items[0].memo='personal';s.items[3].note='changed';s.items[5].star=true;
 const text=S.serialize(src,s,[],3);
 a.ok(!text.includes(src.slides[0].note));a.ok(text.includes('changed'));
 const r=S.restore(text,src,M);
 a.equal(r.state.items[0].memo,'personal');a.equal(r.state.items[5].star,true);
 a.equal(r.state.items[2].include,false);a.equal(r.focus,3);
 a.throws(()=>S.restore(text,E.build(true),M),/fingerprint/);
 for(const mutate of [
   x=>x.edits.pop(),x=>x.edits[0].include='yes',x=>x.edits[1].memo=null,x=>x.edits[1].note='x'.repeat(64001),
   x=>x.settings.per=8,x=>x.settings.paper='unknown',x=>x.settings.mode='broken',x=>x.map=[{}],x=>x.focus=-1
 ]){
   const v=JSON.parse(text);mutate(v);a.throws(()=>S.restore(JSON.stringify(v),src,M));
 }
 src.info=M.measure(src.slides,src.slides);
 const map=M.mapping(src.info);
 [map[0],map[1]]=[map[1],map[0]];
 a.throws(()=>S.restore(S.serialize(src,s,map,0),src,M));
});
test('Notes, personal writing and body text survive chunking without broken emoji or dropped words',()=>{
 const src=demo(),s=S.initial(src.slides);s.items.forEach((x,i)=>x.include=!i);
 const phrase='中文  ✍️  word boundaries and spaces    👨‍👧\n\n'+('x'.repeat(319))+'？\n';
 s.items[0].note=phrase.repeat(12);s.items[0].memo='Y'.repeat(350)+' 最后';
 src.slides[0].text=phrase.repeat(6);
 for(const per of [2,3])for(const paper of ['A4','Letter']){
   s.per=per;s.paper=paper;
   const plan=make(src,s),parts=plan.sheets.flat();
   a.ok(plan.sheets.every(rows=>rows.length<=per));a.ok(parts.length>1);
   a.equal(parts.map(g=>g.text).join(''),src.slides[0].text);
   for(const key of ['note','memo']){
     const chunks=parts.flatMap(g=>g.entries.filter(x=>x.role===key));
     a.equal(chunks.map(v=>v.text).join(''),s.items[0][key]);
     for(const c of chunks)a.ok(c.text.isWellFormed());
   }
   a.equal(parts.at(-1).part,parts.length-1);
 }
 const sizes=S.dimensions(s,measure);s.title='题'.repeat(90);
 a.ok(S.dimensions(s,measure).slot<sizes.slot);
 a.deepEqual(S.wrap('a👨‍👧b',7,measure),['a','👨‍👧','b']);
});
test('The Word package has native tables and paragraphs, a closed set of parts and no hidden notes',async()=>{
 const src=demo(),s=S.initial(src.slides);
 s.items[0].memo='Quoted <x> & "words"';s.title='Handout & class';
 s.items[1].note='SecretExample';s.content='memo';
 const out=await W.create(make(src,s));
 const zip=await Z.open(out);
 a.deepEqual([...zip.entries.keys()].sort(),['[Content_Types].xml','_rels/.rels','word/_rels/document.xml.rels','word/document.xml','word/styles.xml']);
 const xml=await zip.text('word/document.xml');
 a.equal(xml.match(/<w:tbl>/g).length,2);a.equal(xml.match(/<w:tr>/g).length,8);
 a.match(xml,/Quoted &lt;x&gt; &amp; &quot;words&quot;/);
 a.ok(!xml.includes('SecretExample')&&!xml.includes(src.slides[2].title));
 a.ok(!xml.includes('w:fld')&&!xml.includes('w:hyperlink'));
 a.match(await zip.text('_rels/.rels'),/Target="word\/document.xml"/);
 s.content='note';
 const md=S.markdown(src.slides,s,false);a.match(md,/SecretExample/);a.ok(!md.includes('Quoted'));
 s.content='blank';const blank=make(src,s);a.ok(blank.sheets.flat().every(r=>!r.entries.length&&r.space>0));
 s.items.forEach(it=>it.include=false);a.throws(()=>make(src,s),/none/);
});
test('Only an Office package can write the exact _rels/.rels reserved part',async()=>{
 const part=name=>[{name,file:new Blob(['one'])}];
 await a.rejects(Zip.archive(part('_rels/.rels')));await a.rejects(Zip.tree(part('_rels/.rels')));
 for(const key of ['_rels/.other','../x','_rels/./file','word/.rels','_rels/.rels/hidden'])await a.rejects(Zip.office(part(key)));
 const zip=await Z.open(await Zip.office(part('_rels/.rels')));
 a.equal(await zip.text('_rels/.rels'),'one');
});
