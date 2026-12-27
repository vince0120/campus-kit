const {test}=require('node:test'),a=require('node:assert/strict');
const M=require('../docs/motion/kinematics.js'),Chart=require('../docs/motion/chart.js');
const src=M.source({type:'video',width:640,height:360,duration:2e6,size:1024});
const cfg={a:{x:100,y:300},b:{x:300,y:300},origin:{x:0,y:360},along:false,cm:100};
const pts=[0,33000,100000,147000,200000,300000,433000,800000,1000000,1300000,1850000].map(at=>{
 const t=at/M.us;
 return {at,request:at,kind:'pts',x:70+200*t,y:64+40*t*t,used:true};
});
const near=(x,y,e=1e-9)=>a.ok(Math.abs(x-y)<e,x+' vs '+y);
test('time order and duplicate presentations replace the old point at a frame',()=>{
 let list=M.insert([],pts[2],src);
 list=M.insert(list,pts[0],src);
 list=M.insert(list,{...pts[2],x:321,request:120000},src);
 a.equal(list.length,2);a.equal(list[1].x,321);a.deepEqual(list[0],pts[0]);
 a.throws(()=>M.insert(list,{...pts[0],x:-1},src));
 a.throws(()=>M.project(src,cfg,[pts[0],pts[0]],2));
 a.throws(()=>M.project(src,{...cfg,b:cfg.a},[],1));
});
test('variable frame timestamps, velocities and acceleration at a scale of 200 px/m',()=>{
 const z=M.analyze(M.project(src,cfg,pts,2));
 near(z.x.vel,1);near(z.y.vel,0);near(z.x.acc,0);near(z.y.acc,-.4);near(z.y.pos,1.48);
 near(z.y.r2,1);near(z.y.seAcc,0);near(z.y.rms,0);
 near(z.rows[6].vy,-.4*.433);near(z.rows[2].vx,1);
 const plain=M.analyze(M.project(src,{...cfg,a:null,b:null},pts,1));
 a.equal(plain.cal.unit,'px');near(plain.x.vel,200);a.equal(plain.x.acc,null);
 a.equal(M.fit([{t:0,y:.1},{t:1,y:.1},{t:2,y:.1}],'y',1).r2,null);
 a.equal(M.fit(pts.slice(0,2),'y',2),null);
});
test('rotating the reference line is invertible for 1000 orientations',()=>{
 for(let i=0;i<1000;i++){
   const angle=i*Math.PI/500;
   const origin={x:320,y:180},b={x:320+100*Math.cos(angle),y:180+100*Math.sin(angle)};
   const cal=M.measure({a:origin,b,along:true,cm:80,origin},src);
   const pt={x:i%640,y:i%360},round=cal.pixel(cal.world(pt));
   near(round.x,pt.x);near(round.y,pt.y);
   near(cal.world(b).x,.8);near(cal.world(b).y,0);
 }
});
test('excluded marks stay in exported data, not in the fit, with explicit estimated time',()=>{
 const q=pts.map((x,i)=>i===3?{...x,y:300,used:false}:i===5?{...x,kind:'seek'}:x);
 const entry=M.project(src,cfg,q,2),z=M.analyze(entry);
 near(z.y.acc,-.4);a.equal(z.chosen.length,10);a.ok(z.estimated);
 const csv=M.csv(entry).trim().split('\r\n');a.equal(csv.length,12);
 a.equal(csv[4].split(',')[4],'0');a.match(csv[6],/seek/);
 for(const v of ['x','y','xy','dy']){
   const svg=Chart.make(z,v,true);a.match(svg,/时间含近似值/);
   a.doesNotMatch(svg,/NaN|Infinity|<image|<script/);
 }
 const reduced=M.analyze(M.project(src,cfg,q.slice(0,3),2));a.equal(reduced.y.dof,0);a.equal(reduced.y.seAcc,null);
});
test('JSON round trip binds geometry, duration and frame cadence without names or media',()=>{
 const s=M.source({type:'series',width:900,height:540,count:600,fps:29.97,size:5000,filename:'private'});
 const records=Array.from({length:600},(_,i)=>({x:10,y:10,kind:'series',at:M.timeOf(i,s.fps),request:M.timeOf(i,s.fps),used:true}));
 const data=M.project(s,cfg,records,2);a.deepEqual(M.restore(data,s),data);a.doesNotMatch(JSON.stringify(data),/private/);
 a.throws(()=>M.restore(data,{...s,fps:30}));a.throws(()=>M.restore(data,{...s,size:5001}));
 a.throws(()=>M.restore({...data,points:[{...records[1],at:15}]}));
 a.throws(()=>M.restore({...data,points:[{...records[1],kind:'=6+1'}]}));
 a.throws(()=>M.restore({...data,points:[{...records[1],x:Infinity}]}));
 a.throws(()=>M.restore({...data,cfg:{...cfg,cm:-1}}));
});
test('standard error and acceleration agree with direct three-term least squares',()=>{
 const rows=[0,1,2,3,4].map((t,i)=>({t,y:[1,2,5,10,18][i]}));
 const result=M.fit(rows,'y',2);
 near(result.acc,16/7);near(result.seAcc,2*Math.sqrt((4/35)/2/14));
 near(result.vel,-13/35);near(result.pos,38/35);
});
