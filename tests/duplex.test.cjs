'use strict';
const test=require('node:test'),a=require('node:assert/strict');
const P=require('../docs/duplex/pair');
const {solve,analyze,start,change,manifest,anchors,span}=P;
const pile=(s,n)=>span(n).map(i=>s+i);
const sample=()=>start(pile('A',4),pile('B',3).reverse());
const code=(fn,key)=>a.throws(fn,e=>e.reason===key);
test('Four sheets and three backs leave four candidate locations until a gap is resolved',()=>{
 const b=sample(),s=analyze(b);
 a.equal(s.ways,4n);a.equal(s.ready,false);a.equal(s.gaps,1);
 a.deepEqual(s.sides[1].page,{B3:[1,2],B2:[2,3],B1:[3,4]});
 a.deepEqual(s.sides[1].slots.map(x=>x.ids),[['B3'],['B3','B2'],['B2','B1'],['B1']]);
 code(()=>manifest(b),'incomplete');
 const c=change(b,{key:'mark',side:1,sheet:2,value:'blank'});
 const r=analyze(c);a.equal(r.ways,1n);a.equal(r.ready,true);
 a.deepEqual(r.files.map(p=>p.code),['A1','B3','A2',null,'A3','B2','A4','B1']);
 a.match(manifest(c),/2,back,4,,0,insert_blank,4/);a.deepEqual(b,sample());
});
test('A unique alignment can still contain unaccounted pages. A gap must be handled explicitly',()=>{
 let b=change(sample(),{key:'pinList',side:1,entries:[1,3,null]});
 const s=analyze(b);a.equal(s.ways,1n);a.equal(s.gaps,1);a.ok(!s.ready);
 a.equal(s.sides[1].slots[1].kind,'gap');a.equal(s.emitted,0);
 b=change(b,{key:'mark',side:1,sheet:2,value:'skip'});
 a.equal(analyze(b).emitted,7);
 a.match(manifest(b),/2,back,4,,0,omit,,,\r\n3,front,5,A3,0,keep,4/);
 b=change(b,{key:'mark',side:1,sheet:2,value:'R1'});
 b=change(b,{key:'rotate',code:'R1',value:270});
 a.match(manifest(b),/2,back,4,R1,270,rescan,4/);
 b=change(b,{key:'mark',side:1,sheet:2,value:null});
 a.ok(!Object.hasOwn(b.turn,'R1'));a.ok(!analyze(b).ready);
});
test('Anchors constrain independent spans. Both sides can have missing pages',()=>{
 const a1=solve(10,pile('A',6),{A3:4,A5:7},{8:'blank'});
 a.equal(a1.ways,12n);a.deepEqual(a1.page.A4,[5,6]);a.deepEqual(a1.page.A6,[9,10]);
 const s=analyze(start(pile('A',4),pile('B',3),6));
 a.equal(s.ways,300n);a.equal(s.gaps,5);
 a.equal(P.choose(120,60),96614908840363322603893139521372656n);
 a.equal(P.choose(0,0),1n);
});
test('Pin collisions, bad positions and crossings cannot silently shift sheets',()=>{
 const b=sample();
 code(()=>change(b,{key:'pin',side:1,code:'B3',sheet:3}),'cross');
 code(()=>change(b,{key:'pinList',side:1,entries:[1,1,3]}),'cross');
 code(()=>change(b,{key:'pinList',side:1,entries:[2,1,3]}),'cross');
 code(()=>change(b,{key:'count',value:3}),'tooMany');
 const c=change(b,{key:'pin',side:1,code:'B1',sheet:4});
 code(()=>change(c,{key:'mark',side:1,sheet:4,value:'skip'}),'collision');
 code(()=>change(c,{key:'mark',side:0,sheet:1,value:'skip'}),'tooMany');
 code(()=>change(c,{key:'mark',side:1,sheet:1,value:'B1'}),'slot');
 a.equal(P.attempt(c,{key:'count',value:121}),null);
});
test('Setting aside a duplicated scan changes placement. Omitting a known face never changes its pair',()=>{
 let b=start(pile('A',3),pile('B',3));
 b=change(b,{key:'omit',code:'B2'});a.equal(analyze(b).gaps,0);
 a.deepEqual(analyze(b).files.map(r=>r.code),['A1','B1','A2','A3','B3']);
 b=change(b,{key:'park',side:1,code:'B2'});
 a.equal(analyze(b).gaps,1);a.deepEqual(b.omit,[]);
 const filled=change(b,{key:'mark',side:1,sheet:1,value:'R1'});
 a.match(manifest(filled),/B2,0,set_aside/);
 code(()=>change(filled,{key:'restore',side:1,code:'B2'}),'tooMany');
 const back=change(b,{key:'restore',side:1,code:'B2'});
 a.deepEqual(back,start(pile('A',3),pile('B',3)));
});
test('Reversing is independent from rotation, and a manual shift keeps source identity',()=>{
 let b=change(sample(),{key:'pin',side:1,code:'B3',sheet:1});
 b=change(b,{key:'reverse',side:1});
 a.deepEqual(b.sides[1].pins,{});
 b=change(b,{key:'rotatePile',side:1,value:180});
 b=change(b,{key:'rotate',code:'B1',value:-90});
 b=change(b,{key:'shift',side:1,code:'B3',index:0});
 a.deepEqual(b.sides[1].order,['B3','B1','B2']);a.equal(b.turn.B1,90);
 a.equal(b.turn.B3,180);a.deepEqual(b.sides[0].order,pile('A',4));
 code(()=>change(b,{key:'rotate',code:'R3',value:45}),'angle');
});
test('Face labels and sheet anchors reject parity mistakes and out-of-range values',()=>{
 a.deepEqual(anchors('２, ?, ８',1,4,'face'),[1,null,4]);
 a.deepEqual(anchors('1  3 5 7',0,4,'face'),[1,2,3,4]);
 a.deepEqual(anchors('- 3 4',0,4),[null,3,4]);
 code(()=>anchors('1,3,8',0,4,'face'),'parity');code(()=>anchors('2 0 6',1,4,'face'),'parity');
 code(()=>anchors('1.0, 2',0,4),'numbers');
 code(()=>anchors('1, 5',1,4),'slot');
 code(()=>change(sample(),{key:'pinList',side:1,entries:[2,3]}),'entries');
});
test('No empty document. Source identifiers cannot collide or include arbitrary CSV fields',()=>{
 const b=start(['A1'],[]);
 const marked=change(b,{key:'mark',side:1,sheet:1,value:'blank'});
 const empty=change(marked,{key:'omit',code:'A1'});a.equal(analyze(empty).ready,false);
 code(()=>start(['A1'],['A1']),'source');
 code(()=>start(['=quote'],[]),'state');code(()=>start([],[]),'count');
 code(()=>start(['A1'],[],.5),'count');code(()=>start(['A1'],[],121),'count');
});

