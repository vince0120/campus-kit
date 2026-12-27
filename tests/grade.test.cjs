'use strict';
const test=require('node:test'),a=require('node:assert/strict');
const G=require('../docs/grade/engine'),O=require('../docs/grade/output');
const make=(groups=[],extra={})=>({name:'Test',target:'80',max:100,step:'1',floor:0,rounding:'none',groups,...extra});
const group=(items,weight=40,drop=0,method='equal')=>({name:'work',items,weight,drop,method});
const solve=(...args)=>G.solve(make(...args));
test('Points rule may benefit from dropping a higher percentage. Equal means and locks are distinct.',()=>{
 const t='50/50 65/100 12/24';
 const p=solve([group(t,40,1,'points')]).groups[0];
 a.deepEqual(p.low.dropped,[2]);a.deepEqual(p.low.percentage,G.frac(62*10000,74));
 const e=solve([group(t,40,1)]).groups[0];
 a.deepEqual(e.low.dropped,[3]);a.equal(G.display(e.low.percentage),'82.50');
 a.deepEqual(solve([group('50/50 !65/100 12/24',40,1,'points')]).groups[0].low.dropped,[3]);
 const lock=solve([group('5/20 !4/20 !3/20',40,1,'points')]).groups[0];
 a.deepEqual(lock.low.dropped,[1]);a.equal(G.display(lock.low.percentage),'17.50');
});
test('Exam hurdle, arbitrary maxima, rounding tie boundaries and permitted steps',()=>{
 for(const [max,step,expected] of [[150,1,12800],[150,.5,12750],[150,.25,12750],[100,.01,8500]]){
   const p=solve([],{target:85,max,step});a.equal(p.best,expected);a.equal(p.safe,expected);
 }
 const x=solve([group('100',80)],{floor:'60.01',step:'.5',target:60});
 a.equal(x.safe,6050);a.equal(O.forecast(x,6000).message,'未过卷面门槛');
 a.match(O.explanation(x,6050,'low'),/卷面门槛/);
 a.equal(solve([],{target:0}).safe,0);
 a.equal(solve([],{target:60,rounding:'unit',step:'.01'}).safe,5950);
 a.equal(solve([],{target:60,rounding:'tenth',step:'.01'}).safe,5995);
 a.equal(solve([],{target:60,rounding:'none',step:'.01'}).safe,6000);
 const edge=solve([group('59.99',1)],{target:60,step:'.01'});
 a.equal(edge.safe,6001);a.equal(O.forecast(edge,6000).score,'＜60.00');
 a.equal(O.forecast(edge,6000).kind,'fail');
});
test('Unpublished items stay bounded, and drop choices can change across endpoints',()=>{
 const z=solve([group('18/20 9/10 13/20 24/25',20,1,'points'),group('82 75~95',15),group('86',15)],{target:85,floor:50});
 a.deepEqual([z.best,z.safe,z.unpublished],[8100,8400,1]);
 a.equal(O.forecast(z,8200).score,'84.22 – 85.72');a.equal(O.forecast(z,8200).kind,'maybe');
 a.equal(O.forecast(z,8000).kind,'fail');a.equal(O.forecast(z,8400).kind,'yes');
 a.equal(G.display(z.low),'43.22');a.equal(G.display(z.high),'44.72');
 a.match(O.report(z,8200),/再少一步为 83 分/);
 const y=solve([group('？ ／20， ７５ 至 ９９， ！ 1/4',40,1)]);
 a.deepEqual(y.groups[0].low.dropped,[1]);a.deepEqual(y.groups[0].high.dropped,[2]);
 a.match(O.dropped(y.groups[0]),/下限去掉第 1 项，上限去掉第 2 项/);
 const pending=solve([group('?',60)],{target:80});
 a.equal(pending.safe,null);a.equal(pending.best,5000);
 a.equal(solve([group('0',60)],{target:80}).best,null);
});
test('Course round-trip and structural-only template strip identifiers, scores and target',()=>{
 const course=make([{...group('!17/20 ? 12.1~15/30',35,1,'points'),name:'PRIVATE'}],{name:'SECRET',target:87});
 const full=G.serialize(course),anon=G.serialize(course,true);
 a.deepEqual(G.solve(G.read(full)),G.solve(course));
 a.doesNotMatch(JSON.stringify(anon),/PRIVATE|SECRET|17|12\.1|87/);
 a.equal(anon.course.groups[0].items,'!?/20  ?  ?/30');
 a.equal(G.solve(G.read(anon)).unpublished,3);
 a.deepEqual(G.read({...full,scope:'rules'}),anon.course);
 a.throws(()=>G.read({...full,version:'new'}));
});
test('Unsafe or incomplete grading rules are rejected without guessing zeros',()=>{
 for(const entry of ['','-2','2/0','3/2','NaN','90+2','70~60','1.000','?~70','20//30','1, ,2','100,','1e3','!','!1000/1001','1/2,~3/4',Array(51).fill('5').join(' ')]){
   a.throws(()=>solve([group(entry)]),entry);
 }
 for(const bad of [{step:0},{max:20.25},{max:0},{step:'0.2'},{floor:101},{target:'101'},{rounding:'__proto__'},{max:'2.999'}]){
   a.throws(()=>solve([],bad));
 }
 for(const g of [group('3',100),group('0',0),group('0',20,1),group('!1 !2',5,1),group('?',12,0,'other')])a.throws(()=>solve([g]));
 a.throws(()=>solve([group('1',50),group('1',50)]));
});
test('700 mixed groups agree with every permitted kept subset and every final mark',()=>{
 let seed=98;
 const rand=n=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)>>>8)%n;
 const total=arr=>arr.reduce((s,v)=>s+v,0);
 const steps=[1,.5,.25,.1];
 for(let run=0;run<700;run++){
   const n=1+rand(8),method=rand(2)?'points':'equal';
   const items=Array.from({length:n},()=>{
     const m=1+rand(39),l=rand(m+1),u=l+rand(m-l+1);
     return {m,l,u,fixed:!rand(4)};
   });
   const weight=1+rand(98),drop=rand(Math.min(n,items.filter(t=>!t.fixed).length+1));
   const raw=items.map(t=>(t.fixed?'!':'')+t.l+'~'+t.u+'/'+t.m).join(' ');
   const max=10+rand(51),step=steps[rand(steps.length)],floor=rand(max+1),target=1+rand(100);
   const rounding=['none','unit','tenth'][rand(3)];
   const z=solve([group(raw,weight,drop,method)],{max,step,floor,target,rounding});
   for(const key of ['l','u']){
     const side=key==='l'?'low':'high';
     let best=-1;
     for(let bits=0;bits<1<<n;bits++){
       if(items.some((t,i)=>t.fixed&&!(bits>>i&1)))continue;
       const kept=items.filter((_,i)=>bits>>i&1);
       if(kept.length!==n-drop)continue;
       const ratio=method==='points'?total(kept.map(t=>t[key]))/total(kept.map(t=>t.m)):total(kept.map(t=>t[key]/t.m))/kept.length;
       best=Math.max(best,ratio);
     }
     const pct=z.groups[0][side].percentage;
     a.ok(Math.abs(Number(pct.n)/Number(pct.d)-best*10000)<1e-8);
     let expected=null;
     for(let i=0;i<=Math.round(max/step);i++){
       const mark=i*step;if(mark<floor-1e-8)continue;
       const value=best*weight+mark*(100-weight)/max;
       const grade=rounding==='none'?value:rounding==='unit'?Math.round(value+1e-9):Math.round(10*value+1e-9)/10;
       if(grade>=target-1e-9){expected=Math.round(mark*100);break;}
     }
     a.equal(key==='l'?z.safe:z.best,expected);
   }
 }
});
