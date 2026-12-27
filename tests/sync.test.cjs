'use strict';
const test=require('node:test'),a=require('node:assert/strict');
const S=require('../docs/sync/timing.js');
const srt=(data)=>data.map(([start,stop,text],i)=>[i+1,S.clock(start,true,',')+' --> '+S.clock(stop,true,','),text||'第 '+(i+1)+' 句'].join('\n')).join('\n\n');
const original=S.parse(srt([[2000,2700],[4000,5300],[8000,8900],[11000,13600],[20000,23000],[26000,28000]]));
const pin=(i,t,cut=false)=>({i,t,cut});
const state=(...points)=>({points,omit:[]}),empty=state();
const vtt='WEBVTT demo\n\nNOTE for class\nLine 2\n\nSTYLE\n::cue { color: lime; }\n\nline A\n00:10.000 --> 00:12.000 line:10% align:start\n<v Jane>A <00:10.500>short <00:11.500>sample\n<i>例句</i>\n\n00:15.000 --> 00:16.000\nEnd &amp; exit';
test('Parse exact time fields, subtitles and malformed blocks with line numbers',()=>{
 for(const t of [0,1,40,31235,60000,3154567890,3599999999]){
   a.equal(S.time(S.clock(t)),t);a.equal(S.time(S.clock(t,true,',')),t);
 }
 for(const val of ['-1','01:1','00:00:60,01','120:05','3600000','10:90.321','4.0301','1e3',''])a.throws(()=>S.time(val),{code:'time'});
 a.equal(S.time('0:33,6'),33600);a.equal(S.time('123.01'),123010);
 a.equal(S.parse('\ufeff'+vtt.replaceAll('\n','\r\n')).cues[0].title,'A short sample\n例句');
 a.throws(()=>S.parse('WEBVTT\n\nNOTE only'),{code:'empty'});
 a.throws(()=>S.parse('WEBVTT\nX-TIMESTAMP-MAP=LOCAL:00:00:00.000,MPEGTS:0\n\n'+vtt),{code:'stream'});
 a.throws(()=>S.parse('1\n00:05 --> 00:08\nx\n2\n00:06 --> 00:09\ny'),{code:'separator',line:1});
 a.throws(()=>S.parse('00:00 --> 00:01\ntext\n\n2\nbad\nx'),{code:'syntax',line:4});
 a.throws(()=>S.parse(srt([[3000,5000],[2000,3400]])),{code:'order'});
 a.throws(()=>S.parse('\0bad'),{code:'encoding'});
 a.throws(()=>S.parse(vtt.replace('00:10.500','00:12.000')),{code:'word'});
 a.throws(()=>S.parse('x'.repeat(3000001)),{code:'size'});
});
test('Shift from a single point, interpolate starts and ends, keep tail offset constant',()=>{
 const R=S.align(original,state(pin(2,8500)));
 a.deepEqual(R.rows.map(r=>r.shift),Array(6).fill(500));
 const result=S.align(original,state(pin(3,13500),pin(1,5100)));
 a.deepEqual(result.rows.map(r=>[r.a,r.b]),[[3100,3800],[5100,6660],[9900,10980],[13500,16100],[22500,25500],[28500,30500]]);
 a.deepEqual(result.rows[3].warnings,['speed']);
 a.equal(result.warnings,1);a.equal(result.errors,0);
 a.deepEqual(S.parse(S.write(original,result)).cues.map(c=>c.a),result.rows.map(r=>r.a));
 a.deepEqual(S.align(original,empty).rows.map(r=>r.shift),Array(6).fill(0));
});
test('A cut starts a new map. Omission never becomes a hidden trim of other captions',()=>{
 const st={points:[pin(1,4300),pin(4,12000,true)],omit:[3]},r=S.align(original,st);
 a.deepEqual(r.rows.map(x=>x.a),[2300,4300,8300,11300,12000,18000]);
 a.equal(r.sections.length,2);a.equal(r.kept,5);a.equal(r.warnings,0);
 const cues=S.parse(S.write(original,r)).cues;
 a.deepEqual(cues.map(c=>c.label),['1','2','3','4','5']);
 a.equal(cues[3].text,'第 5 句');
 a.equal(S.align(original,state(pin(3,10400,true))).rows[1].a,4000);
 a.match(S.audit(original,r),/4,11000,13600,,,,1,skip,/);
 a.throws(()=>S.align(original,{...st,omit:[1]}),{code:'points'});
 a.throws(()=>S.align(original,state(pin(0,100,true))),{code:'points'});
});
test('Block invalid time travel, detect overlap across multiple cues and flag media length',()=>{
 const r=S.align(original,state(pin(1,1000)));
 a.ok(r.errors);a.throws(()=>S.write(original,r),{code:'unsafe'});
 const backward=S.align(original,state(pin(4,1000,true)));
 a.ok(backward.rows[4].errors.includes('back'));
 a.throws(()=>S.align(original,state(pin(1,4100),pin(2,3900))),{code:'sequence'});
 a.throws(()=>S.align(original,state(pin(1,1000),pin(1,1001))),{code:'points'});
 a.throws(()=>S.write(original,S.align(original,{...empty,omit:[0,1,2,3,4,5]})),{code:'unsafe'});
 const nested=S.parse(srt([[1000,12000],[2000,2900],[3000,4000],[12000,13000]]));
 const rows=S.align(nested,empty,12800).rows;
 a.deepEqual(rows.map(r=>r.warnings),[[],['overlap'],['overlap'],['past']]);
 const at=S.at(rows);
 a.deepEqual(at(3000),[0,2]);a.deepEqual(at(12000),[3]);a.deepEqual(at(13000),[]);
});
test('WebVTT keeps cue ids, settings, styles, notes, inline words and multiple lines',()=>{
 const d=S.parse(vtt);
 const r=S.align(d,state(pin(0,10000),pin(1,20000)));
 const str=S.write(d,r),p=S.parse(str);
 a.equal(p.cues[0].label,'line A');a.equal(p.cues[0].tail,' line:10% align:start');
 a.deepEqual(p.cues[0].marks,[11000,13000]);a.match(str,/<i>例句<\/i>/);
 a.ok(str.includes('NOTE for class')&&str.includes('::cue { color: lime; }'));
 const plain=S.write(d,r,'srt');a.ok(!plain.includes('<i>')&&!plain.includes('align:start'));
 a.equal(S.parse(plain).cues[1].text,'End & exit');
 const other=S.parse(S.write(S.parse(plain),S.align(S.parse(plain),empty),'vtt'));
 a.equal(other.cues[1].title,'End & exit');
 const collapse=S.align(d,state(pin(0,200),pin(1,203)));
 a.ok(collapse.rows[0].errors.includes('collapse'));
});
test('Projects survive round trips. A point sheet omits text and rejects mismatched originals',()=>{
 const s={points:[pin(0,3456),pin(4,18600,true)],omit:[2,3]};
 const pack=S.project(original,s,2),sheet=S.sheet(original,s);
 a.deepEqual(S.restore(pack),{doc:original,state:s,focus:2});
 a.deepEqual(S.readSheet(original,sheet),s);a.ok(!/第/.test(sheet));
 a.throws(()=>S.readSheet(original,sheet.replace('00:02.000','00:02.001')),{code:'match',line:2});
 a.throws(()=>S.readSheet(original,sheet.replace('pin','other')),{code:'sheet'});
 a.throws(()=>S.readSheet(original,'# hello'),{code:'sheet'});
 a.throws(()=>S.restore(pack.replace('"focus":2','"focus":-1')),{code:'file'});
 a.throws(()=>S.restore(pack.replace('"t":3456','"t":null')),{code:'points'});
 a.throws(()=>S.restore('null'),{code:'file'});
});
test('Exact half rounding even for long source intervals. Every result depends on the original only',()=>{
 const doc=S.parse(srt([[0,1],[1800000000,1800000002],[3599999998,3599999999]]));
 const p=state(pin(0,1),pin(2,3320201111));
 const r=S.align(doc,p);a.equal(r.rows[1].a,1660100557);
 const half=S.parse(srt([[0,2],[3,4],[6,7]]));
 const res=S.align(half,state(pin(0,0),pin(2,5)));
 a.equal(res.rows[1].a,3);a.equal(S.align(half,empty).rows[1].a,3);
});
