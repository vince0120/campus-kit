'use strict';
const test=require('node:test'),a=require('node:assert/strict');
const R=require('../docs/loop/route'),L=require('../docs/loop/set');
const X=require('../docs/loop/examples'),G=require('../docs/loop/game');
const first=X.sample('morning',false),body=L.tsv(first);
test('printed answers live on a different station and close after every question from every start',()=>{
 for(const name of X.names)for(const en of [true,false])for(const round of [1,26,9999]){
   const d=X.sample(name,en,round),n=d.items.length;
   a.equal(d.warnings.length,0);
   for(let at=0;at<n;at++){
     let s=G.begin(d,at);
     for(let k=0;k<n;k++){
       const found=d.heads.findIndex(i=>d.items[i].a===d.items[s.here].a);
       a.notEqual(found,s.here);
       s=G.next(d,G.pick(d,s,found));a.equal(s.done,k===n-1);
     }
     a.equal(s.here,at);a.equal(s.misses.length,0);a.equal(new Set(s.visited).size,n);
     a.deepEqual(s.visited,R.rotate(d.order,at));
     a.strictEqual(G.pick(d,s,at),s);
   }
 }
});
test('campus calculations use one break, all three changeovers and a missed bus',()=>{
 const toTime=n=>String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0');
 const answers=[8*60+45*2+10,9*60+(7+2)*3,8*60+50+48/1.5,10*60+5-9-17-5,9*60+16+2+96/8,9*60+20+12+16];
 a.deepEqual(first.items.map(x=>x.a),answers.map(toTime));
 a.deepEqual(X.sample('lab',true).items.map(r=>Number(r.a)),[(4+6+14)/3,12/6,10+1,(27-1)/2,1200/200,12-new Set([1,2,2,3]).size,1,12-8]);
 a.deepEqual(first.order,[0,2,5,1,3,4]);
});
test('a learner can try again. Resubmitting and revealing never adds an extra visit or a first-try point',()=>{
 let s=G.begin(first);
 s=G.pick(first,s,4);s=G.pick(first,s,4);
 a.deepEqual(s.tried,[4]);a.equal(s.here,0);a.strictEqual(s,G.next(first,s));
 s=G.pick(first,s,2);a.strictEqual(G.pick(first,s,3),s);a.strictEqual(G.reveal(s),s);
 s=G.next(first,s);a.deepEqual(s.misses,[0]);
 s=G.reveal(s);s=G.next(first,G.pick(first,s,5));
 a.deepEqual(s.misses,[0,2]);a.equal(s.here,5);
 a.throws(()=>G.pick(first,s,7),/start/);a.throws(()=>G.begin(first,-1),/start/);
});
test('strict duplicate checks trim and collapse whitespace without losing mathematical case',()=>{
 const valid='Q1\tmL\nQ2\tml\nQ3\t120';
 const d=L.parse('T',valid);
 a.deepEqual(d.warnings,[{i:1,j:0,k:'looks'}]);
 for(const raw of ['A\t one  two\nB\tone two \nC\t3','A\té\nB\te\u0301\nC\t3']){
   a.throws(()=>L.parse('T',raw),e=>e.message==='repeatAnswer'&&e.at===2&&e.first===1);
 }
 a.throws(()=>L.parse('T',valid.replace('Q2',' Q1 ')),/repeatQuestion/);
 a.throws(()=>L.parse('T',valid.replace('ml','m\u200bl')),/control/);
 a.throws(()=>L.parse('T',valid.replace('ml','x\u202ey')),/control/);
 a.equal(L.parse('T',valid+'\n').items.length,3);
});
test('number warnings span fractions, percentages, full-width digits and exact long decimals',()=>{
 const deck=L.parse('T','A\t1/2\nB\t0.5\nC\t50％');
 a.equal(deck.warnings.length,3);
 for(const x of ['.5','+٠','０.５０','0.5000000000000000001','5/10']){
   const hit=L.alike(x,'1/2');a.equal(!!hit,!['+٠','0.5000000000000000001'].includes(x));
 }
 a.equal(L.alike('−2/8','-25%'),'numeric');a.equal(L.alike('0','-0%'),'numeric');
 for(const s of ['2/0','NaN','1/2 m','1+1','.',',','-','2e5','2:4','a'])a.equal(L.number(s),null);
});
test('JSON preserves exact question numbering and order but carries no play history, aliases, URLs or code',()=>{
 const stored=L.json({...first,student:'Name',scores:[1],preset:'evil',tools:['bad']});
 a.doesNotMatch(stored,/Name|scores|preset|tools|https/);
 const deck=L.restore('\ufeff'+stored);
 a.deepEqual(deck.items,first.items);a.deepEqual(deck.order,first.order);
 a.equal(deck.preset,undefined);
 a.equal(L.tsv(L.parse(first.title,'\ufeff'+body.replaceAll('\n','\r\n')+'\r\n')),body);
 for(const order of [null,[1,2,0],[1,2,3,4,5,5],['1',2,3,4,5,6],[1,2,3,5,6,7]]){
   a.throws(()=>L.restore(JSON.stringify({...JSON.parse(stored),order})),/order|format/);
 }
 a.throws(()=>L.restore('{}'),/format/);
 a.throws(()=>L.parse('A','1\tB\n2\tC'),/count/);
 a.throws(()=>L.parse('A','1\tB\nbroken\n3\tC'),/cols/);
 a.throws(()=>L.parse('A','a'.repeat(65537)),/limit/);
});
test('two short loops expose the wrong headers. A different single cycle is valid but uses a different key',()=>{
 const d=first,h=d.heads.slice();
 const [x,y]=[d.order[0],d.order[3]];[h[x],h[y]]=[h[y],h[x]];
 const r=L.examine(d,L.headings(d,h));
 a.deepEqual(r.changed,[0,1]);a.deepEqual(r.cycles.map(x=>x.length),[3,3]);
 a.equal(r.swaps.length,1);a.deepEqual(r.fixed,d.heads);
 const alternative=X.sample('morning',false,2);
 const other=L.examine(d,L.headings(alternative));
 a.equal(other.cycles.length,1);a.ok(other.changed.length>0);a.deepEqual(other.cycles[0],alternative.order);
 a.deepEqual(L.examine(d,L.headings(d)).changed,[]);
 a.throws(()=>L.examine(d,'a\nb'),/labels/);
 h[5]=h[4];a.throws(()=>L.examine(d,L.headings(d,h)),e=>e.message==='duplicate'&&e.at===6&&e.first===5);
 a.throws(()=>L.examine(d,'?\n'+L.headings(d).split('\n').slice(1).join('\n')),/unknown/);
});
test('all cyclic starts are accepted. An early return, omitted station, unfinished or extra leg is localized',()=>{
 const d=first,ok=(x,k)=>a.equal(R.replay(d.order,R.trace(x)).reason,k);
 ok('３ → ６ → ２ → ４ → ５ → １ → ３','done');
 ok('01 03 06 02 04 05','close');
 ok('1->3->6','partial');ok('1 3 1','early');ok('1 3 3','repeat');ok('1 3 2','wrong');
 ok('1 3 6 2 4 5 1 3','past');ok('0','outside');ok('1,23','outside');
 const issue=R.replay(d.order,R.trace('1 3 6 2 5 4 1'));
 a.deepEqual([issue.i,issue.from,issue.to,issue.need],[4,1,4,3]);a.deepEqual(issue.unseen,[3,4]);
 for(const s of ['','a','3-2','10.2','1 2!'])a.throws(()=>R.trace(s),/trace/);
});
test('invitations allow only public samples, round, start and language',()=>{
 for(const name of X.names)for(const english of [true,false]){
   const url=X.invite(name,919,2,english);
   const {deck,start}=X.load(url+'&student=hidden',english);
   a.equal(start,2);a.equal(deck.preset,name);a.equal(deck.round,919);
   a.deepEqual(deck.order,X.sample(name,english,919).order);a.doesNotMatch(url,/student|hidden/);
 }
 for(const info of ['v=2','v=1&set=lab&round=1&start=0','v=1&set=__proto__&round=1&start=1','v=1&set=morning&round=1&start=7','v=1&set=lab&round=1&start=1&start=2'])
   a.equal(X.load(X.home+'?'+info,false).fallback,true);
 a.throws(()=>X.invite('private',1,0,true),/preset/);a.throws(()=>X.invite('lab',0,0,true),/round/);
});
test('starting stations spread groups along the route, keeping repeats balanced',()=>{
 for(let n=3;n<=24;n++)for(let teams=1;teams<=48;teams++){
   const o=R.shuffle(n,74),xs=R.groups(o,teams),counts=o.map(k=>xs.filter(q=>q===k).length);
   a.ok(Math.max(...counts)-Math.min(...counts)<=1);
   if(teams<=n)a.equal(new Set(xs).size,teams);
 }
 a.throws(()=>R.groups(first.order,0),/groups/);
});
