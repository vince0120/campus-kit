const test=require('node:test'),a=require('node:assert/strict');
const H=require('../docs/handout/layout.js'),I=require('../docs/handout/compose.js');
const {PDFDocument}=require('../docs/handout/vendor/pdf-lib.js');
const fixture=require('./handout-fixture.cjs');
const docs=(...counts)=>counts.map(count=>({count,range:''}));
const close=(x,y)=>a.ok(Math.abs(x-y)<1e-6,x+' != '+y);
test('lecture page order is explicit, bounded and never silently deduplicated',()=>{
 a.deepEqual(H.parsePages(' １—３、 7；６ 至 ４',8),[1,2,3,7,6,5,4]);
 a.deepEqual(H.parsePages('3-3, 1',3),[3,1]);
 a.deepEqual(H.parsePages('',3),[1,2,3]);
 a.deepEqual(H.parsePages('9999-10000',10000),[9999,10000]);
 for(const v of ['0','8','-1','1,','1,,3','2.0','2e0','1-2,2','1 2',' 5 , 1-7','<a>'])a.throws(()=>H.parsePages(v,7));
 a.throws(()=>H.parsePages('',241));a.throws(()=>H.parsePages('241-1',241));
 a.throws(()=>H.plan([]));a.throws(()=>H.plan(docs(222,19)));
 a.throws(()=>H.plan(docs(...Array(11).fill(1))));
 for(const c of [{layout:'__proto__'},{paper:'toString'},{duplex:'yes'},{gutter:20},{margin:0},{start:''},{lines:1},{format:'x'}])
   a.throws(()=>H.plan(docs(1),c));
});
test('a partial source and a second handout start on different sheets',()=>{
 const z=H.plan(docs(3,5));
 a.deepEqual(z.faces.map(f=>[f.sheet,f.back,f.blank,f.entries.length]),[[1,false,false,3],[1,true,true,0],[2,false,false,3],[2,true,false,2]]);
 a.deepEqual(z.sources.map(s=>[s.tag,s.from,s.to]),[['A',1,1],['B',3,4]]);
 a.equal(z.sheets,2);a.equal(z.blanks,1);a.equal(z.selected,8);
 a.deepEqual(H.subset(z,'front'),[1,3]);a.deepEqual(H.subset(z,'back-reverse'),[4,2]);
 const odd=H.plan(docs(1,4),{start:'flow'});
 a.equal(odd.faces.length,2);a.equal(odd.faces[0].entries[1].tag,'B');
 const three=H.plan(docs(3,4),{start:'face'});
 a.deepEqual(H.subset(three,'front'),[1,3]);a.deepEqual(H.subset(three,'back-reverse'),[0,2]);
 a.throws(()=>H.subset(H.plan(docs(1),{duplex:false}),'front'));
});
test('all layout, paper and boundary choices preserve page order, writing space and duplex parity',()=>{
 let seed=261228;
 function r(max){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed%max;}
 let runs=0;
 for(const paper of Object.keys(H.paper))for(const layout of Object.keys(H.layouts))
 for(const start of ['sheet','face','flow'])for(const duplex of [false,true])for(let run=0;run<10;run++){
   const files=docs(...Array.from({length:1+r(7)},()=>r(16)+1));
   const z=H.plan(files,{paper,layout,start,duplex,number:!!r(2),gutter:r(19),margin:r(14)+5});
   const flat=z.faces.flatMap(f=>f.entries.map(e=>[e.source,e.page]));
   a.deepEqual(flat,files.flatMap(({count},i)=>Array.from({length:count},(_,j)=>[i,j+1])));
   const expected=start==='flow'?Math.ceil(z.selected/z.capacity):files.reduce((n,d,i)=>
     n+(duplex&&start==='sheet'&&i&&n%2?1:0)+Math.ceil(d.count/z.capacity),0);
   a.equal(z.faces.length,expected);a.equal(z.sheets,Math.ceil(expected/(duplex?2:1)));
   if(duplex){
     const back=H.subset(z,'back');
     a.deepEqual(H.subset(z,'front').flatMap((n,i)=>[n,back[i]]).filter(Boolean),H.subset(z));
     a.deepEqual(H.subset(z,'back-reverse'),back.slice().reverse());
   }
   if(start==='sheet'&&duplex)a.ok(z.sources.every(s=>s.from%2));
   for(const f of z.faces){
     const {w,h,slots,footer}=f.geometry;
     close(footer.x/H.mm,z.config.margin+(f.back?0:z.config.gutter));
     a.equal(f.blank,!f.entries.length);
     if(f.blank)a.ok(duplex&&f.back&&start==='sheet'&&f.number!==z.faces.length);
     a.ok(f.entries.length<=z.capacity);
     const seen=[];
     for(const slot of slots){
       a.equal(!!slot.writing,!!H.layouts[layout].notes);
       for(const b of [slot.box,slot.writing].filter(Boolean)){
         a.ok(b.w>0&&b.h>0&&b.x>0&&b.y>0&&b.x+b.w<w&&b.y+b.h<h);
         a.ok(seen.every(t=>t.x+t.w<b.x||b.x+b.w<t.x||t.y+t.h<b.y||b.y+b.h<t.y));seen.push(b);
       }
     }
   }
   runs++;
 }
 a.equal(runs,1260);
});
test('rotated crop edges map into the same centered rectangle at all quarter turns',()=>{
 const box={x:29,y:15,w:272,h:135};
 for(const [width,height] of [[1,100],[320,60],[440,839],[801,801]])for(const turn of [-450,-180,0,90,180,270,360]){
   const t=H.fit(box,width,height,turn),theta=-turn*Math.PI/180;
   const corners=[0,width].flatMap(x=>[0,height].map(y=>[t.x+t.factor*(Math.cos(theta)*x-Math.sin(theta)*y),
     t.y+t.factor*(Math.sin(theta)*x+Math.cos(theta)*y)]));
   for(const [k,min,size] of [[0,t.left,t.w],[1,t.bottom,t.h]]){
     close(Math.min(...corners.map(p=>p[k])),min);close(Math.max(...corners.map(p=>p[k])),min+size);
   }
   close(t.left+t.w/2,box.x+box.w/2);close(t.bottom+t.h/2,box.y+box.h/2);
   close(Math.max(t.w/box.w,t.h/box.h),1);
 }
 a.throws(()=>H.fit(box,1,1,32));a.throws(()=>H.fit(box,0,2,0));
 a.deepEqual(I.clip({getMediaBox:()=>({x:5,y:4,width:100,height:200}),getCropBox:()=>({x:-1,y:15,width:20,height:300})}),
   {left:5,bottom:15,right:19,top:204});
});
test('real PDF output has the requested stock, omits links and source title, and survives manual splitting',async()=>{
 const bytes=await fixture(),file=new Blob([bytes]),progress=[];
 const z=H.plan([{count:5,range:'2,4,3,1'},{count:5,range:'5'}],{layout:'grid4',paper:'A5'});
 const result=await I.compose([file,file],z,{progress:(n,total)=>progress.push([n,total])});
 a.deepEqual(progress,[[1,5],[2,5],[3,5],[4,5],[5,5]]);a.equal(result.annotated,1);
 const doc=await PDFDocument.load(result.bytes);
 a.equal(doc.getTitle(),undefined);a.equal(doc.getPageCount(),3);
 for(const p of doc.getPages()){
   close(p.getWidth(),H.paper.A5[0]);close(p.getHeight(),H.paper.A5[1]);
   a.equal(p.node.Annots()?.size()??0,0);
 }
 a.equal(doc.getPage(1).node.Contents(),undefined);
 a.ok(doc.getPage(0).node.Contents());a.ok(doc.getPage(2).node.Contents());
 a.equal((await PDFDocument.load(bytes)).getTitle(),'Original title should not be copied');
 for(const part of ['front','back','back-reverse']){
   const half=await PDFDocument.load(await I.split(result.bytes,z,part));
   a.equal(half.getPageCount(),2);
   for(const p of half.getPages())a.equal(!!p.node.Contents(),part==='front');
 }
 await a.rejects(()=>I.split(result.bytes,H.plan(docs(1)),'back'),/页数/);
});
test('cancellation before and during assembly cannot return partial bytes',async()=>{
 const z=H.plan(docs(5)),file=new Blob([await fixture()]),controller=new AbortController();
 const signal=controller.signal;
 await a.rejects(()=>I.compose([file],z,{progress:()=>controller.abort(),signal}),/取消/);
 await a.rejects(()=>I.compose([file],z,{signal}),/取消/);
 await a.rejects(()=>I.compose([new Blob(['bad'])],z),/图像模式/);
});
