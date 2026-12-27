'use strict';
const test=require('node:test'),a=require('node:assert/strict');
const M=require('../docs/credits/model.js'),A=require('../docs/credits/solve.js'),IO=require('../docs/credits/io.js');
const group=(id,units,count,kind='one',members=[])=>({id,name:id,units,count,kind,members});
const row=(code,units,eligible=[],status='pass')=>({code,name:'Course '+code,units,eligible,status,lock:'',chosen:true});

test('credits separate actual, current projection and selected courses, including exact fractional units',()=>{
 const p=M.example(),z=A.analyze(p);
 a.deepEqual(z.stages.map(s=>s.total),[1250,1500,1750]);
 a.deepEqual(z.stages.map(s=>s.missing),[['CS205'],[],[]]);
 const r=z.stages[2];
 a.equal(r.need,0);a.equal(r.groups[2].need,150);a.equal(r.ok,false);
 a.equal(r.groups[4].savedUnits,900);a.equal(r.groups[4].units,1500);
 a.equal(r.groups[4].count,5);
 a.equal(r.results.has('M103'),false);a.equal(r.results.has('GE203'),false);
 p.courses.find(c=>c.code==='GE203').chosen=true;
 a.equal(A.analyze(p).stages[2].ok,true);
 p.courses[2].lock='base';
 a.equal(A.analyze(p).stages[2].groups[1].need,50);
 a.equal(M.units('３．２５'),325);a.equal(M.units('0.1')+M.units('0.20'),30);
 for(const s of ['0.001','Infinity','','+1','0x10','1e1',-1])a.throws(()=>M.units(s));
});

test('credits indivisible assignments, movable classifications, parallel checks and unions',()=>{
 const p=M.empty('Undergrad',400);
 p.modules=[group('A',200,1),group('B',200,1),group('S',100,1,'also'),group('all',400,2,'union',['A','B','S'])];
 p.courses=[row('X',200,['A','B','S']),row('Y',200,['A'],'active')];
 let z=A.analyze(p);
 a.equal(z.stages[0].results.get('X').one,'A');
 a.equal(z.stages[1].results.get('X').one,'B');
 a.deepEqual(z.stages[1].moved,[{code:'X',was:'A',now:'B'}]);a.deepEqual(z.stages[2].moved,[]);
 a.equal(z.stages[0].groups[3].units,200);a.equal(z.stages[1].groups[3].units,400);a.ok(z.stages[1].ok);
 p.courses=[row('X',400,['A','B','S'])];
 z=A.analyze(p);a.equal(z.stages[0].need,0);a.equal(z.stages[0].groups[3].fewer,1);
 a.equal(z.stages[0].objective[0],2);
 a.equal(z.stages[0].groups[0].units+z.stages[0].groups[1].units,400);
 a.equal(A.analyze(M.empty()).stages[0].ok,false);
});

test('credits codes are normalized without guessing relationships between different courses',()=>{
 const p=M.empty('Test',0);
 p.required=['ｃｓ００１','cs001','PE2'];p.courses=[row('CS001',0),{...row('PE2',200,[],'fail'),name:'Course CS001'}];
 let z=A.analyze(p);
 a.deepEqual(z.p.required,['CS001','PE2']);a.deepEqual(z.stages[0].missing,['PE2']);
 a.equal(z.stages[0].count,1);a.deepEqual(z.similar,[]);
 p.courses[1].status='active';z=A.analyze(p);a.deepEqual(z.similar,[['CS001','PE2']]);
 a.ok(z.stages[1].ok);a.equal(z.stages[1].total,200);
 a.throws(()=>A.analyze({...p,courses:[...p.courses,row('ｃｓ００１',200)]}),/重复/);
 const x=M.example();
 x.courses[0].lock='lab';a.throws(()=>M.validate(x),/锁定/);
 x.courses[0].lock='';x.modules.at(-1).members=['major','base'];a.throws(()=>M.validate(x),/汇总/);
 a.throws(()=>IO.restore('{"schema":"wrong"}'));
 a.throws(()=>M.validate({...M.empty(),courses:[row('x',200,[],'constructor')]}));
});

