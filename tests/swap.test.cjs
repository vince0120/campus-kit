'use strict';
const test=require('node:test');
const a=require('node:assert/strict');
const I=require('../docs/swap/input.js');
const S=require('../docs/swap/solve.js');
const P=require('../docs/swap/plan.js');
const M=require('../docs/swap/mip.js')(S);
const open=require('../docs/swap/engine.js');
const {localHighsFactory,SwapWasm}=require('../docs/swap/vendor/highs.js');
const demo=I.sample();
const simple={subjects:'X',requests:'a,A,B\nb,B,A',times:'',blocks:''};
const plan=(mode='cycle',excluded=[],src=demo,params={})=>{
 const d=I.parse(src);
 const r=S.solve(d.people,{...I.config(d,mode,excluded),...params});
 return P.build(src,mode,excluded,r,d);
};

test('multi-course choices move intact, with two circuits linked by one student',()=>{
 const p=plan();
 a.deepEqual(p.counts,[2,5,1,0,0]);
 a.deepEqual(p.groups.map(g=>g.people),[[0,1,2,3],[4,5]]);
 a.deepEqual(p.groups[0].circuits.map(c=>c.ring.length),[3,2]);
 a.deepEqual(p.next[0],['B','2']);
 a.deepEqual(p.data.issues.map(x=>[x.i,x.r,x.week]),[[4,1,5],[6,1,3]]);
 a.ok(p.totals.every(v=>v.before===v.after&&v.leaving===v.entering));
 const q=plan('pair');
 a.deepEqual(q.counts,[4,2,2,0,0]);
 a.ok(q.groups.every(g=>g.circuits.every(c=>c.ring.length===2)));
 a.equal(q.members[0],undefined);
 const blocked=plan('cycle',[3]);
 a.equal(blocked.answer.picks[0],0);
 a.equal(blocked.answer.picks[3],0);
 a.deepEqual(blocked.next[0],['A','1']);
});
test('same activity pairs may be connected through a different activity',()=>{
 const p=plan('pair',[],{...simple,subjects:'M,L',requests:'a,A/X,B/Y\nb,B/-,A/-\nc,-/Y,-/X'});
 a.deepEqual(p.groups.map(g=>g.people),[[0,1,2]]);
 a.equal(p.groups[0].circuits.length,2);
});
test('semester intervals, odd weeks, shared dates, empty periods and back-to-back meetings',()=>{
 const src={subjects:'Math,Lab',requests:'Code\tCurrent\tChoice 1\tChoice 2\na\tA/0\tB/0\tC/0',
   times:'Math,A,周日,09:00,10:00,1-15odd\nMath,B,星期天,09:00,10:00,2-16双\nMath,C,7,10:00,11:00\nLab,0,Sun,09:20,10:00,4 12 16',
   blocks:'Code,Day,Start,End,Weeks\na,Sunday,09:30,09:35,59-60'};
 const d=I.parse(src);
 a.deepEqual(d.issues.map(x=>[x.r,x.week]),[[1,4]]);
 a.equal(d.people[0].from[1],'0');
 a.ok(I.weeks('60')&I.weeks(''));
 a.equal(I.weeks('0'),0n);a.equal(I.weeks('60-61'),0n);
 a.equal(I.weeks('1-1双'),0n);a.equal(I.weeks('8-2'),0n);
 a.equal(I.weeks('1,3,5'),I.weeks('1-6单'));
 a.throws(()=>I.parse({...src,times:src.times.replace('Math,C','Math,D')}),/missing/);
 a.throws(()=>I.parse({...src,times:src.times+'\nMath,A,7,09:01,10:30,1'}),/self/);
 a.throws(()=>I.parse({...src,blocks:'a,1,09:00,08:59'}),/clock/);
 a.throws(()=>I.parse({...src,blocks:'x,1,09:00,10:00'}),/unknown/);
 a.throws(()=>I.parse({...src,times:''}),/needTimes/);
});
test('ambiguous labels and missing course positions are rejected without guessing',()=>{
 const invalid=(requests,reason,subjects='X')=>a.throws(()=>I.parse({...simple,subjects,requests}),reason);
 invalid('a,A,B\na,C,D',/duplicate/);
 invalid('a,A,,B',/choices/);
 invalid('a,A,B,C,D,E,F',/choices/);
 invalid('a,A,A',/repeat/);
 invalid('a,A,B,B',/repeat/);
 invalid('a,A/1,B/-',/registration/,'X,Y');
 invalid('a,-,-',/registration/);
 invalid('a,A,B/2',/combination/);
 invalid('=1+2,A,B',/alias/);
 invalid('a,A,@A2',/combination/);
 invalid('a,A,B',/subjects/,'X,X');
 invalid('a,A,B',/subjects/,'M,L,X,Q,U');
 invalid('a,A,"B',/csv/);
 invalid(Array.from({length:161},(_,i)=>i+',A').join('\n'),/people/);
 const ok=I.parse({...simple,requests:'001，Ａ，Ｂ\n002，Ｂ，Ａ'});
 a.equal(ok.people[0].id,'001');
 a.match(I.csv([['=1+2','+1','@a','x"y']]),/"'=1\+2","'\+1","'@a","x""y"/);
});
test('bounded retries keep a feasible incumbent and reject a withdrawn one',()=>{
 const p=plan();
 const prior=p.answer.picks;
 const small=plan('cycle',[],demo,{limit:1,prior});
 a.deepEqual(small.answer.picks,prior);
 const changed=plan('cycle',[3],demo,{limit:1,prior});
 a.equal(changed.answer.picks[3],0);
 a.equal(changed.answer.picks[0],0);
});
test('a withdrawal invalidates only affected groups, including a participant whose own seat is unchanged',()=>{
 const p=plan();
 for(const i of [0,1,3,4,5])p.confirmed.add(i);
 const q=plan('cycle',[3]);
 const diff=P.compare(p,q);
 a.deepEqual([...diff.keep],[4,5]);
 a.deepEqual(diff.reset,[0,1,3]);
 a.equal(p.answer.picks[1],q.answer.picks[1]);
 a.ok(diff.changes.includes(1));
 a.equal(q.members[1].people.includes(6),true);
 a.equal(P.compare(p,plan('pair')).keep.size,0);
 const rename=plan('cycle',[],{...demo,requests:demo.requests.replace('S08','K08')});
 a.equal(P.compare(p,rename).keep.size,0);
});
test('try a wish, an infeasible end of a chain and another equally good choice',()=>{
 const p=plan('cycle',[],demo,{force:[6,2]});
 a.ok(p.answer.met);a.equal(p.moves,4);a.equal(p.answer.picks[6],2);
 const no=plan('cycle',[],demo,{force:[7,1]});
 a.ok(!no.answer.met&&no.answer.exact);
 const src={...simple,requests:'a,A,B\nb,B,A\nc,B,A'};
 const first=plan('cycle',[],src);
 const prior=first.answer.picks;
 a.deepEqual(plan('cycle',[],src,{prior}).answer.picks,prior);
 const different=plan('cycle',[],src,{prior,vary:true});
 a.equal(different.moves,first.moves);
 a.notDeepEqual(different.answer.picks,prior);
 a.deepEqual(different.counts,first.counts);
});
test('draft import verifies balance, participation and explicit choices, ignores claims and responses',()=>{
 const p=plan();
 const raw=I.dump(demo,p.mode,[],p.answer.picks);
 const o=JSON.parse(raw);
 const saved=P.restore(JSON.stringify({...o,exact:true,confirmed:[0,2]}));
 a.equal(saved.answer.exact,false);
 a.equal(saved.confirmed.size,0);
 a.deepEqual(saved.next,p.next);
 a.match(P.report(saved,true),/"S01","1","1","Ask first","A","B","1","2"/);
 a.throws(()=>P.restore(JSON.stringify({...o,excluded:[0]})),/rank/);
 a.throws(()=>P.restore(JSON.stringify({...o,picks:[1,0,0,0,0,0,0,0]})),/balance/);
 a.throws(()=>P.restore(JSON.stringify({...o,picks:[0,0,0,0,1,0,0,0]})),/rank/);
 a.throws(()=>P.restore(JSON.stringify({...o,mode:'pair'})),/balance/);
 a.throws(()=>P.restore(JSON.stringify({...o,excluded:[0,0]})),/draft/);
});
test('independent rotations never leave a zero-weight non-edge, even with force bonus',()=>{
 const m=Array.from({length:160},(_,i)=>({from:[String(i)],options:[[String((i+1)%160)]]}));
 const p=S.solve(m,{force:[0,1]});
 a.equal(p.moves,160);a.equal(p.stats[0].method,'assignment');
 m[159].options=[];a.equal(S.solve(m,{force:[0,1]}).moves,0);
 const rows=[{from:['B'],options:[['A']]},{from:['B'],options:[['C']]},
   {from:['A'],options:[['B']]},{from:['C'],options:[['B']]}];
 a.equal(S.solve(rows).moves,4);
});
test('multi-course circulation splits a prefix, repeated vertices and reciprocal arcs',()=>{
 const edges=['AB','BC','CD','DB','BE','EA','FA','AF'].map(([from,to],i)=>({from,to,i,k:0}));
 const c=P.cycles(edges,'cycle');
 a.deepEqual(c.map(row=>row.length).sort(),[2,3,3]);
 for(const row of c)a.equal(row.length,new Set(row.map(x=>x.from)).size);
 a.throws(()=>P.cycles(edges,'pair'),/balance/);
});

