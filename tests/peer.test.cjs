'use strict';
const test=require('node:test'),a=require('node:assert/strict');
const P=require('../docs/peer/match.js'),L=require('../docs/peer/ledger.js');
const basic={roster:'A\nB\nC\nD',groups:true,need:2,cap:2,seed:12,rules:''};
const edge=(by,work,state='open')=>({by,work,state});
test('rosters accept spreadsheet columns and individual roles, with explicit directed exclusions',()=>{
 const cfg={...basic,roster:'\ufeff代号\t组别\t需收\t可评\r\n甲一\tG1\t0\t2\r\nB02,G1,,0\nC03 , ,３,\nD04',rules:'甲一 → C03'};
 const {people,eligible}=P.parse(cfg);
 a.deepEqual(people.map(p=>[p.id,p.group,p.need,p.cap]),[['甲一','G1',0,2],['B02','G1',2,0],['C03','',3,2],['D04','',2,2]]);
 a.ok(!eligible(people[0],people[0]));a.ok(!eligible(people[0],people[1]));
 a.ok(!eligible(people[0],people[2]));a.ok(eligible(people[2],people[0]));
 a.ok(eligible(people[2],people[3]));
 for(const roster of ['A','A\na','P01\nＰ０１','a,b,1,2,1\nB','A,,1.5\nZ','A,,6\nZ','x,,,9\nA','a\n=x','A\n@z','P1\nP/2','x\n-2','x\nY<script>','x\nX\u202Eevil','x\nX"','A\nZ,,0x00']){
   a.throws(()=>P.parse({...basic,roster}));
 }
 a.throws(()=>P.parse({...basic,roster:Array.from({length:151},(_,i)=>'p'+i).join('\n')}));
 for(const rules of ['B E','A A','A B C','C,,,D','A >'])a.throws(()=>P.parse({...basic,rules}));
 for(const v of [{groups:1},{cap:2.5},{need:6},{seed:2**32},{rules:null},{roster:[]}])a.throws(()=>P.parse({...basic,...v}));
});
test('with a scarce reviewer pool, distinct coverage beats reusing two old edges for one work',()=>{
 const cfg={...basic,roster:'A,,2,0\nB,,1,0\nC,,0,1\nD,,0,1'};
 const old=[edge('C','A'),edge('D','A')];
 const out=P.solve(cfg,old);
 a.equal(out.links.length,2);a.equal(out.covered,2);a.equal(out.delta.kept.length,1);
 a.equal(out.gap.missing,1);a.equal(out.gap.want,out.gap.capacity+out.gap.outside+1);
 const pinned=P.solve(cfg,old.map(t=>({...t,state:'sent'})));
 a.equal(pinned.covered,1);a.deepEqual(pinned.uncovered,['B']);
 a.ok(P.inspect(cfg,old.slice(0,1)).gap.improvable);
});
test('min-cut distinguishes distinct eligible reviewers from a shared capacity bottleneck',()=>{
 const cfg={...basic,roster:'A,G,2,0\nB,G,2,0\nC,Y,0,1\nD,Y,0,7'};
 const out=P.solve(cfg);
 a.equal(out.gap.want,4);a.equal(out.gap.outside,2);a.equal(out.gap.capacity,1);
 a.deepEqual(out.gap.options,['C']);a.ok(!L.limit(out,'C',2).gap);
 const two=P.solve({...basic,roster:'A\nB'});
 a.equal(two.gap.outside,2);a.equal(two.gap.capacity,0);a.deepEqual(two.gap.options,[]);
 a.deepEqual(two.mutual,[['A','B']]);
 const none=P.solve({...basic,roster:'A,X\nB,X'});
 a.equal(none.links.length,0);a.equal(none.gap.missing,4);a.equal(none.gap.outside,0);
});
test('protected and completed tasks are preserved or cause a visible conflict',()=>{
 const fixed=[edge('A','C','done'),edge('A','D','sent')];
 const plan=P.solve(basic,fixed);
 a.deepEqual(plan.links.filter(P.locked),fixed);
 a.throws(()=>P.solve({...basic,roster:'B\nC\nD'},fixed),/移除/);
 a.throws(()=>P.solve({...basic,cap:1},fixed),/可评上限/);
 a.throws(()=>P.solve({...basic,rules:'A D'},fixed),/回避/);
 a.throws(()=>P.solve({...basic,need:0},fixed),/需收数/);
 a.throws(()=>P.solve(basic,[fixed[0],fixed[0]]),/重复/);
 a.throws(()=>P.solve(basic,[edge('A','A')]));
 a.throws(()=>P.inspect(basic,[edge('X','B')]));
 a.throws(()=>P.inspect(basic,[edge('A','C','constructor')]));
 const again=P.solve({...basic,seed:94},plan.links);
 a.deepEqual(again.links,plan.links);
 const changed=P.solve({...basic,seed:354},plan.links,false);
 a.deepEqual(changed.links.filter(P.locked),fixed);
});
test('a departure and two targeted offers repair only affected tasks without freezing defaults',()=>{
 const original=L.sample();a.deepEqual(original.totals,{open:10,sent:3,done:3});
 const absent=L.limit(original,'P07',0);a.equal(absent.gap.missing,2);
 a.equal(absent.delta.kept.length,14);a.equal(absent.cfg.roster.split('\n')[0],'P01,G1');
 const first=L.limit(absent,'P03',3);a.equal(first.gap.missing,1);
 const next=L.limit(first,'P04',3);a.equal(next.gap,null);
 const d=P.diff(original.links,next.links);
 a.equal(d.kept.length,14);a.equal(d.removed.length,2);a.equal(d.added.length,2);
 a.ok(d.removed.every(t=>t.by==='P07'&&!P.locked(t)));
 a.deepEqual(next.links.filter(P.locked),original.links.filter(P.locked));
 a.throws(()=>L.limit(next,'P01',1),/上限/);
 a.throws(()=>L.limit(next,'P00',1));
 const updated=P.solve({...next.cfg,cap:4},next.links);
 a.deepEqual(updated.rows.map(p=>p.cap),[4,4,3,3,4,4,0,4]);
});
test('checkpoint restore is exact and never triggers a fresh draw',()=>{
 const z=L.sample(),done=L.progress(z,'P02','P03','done'),more=L.sent(done,'P02');
 a.equal(more.totals.done,4);a.equal(more.totals.open,9);
 const info=L.restore(L.record(more,'本周完成'));
 a.deepEqual(info.plan,more);a.equal(info.message,'本周完成');
 const partial=P.inspect(basic,[edge('A','B','sent')]);
 a.equal(L.restore(L.record(partial,'')).plan.links.length,1);
 a.equal(L.sent(more).totals.open,0);a.throws(()=>L.progress(z,'xxx','yyy','done'));
 for(const raw of ['wrong','{}',L.record(more,'').replace('"open"','"toString"'),L.record(more,'').replace('"P03"','"P20"')])a.throws(()=>L.restore(raw));
 a.throws(()=>L.record(z,'x'.repeat(501)));
 const z2=L.pin(z,'评阅人,作品,进度\nP01,P04,完成\nP08 P03 已发');
 a.ok(z2.links.some(t=>t.by==='P08'&&t.work==='P03'&&t.state==='sent'));
 a.equal(z2.links.length,16);a.equal(z2.delta.added.length,z2.delta.removed.length);
 for(const raw of ['P01 P04 已发','P05 P05 完成','P01 P02','P09 P01 完成','P05 P03 待发','P08 P03\nP08 P03'])a.throws(()=>L.pin(z,raw));
});
test('individual dispatches only include that reviewer’s assigned codes and public instructions',()=>{
 const z=L.sample(),sample=L.record(z,'');
 const pending=L.tickets(z,'写一句建议','open');
 a.equal(pending.reduce((s,t)=>s+t.tasks,0),10);a.ok(!pending.some(t=>t.id==='P01'));
 a.equal(L.tickets(z,'','active').reduce((s,t)=>s+t.tasks,0),13);
 a.equal(L.tickets(z,'','all').reduce((s,t)=>s+t.tasks,0),16);
 const item=pending.find(t=>t.id==='P02');
 a.equal(item.body,'课程互评 · P02\r\n\r\n1. 作品 P07\r\n\r\n写一句建议\r\n');
 a.ok(!item.body.includes('P03')&&!item.body.includes('G1'));
 a.equal(L.csv(z).trim().split('\n').length,17);a.equal(L.record(z,''),sample);
});
const cmp=(a,b)=>{for(let i=0;i<a.length;i++)if(a[i]!==b[i])return a[i]-b[i];return 0;};
test('1,200 small classes agree with exhaustive feasible assignments under all four optimization priorities',()=>{
 let seed=3010;
 function rand(max){seed=(Math.imul(1664525,seed)+1013904223)>>>0;return Math.floor(seed/4294967296*max);}
 let alternatives=0,gaps=0,repairs=0;
 for(let run=0;run<1200;run++){
   const n=2+rand(3),names='ABCD'.slice(0,n).split(''),stable=rand(4)>0;
   const needs=names.map(()=>rand(4)),caps=names.map(()=>rand(4)),groups=names.map(()=>['','G1','G2'][rand(3)]);
   const avoid=!!rand(2),rules=[],choices=[],old=[],pinned=[];
   const lockedOut=Array(n).fill(0),lockedIn=Array(n).fill(0);
   for(let i=0;i<n;i++)for(let j=0;j<n;j++){
     if(i===j)continue;
     const no=rand(7)===0;
     if(no)rules.push(names[i]+' '+names[j]);
     const ok=!no&&(!avoid||!groups[i]||groups[i]!==groups[j]);
     if(ok&&rand(10)===0&&lockedOut[i]<caps[i]&&lockedIn[j]<needs[j]){
       old.push(edge(names[i],names[j],rand(2)?'sent':'done'));
       pinned.push([i,j]);lockedOut[i]++;lockedIn[j]++;
     }else{
       if(ok)choices.push([i,j]);
       if(rand(3)===0)old.push(edge(names[i],names[j]));
     }
   }
   const cfg={...basic,roster:names.map((id,i)=>[id,groups[i],needs[i],caps[i]].join(',')).join('\n'),groups:avoid,
     rules:rules.join('\n'),seed:rand(100000)};
   const evalScore=(total,out,input,reused)=>[-total,-input.filter(Boolean).length,stable?-reused:0,[...out,...input].reduce((s,x)=>s+x*x,0)];
   const prior=(i,j)=>Number(old.some(t=>t.by===names[i]&&t.work===names[j]));
   let best;
   function search(k,size,kept){
     if(k===choices.length){
       const score=evalScore(size,lockedOut,lockedIn,kept);alternatives++;
       if(!best||cmp(score,best)<0)best=score;
       return;
     }
     search(k+1,size,kept);
     const [i,j]=choices[k];
     if(lockedOut[i]>=caps[i]||lockedIn[j]>=needs[j])return;
     lockedOut[i]++;lockedIn[j]++;
     search(k+1,size+1,kept+prior(i,j));lockedOut[i]--;lockedIn[j]--;
   }
   search(0,pinned.length,pinned.length);
   const z=P.solve(cfg,old,stable);
   const score=evalScore(z.links.length,z.rows.map(x=>x.out.length),z.rows.map(x=>x.incoming.length),z.delta.kept.length);
   a.deepEqual(score,best);
   for(const t of old.filter(P.locked))a.ok(z.links.some(x=>x.by===t.by&&x.work===t.work&&x.state===t.state));
   if(z.gap){
     gaps++;a.equal(z.gap.missing,needs.reduce((a,b)=>a+b,0)-z.links.length);
     for(const id of z.gap.options){
       const more=L.limit(z,id,caps[names.indexOf(id)]+1);repairs++;
       a.equal(more.links.length,z.links.length+1);
     }
   }
 }
 a.ok(alternatives>10000&&gaps>400&&repairs>300,[alternatives,gaps,repairs].join(', '));
});
test('large classes produce deterministic repeatable draws with no self reviews',()=>{
 const cfg={...basic,roster:Array.from({length:150},(_,i)=>'X'+i+',G'+(i%10)).join('\n'),need:5,cap:8};
 const z=P.solve(cfg);
 a.equal(z.links.length,750);a.equal(z.covered,150);
 a.ok(z.rows.every(p=>p.incoming.length===5&&p.out.length===5));
 a.deepEqual(z.links,P.solve(cfg).links);
 a.notEqual(P.solve({...cfg,seed:75}).links.map(P.label).join('/'),z.links.map(P.label).join('/'));
});