const S=require('../docs/duplex/scan');
const Press=require('../docs/duplex/press');
const {PDFDocument,PDFName}=require('../docs/handout/vendor/pdf-lib.js');
test('Only one unambiguous, isolated page label is accepted from either margin',()=>{
 const t=(text,x=.4,y=.95)=>({text,x,y});
 for(const val of ['第 ２ 页 （共 8 页）','Page 2 of 8','-2-','—2—','P. 2','2 / 8','第2页'])a.equal(S.label(val),2);
 for(const val of ['','-2.5','0','9/5','3 of 0','2026','Chapter 2','2 / 3 = ?','Page 1 of many'])a.equal(S.label(val),null);
 a.equal(S.footer([t('of 8',.6,.95),t('2'),t('Page',.1),t('3',.4,.15)]),2);
 a.equal(S.footer([t('2'),t('3',.6,.1)]),null);
 a.equal(S.footer([t('2'),t('Question',.1),t('5',-1,.01)]),null);
 a.equal(S.footer([t('2'),t('2',.4,.05)]),2);
 a.equal(S.footer([t('2',.4,.5)]),null);
});
test('Page numbers must agree with parity and have a strictly monotone known subsequence',()=>{
 const proposal=(...ns)=>S.proposal(ns.map(number=>({number})),1,4);
 a.deepEqual(proposal(8,6,null,2),{reverse:true,entries:[1,null,3,4],known:3});
 a.deepEqual(proposal(2,6,8),{reverse:false,entries:[1,3,4],known:3});
 for(const values of [[2,null],[2,3],[2,2],[2,8,6],[2,10],[null,null]])a.equal(proposal(...values),null);
});
const raster=(x=0,w=96,h=120)=>{
 const data=new Uint8ClampedArray(w*h*4).fill(255);
 if(x)for(let j=17;j<63;j++)for(let i=x;i<x+12;i++)data.fill(0,(j*w+i)*4,(j*w+i)*4+3);
 return {width:w,height:h,data};
};
test('Ink flags avoid blank matches, distinguish moved marks and never delete scans',()=>{
 const images=[raster(),raster(),raster(6),raster(60),raster(6)];
 const docs=images.map((r,i)=>({id:'B'+(i+1),ink:S.describe(r)}));
 const res=S.similar(docs);
 a.deepEqual(res.results,[{a:'B3',b:'B5',delta:0}]);
 a.equal(res.near.get('B5'),'B3');a.equal(res.near.get('B3'),'B5');
 a.ok(!docs[3].ink.sparse);a.ok(docs[0].ink.sparse);
 a.equal(S.distance(docs[2].ink,S.describe(raster(6,112))),1);
 a.equal(S.difference(images[2],images[4]),0);
 a.equal(S.difference(raster(),raster(0,90)),Infinity);
 a.ok(S.difference(images[2],images[3])>.055);
 a.equal(docs.length,5);
});
test('Manifest uses separate original page and file ordinals and keeps omitted and parked scans auditable',()=>{
 let s=start(['A1','A2'],['B1','B2']);
 s=change(s,{key:'omit',code:'A2'});
 s=change(s,{key:'park',side:1,code:'B2'});
 s=change(s,{key:'mark',sheet:1,side:1,value:'R1'});
 const pages=new Map(['A1','A2','B1','B2','R1'].map((c,i)=>[c,{kind:'pdf',part:i+1,at:6-i,file:{name:'student@example.org'},number:44}]));
 const csv=manifest(s,pages);
 a.doesNotMatch(csv,/student|44/);
 a.match(csv,/1,back,2,R1,0,rescan,2,5,2/);
 a.match(csv,/2,front,3,A2,0,omit,,2,5/);
 a.match(csv,/2,back,4,B1,0,keep,3,3,4/);
 a.match(csv,/,,,B2,0,set_aside,,4,3/);
});
test('Blank output uses the turned dimensions of its physical mate and otherwise the first scan',()=>{
 let s=start(['A1'],[],2);
 s=change(s,{key:'rotate',code:'A1',value:90});
 for(const [side,sheet] of [[1,1],[0,2],[1,2]])s=change(s,{key:'mark',side,sheet,value:'blank'});
 const plan=analyze(s),pages=new Map([['A1',{w:400,h:600}]]);
 for(const row of plan.files)a.deepEqual(Press.dimensions(plan,row,pages),[600,400]);
 code(()=>Press.sizeOf({w:1,h:600}),'size');
 code(()=>Press.check({aborted:true}),'cancel');
});
test('Forms, signatures, optional layers and per-page markup fail closed. Plain links are removed',async()=>{
 const key=PDFName.of;
 for(const [field,reason] of [['Perms','signed'],['OCProperties','layers'],['form','markup'],['Sig','signed']]){
   const d=await PDFDocument.create(),p=d.addPage();
   if(field==='form')d.getForm().createTextField('answer').addToPage(p);
   else if(field==='Sig')d.context.register(d.context.obj({Type:'Sig'}));
   else d.catalog.set(key(field),d.context.obj({}));
   await a.rejects(Press.load(await d.save()),e=>e.reason===reason);
 }
 const d=await PDFDocument.create(),p=d.addPage();
 p.node.set(key('Annots'),d.context.obj([{Type:'Annot',Subtype:'Ink'}]));
 code(()=>Press.prepare(p),'markup');
 p.node.set(key('Annots'),d.context.obj([{Type:'Annot',Subtype:'Link'}]));
 p.node.set(key('AA'),d.context.obj({}));Press.prepare(p);
 a.equal(p.node.Annots(),undefined);a.equal(p.node.has(key('AA')),false);
});
test('Small feed shifts are comparable. The overlay is edge-aligned and never changes either scan',()=>{
 const a0=raster(7),b=raster(9);
 a.ok(S.distance(S.describe(a0),S.describe(b))<.01);
 a.equal(S.changes(a0,a0).hotspot,null);
 const c=structuredClone(a0),pos=(113*c.width+80)*4;
 c.data[pos]=200;
 const d=S.changes(a0,c);
 a.equal(d.marked,1);a.ok(Math.abs(d.hotspot.y-113)<4);
 a.equal(d.data[pos],194);a.equal(c.data[pos],200);a.equal(a0.data[pos],255);
 c.data[pos]=235;a.equal(S.changes(a0,c).marked,0);
 a.throws(()=>S.changes(a0,raster(0,85)),RangeError);
});
