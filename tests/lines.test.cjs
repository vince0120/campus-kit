'use strict';
const test=require('node:test'),a=require('node:assert/strict');
const D=require('../docs/lines/data'),L=require('../docs/lines/layout'),S=require('../docs/lines/shape');
const V=require('../docs/lines/draw'),F=require('../docs/lines/files'),X=require('../docs/lines/example'),R=require('../docs/lines/runs');
const chart=raw=>D.parse(D.read(raw));
const check=(items,top,bottom,gap)=>{
 const rows=L.place(items,top,bottom,gap),rep=L.inspect(rows);
 a.equal(rep.overlap,0);a.equal(rep.cross,0);
 a.ok(rows.every((v,i)=>v.top>=top-1e-6&&v.bottom<=bottom+1e-6&&(!i||v.top-rows[i-1].bottom>=gap-1e-6)));
 return rows;
};
test('variable-height labels share ordered space. Equal anchors keep stable names',()=>{
 const input=[{y:19,h:6,edge:true},{y:8,h:4,edge:true},{y:8,h:8,edge:true}];
 const rows=check(input,0,25,2);
 a.deepEqual(rows.map(r=>r.index),[1,2,0]);
 a.equal(L.inspect(rows).ties,1);
 a.equal(rows[1].center-rows[0].center,8);
 a.equal(L.need(input,2),22);
 a.throws(()=>L.place(input,0,21,2),/fit/);
 a.throws(()=>L.place([{y:Infinity,h:10}],0,40,1),/fit/);
 a.deepEqual(L.place([],0,2,1),[]);
});
test('separate labels stay fixed. Equal targets are centered on average within the two walls',()=>{
 const items=[12,32,77].map(y=>({y,h:9}));
 a.deepEqual(check(items,0,100,4).map(r=>r.delta),[0,0,0]);
 for(const [y,expected] of [[1,[5,17,29]],[50,[38,50,62]],[99,[71,83,95]]]){
   const rows=check(Array.from({length:3},()=>({y,h:10})),0,100,2);
   a.deepEqual(rows.map(p=>p.center),expected);
 }
});
test('the six observations at 23 include two 83s. Explicit NA breaks one path at hours 19 and 20',()=>{
 for(const english of [false,true]){
   const ex=X.air(english),d=chart(ex.raw),m=S.model(d,ex);
   a.equal(d.n,144);a.equal(d.holes,2);
   a.deepEqual(d.series.map(g=>g.last.y),[83,83,101,56,72,68]);
   a.equal(m.report.ties,1);a.equal(m.report.overlap,0);
   a.deepEqual(d.series[0].segments.map(g=>[g[0].x,g.at(-1).x]),[[0,18],[21,23]]);
   a.equal(D.point(d.series[0],19).y,null);
   a.equal(D.point(d.series[1],19).y,57);
   a.equal(D.point(d.series[1],20).y,70);
   a.equal(D.nearest(d.xs,19.5),19);
   a.equal(D.nearest(d.xs,29),23);
 }
});
test('an early ending gets an explicit x instead of a leader line to the final time',()=>{
 const ex=X.lab(false),d=chart(ex.raw);
 a.ok(d.percent);a.equal(d.series[2].last.x,120);a.equal(d.series[2].last.y,93);
 a.equal(D.point(d.series[2],160),null);
 a.equal(d.series[2].edge,false);
 const svg=V.svg(d,S.model(d,ex));
 a.match(svg,/@ 120/);a.doesNotMatch(svg,/data-leader="2"/);
 a.equal((svg.match(/data-leader=/g)||[]).length,3);
});
test('small multiples share both axis bounds and do not rescale the shorter run',()=>{
 const d=chart(X.lab(true).raw);
 for(const size of Object.keys(S.sizes)){
   const m=S.model(d,{size,facets:true});
   a.equal(m.placed.length,0);
   a.ok(m.frame[2].end.x<m.right);
   a.ok(m.frame.every(p=>p.bottom-p.top===m.inner));
   for(const p of m.frame)a.deepEqual(p.grid.map(v=>v.value),m.frame[0].grid.map(v=>v.value));
 }
});
test('six sites fit one slide with a single shared x label, spaced ticks and readable titles',()=>{
 for(const en of [false,true]){
   const ex=X.air(en),d=chart(ex.raw);
   const cfg={...ex,facets:true,size:'slide'};
   const m=S.model(d,cfg);
   a.equal(m.height*16,m.w*9);
   a.equal(new Set(m.frame.map(p=>p.dx)).size,3);
   a.equal(new Set(m.frame.map(p=>p.top)).size,2);
   a.equal(V.svg(d,m,en).split(ex.x).length-1,2); // description plus the shared axis
   for(const p of m.frame){
     a.ok(p.bottom<m.height-m.foot-m.shared);
     for(let j=1;j<p.grid.length;j++)a.ok(p.grid[j-1].y-p.grid[j].y>=m.tick*1.3);
   }
   const long=S.model(d,{...cfg,credit:'引'.repeat(140)});
   a.ok(long.height>630);
   a.ok(long.inner>=5.5*long.f);
 }
});
test('date labels keep both endpoints and avoid each other after edge clamping',()=>{
 const rows=['date,A,B,C,D,E,F',...Array.from({length:28},(_,i)=>'2026-02-'+String(i+1).padStart(2,'0')+',1,2,3,4,5,6')];
 for(const size of Object.keys(S.sizes))for(const facets of [true,false]){
   const m=S.model(chart(rows.join('\n')),{size,facets});
   const labels=m.frame[0].labels;
   a.equal(labels[0].i,0);a.equal(labels.at(-1).i,27);
   let last=0;
   for(const v of labels){
     const half=S.basicMeasure(v.text,m.tick)/2;
     a.ok(v.at-half>last);last=v.at+half;
   }
   a.ok(last<m.panelW);
 }
});
test('blank rows and unlisted positions have distinct meanings in long form',()=>{
 const raw='Step,tag,value\n0,one,2\n0,two,3\n1,one,\n2,one,-4\n2,two,4\n3,none,NA';
 const d=chart(raw);
 a.deepEqual(d.empty,['none']);
 a.equal(d.series[0].segments.length,2);a.equal(d.series[1].segments.length,1);
 a.equal(D.point(d.series[1],1),null);a.equal(D.point(d.series[0],1).y,null);
 a.equal(d.holes,2);a.equal(d.xs.at(-1),3);
 const out=chart(D.csv(d));
 a.equal(out.series.length,2);a.equal(out.series[0].points[2].y,-4);
});
test('values sort with dates and UTC stays calendar-safe. No silent duplicates or mixed percentages',()=>{
 const d=chart('when\tt\n2024-03-01\t1\n2024-02-29\t-1e3');
 a.equal(d.changed,true);a.equal(D.label(d,d.xs[0]),'2024-02-29');a.equal(d.low,-1000);
 for(const [s,error] of [
   ['x,a\n2023-02-29,8\n2023-03-01,9',/date/],
   ['x,a\n2000-01-01,1\n1,2',/mixX/],['x,a\n1,1\n1.0,2',/duplicate/],
   ['x,a\n1,2%\n2,3',/units/],['x,a\n2,12\n3,12px',/number/],
   ['x,a\n2,NaN\n3,NA',/noValues/],['x,a\n0,1e999\n1,4',/number/],
   ['x,a\n0,3e-500\n1,4',/number/],['x,a\n0,2',/axis/]
 ])a.throws(()=>chart(s),error);
});
test('multiple files compare one shared metric, including the real Checkpoint Curves export',()=>{
 const E=require('../docs/curve/engine'),I=require('../docs/curve/input'),demo=require('../docs/curve/demo');
 const logs=demo.map(rows=>I.readText(JSON.stringify(rows)));
 const exported=D.read(E.csv(E.assemble(logs,E.demo(logs))));
 const example=D.read('Step,val/accuracy,hidden\n0,.4,97\n120,.80,98\n240,.92,99');
 a.deepEqual(R.common([exported,example]).names,['val/accuracy']);
 const d=R.combine([exported,example],'val/accuracy',['A','B']);
 a.equal(d.series[0].last.x,240);a.equal(d.series[0].last.y,.95);a.equal(d.series[1].last.y,.92);
 a.equal(d.series[0].points.length,13);
 a.doesNotMatch(JSON.stringify(d),/hidden|train\/loss/);
 a.throws(()=>R.combine([exported,example],'val/accuracy',['A',' A ']),/aliases/);
 a.throws(()=>R.common([exported,D.read('epoch,val/accuracy\n0,1')]),/steps/);
 a.throws(()=>R.common([example,D.read('step,score\n1,2')]),/common/);
 const tb=D.read('Wall time,Step,Value\n100,2,.2\n101,4,.4');
 a.deepEqual(R.common([tb,tb]).names,['Value']);
});
test('selected series and displayed data are independent of columns outside the figure',()=>{
 const raw='x,one,two,private\n1,3,9,Hannah\n2,6,2,Sam';
 const t=D.read(raw),g=D.guess(t);
 const d=D.parse(t,g,['two']);
 a.equal(d.unselected,2);a.equal(d.series.length,1);
 const m=S.model(d),svg=V.svg(d,m);
 for(const out of [F.save(d,m,''),F.webpage(d,m,true,svg,''),D.csv(d)]){
   a.doesNotMatch(out,/private|Hannah|Sam\b/);
 }
 a.throws(()=>D.parse(t,g,[]),/series/);
 a.throws(()=>D.parse(t,{...g,wide:[0,1]}),/columnsMap/);
});
test('vector and report escape all user text and exported tables guard formula-like names',()=>{
 const d=chart('x,=danger,<img src=x>\n0,3,4\n1,2,3');
 const m=S.model(d,{title:'</title><script>alert(3)</script>',y:'a < 4 & b'});
 const svg=V.svg(d,m,true);
 const doc=F.webpage(d,m,true,svg,'<script>alert(2)</script>');
 a.doesNotMatch(doc,/<script|<img/);
 a.match(svg,/a &lt; 4 &amp; b/);a.match(svg,/&lt;script&gt;/);a.match(doc,/default-src 'none'/);
 a.match(D.csv(d),/"'=danger"/);a.equal((doc.match(/<table>/g)||[]).length,2);
 a.throws(()=>S.model(d,{size:'constructor'}),/fit/);
});
test('a selected all-blank group can define the last x. A project and long export preserve that domain',()=>{
 const d=chart('step,tag,value\n0,x,13\n2,x,17\n4,y,');
 const m=S.model(d),copy=F.restore(F.save(d,m,''));
 a.deepEqual(copy.d.xs,[0,2,4]);a.deepEqual(copy.d.empty,['y']);
 a.deepEqual(chart(D.csv(d)).xs,d.xs);
 a.equal(copy.d.series[0].edge,false);
 a.equal((F.webpage(d,m,true,V.svg(d,m),'').match(/<table>/g)||[]).length,2);
});
test('round trip preserves date positions, percent units and clean options without embedded markup',()=>{
 const d=chart('date,b,c\n2024-01-01,-20%,\n2024-01-04,4%,0%');
 const m=S.model(d,{zero:true,ink:true,other:'unused'}),text=F.save(d,m,'my description');
 const doc=F.restore(text);
 a.ok(doc.cfg.zero&&doc.cfg.ink);a.equal(doc.notes,'my description');
 a.equal(doc.d.date,true);a.equal(doc.d.percent,true);
 a.equal(D.csv(doc.d),D.csv(d));a.doesNotMatch(text,/unused/);
 a.deepEqual(chart(D.csv(d)).xs,d.xs);
 const raw=JSON.parse(text);
 raw.series[0][1][0][0]=900000000000;
 a.throws(()=>F.restore(JSON.stringify(raw)),/project/);
 a.throws(()=>F.restore('{}'),/project/);
});
test('all twelve print keys differ in both symbol and line pattern',()=>{
 const pens=Array.from({length:12},(_,i)=>L.pen(i,true));
 a.equal(new Set(pens.map(p=>p.shape)).size,12);
 a.equal(new Set(pens.map(p=>p.dash)).size,12);
 for(let i=0;i<12;i++){
   a.ok(L.contrast(L.pen(i,false).stroke)>5.5);
   a.match(V.key(i,true),/#191919/);
 }
 a.throws(()=>L.pen(12),/fit/);
});
test('long labels, tied endpoints and twelve series expand the figure instead of dropping data',()=>{
 const names=Array.from({length:12},(_,i)=>'Study Group ('+i+') long measurement');
 const raw=['x,'+names.join(','),'0,'+names.map((_,i)=>i).join(','),'1,'+names.map(()=>15).join(',')];
 const d=chart(raw.join('\n'));
 for(const size of ['narrow','paper','slide']){
   const m=S.model(d,{size,values:true});
   a.ok(m.height>S.sizes[size].base);
   a.equal(m.placed.length,12);a.equal(m.report.overlap,0);a.equal(m.report.cross,0);a.equal(m.report.ties,66);
   a.equal(m.frame.length,12);
 }
});
test('flat, negative and fractional axes keep observations inside the grid',()=>{
 for(const [low,high] of [[0,0],[1e-8,1e-7],[-34,-34],[-12,-7],[-123.456,.052],[1.001,1.006]]){
   const d=chart('x,test\n0,'+low+'\n1,'+high);
   for(const zero of [false,true]){
     const {lo,hi,grid}=S.ticks(d,zero);
     a.ok(lo<=low&&hi>=high&&hi>lo);
     a.ok(!zero||lo<=0&&hi>=0);
     a.ok(grid.length>=2&&grid.length<=9);
   }
 }
});
test('invalid labels, hidden Unicode controls, unsafe source values and zero observations cannot reach a figure',()=>{
 a.throws(()=>chart('x,a\u202e\n0,1\n1,2'),/header/);
 a.throws(()=>chart('step,tag,value\n1,\u2067a,2\n2,b,4'),/name/);
 a.throws(()=>chart('x,y\n1,=SUM(1)\n2,0'),/number/);
 const table=D.read('a,b\n1,4\n2,5');
 a.throws(()=>D.parse(table,{mode:'wide',x:0,wide:[0]}),/columnsMap/);
 a.throws(()=>S.settings({title:'two\nlines'}),/title/);
 a.throws(()=>S.settings({ink:'true'}),/fit/);
});
