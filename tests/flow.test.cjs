'use strict';
const test=require('node:test'),a=require('node:assert/strict'),F=require('../docs/flow/engine');
const vp={w:600,h:800,mat:[1,0,0,-1,0,800]};
const part=(str,x,y,width=120,size=12,attrs={})=>({str,width,transform:[size,0,0,size,x,800-y],...attrs});
const page=items=>F.geometry(vp,{items});
const two=(n=12)=>[
 part('Name',20,20),part('Heading',20,56,450),
 ...Array.from({length:n},(_,i)=>[part('L'+i,32,100+23*i),part('R'+i,190,100+23*i,260)]).flat(),
 part('Footer',20,771,460)
];
const col={x:28,top:10,bottom:88,dual:true};
const texts=list=>list.map(l=>l.text);
test('File order, row order and two-column order are distinct permutations',()=>{
 const p=page(two()),d=F.suggest(p);
 a.ok(d.dual&&d.x>25&&d.x<32&&d.top>6&&d.bottom<96);
 const b=F.build(p,d);
 a.deepEqual(b.switches,{file:23,visual:23,column:1});
 a.deepEqual(texts(b.file).slice(0,6),['Name','Heading','L0','R0','L1','R1']);
 a.deepEqual(texts(b.column).slice(-3),['R10','R11','Footer']);
 a.deepEqual(texts(F.build(p,{...d,rightFirst:true}).column).slice(0,4),['Name','Heading','R0','R1']);
 const r=F.build(page(two().reverse()),d);
 a.equal(r.file[0].text,'Footer');a.equal(F.text(r.column),F.text(b.column));
});
test('Aligned titles over both columns restart the reading order, retaining every input item',()=>{
 const s=two(6);s.splice(8,0,part('New topic',20,159,420));
 const b=F.build(page(s),col);
 a.equal(b.warnings.length,1);
 a.deepEqual(texts(b.column),['Name','Heading','L0','L1','L2','R0','R1','R2','New topic','L3','L4','L5','R3','R4','R5','Footer']);
 a.equal(b.switches.column,2);
 a.equal(new Set(b.column.flatMap(x=>x.ids)).size,s.length);
});
test('A narrow right-aligned date field is not a column. A staggered body can start on the right.',()=>{
 const dates=page(Array.from({length:8},(_,i)=>[part('Role'+i,22,60+i*43,265),part('202'+i,510,60+i*43,40)]).flat());
 const d=F.suggest(dates);a.equal(d.dual,false);
 a.equal(F.build(dates,d).column[0].text,'Role0 2020');
 const p=page(Array.from({length:12},(_,i)=>[part('R'+i,240,80+i*30,340),part('L'+i,38,86+i*30,154)]).flat());
 const order=F.build(p,F.suggest(p));
 a.equal(order.column[0].text,'L0');a.equal(order.column.at(-1).text,'R11');
});
test('Whitespace-only tokens, reversals, overlapping runs and symbols stay inspectable',()=>{
 const p=page([part('first',20,55,34),part(' ',54,55,4),part('word',58,55,30),part('!',88,55,4),
  part('after',190,80,48),part('before',30,80,60),part('\uf272',20,109),part('\ufffd',20,129)]);
 const b=F.build(p,{...col,dual:false});
 a.equal(b.file[0].text,'first word!');a.equal(b.column[1].text,'before after');
 a.equal(b.file[1].text,'after before');a.equal(p.marks,2);
});
test('Viewport coordinates handle rotated pages and flag unsupported text',()=>{
 const p=F.geometry({w:600,h:800,mat:[0,2,2,0,-20,-40]},{items:[
   {str:'Visible',width:80,transform:[0,12,-12,0,90,60]},
   {str:'Side note',width:7,transform:[12,0,0,12,70,40]},
   {str:'Out',width:8,transform:[0,12,-12,0,990,60]}
 ]});
 a.equal(p.sideways,1);a.equal(p.skipped,1);a.equal(p.words.length,1);
 a.equal(p.words[0].x,100);a.equal(p.words[0].y,140);a.equal(p.words[0].r,260);
 a.equal(F.build(p,F.suggest(p)).column[0].text,'Visible');
});
test('Only unique non-overlapping whole lines determine backward jumps in pasted text',()=>{
 const wanted=['Name','Project','C++','Tail','Absent','Data','Data science','2024'].map(text=>({text}));
 const r=F.inspect(wanted,' Project \nNAME\nC++ Tail DATA SCIENCE 2024 / 2024');
 a.deepEqual([r.unique,r.missing,r.ambiguous,r.jumps],[4,1,3,1]);
 a.deepEqual(r.offsets.map(o=>o.kind),['ok','ok','ok','ok','miss','overlap','overlap','repeat']);
 a.equal(r.offsets[1].jump,true);
 const second=F.inspect([{text:'Ｏﬃce \nworks'},{text:'AB'}],'office works\nA\u00adB');
 a.equal(second.unique,2);
 const phrase=[{text:'课程'},{text:'课程项目齐全'}];
 a.equal(F.inspect(phrase,'课程\n课程项目齐全').unique,2);
 a.equal(F.inspect(phrase,'课程\n课程\n课程项目齐全').ambiguous,1);
 a.throws(()=>F.inspect([], 'a'.repeat(125001)));
});
test('Reordering does not modify the source or accept missing, stale or duplicated indices',()=>{
 const list=['first','second','third'];
 const first=F.move(3,null,1,0);
 a.deepEqual(F.manual(list,first),['second','first','third']);
 const next=F.move(3,first,0,2);
 a.deepEqual(F.manual(list,next),['first','third','second']);
 a.deepEqual(first,[1,0,2]);
 for(const invalid of [[0,0,1],[1,2],[1,2,3]])a.throws(()=>F.manual(list,invalid));
 a.throws(()=>F.move(3,null,2,-1));
});
test('Empty pages and hard limits do not invent content',()=>{
 const empty=page([]);a.equal(F.suggest(empty).dual,false);
 a.equal(F.text(F.build(empty,col).file),'');
 a.throws(()=>F.build(empty,{...col,x:NaN}));
 a.throws(()=>F.build(empty,{...col,top:98,bottom:5}));
 a.throws(()=>F.geometry({...vp,h:0},{items:[]}));
 a.throws(()=>page([part('k'.repeat(100001),0,15)]));
 a.throws(()=>page(Array(6501).fill(part('x',0,15))));
});
test('Randomized item permutations preserve the visual order on a fixed layout',()=>{
 let seed=63304;
 const next=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
 const list=two(16);
 const expected=F.text(F.build(page(list),col).column);
 for(let n=0;n<250;n++){
   const shuffled=list.slice();
   for(let i=shuffled.length-1;i>0;i--){
     const k=Math.floor(next()*(i+1));
     [shuffled[i],shuffled[k]]=[shuffled[k],shuffled[i]];
   }
   const result=F.build(page(shuffled),col);
   a.equal(F.text(result.column),expected);
   a.deepEqual(texts(result.file),shuffled.map(x=>x.str));
 }
});