test('bounded searches and embedded HiGHS against exhaustive ranked-choice enumeration',async()=>{
 const m=S,mip=M;
 const h=await open(SwapWasm,localHighsFactory);
let seed=4720719;
const rand=k=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return Math.floor(k*(seed/4294967296));};
const range=(n,fn)=>Array.from({length:n},(_,i)=>fn(i));
function brute(rows,cfg){
 let best=-Infinity;
 const ranks=[],base=rows.length+1;
 function visit(n,score){
   if(n===rows.length){
     const net=new Map();
     function add(c,d){net.set(c,(net.get(c)||0)+d);}
     for(let i=0;i<rows.length;i++){
       if(!ranks[i])continue;
       const p=rows[i],opt=p.options[ranks[i]-1];
       opt.forEach((v,k)=>{
         const old=p.from[k];
         if(cfg.mode==='pair'){add(k+v+old,1);add(k+old+v,-1);}
         else{add(k+v,1);add(k+old,-1);}
       });
     }
     if([...net.values()].every(x=>!x))best=Math.max(best,score);
     return;
   }
   for(let r=0;r<=rows[n].options.length;r++){
     if(cfg.skip.some(t=>t[0]===n&&t[1]===r))continue;
     ranks[n]=r;
     visit(n+1,score+weight(cfg,base,n,r));
   }
 }
 visit(0,0);return best;
}
function weight(cfg,b,n,r){
 return (cfg.force?.[0]===n&&cfg.force?.[1]===r?b**5:0)+(r?b**4+(r<4?b**(4-r):0):0)+(cfg.prior&&((cfg.prior[n]===r)!==cfg.vary)?1:0);
}
let total=0,solves=0;
for(let trial=0;trial<260;trial++){
 const K=1+rand(3),D=2+rand(3),N=1+rand(7);
 const rows=range(N,()=>{
   const from=range(K,()=>''+rand(D)),options=[];
   for(let r=0;r<1+rand(5);r++){
     const v=range(K,k=>rand(2)?''+rand(D):from[k]);
     if(v.join('')!==from.join('')&&!options.some(o=>o.join('')===v.join('')))options.push(v);
   }
   return {from,options:options.slice(0,4)};
 });
 const opts=rows.flatMap((v,j)=>v.options.map((_,i)=>[j,i+1]));
 for(const mode of ['cycle','pair']){
   const cfg={mode,skip:opts.filter(()=>!rand(8)),force:opts.length&&rand(2)?opts[rand(opts.length)]:null,prior:rand(2)?rows.map(x=>rand(x.options.length+1)):null,vary:!!rand(2)};
   const res=m.solve(rows,cfg);
   const best=brute(rows,cfg);
   const score=res.picks.reduce((s,r,i)=>s+weight(cfg,N+1,i,r),0);
   a.ok(res.exact);a.equal(best,score);
   for(const limit of [1,2,5]){
     const part=m.solve(rows,{...cfg,limit});
     const val=part.picks.reduce((s,r,i)=>s+weight(cfg,N+1,i,r),0);
     if(part.exact)a.equal(val,best);else a.ok(val<=best);
   }
   const alt=mip.result(h,rows,cfg,m.solve(rows,{...cfg,limit:1}),1);
   const altScore=alt.picks.reduce((s,r,i)=>s+weight(cfg,N+1,i,r),0);
   a.equal(alt.met,res.met);if(alt.met)a.equal(altScore,score);else a.ok(alt.impossible||alt.exact);
   if(alt.mip)solves++;
   total++;
 }
}
 a.equal(total,520);a.ok(solves>100);
});
