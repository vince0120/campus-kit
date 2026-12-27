'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const C=require('../docs/vote/card.js'),S=require('../docs/vote/scan.js'),P=require('../docs/vote/poll.js'),scene=require('./vote-fixture.cjs');
const picks=a=>a.map(v=>[v.id,v.choice]);
test('512 distinct printed poses are well separated, including reflections',()=>{
 assert.equal(C.words.length,64);
 assert.equal(C.variants.length,512);
 for(let i=0;i<C.variants.length;i++){
   const a=C.variants[i];
   for(let j=0;j<i;j++){
     let n=a.bits^C.variants[j].bits,d=0;
     while(n){d++;n&=n-1;}
     assert.ok(d>=8);
   }
   for(let bit=0;bit<25;bit++){
     const hit=C.match(a.bits^(1<<bit));
     assert.equal(hit.id,a.id);
     assert.equal(hit.choice,a.choice);
     assert.equal(hit.mirror,a.mirror);
   }
   assert.equal(C.match(a.bits^5),null);
 }
 assert.throws(()=>C.svg(0));assert.throws(()=>C.svg(1,'E'));
 assert.ok(C.svg(64,'D').includes('rotate(-270'));
});
test('perspective and rotation on all 64 cards, four choices, with and without camera mirroring',()=>{
 for(const mirror of [false,true])for(const choice of C.letters)for(let group=0;group<4;group++){
   const tags=Array.from({length:16},(_,i)=>({id:group*16+i+1,x:104+i%4*204,y:104+(i>>2)*204,
     choice,mirror,size:82+(i*7)%16,p:i%2?.12:-.10,q:i%3?.08:-.09,roll:i*2-15,aspect:.92}));
   const found=S.locate(scene(816,816,tags,{noise:16}));
   assert.deepEqual(picks(found),picks(tags));
   assert.ok(found.every(v=>v.mirror===mirror));
 }
});
test('a damaged cell can be read, while unreadable cards, cropped frames and ambiguous tilts abstain',()=>{
 const tag={id:37,x:110,y:110,choice:'C',size:120};
 const hit=change=>S.locate(scene(220,220,[{...tag,...change}]));
 assert.equal(hit({flip:1})[0].errors,1);
 for(const change of [{roll:44},{roll:-43},{x:40},{y:60},{size:26},{mask:true},{flip:9},{dark:120,light:157}]){
   assert.deepEqual(hit(change),[]);
 }
 assert.deepEqual(S.locate(scene(780,410,[],{background:125,noise:115})),[]);
 assert.throws(()=>S.gray({width:8400,height:6310,data:[]}));
});
test('camera stability resets for missing, duplicate and changing cards',()=>{
 const a={id:8,choice:'A'},b={id:8,choice:'B'};
 let m=new Map();
 for(const frame of [[a],[a],[a]])m=P.stable(m,frame);
 assert.equal(m.get(8).frames,3);
 m=P.stable(m,[b]);assert.equal(m.get(8).frames,1);
 assert.equal(P.stable(m,[b,b]).size,0);
 assert.equal(P.stable(m,[]).size,0);
 const review=P.batch([a,b,{id:4,choice:'B'},{id:3,choice:'C'},{id:1,choice:'A'},{id:32,choice:'B'}],
   12,new Map([[4,'A'],[1,'A']]));
 assert.deepEqual(picks(review.add),[[3,'C']]);
 assert.deepEqual(picks(review.same),[[1,'A']]);
 assert.deepEqual(picks(review.conflict),[[4,'B']]);
 assert.deepEqual(picks(review.outside),[[32,'B']]);
 assert.deepEqual(picks(review.duplicate),[[8,'A']]);
 assert.throws(()=>P.batch([{id:0,choice:'B'}],64,new Map()));
});
test('paired denominator, all transitions and export ignore unmatched identities',()=>{
 const r=P.report(...P.demo.map(a=>new Map(picks(a))));
 assert.deepEqual(r,{pairs:10,changed:7,kept:3,firstOnly:1,lastOnly:1,before:[3,3,3,1],after:[1,7,2,0],grid:[[1,1,1,0],[0,2,1,0],[0,3,0,0],[0,1,0,0]]});
 assert.ok(P.csv(r).endsWith('second_total,1,7,2,0,10\r\n'));
 const none=P.report(new Map([[37,'B']]),new Map([[27,'A']]));
 assert.equal(none.pairs,0);assert.ok(!/27|37|NaN/.test(P.csv(none)));
 assert.throws(()=>P.report(new Map([[81,'D']]),new Map()));
 assert.deepEqual(P.question([' 题目 ','甲','乙','丙','丁']),['题目','甲','乙','丙','丁']);
 for(const a of [null,[],['','a','b','c','d'],['题','a','b','c','d','ans'],['题','a','b','c','\u202e'],['题','a','b','c','a'.repeat(71)]])assert.throws(()=>P.question(a));
});