test('credits table imports align aliases, ignore irrelevant columns, consolidate consistent retakes, or reject the conflicting row',()=>{
 const p=M.example();
 a.deepEqual(IO.parse(p,IO.csv(p),false).p,p);
 a.equal(IO.restore(IO.serialize(p,true)).courses.length,0);
 a.deepEqual(IO.restore(IO.serialize(p)),p);
 const text=['课程代码\t课程名称\t学分\t修读状态\t课程模块\t姓名',
   'cs0001\t计算方法\t2.25\t未通过\t专业选修|实践能力\tDo not store',
   'ＣＳ０００１\t计算方法\t2.25\t已通过\t实践能力|专业选修\tDo not store',
   'cs0001\t计算方法\t2.25\t在修\t专业选修|实践能力\tDo not store'].join('\n');
 const z=IO.parse(p,text,false);a.deepEqual(z.repeated,['CS0001']);a.equal(z.p.courses.length,1);
 a.equal(z.p.courses[0].status,'pass');a.equal(z.p.courses[0].units,225);
 a.doesNotMatch(JSON.stringify(z.p),/Do not store/);a.deepEqual(z.ignored,['姓名']);
 a.throws(()=>IO.parse(p,text.replace('2.25','2.5')),/第 3 行/);
 a.throws(()=>IO.parse(p,text.replace('未通过','未确认')),/状态/);
 a.throws(()=>IO.parse(p,text.replace('专业选修','专业课合计')),/模块/);
 a.throws(()=>IO.parse(p,text.replace('未通过','不计入')),/计入/);
 a.throws(()=>IO.parse(p,'课号,课程名,学分\nC1,测试,3'),/状态/);
 a.throws(()=>IO.parse(p,text.replace('修读状态','课号')),/多个/);
 p.courses[0].name='=SUM(1,2)';
 a.match(IO.csv(p),/"'=SUM/);
});

test('credits caps apply to complicated cases and never turn a tentative classification into extra credits',()=>{
 const p=M.empty('Test',5000);
 p.modules=Array.from({length:5},(_,i)=>group('g'+i,800,3));
 p.courses=Array.from({length:12},(_,i)=>row('r'+i,200,p.modules.map(m=>m.id)));
 const z=A.analyze(p,{steps:2,width:1});
 a.ok(z.stages[0].limited);
 a.equal(z.stages[0].groups.reduce((s,g)=>s+g.units,0),2400);
 a.equal(z.stages[0].ok,false);a.match(IO.report(z),/搜索上限/);
 for(const s of z.stages)for(const c of s.rows)a.ok(c.eligible.includes(s.results.get(c.code).one));
});

test('600 generated plans agree with exhaustive course assignments for all three projections',()=>{
 let seed=14785;
 const pick=m=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)>>>8)%m;
 for(let turn=0;turn<600;turn++){
   const p=M.empty('trial',pick(25)*25);
   const ids=Array.from({length:2+pick(3)},(_,i)=>'m'+i);
   const cons=(id,kind,members)=>group(id,25+pick(12)*25,pick(3),kind,members);
   p.modules=ids.map(id=>cons(id,'one'));
   p.modules.push(cons('cross','also'),cons('top','union',[ids[0],ids[1],'cross']));
   p.courses=Array.from({length:1+pick(7)},(_,i)=>{
     const possible=ids.filter(()=>pick(3)>0),also=pick(2)?['cross']:[];
     const c=row('T'+i,pick(10)*25,[...possible,...also],['pass','pass','active','plan','fail'][pick(5)]);
     if(possible.length&&pick(5)===0)c.lock=possible[pick(possible.length)];
     c.chosen=pick(3)!==0;return c;
   });
   const z=A.analyze(p);
   for(const s of z.stages){
     const rows=p.courses.filter(c=>c.status==='pass'||c.status==='active'&&s.level>0||c.status==='plan'&&c.chosen&&s.level===2);
     let expected=null;
     const credits=Array(p.modules.length).fill(0),counts=credits.slice();
     function search(i){
       if(i===rows.length){
         const score=[0,0,0];
         p.modules.forEach((g,j)=>{
           const x=Math.max(0,g.units-credits[j]),y=Math.max(0,g.count-counts[j]);
           if(x||y)score[0]++;score[1]+=x;score[2]+=y;
         });
         if(!expected||score[0]<expected[0]||score[0]===expected[0]&&
           (score[1]<expected[1]||score[1]===expected[1]&&score[2]<expected[2]))expected=score;
         return;
       }
       const c=rows[i],choices=c.lock?[c.lock]:ids.filter(x=>c.eligible.includes(x));
       if(!choices.length)choices.push(null);
       for(const id of choices){
         const hit=[];
         if(id)hit.push(ids.indexOf(id));
         if(c.eligible.includes('cross'))hit.push(ids.length);
         if(hit.some(i=>i<2||i===ids.length))hit.push(ids.length+1);
         for(const j of hit){credits[j]+=c.units;counts[j]++;}
         search(i+1);
         for(const j of hit){credits[j]-=c.units;counts[j]--;}
       }
     }
     search(0);
     a.equal(s.limited,false);a.deepEqual(s.objective,expected);a.equal(s.total,rows.reduce((n,x)=>n+x.units,0));
     a.equal(s.count,rows.length);
   }
 }
});
