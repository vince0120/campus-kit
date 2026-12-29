'use strict';
const test=require('node:test'),a=require('node:assert/strict');
const B=require('../docs/gutter/engine.js');
const page=(l=30,r=15,{w=210,h=297,t=18,b=17,rotation=0,unit=1}={})=>({w,h,rotation,unit,ink:{l,t,r:w-r,b:h-b}});
const clean={w:210,h:297,rotation:0,unit:1,ink:null};
const odd=()=>page(),even=()=>page(15,30);
const series=()=>[clean,odd(),even(),odd(),even(),page(5,7),clean];
const close=(x,y)=>a.ok(Math.abs(x-y)<1e-7,x+' != '+y);
const rand=(()=>{let seed=1516;return n=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return Math.floor(n*seed/4294967296);};})();
test('a back and the next front share a spread, not a physical test sheet',()=>{
 const z=B.plan(series());
 a.deepEqual(z.unsafe.map(f=>f.n),[2,3,4,5,6]);
 a.deepEqual(B.sheet(z,2).map(f=>f.n),[1,2]);
 a.deepEqual(B.spreads(z).map(pair=>pair.map(f=>f?.n)),[[undefined,1],[2,3],[4,5],[6,7]]);
 const best=B.suggestions(z)[0];
 a.deepEqual([best.n,best.net,best.end,best.blanks],[2,4,7,1]);
 const fixed=B.plan(series(),{starts:'2'});
 a.deepEqual(fixed.faces.map(f=>f.n),[1,0,2,3,4,5,6,7]);
 a.deepEqual(fixed.risk.map(f=>f.n),[6]);
 a.deepEqual(fixed.empty.map(f=>f.n),[1,7]);
 a.deepEqual(B.sheet(fixed,2).map(f=>f.n),[2,3]);
 a.deepEqual(B.spreads(fixed).at(-1).map(f=>f?.n),[7,undefined]);
 a.equal(fixed.sheets,4);
});
test('right-bound and one-sided reports, anchor changes and pre-existing blank originals',()=>{
 const z=B.plan(series(),{flip:'right'});
 a.deepEqual(B.spreads(z)[1].map(f=>f.n),[3,2]);
 a.deepEqual(z.rows.slice(0,3).map(r=>r.e.spine),['right','left','right']);
 a.deepEqual(z.risk.map(f=>f.n),[6]);
 const s=B.plan(series(),{flip:'single',starts:[2,4]});
 a.ok(s.rows.every(r=>r.front&&r.e.spine==='left'));a.equal(s.sheets,7);
 a.equal(s.blanks.length,0);a.equal(B.suggestions(s).length,0);
 a.deepEqual(B.sheet(s,5).map(f=>f.n),[5]);a.equal(B.spreads(s).length,7);
 a.equal(B.plan([odd(),clean,odd()],{starts:[3]}).blanks.length,0);
 const lock=B.plan(series(),{starts:'1， 2 、 3,4 5'});
 for(const r of lock.rows.slice(0,5))a.ok(r.front);
 a.deepEqual(lock.blanks.map(f=>f.before),[2,3,4,5]);
});
test('an isolated pale mark can determine a margin, and a transparent one cannot',()=>{
 const data=new Uint8ClampedArray(10*6*4).fill(255);
 const dot=(x,y,n,alpha=255)=>data.set([255,n,255,alpha],4*(x+10*y));
 const measure=()=>B.measure({width:10,height:6,data},200,120);
 a.equal(measure().ink,null);dot(0,0,0,0);dot(7,5,248);a.equal(measure().ink,null);
 dot(8,2,247);dot(2,4,0,150);
 a.deepEqual(measure(),{count:2,ink:{l:40,t:40,r:180,b:100},step:20});
 dot(0,5,0);dot(9,0,0);a.deepEqual(measure().ink,{l:0,t:0,r:200,b:120});
 a.throws(()=>B.measure({width:12,height:6,data},200,120),/pixels/);
});
test('move only when needed, shrink uniformly when a translation cannot fit',()=>{
 const z=B.plan([odd(),odd(),page(3,2),clean],{mode:'smart'});
 a.deepEqual(z.risk,[]);a.deepEqual(z.unsafe.map(r=>r.n),[2,3]);
 a.equal(z.rows[0].s,1);a.equal(z.rows[0].x,0);a.equal(z.rows[0].y,0);
 const back=z.rows[1];
 close(back.s,1);close(back.x,-10.8);close(back.margin.right,25.8);
 a.ok(back.crop);a.ok(back.changed);
 const wide=z.rows[2];close(wide.s,(210-25-12-1.6)/205);close(wide.margin.left,25.8);
 a.ok(wide.shrink&&z.rows[3].shrink);a.equal(z.rows[3].crop,false);
 a.equal(B.plan([page(25,12)],{}).unsafe.length,0);
 a.equal(B.plan([page(24.999,12)],{}).unsafe.length,1);
});
test('source rotations, user units, landscape headings and crop origins agree with rotated corners',()=>{
 for(const rotation of [0,90,180,270])for(const land of ['none','left','right'])for(const unit of [.5,1,2]){
   const p=page(4,29,{w:297,h:210,t:22,b:6,rotation,unit});
   const z=B.plan([p],{land,mode:'smart'});
   const r=z.rows[0],o=B.origin(p,r);const sin=Math.sin(o.turn*Math.PI/180),cos=Math.cos(o.turn*Math.PI/180);
   const [w,h]=rotation%180?[p.h/unit,p.w/unit]:[p.w/unit,p.h/unit];
   const corners=[[0,0],[0,h],[w,0],[w,h]].map(([x,y])=>[o.x+o.factor*(x*cos+y*sin),o.down+o.factor*(x*sin-y*cos)]);
   close(Math.min(...corners.map(x=>x[0])),r.x);close(Math.min(...corners.map(x=>x[1])),r.y);
   close(Math.max(...corners.map(x=>x[0])),r.x+r.w*r.s);close(Math.max(...corners.map(x=>x[1])),r.y+r.h*r.s);
   a.equal(z.risk.length,0);
 }
 const p=page(4,29,{w:297,h:210,t:22,b:6});
 a.deepEqual(B.rotated(p,'left').ink,{l:22,t:29,r:204,b:293});
 a.deepEqual(B.rotated(p,'right').ink,{l:6,t:4,r:188,b:268});
});
test('550 varied anchor sets compare each suggested change with a fresh layout of all pages',()=>{
 for(let trial=0;trial<550;trial++){
   const src=Array.from({length:2+rand(22)},()=>[clean,odd(),even(),page(5,5),page(40,40)][rand(5)]);
   const starts=src.flatMap((_,i)=>rand(6)===0?[i+1]:[]);
   const input={starts,flip:rand(2)?'left':'right',mode:rand(2)?'plain':'smart'};
   const z=B.plan(src,input),all=B.suggestions(z),by=new Map(all.map(s=>[s.n,s]));
   a.equal(all.length,by.size);a.ok(all.every((v,i)=>!i||v.net<=all[i-1].net));
   for(const row of z.rows){
     const n=row.n,other=B.plan(src,{...input,starts:[...new Set([...starts,n])]});
     const delta=z.unsafe.length-other.unsafe.length;
     if(delta<=0){a.ok(!by.has(n));continue;}
     const tip=by.get(n);a.ok(tip);
     const fixed=z.unsafe.filter(r=>!other.rows[r.n-1].raw.fail.length).length;
     const broken=other.unsafe.filter(r=>!z.rows[r.n-1].raw.fail.length).length;
     a.equal(tip.fixed,fixed);a.equal(tip.broken,broken);a.equal(tip.net,delta);
     a.equal(tip.blanks,other.faces.length-z.faces.length);
     a.equal(tip.end,other.rows.filter((r,i)=>r.front!==z.rows[i].front).at(-1).n);
   }
 }
});
test('2,000 page and paper combinations keep all measured marks and every full-frame corner',()=>{
 for(let i=0;i<2000;i++){
   const w=80+rand(500),h=80+rand(500),p=page(rand(40),rand(40),{w,h,t:rand(40),b:rand(40)});
   const input={paper:Object.keys(B.paper)[rand(5)],land:['left','right','none'][rand(3)],inner:rand(50),outer:rand(50),top:rand(50),bottom:rand(50),flip:rand(2)?'left':'right'};
   for(const mode of ['smart','frame']){
     const z=B.plan([p,p],{...input,mode});
     for(const r of z.rows){
       a.equal(r.fail.length,0);a.ok(r.s>0&&r.s<=1);
       for(const s of B.sides)a.ok(r.margin[s]>=r.e[s]-1e-6);
       if(mode==='frame'){
         a.ok(!r.crop);
         a.ok(r.x>=r.e.left-1e-7&&r.y>=r.e.top-1e-7);
         a.ok(r.x+r.w*r.s<=z.c.w-r.e.right+1e-7&&r.y+r.h*r.s<=z.c.h-r.e.bottom+1e-7);
       }
     }
   }
 }
});
test('tiny shortfalls are reported but never used alone to recommend flipping an entire chapter',()=>{
 const near=B.plan([clean,page(31,24.86),page(24.84,31),page(31,24.71)]);
 a.equal(near.risk.length,3);a.equal(near.close.length,3);
 a.equal(B.suggestions(near)[0].net,3);a.equal(B.recommendation(near),undefined);
 const coarse=B.plan([clean,{...page(32,24.2),step:.6},{...page(24,32),step:.6}]);
 a.equal(coarse.close.length,2);a.equal(B.recommendation(coarse),undefined);
 a.equal(B.recommendation(B.plan(series())).n,2);
 a.equal(B.plan([page(25.4,18)]).close.length,1);
});
test('no guessed chapter numbers, out-of-range measurements or invalid page sizes',()=>{
 a.deepEqual(B.anchors(' 2  3 , 1，2、4 ',8),[1,2,3,4]);
 a.deepEqual(B.anchors(' ２， １２,7 ',13),[2,7,12]);
 a.throws(()=>B.anchors('1,²',4),/starts/);
 for(const starts of ['1,,2','2,','01','-2','2-4','2.2','8','Infinity',[2.4],null])a.throws(()=>B.plan(series(),{starts}),/starts/);
 for(const inner of [-1,81,1.05,'20',NaN])a.throws(()=>B.plan(series(),{inner}),/margin/);
 for(const paper of ['foo','toString','__proto__'])a.throws(()=>B.plan(series(),{paper}),/paper/);
 a.throws(()=>B.plan([odd()],{paper:'A5',inner:75,outer:75}),/space/);
 a.throws(()=>B.plan([{...clean,w:Infinity}]),/size/);
 a.throws(()=>B.plan([page(-1,20)]),/bounds/);
 a.throws(()=>B.plan([page(105,105)]),/bounds/);
 a.throws(()=>B.plan([]),/pages/);
 a.throws(()=>B.plan(Array(361).fill(odd())),/pages/);
 const z=B.plan(Array(360).fill(odd()),{starts:Array.from({length:360},(_,i)=>i+1)});
 a.equal(z.faces.length,719);a.equal(z.sheets,360);a.equal(B.spreads(z).length,360);
});

