'use strict';
// Read wide, 24-hour station tables from stdin. Use a documented
// deterministic width metric rather than claiming pixel measurements.
const a=require('node:assert/strict'),fs=require('node:fs');
const D=require('../docs/lines/data'),S=require('../docs/lines/shape');
const days=JSON.parse(fs.readFileSync(0,'utf8'));
const demo=D.parse(D.read(require('../docs/lines/example').air(true).raw));
for(const g of demo.series){
 a.deepEqual(g.points.map(p=>p.y),days['2016-02-29'][g.name]);
 a.deepEqual(g.points.map(p=>p.x),Array.from({length:24},(_,i)=>i));
}
for(const size of ['paper','narrow']){
 const stats={size,days:0,unobserved:0,early:0,ties:0,raw:0,rawDays:0,overlap:0,cross:0,paths:0,points:0,gaps:0,paperGrowth:0};
 let high=0;
 for(const [day,stations] of Object.entries(days)){
   const names=Object.keys(stations);
   const cols=Object.values(stations);
   const raw=Array.from({length:24},(_,i)=>[i,...cols.map(v=>v[i])].join(','));
   raw.unshift(['hour',...names].join(','));
   const d=D.parse(D.read(raw.join('\n')));
   const m=S.model(d,{size,title:day,x:'Hour',y:'PM2.5'});
   const r=m.report;
   stats.days++;stats.raw+=r.raw;stats.rawDays+=+(r.raw>0);stats.unobserved+=d.empty.length;
   stats.ties+=r.ties;stats.overlap+=r.overlap;stats.cross+=r.cross;
   stats.paperGrowth+=+(m.height>S.sizes[size].base);
   high=Math.max(m.height,high);
   for(let i=0;i<m.placed.length;i++){
     const label=m.placed[i];
     if(i)a.ok(m.placed[i-1].bottom+m.gap<=label.top+1e-5);
     a.ok(label.top>=m.start-1e-5&&label.bottom<=m.start+m.inner+1e-5);
   }
   for(const g of d.series){
     const ys=stations[g.name],f=m.frame[g.id];
     const expected=[];
     let current=null;
     for(let h=0;h<24;h++){
       if(ys[h]===null){current=null;continue;}
       if(!current){current=[];expected.push(current);}
       current.push(ys[h]);
     }
     a.deepEqual(g.segments.map(line=>line.map(v=>v.y)),expected);
     a.equal(g.edge,ys[23]!==null);
     if(!g.edge)stats.early++;
     a.equal(expected.length,f.paths.length);
     stats.paths+=expected.length;stats.gaps+=expected.length-1;
     for(const [i,segment] of g.segments.entries()){
       stats.points+=segment.length;
       for(const [j,p] of segment.entries()){
         const out=f.paths[i].points[j];
         a.ok(Math.abs((out.x-m.left)/(m.right-m.left)*23-p.x)<1e-7);
         const recovered=m.scale.hi-(out.y-f.top)/m.inner*(m.scale.hi-m.scale.lo);
         a.ok(Math.abs(recovered-p.y)<1e-7);
       }
     }
   }
 }
 console.log(JSON.stringify({...stats,high}));
}
