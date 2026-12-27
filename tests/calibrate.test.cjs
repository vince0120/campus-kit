'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const C=require('../docs/calibrate/math.js'),R=require('../docs/calibrate/records.js'),X=require('../docs/changes/workbook.js');
const model=(example='linear')=>R.models(R.demo(example).standards)[0].model;
const close=(a,b,eps=1e-10)=>assert.ok(Number.isFinite(a)&&Math.abs(a-b)<=eps*Math.max(1,Math.abs(b)),a+' ≠ '+b);
const simple=(ys,xs)=>C.fit(ys.map((y,i)=>({x:xs?xs[i]:i,y})));
test('F and t include extreme tails, half-integer shapes and large degrees of freedom',()=>{
 close(C.critical(1),12.706204736432095);
 close(C.critical(16),2.11990529922101);
 close(C.fTail(1e-8,1,9999),.9999202135389387,1e-13);
 close(C.fTail(1,6,6),.5);
 close(C.fTail(1,11998,11998),.5);
 assert.equal(C.fTail(0,3,8),1);assert.equal(C.fTail(Infinity,3,8),0);
 assert.throws(()=>C.fTail(1,-4,1),/degrees/);
});
test('known calibration and exact inverse of a fresh three-reading prediction interval',()=>{
 const m=model(),r=C.inverse(m,[235,238,235],5);
 close(m.a,24.873015873);close(m.b,42.0142857143);close(m.r2,.9998249484243678);
 close(m.test.F,.245079365079368);close(m.test.p,.907158416598844);
 close(r.mean,236);close(r.point,5.025123729646);
 close(r.interval[0],4.96175079752987);close(r.interval[1],5.08849913286291);
 close(C.prediction(m,r.interval[0],3).upper,r.mean);
 close(C.prediction(m,r.interval[1],3).lower,r.mean);
 close(m.ss,m.test.pure+m.test.lack);
 close(m.rows.reduce((a,row)=>a+row.leverage,0),2);
 close(m.rows.reduce((a,row)=>a+row.resid,0),0);
 assert.equal(r.contains,true);assert.equal(C.inverse(m,[235,238,235],4).contains,false);
 assert.ok(C.inverse(m,[236]).interval[0]<r.interval[0]);
 assert.equal(C.inverse(m,[236],-1).contains,null);
 assert.equal(C.inverse(m,[236],-1).refFar,true);
});
test('high R squared can conceal curvature, even with the same slope',()=>{
 const f=model('curve');
 close(f.b,model().b);assert.ok(f.r2>.999);close(f.test.p,.004043966110199076);
 assert.equal(f.reason,'misfit');assert.equal(C.inverse(f,[236]).interval,null);
 const [forward,back]=R.models(R.demo('both').standards);
 const pair=C.compare(forward.model,back.model);
 assert.equal(pair.unmatched,0);assert.equal(pair.peak.x,6);close(pair.peak.diff,12);assert.equal(pair.paired.length,6);
 const overlap=C.compare(forward.model,simple([70,90,130],[5,6,9]));
 assert.equal(overlap.unmatched,7);assert.equal(overlap.paired.length,1);
});
test('negative response, unit changes and large offsets preserve the inverse limits',()=>{
 const m=model(),r=C.inverse(m,[236,236]),offset=1e8;
 const f=C.fit(m.rows.map(p=>({x:offset+p.x*1.25,y:1e6-2*p.y})));
 const inv=C.inverse(f,[1e6-472,1e6-472]);
 close(f.b,-2*m.b/1.25);close(f.test.p,m.test.p);
 close(inv.point-offset,1.25*r.point,1e-8);
 for(let i=0;i<2;i++)close(inv.interval[i]-offset,1.25*r.interval[i],1e-8);
 assert.equal(C.inverse(m,[26]).reason,'edge');
 assert.equal(C.inverse(m,[600]).reason,'outside');
 assert.equal(C.inverse(m,[600]).interval,null);
 assert.equal(C.inverse(m,[600]).far,true);
});
test('singular, exact, weak and unreplicated series are distinguished',()=>{
 assert.throws(()=>simple([1,2]),/count/);
 assert.throws(()=>simple([1,2,3],[5,5,5]),/levels/);
 assert.equal(simple([5,5,5]).r2,null);
 for(const ys of [[1,0,1],[5,5,5],[1e29,1e29,1e29]]){
   const f=simple(ys);
   assert.equal(f.reason,'flat');assert.equal(C.inverse(f,[4]).point,null);
 }
 const weak=simple([0,3,1,2]);assert.equal(weak.reason,'weak');
 assert.equal(C.inverse(weak,[1.2]).interval,null);
 const exact=simple([5,12,19]);
 assert.equal(exact.reason,'exact');assert.equal(C.inverse(exact,[8]).interval,null);
 assert.equal(simple([1,1,10,10,18,18],[1,1,2,2,3,3]).reason,'noScatter');
 const two=simple([1,2,19,20],[0,0,1,1]);assert.equal(two.test.why,'twoLevels');
 assert.equal(two.test.p,null);assert.ok(C.inverse(two,[10]).interval);
 assert.equal(simple([1,20,40]).test.why,'noRepeats');
 assert.throws(()=>C.inverse(exact,[]),/numbers/);
 assert.throws(()=>C.inverse(exact,[Infinity]),/numbers/);
 assert.throws(()=>C.inverse(exact,[NaN]),/numbers/);
});
test('wide and long input, line addresses, blank repeats and genuine source errors',()=>{
 const raw=X.delimited('Metadata\n标准值(mm),读数1,读数2,组,other\n0,23,27,P,skip\n2,109,107,P\n4,191,,P');
 const plan=R.table(raw,'standard',1);
 assert.deepEqual(plan.roles,['x','y','y','series','skip']);
 assert.throws(()=>R.importRows(plan,plan.roles),/ack/);
 const d=R.importRows(plan,plan.roles,true);
 assert.equal(d.metadata.blank,1);assert.equal(d.points.length,5);
 assert.equal(d.points[0].line,3);assert.equal(d.points.at(-1).col,1);
 assert.equal(R.models(d)[0].model.test.df2,2);
 raw.bad.set(3,[4]);R.importRows(plan,plan.roles,true);
 raw.bad.set(3,[1]);assert.throws(()=>R.importRows(plan,plan.roles,true),e=>e.at==='B3'&&e.code==='unread');
 const noHead=R.table(X.delimited('10,19\n20,38\n30,62'),'standard',0,false);
 assert.equal(R.importRows(noHead,noHead.roles).points.length,3);
 assert.throws(()=>R.importRows(noHead,['y','y']),/roles/);
 const named=R.table(X.delimited('id,series,x,y,pick_x_px,pick_y_px,image_id\n1,T,1,4,1,1,x'),'standard');
 assert.equal(named.digitized,true);assert.deepEqual(named.roles,['skip','series','x','y','skip','skip','skip']);
});
test('repeated sample IDs group only compatible references and numeric syntax is strict',()=>{
 const parse=s=>{const p=R.table(X.delimited('编号,电压,核查值\n'+s),'sample');return R.importRows(p,p.roles,true);};
 const result=parse('A,３.５,\nA,−2.5,7\nB,1e−2,0');
 assert.equal(result.samples.length,2);assert.equal(result.samples[0].ref,7);
 assert.equal(result.samples[1].ref,0);assert.equal(result.samples[1].values[0].y,.01);
 assert.throws(()=>parse('A,5,3\nA,6,4'),/different/);
 assert.throws(()=>parse('A,,2'),/empty/);
 for(const v of ['1e-999','Infinity','3.0 mV','0xff','12%','=2+2','1e31','1e-31'])assert.throws(()=>R.number(v),/numeric/);
});
test('backup is recomputed, invalid metadata rejected, quotes and tabs round-trip',()=>{
 const data=R.demo('both');data.unknowns.samples[0].id='A "quote"';
 const again=R.restore(R.save(data));
 assert.deepEqual(again,data);
 for(const mode of ['sample','standard']){
   const p=R.table(X.delimited(R.tsv(data,mode)),mode);
   const z=R.importRows(p,p.roles);
   if(mode==='sample')assert.equal(z.samples[0].id,data.unknowns.samples[0].id);
   else assert.deepEqual(R.models(z).map(a=>a.model.test.F),R.models(data.standards).map(a=>a.model.test.F));
 }
 for(const mutate of [d=>d.current=7,d=>d.standards.points[0].x=null,d=>d.unknowns.samples[0].values=[],
   d=>d.unknowns.samples[1].id=d.unknowns.samples[0].id,d=>d.standards.metadata.skipped=-1,d=>d.labels.xUnit='a\tb']){
   const d=R.demo();mutate(d);assert.throws(()=>R.restore(R.save(d)));
 }
});
