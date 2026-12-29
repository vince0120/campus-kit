'use strict';
// An edit decision list, not an audio file. No source names or samples.
const MendReport=(()=>{
 const L=typeof module==='undefined'?MendAlign:require('./align.js');
 const M=typeof module==='undefined'?MendMix:require('./mix.js');
 const W=typeof module==='undefined'?GapWave:require('../gap/wave.js');
 const schema='CampusKit-LecturePatch/1';
 const ok=(cond,k='sheet')=>{if(!cond)throw Error(k);};
 function csv(a,b,map,patches){
   const out=['A_start_ms,A_end_ms,B_start_ms,B_end_ms,relative_ppm,B_trim_ms,B_gain_dB,fade_ms,B_channel,A_first_frame,A_stop_frame'];
   for(const p of M.check(a,b,map,patches)){
     out.push([p.start,p.end,Math.round(M.clock(map,p.start,p)),Math.round(M.clock(map,p.end,p)),L.ppm(map),
       p.trim,p.gain,p.fade,p.channel,W.slice(a,p.start),W.slice(a,p.end)].join(','));
   }
   return out.join('\r\n')+'\r\n';
 }
 function state(a,b,automatic,points,patches){
   let marks=null,map;
   if(points!==null){
     map=L.manual(points,a.duration,b.duration);
     marks=points.map(({a,b})=>({a,b}));
   }else{
     map=automatic?.map;
     ok(map,'mark');
   }
   return {points:marks,map,patches:M.check(a,b,map,patches)};
 }
 async function save(a,b,automatic,points,patches){
   const data=state(a,b,automatic,points,patches);
   const [first,second]=await Promise.all([a,b].map(W.identity));
   return JSON.stringify({schema,first,second,...data},null,2)+'\n';
 }
 async function restore(a,b,automatic,text){
   ok(typeof text==='string'&&text.length<=262144);
   let doc;
   try{doc=JSON.parse(text);}catch{throw Error('sheet');}
   ok(doc?.schema===schema&&doc.map);
   ok(doc.first===await W.identity(a)&&doc.second===await W.identity(b),'wrongSource');
   const data=state(a,b,automatic,doc.points,doc.patches);
   ok(Number.isFinite(doc.map.offset)&&Number.isFinite(doc.map.speed)&&
     Math.abs(doc.map.offset-data.map.offset)<.05&&Math.abs(doc.map.speed-data.map.speed)<1e-8,'changed');
   return data;
 }
 return {csv,save,restore};
})();
if(typeof module!=='undefined')module.exports=MendReport;
