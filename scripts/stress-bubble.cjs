'use strict';
// Run with node scripts/stress-bubble.cjs. Only synthetic data, no files or network.
const S=require('../docs/bubble/scan'),T=require('../tests/bubble-fixture.cjs');
let seed=1413;
const r=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
const near=x=>x*(2*r()-1);
const groups=[{name:'standard',count:200,kw:.16,curve:5.8,shade:.36,noise:10},{name:'adverse',count:85,kw:.32,curve:16,shade:.58,noise:22}];
const stats=[];
for(const g of groups){
 const m={name:g.name,cases:g.count,ok:0,rejected:{},wrongAuto:0,correctAuto:0,abstain:0,flagged:0,reasons:0,manual:0,errors:[]};
 for(let i=0;i<g.count;i++){
   const t=Array.from({length:60},()=>['A','B','C','D','E','A','B','C','D','E','d','BE','','a','CE',''][Math.floor(r()*16)]);
   const sheet=T.plate(t);
   const cfg={w:1260,h:1260,angle:Math.PI*2*r(),scale:.47+.21*r(),px:near(g.kw),py:near(g.kw),curve:near(g.curve),noise:r()*g.noise,shade:r()*g.shade,mirror:i%5===4};
   const f=T.photo(sheet,cfg);let z;
   try{z=S.scan(f);}
   catch(e){
     m.rejected[e.message]=(m.rejected[e.message]||0)+1;
     try{S.scan(f,f.corners);m.manual++;}catch{}
     continue;
   }
   m.ok++;
   for(let j=0;j<60;j++){
     const q=z.rows[j],k=t[j],expected=!k?'empty':k.length===2?'multiple':k===k.toLowerCase()?'faint':'single';
     if(q.pick){
       if(q.pick===k)m.correctAuto++;else{
         m.wrongAuto++;if(m.errors.length<4)m.errors.push({cfg,index:j,expected:k,got:q.pick});
       }
     }else if(expected==='single')m.abstain++;
     else{m.flagged++;if(expected===q.reason)m.reasons++;}
   }
 }
 stats.push(m);console.log(JSON.stringify(m));
}
if(stats.some(m=>m.wrongAuto)||stats[0].ok!==groups[0].count||stats[0].abstain>20)process.exitCode=1;
