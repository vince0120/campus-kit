'use strict';
const {test}=require('node:test'),a=require('node:assert/strict');
const P=require('../docs/duo/parallel.js'),T=require('../docs/sync/timing.js');
const D=require('../docs/duo/practice.js'),S=require('../docs/stack/table.js');
const doc=arr=>P.parse(arr.map(([s,e,v],i)=>[i+1,T.clock(s)+' --> '+T.clock(e),v].join('\n')).join('\n\n'));
const fixture=()=>[doc([[100,800,'A long'],[820,1800,'day.'],[2300,3200,'[Notes]'],[3800,5400,'Next line.']]),
 doc([[110,1710,'漫长的一天。'],[3800,4500,'下'],[4600,5400,'一句。']])];
const report=(docs,s=P.initialize(docs))=>P.compute(docs,s).analysis;
const probe=(fn,code)=>a.throws(fn,err=>err.message===code);

test('Many to one, a missing caption, and one to many are separate groups',()=>{
 const docs=fixture(),r=report(docs);
 a.deepEqual(r.rows.map(q=>P.key(q.u)),['0:2:0:1','2:3:1:1','3:4:1:3']);
 a.equal(r.multi,2);a.equal(r.unpaired,1);a.equal(r.review,1);
 a.deepEqual(r.rows.map(q=>q.A.text),['A long day.','[Notes]','Next line.']);
 a.equal(r.rows[2].B.text,'下一句。');
 a.equal(report(docs.slice().reverse()).rows[1].A,null);
 const file='WEBVTT\n \n \t\nNOTE class\n\nc1\n00:01.000 --> 00:02.500 line:2\n<i>one</i> <00:01.500> &amp;\ntwo';
 a.equal(P.parse(file).cues[0].text,'one & two');
 probe(()=>P.parse('1\n00:01 --> 00:02\nHi\n00:02 --> 00:03\nBye'),'separator');
 probe(()=>P.parse('WEBVTT\nX-TIMESTAMP-MAP=LOCAL:00:00:00.000,MPEGTS:0\n\n00:00 --> 00:02\nHi'),'stream');
 probe(()=>doc([[1300,2000,'Hi'],[1200,2000,'No']]),'order');
 probe(()=>doc([[10,200,'a'.repeat(4001)]]),'text');
});
test('Recovery never loses a blank cue and never silently publishes a guessed time',()=>{
 const d=doc([[1100,900,'X'],[1500,1700,''],[2300,2800,'Z']]),docs=[d,d];
 a.deepEqual(d.fixes,[{i:0,a:1100,b:900,end:1500}]);a.equal(d.cues[1].text,'');
 const s=P.initialize(docs),r=report(docs,s);
 a.ok(r.blocked>0);a.ok(r.rows.some(q=>q.flags.includes('blank')));
 for(const fn of [P.markdown,P.flashcards,rows=>P.subtitle(rows,'srt')])probe(()=>fn(r.rows),'review');
 s.units.forEach(u=>u.checked=true);
 a.ok(report(docs,s).blocked);
 s.edits.forEach(e=>{e.texts[1]='Y';e.ends[0]=1480;});
 const good=report(docs,s);
 a.equal(good.blocked,0);a.match(P.markdown(good.rows),/Y/);
 a.match(P.project(docs,s,0),/00:00.900/);
 probe(()=>P.corrected(d,{0:1100}),'time');probe(()=>P.corrected(d,{}, {1:' '}),'text');
});
test('Two anchors preserve local drift and use a constant shift beyond them',()=>{
 const A=doc([[0,12,'a'],[800,1100,'b'],[3200,3900,'c'],[4900,5500,'d']]).cues;
 const B=doc([[400,600,'a'],[1000,1500,'b'],[3000,3800,'c'],[4400,4600,'d']]).cues;
 const pins=[[2,2],[1,1]];
 a.deepEqual(P.clockMap(A,B,{pins,shift:10}).map(c=>[c.a,c.b]),[[210,410],[810,1410],[3210,4010],[4610,4810]]);
 a.deepEqual(P.clockMap(A,B,{pins:[[1,1]]}).map(c=>c.a),[200,800,2800,4200]);
 probe(()=>P.clockMap(A,B,{pins:[[1,2],[2,1]]}),'sequence');
 probe(()=>P.clockMap(A,B,{pins:[[0,0],[1,0]]}),'sequence');
 probe(()=>P.clockMap(A,B,{shift:-401}),'range');
 probe(()=>P.clockMap(A,B,{pins:[[1.5,0]]}),'points');
 const A2=Array.from({length:20},(_,i)=>({a:i*i*600+2300,b:i*i*600+3700,text:'Sentence.'}));
 const B2=A2.map(c=>({...c,a:c.a+4321,b:c.b+4321}));
 a.deepEqual(P.estimate(A2,B2),{ms:-4321,clear:true,usable:true});
 a.equal(P.estimate(A2.slice(0,1),B2.slice(-1)),null);
});
test('Length pairing can ignore drift, but needs punctuation for automatic choice',()=>{
 const d=Array.from({length:24},(_,i)=>[i*4000,i*4000+3000,'Chapter '+(10+i)+'.']);
 const A=doc(d),B=doc(d.map(([a,b,s])=>[a*1.5,b*1.5,s]));
 const c=P.initialize([A,B]);
 a.equal(c.mode,'length');a.ok(c.units.every((u,i)=>u.i===i&&u.k===i&&u.j===u.l));
 a.equal(P.shape(A.cues,B.cues.map(c=>({...c,text:'no stop'}))).recommend,'time');
 const r=report([A,B],c);a.ok(r.review>18);
 c.units[5].star=c.units[5].checked=true;
 const next=P.regroup([A,B],c,{pins:[[0,0],[23,23]],shift:0},'auto');
 a.equal(next.mode,'time');a.equal(next.units[5].star,true);a.ok(!next.units[5].checked);
 a.equal(report([A,B],next).paired,24);
});
test('Manual edits are lossless, and a restored project rejects overlapping or missing groups',()=>{
 const docs=fixture(),s=P.initialize(docs);
 s.units[0].star=true;s.units[0].checked=true;s.edits[1].texts[0]='漫长的一天！';
 const p=P.project(docs,s,1),d=P.restore(p);
 a.deepEqual(report(docs,s).rows.map(r=>r.B?.text),report(d.docs,d.state).rows.map(r=>r.B?.text));
 a.equal(d.focus,1);
 const cut=P.split(s.units,0,1,0);a.equal(cut[1].star,true);a.ok(!cut[0].checked);
 const full=P.merge(cut,0);a.deepEqual(full.map(P.key),s.units.map(P.key));
 a.ok(!full[0].checked);a.equal(full[0].star,true);
 probe(()=>P.split(s.units,0,0,0),'split');probe(()=>P.split(s.units,0,2,1),'split');
 for(const mutate of [
   d=>d.state.units.pop(),d=>d.state.units[0].star='false',d=>d.state.units[1].i--,
   d=>d.state.clock.pins=[[1,77]],d=>d.state.edits[0].texts={'-1':'Bad'},
   d=>d.state.edits[0].ends={'01':888},d=>d.focus=999,d=>d.version=0
 ]){
   const obj=JSON.parse(p);mutate(obj);a.throws(()=>P.restore(JSON.stringify(obj)));
 }
});
test('Notes, SRT, WebVTT and Flashcard Pack preserve special characters and cue numbers',()=>{
 const docs=fixture(),s=P.initialize(docs);s.edits[0].texts[0]='=A "quote" <img> &';
 const {rows}=report(docs,s);
 for(const fmt of ['srt','vtt']){
   const text=P.subtitle(rows,fmt,true),parsed=T.parse(text);
   a.equal(parsed.fmt,fmt);a.equal(parsed.cues.length,3);
   a.equal(parsed.cues[0].title,'漫长的一天。\n=A "quote" <img> & day.');
   a.equal(parsed.cues[1].title,'[Notes]');a.ok(!text.includes('<img>'));
 }
 const md=P.markdown(rows);a.match(md,/A 1–2/);a.ok(!md.includes('<img>'));
 const t=S.visible(S.parse(P.flashcards(rows,true))),map=S.suggest(t,S.detect(t));
 const cards=S.build(t,0,map).rows;
 a.equal(cards.length,2);a.equal(cards[1].front,'下一句。');a.equal(cards[1].source,'00:00:03.800');
 a.equal(cards[0].back,"'=A \"quote\" <img> & day.");a.equal(cards[0].id,'A1-2-BA');
 probe(()=>P.flashcards(rows.slice(1,2)),'both');
});
test('Review indicators include both sides of an overlap and differing numbers',()=>{
 const docs=[doc([[0,3100,'2 cycles.'],[2500,2900,'Now.']]),doc([[0,3100,'３ 次。'],[2500,2900,'现在。']])];
 const s=P.initialize(docs);s.units=[{i:0,j:1,k:0,l:1},{i:1,j:2,k:1,l:2}];
 const r=report(docs,s);a.ok(r.rows.every(r=>r.flags.includes('overlap')));
 a.ok(r.rows[0].flags.includes('number'));a.equal(r.review,2);
});
test('Dictation handles case, mixed scripts, added or missing words and bounded work',()=>{
 a.deepEqual(D.tokenize('value为３米，x。'),['value','为','3','米','x']);
 const score=D.compare('One Long night!','one long day.');
 a.equal(score.match,2);a.deepEqual(score.steps.slice(-2),[['remove','night'],['add','day']]);
 a.equal(D.compare('树高五米','树高，五米。').match,4);
 a.equal(D.compare('a'.repeat(99),'!'),null);a.equal(D.compare('树'.repeat(700),'树'.repeat(500)),null);
});
// Independent dense search for tiny fully punctuated cues. The production
// chain uses neither this 2-D table nor this direct enumeration of endings.
function dense(A,B){
 const n=A.length,m=B.length;
 function value(i,j,k,l){
   const a=A.slice(i,j),b=B.slice(k,l);
   if(!a.length||!b.length)return 0;
   const start=Math.max(a[0].a,b[0].a),end=Math.min(a.at(-1).b,b.at(-1).b);
   const span=Math.max(a.at(-1).b,b.at(-1).b)-Math.min(a[0].a,b[0].a);
   const ds=Math.abs(a[0].a-b[0].a),de=Math.abs(a.at(-1).b-b.at(-1).b);
   if(end-start<.2*span||ds>2700||de>2700)return -Infinity;
   if([a,b].some(v=>v[0].b+140<start||v.at(-1).a-140>end))return -Infinity;
   // Gaps in this fixture are <= 350 ms, each cue ends a sentence.
   return 1.4+.00038*(end-start)-.00066*(ds+de)-1.8*(1-(end-start)/span)-1.025*(j-i+l-k-2);
 }
 const grid=Array.from({length:n+1},()=>new Float64Array(m+1));
 for(let j=1;j<=n;j++)for(let l=1;l<=m;l++){
   grid[j][l]=Math.max(grid[j-1][l],grid[j][l-1]);
   for(let i=0;i<j;i++)for(let k=0;k<l;k++)grid[j][l]=Math.max(grid[j][l],value(i,j,k,l)+grid[i][k]);
 }
 const chain=P.align(A,B);
 const actual=chain.reduce((sum,{i,j,k,l})=>sum+value(i,j,k,l),0);
 a.ok(Math.abs(actual-grid[n][m])<1e-9);
}
test('Sparse alignment matches exhaustive interval DP on 240 deterministic short timelines',()=>{
 let seed=12345;
 function rand(max){seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed%max;}
 function track(){
   let end=rand(2300);
   return Array.from({length:1+rand(7)},(_,i)=>{
     const a=end+rand(351),b=end=a+180+rand(2600);
     return {i,a,b,text:'Done.'};
   });
 }
 for(let i=0;i<240;i++)dense(track(),track());
});
test('A long lecture and excessive density stay bounded',()=>{
 const cues=Array.from({length:6000},(_,i)=>({a:i*2000,b:i*2000+1900,text:'Cue.',i}));
 a.equal(P.align(cues,cues).length,6000);
 const dense=Array(700).fill(cues[0]);
 probe(()=>P.align(dense,dense),'dense');
});
