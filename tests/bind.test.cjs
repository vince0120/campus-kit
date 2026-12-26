const test=require('node:test'),assert=require('node:assert/strict');
const B=require('../docs/bind/engine.js');
function jpeg(n){
 const bytes=new Uint8Array(n);bytes.set([255,216]);bytes.set([255,217],n-2);
 return {bytes,width:600,height:920};
}
test('selection coordinates clamp, normalize reverse direction and compose with a crop',()=>{
 const b=B.box(1.5,.8,-.2,.1);
 assert.equal(b.x,0);assert.equal(b.w,1);assert.ok(Math.abs(b.h-.7)<1e-9);
 const inner=B.mapSelection({x:.1,y:.1,w:.5,h:.5},{x:.2,y:.2,w:.6,h:.6});
 assert.deepEqual(inner,{x:.2,y:.2,w:.3,h:.3});
});
test('four clockwise rotations preserve crop and redactions',()=>{
 let state={rotation:0,crop:{x:.2,y:.1,w:.6,h:.8},masks:[{x:.4,y:.3,w:.2,h:.1}]};
 const orig=state;
 for(let i=0;i<4;i++){
   const g=B.geometry(900,1600,state,2000);
   assert.deepEqual([g.outW,g.outH],i%2?[1280,540]:[540,1280]);
   const [x,y,w,h]=g.masks[0];
   assert.ok(x>0&&y>0&&x+w<g.outW&&y+h<g.outH);
   state=B.turn(state);
 }
 for(const k of ['x','y','w','h'])assert.ok(Math.abs(orig.masks[0][k]-state.masks[0][k])<1e-14);
});
test('PDF cross-reference offsets match every object including binary streams',()=>{
 const bytes=B.pdf([jpeg(101),jpeg(3417)]),s=Buffer.from(bytes).toString('latin1');
 assert.ok(s.startsWith('%PDF-1.4'));
 const xref=Number(/startxref\n(\d+)\n/.exec(s)[1]);
 assert.equal(s.slice(xref,xref+4),'xref');
 const lines=s.slice(xref).split('\n');
 for(let id=1;id<=9;id++){
   const pos=Number(lines[id+2].slice(0,10));
   assert.ok(s.slice(pos).startsWith(id+' 0 obj\n'));
 }
 assert.ok(s.includes('/Count 2'));assert.ok(s.includes('(2 / 2) Tj'));
 assert.throws(()=>B.pdf([]));assert.throws(()=>B.pdf([{...jpeg(50),bytes:new Uint8Array(12)}]));
});
test('layout always keeps images in margins and maintains their aspect ratio',()=>{
 for(const mode of ['auto','portrait','landscape'])for(let n=1;n<=99;n++){
   const w=13*n,h=1400-w;
   const p=B.layout(w,h,mode,true);
   assert.ok(p.x>=19.9999&&p.y>=31.9999);
   assert.ok(Math.abs(p.iw/p.ih-w/h)<1e-10);
   assert.equal(p.w>p.h,mode==='auto'?w>h:mode==='landscape');
 }
});
test('compression counts the PDF envelope and reduces the largest page first',async()=>{
 const seen=[];
 const result=await B.fit(2,50000,async(i,edge,q)=>{
   seen.push(i);return jpeg(q>.9?[35000,14999][i]:20000);
 });
 assert.ok(result.bytes.length<=50000);
 assert.deepEqual(seen,[0,1,0]);
 assert.equal(result.pages[1].level,0);
});
test('impossible byte caps fail explicitly, no out-of-limit file is returned',async()=>{
 await assert.rejects(B.fit(2,52000,async()=>jpeg(30000)),/清晰度下限/);
 await assert.rejects(B.fit(0,52000,async()=>jpeg(1000)));
 await assert.rejects(B.fit(1,50000.5,async()=>jpeg(1000)));
 assert.equal(B.normalizeName('高数:第4周.pdf'),'高数_第4周.pdf');
});
