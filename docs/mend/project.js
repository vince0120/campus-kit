'use strict';
// Pure project transitions. Loading a new pair or replacing its clock is
// explicit. Drafts never enter WAV output until a patch is committed.
const MendProject=(()=>{
 const L=typeof module==='undefined'?MendAlign:require('./align.js');
 const M=typeof module==='undefined'?MendMix:require('./mix.js');
 const same=(x,y)=>x&&y&&['start','end','gain','trim','fade','channel'].every(k=>x[k]===y[k]);
 const cap=(v,lo,hi)=>Math.min(hi,Math.max(lo,v));
 function refresh(s){
   const base=s.map?L.suggest(s.a,s.b,s.map,L.limits(s.a,s.b,s.soft)):[];
   s.candidates=base.filter(p=>s.saved.every(q=>M.gap(p,q))).sort((x,y)=>y.active-x.active||x.start-y.start);
   return s;
 }
 function edit(s,patch,editing=null){
   s.patch={...patch};s.editing=editing;s.edited=false;
 }
 function select(s,row){
   edit(s,M.newPatch(s.a,s.b,row.start,row.end));
 }
 function initial(s){
   if(!s.map){s.patch=null;s.editing=null;s.edited=false;return;}
   if(s.candidates.length)select(s,s.candidates[0]);
   else if(s.saved.length)edit(s,s.saved[0],s.saved[0]);
   else{
     const {start,end}=L.overlap(s.map,s.a.duration,s.b.frames*1000/s.b.rate);
     select(s,{start:start+1,end:Math.min(start+3001,end-1)});
   }
 }
 function create(a,b,automatic,sample=false,names=[]){
   const s=refresh({a,b,automatic,sample,names,map:automatic.map,points:null,
     saved:[],history:[],soft:false,view:{start:0,end:a.duration}});
   initial(s);
   return s;
 }
 function center(s,mid,width){
   const span=cap(Math.round(width),Math.min(500,s.a.duration),s.a.duration);
   const start=cap(Math.round(mid-span/2),0,s.a.duration-span);
   s.view={start,end:start+span};
 }
 function focus(s,zoom=0){
   const p=s.patch;
   if(!p)return;
   const span=s.view.end-s.view.start,mid=(p.start+p.end)/2;
   if(zoom)center(s,mid,zoom);
   else if(p.start<s.view.start||p.end>s.view.end)center(s,mid,Math.max(span,p.end-p.start+2000));
 }
 function drag(s,row,tap){
   if(tap!==null){
     const hit=p=>p.start<=tap&&tap<p.end;
     const existing=s.saved.find(hit),candidate=s.candidates.find(hit);
     if(existing)return edit(s,existing,existing);
     if(candidate)return select(s,candidate);
     const w=Math.min(3000,s.a.duration),start=cap(Math.round(tap-w/2),0,s.a.duration-w);
     return select(s,{start,end:start+w});
   }
   if(row.end-row.start<100||row.end-row.start>60000)throw Error('range');
   edit(s,{...s.patch,...row},s.editing);
   s.edited=true;
 }
 function others(s){return s.saved.filter(q=>q!==s.editing);}
 function draft(s){
   const p=M.validate(s.a,s.b,s.map,s.patch);
   if(others(s).some(q=>!M.gap(p,q)))throw Error('conflict');
   return p;
 }
 function remember(s){
   s.history.push({saved:s.saved,points:s.points,map:s.map});
   if(s.history.length>40)s.history.shift();
 }
 function change(s,map,points,saved=[]){
   const patches=M.check(s.a,s.b,map,saved);
   remember(s);s.map=map;s.points=points;s.saved=patches;
   initial(refresh(s));focus(s);
 }
 function commit(s){
   const p=draft(s);
   const rows=M.check(s.a,s.b,s.map,[...others(s),p]);
   remember(s);
   s.saved=rows;
   refresh(s);
   const selected=rows.find(q=>same(q,p));
   edit(s,selected,selected);
 }
 function remove(s,p){
   if(!s.saved.includes(p))throw Error('range');
   remember(s);
   s.saved=s.saved.filter(q=>q!==p);
   refresh(s);edit(s,p);focus(s);
 }
 function undo(s){
   const last=s.history.pop();
   if(!last)return;
   Object.assign(s,last);
   initial(refresh(s));focus(s);
 }
 return {same,refresh,edit,select,create,center,focus,drag,others,draft,change,commit,remove,undo};
})();
if(typeof module!=='undefined')module.exports=MendProject;
