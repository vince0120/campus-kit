'use strict';
const {test}=require('node:test'),a=require('node:assert/strict');
const I=require('../docs/pair/input.js'),S=require('../docs/pair/stats.js'),O=require('../docs/pair/output.js');
const demo=require('../docs/pair/demo.js');
const trial=(raw=demo,settings={})=>{const d=I.parse(raw);return S.compare(d,{...I.suggest(d),...settings});};
function close(x,y,tol=1e-10){a.ok(Math.abs(x-y)<=tol,x+' vs '+y);}

test('pair CSV preserves escaped quotes, multiline labels, first physical line numbers and leading zeros',()=>{
 const csv='\ufeffmethod,seed,score\r\n"A, ""exp""\npart",001,1\r\n\r\nB,001,2\r';
 const z=trial(csv);
 a.equal(z.data.rows[0].line,2);a.equal(z.data.rows[1].line,5);
 a.equal(z.c.left,'A, "exp"\npart');a.equal(z.pairs[0].key[0],'001');
 a.equal(z.diff.mean,1);a.equal(z.diff.sd,null);a.equal(z.interval95,null);
 const tab=trial('方法\t种子\t耗时\n甲\t1\t3.4\n乙\t1\t2.1');
 a.equal(tab.c.lower,true);a.equal(tab.wins,1);a.equal(tab.data.format,'TSV');
 for(const raw of ['a,a,b\n1,2,3','a,b,c\nq,r','a,b,c\na,b,"c','a,b,c\nab"cd,1,2','a,b,c\n"a"more,b,c','a,,b\n1,2,3','a,b,c\n','x,y,z\nx,a,\0']){
   a.throws(()=>I.parse(raw));
 }
});

test('pair JSON arrays and logs use named fields and reject repeated or ambiguous paths',()=>{
 const r1='{"params":{"method":"A","seed":7},"metrics":{"loss":0.23},"status":"FINISHED"}';
 const r2='{"metrics":{"loss":0.31},"status":"FINISHED","params":{"seed":7,"method":"B"},"extra":null}';
 for(const source of [r1+'\n\n'+r2,'['+r1+','+r2+']']){
   const z=trial(source);a.equal(z.losses,1);close(z.diff.mean,.08);
   a.equal(z.data.rows[1].line,source[0]==='['?2:3);
   a.equal(z.data.headers[z.c.metric],'metrics.loss');
 }
 const tricky='[{"__proto__":"x","method":"a","seed":1,"score":2},{"method":"b","seed":1,"score":3}]';
 a.equal(trial(tricky).diff.mean,1);
 for(const raw of ['{"a":1,"a":2,"b":3,"c":4}','{"a":1,"\\u0061":2,"b":3,"c":4}',
   '{"a":{"x":1},"a.x":2,"b":3,"c":4}','{"a":1,"b":[],"c":4}','[1,2,3]',
   '{"seed":123456789123456789123,"method":"a","score":1}','[{"x":1,}]']){
   a.throws(()=>I.parse(raw),raw);
 }
});

test('pair excludes ambiguous matches, failed jobs, missing key, invalid number and inconsistent split',()=>{
 const z=trial(demo,{ci:true});
 a.equal(z.pairs.length,6);a.equal(z.total,9);a.equal(z.omitted,7);a.equal(z.failed,1);
 a.deepEqual([z.wins,z.ties,z.losses],[4,1,1]);
 close(z.a.mean,81.1);close(z.b.mean,81.8);close(z.diff.mean,.7);close(z.diff.sd,.8);close(z.diff.median,.9);
 a.ok(z.interval95[0]<0&&z.interval95[1]>0);
 a.ok(z.percent);a.equal(z.extra.length,3);a.match(z.extra[2].problems[0],/split/);
 a.deepEqual(z.varies,[{col:6,different:6}]);
 const raw='method,seed,status,score,split\nA,,ok,1,T\nB,1,ok,2,T\nA,1,ok,-,T\nX,2,ok,3,T\nA,3,ok,4,T\nB,3,ok,4,\n,1,ok,7,T';
 const w=trial(raw);a.equal(w.diff,null);a.equal(w.invalid,1);a.equal(w.other,2);
 a.equal(w.missing,1);a.equal(w.unassigned.length,1);a.equal(w.omitted,5);
 a.match(O.report(w),/无法计算/);
 a.ok(w.records.every(r=>r.reason));
});

test('pair never chooses a winning repeat and permits a failed attempt plus one completed record',()=>{
 const raw='method,seed,score,status\nA,1,3,ok\nB,1,100,failed\nB,1,2,ok\nA,2,4,ok\nB,2,5,ok\nB,2,6,ok';
 const z=trial(raw);a.equal(z.pairs.length,1);a.equal(z.diff.mean,-1);a.equal(z.failed,1);
 a.equal(z.omitted,4);a.equal(z.invalid,0);
 a.deepEqual(z.records.filter(r=>!r.reason).map(r=>r.line),[2,4]);
 a.equal(trial(raw,{status:-1}).pairs.length,0);
 a.throws(()=>trial(raw,{ok:[]}),/状态/);
 a.throws(()=>trial(raw,{keys:[0]}),/重复/);
 a.throws(()=>trial(raw,{keys:[]}),/配对/);
 a.throws(()=>trial(raw,{left:'B'}),/方案/);
});

