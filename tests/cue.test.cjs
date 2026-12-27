'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const Q=require('../docs/cue/indexer.js'),M=require('../docs/cue/match.js'),T=require('../docs/replay/transcript.js');
const ident=(page,score=.97,support=17,changed=false,coverage=support)=>({page,score,support,changed,coverage});
const atPage=n=>M.classify(n?[ident(n)]:[]);
const cfg={step:2000,mask:'none',fit:true,crop:[0,0,1,1]};
const fail=(fn,code)=>assert.throws(fn,e=>e.code===code);
const demo=async()=>Q.scan(28400,2000,async t=>atPage(t<4600?1:t<9100?2:t<13500?0:t<17900?1:t<24150?2:3));

test('Slide Finder · regions use source coordinates and fixed masks exclude both inputs',()=>{
 assert.deepEqual(M.area([0,0,1,1],1600,900,4/3),[200,0,1200,900]);
 assert.deepEqual(M.area([.125,0,.75,1],1600,900,4/3),[200,0,1200,900]);
 assert.deepEqual(M.area([0,0,1,1],1600,900,4/3,false),[0,0,1600,900]);
 for(const r of [[.9,0,.2,.8],[0,0,.05,.7],[NaN,0,.5,.5]])fail(()=>M.box(r),'box');
 const data=new Uint8ClampedArray(M.width*M.height*4).fill(255);
 assert.equal(M.hasContent(M.describe(data)),false);
 for(let j=96;j<144;j++)for(let i=192;i<256;i++)if((i+j*3)%9<5)data.fill(0,(j*256+i)*4,(j*256+i)*4+3);
 assert.equal(M.hasContent(M.describe(data)),true);
 assert.equal(M.hasContent(M.describe(data,'br')),false);
});
test('Slide Finder · low evidence and twins require review',()=>{
 assert.equal(M.classify([ident(1,.46)]).kind,'gap');
 assert.equal(M.classify([ident(1,.82,3)]).page,null);
 assert.equal(M.classify([ident(1,.99),ident(2,.98)]).kind,'review');
 assert.equal(M.classify([ident(5,.96,4),ident(4,.91)]).kind,'review');
 assert.equal(M.classify([ident(5,.96,4,false,27),ident(4,.91)]).kind,'match');
 assert.equal(M.classify([ident(1,.98,10,true)]).kind,'review');
 assert.equal(M.classify([ident(3,.94,11),ident(4,.78)]).page,3);
});
test('Slide Finder · bisection keeps departures, boards, revisits and skipped pages',async()=>{
 const {rows,samples,extra}=await demo();
 assert.ok(samples<20&&extra<=Q.limit.refine);
 assert.deepEqual(Q.validate(rows,4,28400),rows);
 assert.deepEqual(rows.map(r=>r.page),[1,2,null,1,2,3]);
 assert.deepEqual(Q.byPage(rows,4),[[0,3],[1,4],[5],[]]);
 assert.deepEqual(Q.metrics(rows,4),{hits:3,returns:2,todo:1,off:1});
 for(const [i,t] of [0,4600,9100,13500,17900,24150].entries()){
   const r=rows[i];
   assert.ok(r.lo<=t&&r.hi>=t&&r.hi-r.lo<=200);
   assert.equal(Q.at(rows,r.a),i);
   assert.equal(Q.at(rows,r.b-1),i);
 }
 assert.equal(Q.at(rows,28400),5);
});
test('Slide Finder · single scene, missed flash, cancellation and limits',async()=>{
 const {rows}=await Q.scan(1000,8000,async t=>atPage(t>100&&t<300?1:2));
 assert.equal(rows.length,1);assert.equal(rows[0].page,2);assert.equal(rows[0].b,1000);
 fail(()=>Q.stamps(8*3600000,1000),'interval');
 const control=new AbortController();let reads=0;
 await assert.rejects(()=>Q.scan(5000,1000,async()=>{reads++;control.abort();return atPage(1);},()=>{},control.signal),{code:'cancel'});
 assert.equal(reads,1);
});
test('Slide Finder · edits keep a continuous timeline and invalidate detached evidence',async()=>{
 const {rows}=await demo();const frozen=JSON.stringify(rows);
 const start=Q.edit(rows,1,{type:'start',time:rows[1].probe+1},4);
 assert.equal(start[1].page,null);assert.equal(start[1].probe,null);assert.equal(start[1].kind,'review');
 assert.equal(start[0].b,start[1].a);
 const split=Q.edit(rows,1,{type:'split',time:7401},4);
 assert.equal(split.length,7);assert.equal(split[2].a,7401);assert.equal(split[2].kind,'review');
 const board=Q.edit(split,2,{type:'label',mode:'board',note:'Derivation'},4);
 assert.equal(board[2].kind,'board');
 const edited=Q.edit(board,1,{type:'label',mode:'page',page:4,note:'A'},4);
 const merged=Q.edit(edited,1,{type:'merge'},4);
 assert.equal(merged[1].note,'A / Derivation');assert.equal(merged[1].page,4);
 assert.equal(merged[1].b,rows[1].b);assert.equal(JSON.stringify(rows),frozen);
 fail(()=>Q.edit(rows,1,{type:'start',time:rows[1].b},4),'time');
 fail(()=>Q.edit(rows,1,{type:'label',mode:'page',page:6,note:''},4),'page');
 fail(()=>Q.edit(rows,5,{type:'merge'},4),'edit');
 fail(()=>Q.edit(rows,0,{type:'label',mode:'keep',note:'Bad\nnote'},4),'note');
});
test('Slide Finder · captions cross once and appear only on request, chapters reopen in Replay',async()=>{
 const result=await demo(),t=result.rows[1].a;
 const rows=Q.edit(result.rows,0,{type:'label',mode:'keep',note:'=2+2 <test> & --> x'},4);
 const {groups,cross,outside}=Q.groupText(rows,[{a:t-1000,b:t+1100,text:'Private phrase'},{a:30000,b:31000,text:'Outside'}]);
 assert.equal(cross,1);assert.equal(outside,1);assert.equal(groups[1].length,1);
 assert.equal(groups.flat().length,1);
 const data=Q.vtt(rows,true),captions=T.parse(data);
 assert.equal(captions.ignored,0);
 assert.deepEqual(captions.cues.map(c=>[c.a,c.b]),rows.map(r=>[r.a,r.b]));
 assert.match(data,/&lt;test&gt; &amp; --&gt;/);assert.doesNotMatch(data,/Private/);
 assert.match(Q.tsv(rows),/'=2\+2/);assert.doesNotMatch(Q.tsv(rows),/Private/);
 const md=Q.markdown(rows,4,groups,true);
 assert.equal(md.match(/Private phrase/g).length,1);
 assert.match(md,/No timestamp assigned/);assert.doesNotMatch(md,/<test>/);
 assert.doesNotMatch(Q.markdown(rows,4),/Private/);
});
test('Slide Finder · private restore checks expected inputs, timeline, page bounds and picks',async()=>{
 const {rows}=await demo();
 const parts=[{size:123,stamps:['c'.repeat(64)]},{size:800,stamps:['e'.repeat(64)]}];
 const raw=Q.backup({rows,count:4,duration:28400,config:cfg,captions:'secret',files:'test.mp4'},parts);
 assert.doesNotMatch(raw,/secret|test\.mp4/);
 assert.deepEqual(Q.restore(raw,4,28400,parts),{rows,config:cfg});
 fail(()=>Q.restore(raw,4,28400,[...parts].reverse()),'mismatch');
 for(const bad of [r=>r[1].a=1,r=>r[1].b=99999,r=>r[0].page=9,r=>r[0].picks[0].score=3,r=>r[2].kind='wrong',r=>r.at(-1).b--]){
   const copy=JSON.parse(raw);bad(copy.rows);
   fail(()=>Q.restore(JSON.stringify(copy),4,28400,parts),'index');
 }
});