const P=require('../docs/handout/vendor/pdf-lib.js');
const Press=require('../docs/gutter/press.js'),Demo=require('../docs/gutter/demo.js');
const fixture=require('./handout-fixture.cjs');
async function shaped(bytes){
 const doc=await P.PDFDocument.load(bytes);
 const pages=doc.getPages().map(p=>{
   const r=p.getRotation().angle,{x,y,width,height}=p.getCropBox();
   const [w,h]=(r%180?[height,width]:[width,height]).map(v=>v/B.mm);
   return {w,h,ink:p.node.Contents()?{l:0,t:0,r:w,b:h}:null,box:[x,y,x+width,y+height],unit:1,rotation:r};
 });
 return B.plan(pages,{mode:'frame',starts:pages.length>1?[2]:[]});
}
test('write a separate file, retain an existing blank, remove annotations, split one sheet correctly',async()=>{
 const bytes=await fixture(),copy=Buffer.from(bytes),z=await shaped(bytes);
 const out=await Press.compose(bytes,z);
 a.deepEqual(copy,bytes);
 a.deepEqual(out.list.map(f=>f.n),[1,0,2,3,4,5]);
 const check=await P.PDFDocument.load(out.data);
 a.equal(check.getPageCount(),6);a.equal(check.getTitle(),undefined);
 for(const p of check.getPages()){
   close(p.getWidth(),210*B.mm);close(p.getHeight(),297*B.mm);
   a.equal(p.getRotation().angle,0);a.ok(!p.node.Annots()?.size());
 }
 a.ok(!check.getPage(1).node.Contents());a.ok(!check.getPage(5).node.Contents());
 const wrong=await shaped(bytes);wrong.rows[4].source.ink={l:1,t:2,r:10,b:12};
 await a.rejects(Press.compose(bytes,wrong),/content/);
 const proof=await Press.compose(bytes,z,3);
 a.deepEqual(proof.list.map(x=>x.n),[2,3]);
 a.equal((await P.PDFDocument.load(proof.data)).getPageCount(),2);
 // A blank proof has no form XObjects to embed.
 const empty=await P.PDFDocument.create();empty.addPage();
 const plain=await empty.save();
 const blank=await Press.compose(plain,await shaped(plain));
 a.equal((await P.PDFDocument.load(blank.data)).getPageCount(),1);
});
test('do not pass through signatures, optional content, mismatched frames or a cancellation',async()=>{
 const bytes=await Demo.build(),z=await shaped(bytes);
 a.equal(z.rows.length,9);
 for(const [key,why] of [['Perms',/signed/],['OCProperties',/layered/]]){
   const d=await P.PDFDocument.load(bytes);
   d.catalog.set(P.PDFName.of(key),d.context.obj({}));
   await a.rejects(Press.compose(await d.save(),z),why);
 }
 const form=await P.PDFDocument.load(bytes);
 form.context.register(form.context.obj({FT:'Sig'}));
 await a.rejects(Press.compose(await form.save(),z),/signed/);
 const raw={...z.rows[0].source};
 a.throws(()=>Press.boxOf({...raw,w:20}),/box/);
 a.throws(()=>Press.boxOf({...raw,box:[0,0,0,1]}),/box/);
 const ctrl=new AbortController();
 await a.rejects(Press.compose(bytes,z,0,{signal:ctrl.signal,tick:()=>ctrl.abort()}),/cancel/);
 await a.rejects(Press.compose(bytes,z,0,{signal:ctrl.signal}),/cancel/);
});