test('pair controls, identifiers, percent units and metric direction have independent semantics',()=>{
 const raw='method,seed,score,dataset\nA,1,1%,a\nB,1,2%,a\nA,1,4%,b\nB,1,5%,b';
 a.equal(trial(raw).pairs.length,0);
 const z=trial(raw,{keys:[3,1],controls:[],lower:true,ci:true});
 a.equal(z.diff.mean,1);a.equal(z.diff.sd,0);a.equal(z.interval95,null);
 a.equal(z.losses,2);a.equal(z.wins,0);
 a.equal(trial(raw.replace('B,1,2%','B,01,2%'),{keys:[3,1],controls:[]}).pairs.length,1);
 a.throws(()=>trial(raw.replace('1%','0.01')),/百分号/);
 for(const s of ['','NaN','0x123','12e999','-1e-999','∞','1.3.4','2,345','7%%'])a.equal(I.measure(s),null);
 a.deepEqual(I.measure('-.125E+2%'),{x:-12.5,percent:true});
 const rev=trial(demo,{left:'加增强',right:'原模型'});close(rev.diff.mean,-.7);a.equal(rev.losses,4);
});

test('pair t critical values, compensated sums, and displayed tiny effects',()=>{
 for(const [df,t] of [[1,12.7062047361747],[2,4.30265272974946],[5,2.57058183563631],[30,2.04227245630124],[1000,1.96233908082641],[5999,1.96035950743]]){
   close(S.critical(df),t,5e-10);
 }
 a.equal(S.summary([1e16,1,-1e16]).mean,1/3);a.equal(S.summary([1,3,2,5]).median,2.5);
 close(S.summary([1e12+1,1e12+2,1e12+3]).sd,1);
 a.equal(S.fmt(-0,true),'0');a.match(S.fmt(.0000001,true),/^\+.*e-/);
 a.throws(()=>S.critical(0));
});

test('pair exported rule maps columns by name, never includes measurements, and resets CI consent',()=>{
 const z=trial(demo,{ci:true}),rule=S.rule(z.data,z.c);
 a.doesNotMatch(rule,/81.6|Campus-10|test|validation|FAILED|"ci"/);
 const data=I.parse(demo.split('\r\n').map(row=>row.split(',').reverse().join(',')).join('\n'));
 const c=S.loadRule(data,rule);a.equal(c.ci,false);
 const w=S.compare(data,c);a.deepEqual(w.diff,z.diff);a.equal(w.omitted,z.omitted);
 for(const bad of ['','null',rule.replace('seed','trial'),rule.replace('FINISHED','UNKNOWN'),rule.replace('accuracy','method')]){
   a.throws(()=>S.loadRule(data,bad));
 }
});

test('pair reports cover every selected row. User data stays plain in Markdown, SVG and CSV',()=>{
 const z=trial('method,seed,score,private\n"=SUM(A1:A5)",<script>,1,secret\n"B|<svg>",<script>,3,hidden');
 const svg=O.chart(z),md=O.report(z),csv=O.csv(z);
 a.doesNotMatch(svg,/<script>|<svg>/);a.match(svg,/&lt;script&gt;/);
 a.doesNotMatch(md,/<script>|<svg>|secret|hidden/);a.match(md,/B\\\|/);
 a.doesNotMatch(csv,/secret|hidden/);a.match(csv,/"'=SUM/);
 a.equal(I.parse(O.csv(trial())).rows.length,19);
 a.equal(I.parse(O.csv(trial())).rows[0].cells.at(-1),'1.6');
 a.equal(trial('method,seed,score\nA,1,-0.2\nB,1,-0.3').diff.mean,-0.1);
 a.equal(trial('method,seed,score\nA,1,1e-12\nB,1,0.4e-12').diff.mean,-6e-13);
 a.equal(O.chart(trial('method,seed,score\nA,1,2\nB,2,5')),'');
});

test('500 simulated run tables match an independent seed-by-seed calculation',()=>{
 let state=652934;
 const pick=n=>((state=(Math.imul(state,1664525)+1013904223)>>>0)>>>8)%n;
 for(let step=0;step<500;step++){
   const rows=[],valid=[],n=2+pick(28);
   for(let id=0;id<n;id++){
     const both=[];
     for(const side of ['A','B']){
       const count=id===0?1:pick(6)===0?0:pick(5)===0?2:1;
       const complete=[];
       for(let k=0;k<count;k++){
         const split=id&&pick(6)===0?'other':'test',ok=!id||pick(4)>0;
         const x=id&&pick(12)===0?'?':(pick(4001)-2000)/10;
         rows.push([side,id,split,ok?'ok':'error',x]);
         if(ok)complete.push({split,x});
       }
       if(complete.length===1&&typeof complete[0].x==='number')both.push(complete[0]);
     }
     if(both.length===2&&both[0].split===both[1].split)valid.push({id,d:both[1].x-both[0].x});
   }
   for(let i=rows.length-1;i>0;i--){
     const j=pick(i+1);[rows[i],rows[j]]=[rows[j],rows[i]];
   }
   const raw=['method,seed,split,status,score',...rows.map(r=>r.join(','))].join('\n');
   const z=trial(raw,{left:'A',right:'B'});
   a.deepEqual(z.pairs.map(p=>+p.key[0]).sort((a,b)=>a-b),valid.map(r=>r.id));
   a.equal(z.omitted,rows.length-2*valid.length);a.equal(z.wins,valid.filter(r=>r.d>0).length);
   const mean=valid.reduce((a,r)=>a+r.d,0)/valid.length;
   close(z.diff.mean,mean);
   if(valid.length>1)close(z.diff.sd,Math.sqrt(valid.reduce((a,r)=>a+(r.d-mean)**2,0)/(valid.length-1)));
   a.equal(z.records.filter(r=>r.reason).length,z.omitted);
 }
});
