'use strict';
const test=require('node:test'),a=require('node:assert/strict');
const {table}=require('../docs/pair/input'),S=require('../docs/survey/engine'),F=require('../docs/survey/output');
const D=require('../docs/survey/demo');
const close=(x,y)=>x===null||y===null?a.equal(x,y):a.ok(Number.isFinite(x)&&Math.abs(x-y)<1e-9, String(x)+' != '+String(y));
test('Survey parses UTF-8 CSV and TSV, preserves line numbers, ignores free text and keeps two-item scales',()=>{
 const d=table('\ufeffQ1\tQ2\n1\t2\n\n"2"\t2\n3\t5');
 const z=S.score(d,S.suggest(d));
 a.equal(z.result.n,3);a.deepEqual(z.records.map(r=>r.line),[2,4,5]);
 a.equal(z.result.items[0].without,null);
 a.equal(table('编号,Q1,Q2,备注\nA,4,2,"line 1\nline 2"\nB,1,3,').rows[1].line,4);
 for(const raw of ['Q1,Q1\n1,2','Q1,Q2\n1','Q1,Q2\n"3,1','Q1,Q2','Q1\n4'])a.throws(()=>table(raw));
});
test('Explicit direction, complete cases and visible reversal in the fictional example',()=>{
 const d=table(D.text),rules=S.suggest(d);
 const initial=S.score(d,rules);
 a.equal(initial.result.n,12);a.equal(initial.excluded,4);a.equal(initial.result.items[2].rest<0,true);
 rules.items[2].reverse=true;
 const z=S.score(d,rules);
 close(z.result.mean,101/30);a.equal(F.fmt(z.result.alpha),'0.876');a.equal(F.fmt(z.result.meanR),'0.580');
 a.deepEqual(z.records[0].values,[5,4,5,5,4]);a.equal(z.records[12].sum,null);
 a.deepEqual(z.records[12].missing,['T02']);a.deepEqual(z.records[13].invalid,['T04']);
 a.equal(z.counts.repeated,2);a.equal(z.counts.groups,1);a.equal(z.result.pairCount,10);
 a.ok(F.report(z).includes('T03'));a.ok(!F.report(z).includes('常被打断'));
 a.ok(F.chart(z).startsWith('<svg'));a.match(F.chart(z),/纳入 12 份/);
});
test('Only one eligible duplicate is kept and explicit choices can be reversed',()=>{
 const d=table('id,Q1,Q2\n001,4,2\n1,3,5\n001,5,3\n,1,1\n001,,4\n10,2,2'),rules=S.suggest(d);
 let z=S.score(d,rules),chosen=new Set();
 a.equal(z.result.n,2);a.equal(z.counts.noId,1);a.equal(z.counts.groups,1);
 a.throws(()=>S.choose(z,chosen,6));a.throws(()=>S.choose(z,chosen,3));
 for(const line of [2,4,4]){
   chosen=S.choose(z,chosen,line);z=S.score(d,rules,chosen);
   a.equal(z.result.n,chosen.size?3:2);a.equal(z.counts.settled,chosen.size);
   a.deepEqual(z.records.filter(r=>r.selected).map(r=>r.line),[...chosen]);
 }
 a.equal(S.score(d,rules,new Set([2,4])).result.n,2);
 a.equal(S.score(d,{...rules,id:null}).result.n,5);
});
test('Missing and out-of-range inputs stay distinct, labels and zero-based bounds precede reversal',()=>{
 const d=table('Q1,Q2\n"１.０",同意\n中立,0\n4,99\n-0.5,３\n,ＮＡ\n-0,不同意\n0.01,0.0\n,');
 const rule={...S.suggest(d),low:0,high:2,labels:'不同意，中立，同意',missing:'99, NA'};
 rule.items[1].reverse=true;
 const z=S.score(d,rule);
 a.deepEqual(z.records.map(r=>r.values),[[1,0],[1,2],[null,null],[null,null],[null,null],[-0,2],[null,2],[null,null]]);
 a.equal(z.result.n,3);a.equal(z.counts.invalid,3);a.equal(z.counts.missing,3);
 for(const bad of [{high:0},{low:-20},{low:0.1},{labels:'a,b'},{labels:'a,A,b'},{labels:'1,2,3'},{id:'Q1'},
   {missing:'2.0'},{missing:'０１'},{missing:'中立'},{version:'wrong'},{items:[]},{items:[rule.items[0],rule.items[0]]}]){
   a.throws(()=>S.prepare(d,{...rule,...bad}));
 }
});
test('Uncomputable, constant, negative, and one-row cases have explicit semantics',()=>{
 const score=t=>{const d=table(t);return S.score(d,S.suggest(d)).result;};
 const constant=score('Q1,Q2,Q3\n1,1,3\n1,4,5\n1,3,4');
 a.equal(constant.pairCount,1);a.equal(constant.maxPairs,3);a.equal(constant.items[0].rest,null);
 a.ok(constant.alpha>0&&constant.alpha<1);
 const inverses=score('Q1,Q2\n1,5\n5,1');a.equal(inverses.alpha,null);close(inverses.meanR,-1);
 const neg=score('Q1,Q2\n1,5\n5,2\n1,4');a.ok(neg.alpha<0);
 for(const s of ['Q1,Q2\n1,1','Q1,Q2\n,','Q1,Q2\n1,1\n1,1']){
   const r=score(s);a.equal(r.alpha,null);a.equal(r.meanR,null);a.equal(r.items[0].rest,null);
 }
});
test('Named templates survive reordered columns. No raw strings in score exports.',()=>{
 const d=table('id,Q1,Q2,=PRIVATE\n001,4,1,SECRET\n002,3,5,SECRET\n003,4,=PRIVATE,');
 const rules=S.suggest(d);rules.items[1].reverse=true;
 const z=S.score(d,rules);
 const other=table('=PRIVATE,Q2,id,Q1\nSECRET,1,001,4\nSECRET,5,002,3\n,=PRIVATE,003,4');
 const replay=S.score(other,JSON.parse(JSON.stringify(z.rules)));
 a.deepEqual(replay.result,z.result);a.equal(F.detail(z),F.detail(replay));
 for(const x of [F.report(z),F.detail(z),F.chart(z),JSON.stringify(z.rules)])a.doesNotMatch(x,/PRIVATE|SECRET/);
 a.throws(()=>S.prepare(table('id,Q2\n001,1'),z.rules));
 const unusual=table('id,__proto__,constructor\n1,4,2\n2,2,3');
 const named={...rules,items:[{name:'__proto__',reverse:true},{name:'constructor',reverse:false}]};
 a.equal(S.score(unusual,named).result.n,2);
});
test('500 random scales match direct centered calculations, including constant and reversed columns',()=>{
 let seed=85173;
 const rand=n=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)>>>8)%n;
 const sum=xs=>xs.reduce((a,b)=>a+b,0);
 const mean=xs=>sum(xs)/xs.length;
 const center=xs=>xs.map(x=>x-mean(xs));
 const ss=xs=>sum(center(xs).map(x=>x*x));
 const corr=(x,y)=>{
   const dx=center(x),dy=center(y),scale=Math.sqrt(ss(x)*ss(y));
   return scale?sum(dx.map((v,i)=>v*dy[i]))/scale:null;
 };
 const total=cols=>cols[0].map((_,j)=>sum(cols.map(c=>c[j])));
 const alpha=cols=>{
   const k=cols.length,den=ss(total(cols));
   return den&&k>=2?k/(k-1)*(1-sum(cols.map(ss))/den):null;
 };
 for(let i=0;i<500;i++){
   const n=2+rand(22),k=2+rand(8),low=rand(6)-3,high=low+rand(7)+1;
   const xs=Array.from({length:n},()=>Array.from({length:k},(_,j)=>j===0&&i%5===0?low:low+rand(high-low+1)));
   const data=table([xs[0].map((_,j)=>'Q'+j).join(','),...xs.map(row=>row.join(','))].join('\n'));
   const config={...S.suggest(data),low,high};
   config.items.forEach(t=>t.reverse=!!rand(2));
   const cols=config.items.map(({reverse},j)=>xs.map(row=>reverse?high-row[j]+low:row[j]));
   const z=S.score(data,config).result,v=total(cols);
   close(z.alpha,alpha(cols));close(z.mean,mean(v)/k);close(z.sd,Math.sqrt(ss(v)/(n-1))/k);
   const pairs=[];
   cols.forEach((col,j)=>{
     const rest=cols.filter((_,t)=>j!==t);
     close(z.items[j].rest,corr(col,total(rest)));close(z.items[j].without,alpha(rest));
     close(z.items[j].mean,mean(col));close(z.items[j].sd,Math.sqrt(ss(col)/(n-1)));
     a.equal(sum(z.items[j].counts),n);
     for(let t=j+1;t<k;t++){const r=corr(col,cols[t]);if(r!==null)pairs.push(r);}
   });
   close(z.meanR,pairs.length?mean(pairs):null);
   const permutation=S.score(data,{...config,items:config.items.slice().reverse()}).result;
   close(permutation.alpha,z.alpha);close(permutation.meanR,z.meanR);
   for(let j=0;j<k;j++)a.deepEqual(permutation.items[k-1-j],z.items[j]);
 }
});
