const test=require('node:test'),assert=require('node:assert/strict');
const R=require('../docs/rota/solver.js'),K=require('../docs/shared/common.js'),C=require('../docs/shared/calendar.js');
const create=(days=14,names=['乔','林','许','周'])=>R.create('宿舍卫生','2026-12-28',days,names);
const cost=(c,people,changes)=>{
 const a=people.reduce((sum,p)=>sum+(p.count+p.past)**2,0);
 const b=people.reduce((sum,p)=>sum+p.weekends**2,0);
 return c.stable?[changes,a,b]:[a,b,changes];
};
test('unconstrained four-person two-week rota covers each day and all weekends fairly',()=>{
 const c=create(),out=R.solve(c);
 assert.deepEqual(out.people.map(p=>p.count).sort(),[3,3,4,4]);
 assert.deepEqual(out.people.map(p=>p.weekends),[1,1,1,1]);
 assert.equal(out.gaps,0);assert.equal(out.consecutive,0);
 assert.deepEqual(R.solve(c),out);
});
test('leave, fixed weekly availability, skips and locks are hard constraints',()=>{
 const c=create();c.people[0].away=['2026-12-29'];c.people[1].off=[2];c.skips=['2026-12-31'];
 c.locks={'2026-12-30':'许','2026-12-29':'乔'};
 const r=R.solve(c);
 assert.equal(r.gaps,1);assert.equal(r.days[1].who,'');assert.equal(r.days[2].who,'许');
 assert.equal(r.days[3].skip,true);assert.ok(!r.days[1].options.includes('林'));
 assert.throws(()=>R.snapshot(r));assert.throws(()=>R.events(c,r));
 delete c.locks['2026-12-29'];
 assert.equal(R.solve(c).gaps,0);
});
test('all absent days are explicitly left open and a holiday is not a gap',()=>{
 const c=create(7,['甲','乙']);
 c.people.forEach(p=>p.off=[0,6]);c.skips=['2027-01-03'];
 const out=R.solve(c);
 assert.equal(out.gaps,1);assert.equal(out.days[5].issue,'全员请假');assert.equal(out.days[6].issue,'');
});
test('past contributions compensate and stable mode minimizes changed days',()=>{
 const c=create(6,['甲','乙','丙']);
 c.old=R.snapshot(R.solve(c));
 c.people[0].past=5;
 const fair=R.solve(c);assert.equal(fair.people[0].count,0);
 c.stable=true;assert.equal(R.solve(c).changes,0);
 const target=c.people.find(x=>x.name===c.old[c.start]);target.away.push(c.start);
 const changed=R.solve(c);
 assert.equal(changed.changes,1);
 assert.notEqual(changed.days[0].who,target.name);
 assert.equal(R.summary(c,changed,true).split('\n').length,3);
 assert.ok(!R.summary(c,changed,true).includes('请假'));
});
test('independent brute force checks lexicographic optimum on 200 small schedules',()=>{
 let seed=1049;const random=n=>(seed=seed*48271%2147483647)%n;
 for(let step=0;step<200;step++){
   const c=create(1+random(7),['M','N','O']);c.stable=step%2===0;
   c.start='2027-01-01';
   const people=c.people.map(p=>({...p,count:0,weekends:0}));
   for(let i=0;i<3;i++)c.people[i].past=people[i].past=random(4);
   for(let j=0;j<c.days;j++){
     const d=K.addDay(c.start,j);c.old[d]=people[random(3)].name;
     for(const p of c.people)if(random(5)===0)p.away.push(d);
     if(!random(6))c.skips.push(d);
     else if(!random(6))c.locks[d]=people[random(3)].name;
   }
   let best=null;
   const better=(x,y)=>x[0]<y[0] || (x[0]===y[0]&&(x[1]<y[1] || (x[1]===y[1]&&x[2]<y[2])));
   function search(j,delta){
     if(j===c.days){const v=cost(c,people,delta);if(!best||better(v,best))best=v;return;}
     const d=K.addDay(c.start,j);
     const allowed=people.filter(p=>!p.away.includes(d)&&(!c.locks[d]||p.name===c.locks[d]));
     if(!allowed.length||c.skips.includes(d)){search(j+1,delta+1);return;}
     const w=Number([0,6].includes(K.weekday(d)));
     for(const p of allowed){p.count++;p.weekends+=w;search(j+1,delta+Number(p.name!==c.old[d]));p.count--;p.weekends-=w;}
   }
   search(0,0);
   const out=R.solve(c);
   assert.deepEqual(cost(c,out.people,out.changes),best,JSON.stringify(c));
 }
});
test('calendar only contains the selected person, not absence details',()=>{
 const c=create();c.clock='23:45';
 const out=R.solve(c),events=R.events(c,out,'乔');
 const text=C.calendar(events);
 assert.ok(events.every(e=>e.end-e.start===1800000));
 assert.ok(text.includes('T154500Z'));assert.ok(!text.includes('林'));assert.ok(!text.includes('请假'));
});
test('JSON import rejects invalid combinations and keeps documented fields only',()=>{
 const c=create();const wrap=config=>JSON.stringify({format:'campus-rota-1',config});
 assert.deepEqual(R.restore(wrap({...c,other:'ignored'})),c);
 assert.throws(()=>R.restore(wrap({...c,days:43})));
 assert.throws(()=>R.restore(wrap({...c,people:[{name:'A'},{name:'A'}]})));
 assert.throws(()=>R.validate({...c,skips:[c.start],locks:{[c.start]:'乔'}}));
 assert.throws(()=>R.validate({...c,people:[{name:'Q',past:-1}]}));
});
