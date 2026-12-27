'use strict';
const test=require('node:test'),a=require('node:assert/strict');
const M=require('../docs/delta/match'),D=require('../docs/delta/diff'),N=require('../docs/delta/notes');
const F=require('../docs/folio/indexer'),H=require('../docs/handout/layout');
const S=require('../docs/delta/sample');
const list=(n,f=i=>i)=>Array.from({length:n},(_,i)=>f(i));
const page=(key,extra={})=>({digest:key,text:'Example '+key,width:600,height:400,
 grids:Float32Array.from([1,2,3,4,5],i=>i===key?1:.1),blank:false,...extra});

test('assignment maximizes optional rectangular match weight against exhaustive enumerations',()=>{
 let seed=72;
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 const search=(w,i=0,seen=0)=>{
   if(i===w.length)return 0;
   let best=search(w,i+1,seen);
   for(let j=0;j<w[i].length;j++)if(!(seen&(1<<j)))best=Math.max(best,w[i][j]+search(w,i+1,seen|(1<<j)));
   return best;
 };
 for(let n=1;n<=6;n++)for(let m=0;m<=6;m++)for(let k=0;k<8;k++){
   const w=list(n,()=>list(m,()=>Math.max(0,Math.floor(rand()*13)-4)));
   const selected=M.assign(w);
   a.equal(selected.reduce((total,j,i)=>total+(j===-1?0:w[i][j]),0),search(w));
   a.equal(selected.filter(j=>j>=0).length,new Set(selected.filter(j=>j>=0)).size);
 }
 a.deepEqual(M.assign([]),[]);
});
test('physical page order is independent of content, including confirmed gaps and crossings',()=>{
 const data=M.measure([1,2,3,4].map(x=>page(x)),[4,1,3,5].map(x=>page(x)));
 const result=M.match(data,[[1,-1],[-1,3]]);
 a.deepEqual(result.map(r=>[r.i,r.j]),[[0,1],[1,-1],[2,2],[3,0],[-1,3]]);
 a.equal(result.filter(r=>r.cross).length,3);a.ok(result.every(r=>!r.needs));
 const fixed=M.decide(data,[[1,-1],[-1,3]],result[0],[0,0]);
 a.throws(()=>M.decide(data,fixed,result[2],[2,0]),/locks/);
 a.equal(M.match(data,fixed)[0].j,0);
 for(const bad of [[[0,1],[0,2]],[[-1,-1]],[[0,4]],[[0,'1']],[[1]],[[0,1],[-1,1]]])a.throws(()=>M.locks(bad,4,4),/locks/);
});
test('blank, truncated, duplicate and edited pages all wait for review',()=>{
 const pages=[page(1),page(2,{blank:true}),page(3,{warning:'trimmed'}),page(4),page(5)];
 const next=[...pages.slice(0,4),page(5,{text:'Number changed'}),page(4,{text:'Hidden text'})];
 const data=M.measure(pages,next),r=M.match(data);
 a.deepEqual(r.map(x=>x.needs),[false,true,true,true,true,true]);
 a.ok(r[3].duplicate);a.equal(r[4].kind,'changed');
 const notes=[{title:'',note:'',ids:[0,1,2,3,4]}];
 a.deepEqual(N.remap(notes,r)[0].links,[[0,0]]);
 a.deepEqual(N.remap(notes,M.match(data,[[1,-1],[2,2]]))[0].missing,[1]);
 a.deepEqual(N.remap(notes,M.match(data,[[1,-1],[2,2]]))[0].links,[[0,0],[2,2]]);
});
test('repeated running page numbers only affect candidate retrieval',()=>{
 const src=list(8,i=>page(i,{text:'Lecture 2\nFormula '+(i+1)+'\nPage '+(i+1)+' of 8'}));
 const before=JSON.stringify(src);
 a.equal(M.retrieval(src)[0].text,'Lecture 2\nFormula 1');
 a.equal(JSON.stringify(src),before);
 const changed=src.map((p,i)=>({...p,text:p.text.replace('of 8','of 9')}));
 a.ok(M.match(M.measure(src,changed)).every(r=>r.kind==='changed'&&r.needs));
 a.equal(M.grams('a'.repeat(15000)).size,1);
});
test('visual changes include color and the last pixel, threshold changes no identity',()=>{
 const w=88,h=51,rgb=new Uint8ClampedArray(w*h*4).fill(255),next=rgb.slice();
 next[next.length-2]=51;next[0]=180;next[2]=180;next[w*4*22+44*4]=254;
 const features=M.image(rgb,w,h);a.ok(features.blank);a.ok(!M.image(next,w,h).blank);
 const d=D.visual(rgb,next,w,h,18);
 a.equal(d.all,3);a.equal(d.count,2);a.equal(d.boxes.length,2);
 a.equal(D.visual(rgb,next,w,h,0).count,3);
 a.equal(D.visual(rgb,next,w,h,255).count,0);
 for(const b of d.boxes){
   const z=D.zoom(b,w,h);
   a.ok(z.x>=0&&z.y>=0&&z.x+z.w<=w+1e-6&&z.y+z.h<=h+1e-6);
   a.ok(z.x<=b.x&&z.y<=b.y&&z.x+z.w>=b.x+b.w-1e-6&&z.y+z.h>=b.y+b.h-1e-6);
 }
 a.throws(()=>D.visual(rgb,next,w,h+1),/dimensions/);
});
test('text changes preserve context around insertions, Unicode and truncation notices',()=>{
 const {changes}=D.diffLines('A\n温度 10°C\nB\nC','A\n温度 11°C\nB\nD\nC');
 a.deepEqual(changes[0].gone,['温度 10°C']);a.deepEqual(changes[1].added,['D']);
 a.deepEqual(D.split('🎓 x=-1','🎓 x=+1'),['🎓 x=','-','+','1']);
 a.ok(D.diffLines('A\nB','A\nB\nC',2).long);
 a.equal(D.diffLines('','').changes.length,0);
});
test('Lecture Index import handles escaped pipes, multiple volumes and cross-page matches',()=>{
 const docs=[{name:'A | x.pdf',pages:list(8)},{name:'B.pdf',pages:list(10)}];
 const hits=[{id:0,from:1,to:2},{id:1,from:3,to:4},{id:0,from:7,to:7}];
 const md=F.markdown(docs,[{name:'a|b\\c',note:'<script>|flag',hits,excluded:new Set()},
   {name:'other',note:'',hits:[],excluded:new Set()}]);
 const obj=N.folio(md);
 a.equal(obj.skipped,1);a.equal(obj.sources[0].name,docs[0].name);
 const first=N.take(obj.sources[0],8);
 a.deepEqual(first,[{title:'a|b\\c',note:'<script>|flag',ids:[0,1,6]}]);
 a.deepEqual(N.take(obj.sources[1],10)[0].ids,[2,3]);
 a.throws(()=>N.take(obj.sources[0],10),/wrongSource/);
 a.throws(()=>N.folio('not a CampusKit index'),/folio/);
 const text=N.markdown(first,[{i:0,j:4,manual:true},{i:1,j:-1,needs:true},{i:6,j:-1,manual:true}]);
 a.match(text,/1 → 5/);a.match(text,/2 \| 7/);a.ok(!text.includes('<script>'));
});
test('note ranges interoperate with Handout and neutralize CSV formulas',()=>{
 const notes=N.plain('2、4–5、8\t=cmd\n1, 7\t第二条',8);
 a.deepEqual(notes[0].ids,[1,3,4,7]);
 a.deepEqual(H.parsePages(N.compress(notes[0].ids),8),[2,4,5,8]);
 a.ok(N.noteCsv(notes,[],true).includes('"\'=cmd"'));
 a.ok(N.csv([['　＋1,2','"hi"']]).includes('"\'　＋1,2"'));
 a.deepEqual(N.pages('３ - ４ 5, 6',9),[2,3,4,5]);
 for(const v of ['-1','3-1','0','5,','1-12','1e2'])a.throws(()=>N.pages(v,8),/range/);
 a.throws(()=>N.plain('2\tA\n11\tB',8),e=>e.line===2);
});
test('a backup is bound to the ordered file bytes and contains no PDF or extracted text',()=>{
 const files=[{name:'one',digest:'first',pages:[page(1)]},{name:'two',digest:'second',pages:[page(2)]}];
 const notes=N.plain('1\tReview',1),choices=[[0,0]];
 const raw=N.save(files,choices,notes);
 a.deepEqual(N.restore(raw,files),{notes,choices});a.ok(!raw.includes('Example'));
 a.throws(()=>N.restore(raw,files.slice().reverse()),/different/);
 a.throws(()=>N.restore(raw.replace('[[0,0]]','[[0,1]]'),files),/locks/);
 a.throws(()=>N.restore('{bad}',files),/record/);
});
test('demo deck bytes are reproducible across reloads',async()=>{
 const first=await S.bytes(S.old),again=await S.bytes(S.old);
 a.deepEqual(first,again);a.equal(Buffer.from(first).subarray(0,5).toString(),'%PDF-');
});
