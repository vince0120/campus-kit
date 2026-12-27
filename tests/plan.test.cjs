const test=require('node:test'),a=require('node:assert/strict');
const T=require('../docs/plan/terms.js'),S=require('../docs/plan/search.js');
const C=require('../docs/shared/calendar.js'),K=require('../docs/shared/common.js');
const cfg={start:'2027-03-01',weeks:16,gap:40,early:'09:00',priority:'early'};
const raw='数学 A 周一 8:00-9:40 单周 东\n数学 A 周四 13:00-14:00 双周 西\n外语 B 周一 8:00-9:40 双周 西';
test('Chinese week notation, period boundaries, tabular paste and course grouping',()=>{
 a.deepEqual(T.parseWeeks('第1至8周（双）、９，11~12',16),[2,4,6,8,9,11,12]);
 a.deepEqual(T.parseWeeks('单周',3),[1,3]);a.equal(T.parseDay('星期天'),7);
 for(const s of ['0','3-2','1-17','1-2,4-','2单'])a.throws(()=>T.parseWeeks(s,16));
 for(const s of ['24:00','1:0','20:60','-1:00'])a.throws(()=>T.clock(s));
 a.equal(T.clock('24:00',true),1440);
 a.throws(()=>T.prepare('A B 周一 7:00-7:00 全周',cfg),/第 1 行/);
 a.throws(()=>T.prepare(raw,{...cfg,start:'2027-03-02'}),/周一/);
 const p=T.prepare('课程\t班号\t星期\t时间\t周次\n'+raw+'\n插 花\t3\t星期五\t20:00 至 24:00\t1-2\t东\t教 203',cfg);
 a.equal(p.groups.length,3);a.equal(p.sections[0].slots.length,16);
 a.equal(p.sections[2].lessons[0].room,'教 203');
 const r=S.solve(p);
 a.equal(r.total,1);a.equal(r.best[0].stats.days,26);a.equal(r.best[0].stats.early,16);
 a.equal(r.best[0].picks.length,3);
});
test('an exact campus buffer passes, a shortfall fails, overlap always fails',()=>{
 const first='课 1 一 08:00-09:20 * 东\n';
 const plan=(time,campus='西')=>S.solve(T.prepare(first+'实验 甲 周一 '+time+' 每周 '+campus,cfg));
 a.equal(plan('10:00-11:40').total,1);
 const conflict=plan('09:59-11:40').conflict;
 a.deepEqual(conflict.names,['课','实验']);
 a.match(T.describe(conflict.examples[0],cfg),/2027-03-01.*39 分钟.*40 分钟/);
 for(const site of ['线上','东','-'])a.equal(plan('09:20-10:00',site).total,1);
 a.equal(plan('09:19-09:32','东').total,0);
 const bad=T.prepare(raw+'\n数学 A 一 8:30-10:10 3 东',cfg);
 a.equal(bad.self.get(0).kind,'overlap');a.deepEqual(S.solve(bad).conflict.names,['数学']);
});
test('make-up dates follow the original week, replace the destination and round trip as actual instants',()=>{
 const setting={...cfg,exceptions:'2027-03-01 休\n2027-03-14 2027-03-01'};
 const p=T.prepare(raw+'\n体育 羽毛球 日 20:00-21:30 每周 西',setting);
 const result=S.solve(p);a.equal(result.total,1);
 const events=T.calendar(result.best[0],'abcd',10);
 a.equal(events.length,39);a.equal(new Set(events.map(e=>e.id)).size,events.length);
 const date14=events.filter(x=>K.date(x.start)==='2027-03-14');
 a.equal(date14.length,1);a.match(date14[0].note,/原第 1 周周一/);
 a.ok(events.every(x=>K.date(x.start)!=='2027-03-01'));
 const back=C.readCalendar(C.calendar(events),p.cfg.first,p.cfg.stop);
 a.equal(back.skipped,0);a.deepEqual(back.events,events.map(({start,end})=>({start,end})));
 const changed=T.prepare(raw,setting,date14);a.equal(changed.self.get(0).kind,'busy');
 a.equal(S.solve(changed).total,0);
 for(const exceptions of ['2027-02-28 休','2027-03-03 休\n2027-03-03 休'])a.throws(()=>T.prepare(raw,{...cfg,exceptions}));
 a.equal(T.prepare('体育 A 日 20:00-21:30 2',setting).self.get(0).kind,'empty');
});
test('three courses competing for two slots need a joint explanation',()=>{
 const text=['甲','乙','丙'].map(k=>k+' 1 周一 08:00-09:00 每周\n'+k+' 2 周三 08:00-09:00 每周').join('\n')+'\n丁 3 四 11:00-12:00 单周';
 const p=T.prepare(text,cfg);
 const r=S.solve(p);
 a.equal(r.total,0);a.equal(r.conflict.minimal,true);
 a.deepEqual(r.conflict.names.sort(),['甲','乙','丙'].sort());
 for(const name of r.conflict.names)a.equal(S.solve(p,new Map([[name,-1]])).total,2);
 a.equal(S.solve(p,new Map([['甲',0],['乙',-1]])).total,1);
 a.throws(()=>S.solve(p,new Map([['甲',3]])));
 const limited=S.solve(p,new Map(),{nodes:2});a.equal(limited.complete,false);a.equal(limited.conflict,null);
 const capped=S.solve(p,new Map([['甲',-1]]),{work:1});a.equal(capped.complete,false);a.equal(capped.conflict,null);
});
test('JSON restore revalidates settings, section IDs, private interval-only data and locks',()=>{
 const start=K.midnight(cfg.start),busy=[{start,end:start+8*3600000,title:'private'}];
 const project=T.project(raw,cfg,busy,new Map([['数学',0]]),'0102030405060708',11);
 a.ok(!JSON.stringify(project).includes('private'));
 const r=T.restore(JSON.parse(JSON.stringify(project)));a.equal(r.shownWeek,11);
 a.equal(S.solve(r.p,r.locks).total,1);
 for(const edit of [{uid:'<img>'},{busy:[{start:7,end:2}]},{locks:[['数学',1]]},{shownWeek:19},{text:false}]){
   a.throws(()=>T.restore({...project,...edit}));
 }
});
test('independent enumeration of 300 small timetables, all four ranking preferences',()=>{
 let seed=7001;const rand=n=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed%n;};
 for(let i=0;i<300;i++){
   const groups=[],lines=[],count=2+rand(5),gap=rand(4)*15;
   const priority=['early','days','travel','idle'][i%4];
   for(let j=0;j<count;j++){
     const options=[],classes=1+rand(3);
     for(let k=0;k<classes;k++){
       const day=1+rand(3),from=480+rand(5)*30,to=from+15*(1+rand(4)),site=['北区','南区'][rand(2)];
       options.push({day,from,to,site,id:lines.length});
       lines.push('课'+j+' '+k+' '+day+' '+K.time(from)+'-'+K.time(to)+' 1 '+site);
     }
     groups.push(options);
   }
   const candidates=groups.reduce((a,b)=>a.flatMap(x=>b.map(y=>[...x,y])),[[]]);
   const expected=[];
   for(const candidate of candidates){
     const ids=candidate.map(x=>x.id);
     candidate.sort((a,b)=>a.day-b.day||a.from-b.from);
     let valid=true,travel=0,idle=0;
     for(let j=1;j<candidate.length;j++){
       const x=candidate[j-1],y=candidate[j];
       if(x.day!==y.day)continue;
       const minutes=y.from-x.to;
       if(minutes<(x.site===y.site?0:gap)){valid=false;break;}
       if(x.site!==y.site)travel++;
       idle+=minutes;
     }
     if(!valid)continue;
     const stats={travel,idle,early:candidate.filter(x=>x.from<540).length,days:new Set(candidate.map(x=>x.day)).size};
     expected.push({ids,stats,order:[stats[priority],stats.days,stats.early,travel,idle,...ids]});
   }
   expected.sort((a,b)=>{for(let j=0;j<a.order.length;j++)if(a.order[j]!==b.order[j])return a.order[j]-b.order[j];return 0;});
   const r=S.solve(T.prepare(lines.join('\n'),{...cfg,priority,gap}));
   a.equal(r.complete,true);a.equal(r.total,expected.length);
   a.deepEqual(r.best.map(x=>({ids:x.picks.map(z=>z.id),stats:x.stats})),expected.slice(0,6).map(({ids,stats})=>({ids,stats})));
 }
});
