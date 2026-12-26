const test=require('node:test'),assert=require('node:assert/strict');
const T=require('../docs/replay/transcript.js');
const srt='\ufeff1\r\n00:00:00,050 --> 00:00:01,500\r\n队列满足先\r\n\r\n2\r\n00:00:01,600 --> 00:00:02,700\r\n进先出，即 FIFO。\r\n\r\n3\r\n00:01:00,000 --> 00:01:02,000\r\n另一个例子。';
const {cues}=T.parse(srt);
const sample={title:'示例',cues,cards:[{first:0,last:1,front:'队列？',back:'FIFO',known:true}],offset:0.3};
test('SRT CRLF, comma, BOM and cross-cue lookup',()=>{
 assert.equal(cues.length,3);
 assert.deepEqual(cues[0],{a:50,b:1500,text:'队列满足先'});
 const idx=T.index(cues);
 assert.deepEqual(T.find(idx,'先进 先出'),[{first:0,last:1}]);
 assert.deepEqual(T.find(idx,'即ＦｉＦo'),[{first:1,last:1}]);
 assert.deepEqual(T.find(idx,'FIFO另一个'),[]);
 assert.deepEqual(T.find(idx,'。'),[]);
 assert.deepEqual(T.excerpt(cues,0,1),{a:50,b:2700,text:'队列满足先进先出，即 FIFO。'});
});
test('WebVTT ignores comments, identifiers, formatting and cue settings',()=>{
 const out=T.parse('WEBVTT\n\nNOTE example\n01:02.5 --> 01:07.8\nsecret\n\nA-2\n01:03.600 --> 01:06.000 align:start\n<v Teacher>Cash &amp; <b>flow</b>\nline 2\n\n00:70.000 --> 00:82.000\nbad');
 assert.equal(out.ignored,1);
 assert.deepEqual(out.cues,[{a:63600,b:66000,text:'Cash & flow line 2'}]);
});
test('timestamped plain text is sorted and estimated with a cap',()=>{
 const x=T.parse('[01:30] second\n00:03 first\nno time\n(01:02:03.05) last');
 assert.equal(x.estimated,true);assert.equal(x.ignored,1);
 assert.equal(x.cues[0].b,33000);assert.equal(x.cues[2].a,3723050);
 assert.equal(T.clock(x.cues[2].a,true),'01:02:03.050');
 assert.throws(()=>T.parse('just text'));assert.throws(()=>T.parse('11:01:88 broken'));
 assert.throws(()=>T.parse('00:00 \ufffd'));
});
test('cloze masks all occurrences across punctuation and preserves source text',()=>{
 assert.deepEqual(T.cloze('队列是先进，先出，先进先出！','先进先出'),{front:'队列是［　？　］，［　？　］！',back:'先进先出'});
 assert.throws(()=>T.cloze('先进，先出，先进先出！','先进先出'));
 assert.equal(T.cloze('Look at FＩFO and fifo.','fifo').front,'Look at ［　？　］ and ［　？　］.');
 assert.throws(()=>T.cloze('队列的次序','栈'));
 assert.throws(()=>T.cloze('FIFO','fifo'));
});
test('bounded playback clips at both ends, rejects mismatched media',()=>{
 assert.deepEqual(T.clip(cues[0],0,2,1),{a:0,b:1});
 assert.equal(T.clip(cues[2],2,1,100).a,61);
 assert.throws(()=>T.clip(cues[2],0,5,58));
 assert.throws(()=>T.clip(cues[0],-4,0,10));
 assert.throws(()=>T.excerpt(cues,1,0));
});
test('study project restores transcript, source indices, offset, mastery and no media',()=>{
 const raw=T.project({...sample,media:'do not serialize'});
 assert.ok(!raw.includes('serialize'));
 assert.deepEqual(T.restore(raw),sample);
 assert.throws(()=>T.restore('{"format":"other"}'));
 assert.throws(()=>T.project({...sample,cards:[{...sample.cards[0],last:1000}]}));
 assert.throws(()=>T.project({...sample,cues:cues.slice().reverse()}));
 assert.throws(()=>T.project({...sample,offset:Infinity}));
});
test('Markdown includes traceable quote, Anki is two-field and duplicate-safe',()=>{
 assert.ok(T.notes(sample).includes('00:00.050–00:02.700　队列满足先进先出'));
 const tab=T.anki({...sample,cards:[{...sample.cards[0],front:'A "B"\n\tC',back:'<b>a & b</b>'}]});
 assert.ok(tab.startsWith('#separator:Tab\n#html:false\n"A ""B"" C"\t'));
 assert.equal(tab.trim().split('\n').length,3);
 assert.throws(()=>T.anki({...sample,cards:[...sample.cards,...sample.cards]}));
});
test('large index returns the right cue pair at the end',()=>{
 const large=Array.from({length:12000},(_,i)=>({a:i*1000,b:i*1000+900,text:'段落第'+i+'句'}));
 assert.deepEqual(T.find(T.index(large),'11998句段落第11999'),[{first:11998,last:11999}]);
});
