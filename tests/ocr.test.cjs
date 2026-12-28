'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const I=require('../docs/ocr/indexer.js'),G=require('../docs/ocr/geometry.js');
const lines=(...strings)=>strings.map(text=>({text,column:0}));
test('TSV grouping, padding, Han spacing and score flags do not confuse the two columns',()=>{
 const raw=[
   '4\t1\t3\t2\t1\t0\t10\t10\t83\t30\t-1\t',
   '5\t1\t3\t2\t1\t1\t10\t10\t21\t30\t93.23\t测',
   '5\t1\t3\t2\t1\t2\t31\t9\t24\t37\t57.1\t量',
   '5\t1\t3\t2\t1\t3\t55\t10\t38\t30\t95.5\tAB',
   '5\t1\t3\t2\t2\t1\t10\t54\t30\t30\t96\t12',
   '5\t1\t3\t2\t2\t2\t50\t54\t32\t30\t91\tmm',
   '5\t1\t3\t2\t3\t1\t-25\t-45\t2\t8\t82\tOutside'
 ].join('\r\n');
 const rows=I.parse(raw,{pad:10,x:50,y:0,w:100,h:110,width:200,height:150,column:1});
 assert.equal(rows.length,2);
 assert.deepEqual(rows[0].box,{x:.25,y:0,w:83/200,h:.2});
 assert.equal(rows[0].text,'测量 AB');assert.equal(rows[0].column,1);assert.equal(rows[0].low,57);
 assert.ok(I.needs(rows[0]));assert.ok(!I.needs({...rows[0],checked:true}));
 assert.equal(rows[1].text,'12 mm');assert.ok(!I.needs(rows[1]));
 assert.throws(()=>I.parse('',{w:30,h:40,x:2}),{code:'box'});
 assert.equal(I.merge(['（','第','三','页','）','。']),'（第三页）。');
 assert.equal(I.clean('a\u202e\u0000b\t c'),'a b c');
});
test('normalized spans locate ligatures, full widths, Han spacing and repeated phrases',()=>{
 const list=lines('ＦＯＯ ﬁne　调  焦 距  焦距','再试一遍');
 const match=I.hits(list,'焦距');
 assert.equal(match.length,2);
 assert.deepEqual(match.map(m=>{const v=m.spans[0];return list[v.row].text.slice(v.start,v.end);}),['焦 距','焦距']);
 assert.equal(I.hits(list,'fooFIne').length,1);
 assert.equal(I.hits(lines('学习𠮷野'), '𠮷野')[0].spans[0].end,5);
 assert.equal(I.hits(list,'   ').length,0);
 assert.throws(()=>I.hits(list,'中'.repeat(129)),{code:'query'});
});
test('line wrapping crosses only adjacent lines within a column and skips discretionary hyphenation',()=>{
 const doc=lines('Light and elec-','tricity','实验三','原理');
 assert.equal(I.hits(doc,'electricity').length,1);
 assert.equal(I.hits(doc,'实验三原理')[0].spans.length,2);
 doc[3].column=1;
 assert.equal(I.hits(doc,'实验三原理').length,0);
 assert.equal(I.hits(lines('ab','cd','ef','gh'),'abcdefgh').length,0);
});
test('optional edit tolerance distinguishes exact hits and never guesses digits-only queries',()=>{
 for(const v of ['测量焦柜','测量极焦距','测焦距']){
   assert.equal(I.hits(lines(v),'测量焦距').length,0);
   const [m]=I.hits(lines(v),'测量焦距',true);assert.ok(m?.guess);
 }
 const result=I.hits(lines('x测量焦距','测量焦洛'),'测量焦距',true);
 assert.deepEqual(result.map(x=>x.guess),[false,true]);
 assert.equal(I.hits(lines('2349'),'2348',true).length,0);
 assert.equal(I.hits(lines('实验一'),'实验二',true).length,0);
});
test('applied range is 1-based, deduplicated and bounded',()=>{
 assert.deepEqual(I.range('1–3, 7、2，9',9),[0,1,2,6,8]);
 for(const s of ['0-2','3-2','8','1.5','2,',''])assert.throws(()=>I.range(s,7),{code:'range'});
});
test('two-column regions tessellate the intended selection without touching the outside',()=>{
 const cfg={...G.defaults(),layout:'dual',zone:[.123,.132,.89,.961]};
 for(let i=20;i<=80;i++){
   const [a,b]=G.rectangles({...cfg,split:i/100},1721+i,2131);
   assert.equal(a.column,0);assert.equal(b.column,1);assert.equal(a.x+a.w,b.x);
   assert.equal(b.x+b.w,Math.round(.89*(1721+i)));
   assert.equal(a.y,b.y);assert.equal(a.y+a.h,Math.round(.961*2131));
 }
 for(const bad of [{turn:45},{layout:'?'},{zone:[.1,0,.11,.7]},{lang:'other'},{tilt:-10},{split:NaN}])
   assert.throws(()=>G.validate({...cfg,...bad}));
 assert.deepEqual(G.size(300,600,0),[300,600]);
 assert.deepEqual(G.size(300,600,3),G.size(300,600,-3));
});
test('skew estimate corrects the sign, ignores empty sheets, keeps the result within the render budget',()=>{
 const w=720,h=570;
 const blank=new Uint8ClampedArray(w*h*4).fill(255);
 assert.equal(G.angle(blank,w,h),0);assert.equal(G.lineHeight(blank,w,h),0);
 for(const deg of [-3,-1.4,0,.85,2.6]){
   const pix=blank.slice();
   for(let j=1;j<=10;j++)for(let x=80;x<640;x++)if(x%11<8){
     const y=Math.round(45*j+Math.tan(deg*Math.PI/180)*(x-360));
     for(let z=0;z<11;z++)pix.fill(0,4*((y+z)*w+x),4*((y+z)*w+x)+3);
   }
   const correction=G.angle(pix,w,h);
   assert.ok(Math.abs(correction+deg)<.23,'rotation '+deg+' '+correction);
   if(!deg)assert.equal(G.lineHeight(pix,w,h),11);
 }
 for(const height of [0,5,12,32,47,500]){
   const r=G.scale(height,2200,2700);
   assert.ok(2200*2700*r*r<7400000.1);assert.ok(2700*r<=3280.001);
 }
});
