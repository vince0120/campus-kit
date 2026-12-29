'use strict';
// Compare at occurrence level, not just unique file names.
const fs=require('node:fs'),path=require('node:path');
const M=require('../docs/shelf/parse'),P=require('../docs/shelf/paths');
const folder=process.argv[2];
const repos=JSON.parse(fs.readFileSync(path.join(folder,'sample.json'),'utf8'));
const norm=s=>{try{return decodeURI(s);}catch{return s;}};
function diff(want,got){
 const left=new Map(),more=[];
 for(const s of want)left.set(s,(left.get(s)||0)+1);
 for(const s of got){
   if(left.get(s))left.set(s,left.get(s)-1);else more.push(s);
 }
 return {want:want.length,got:got.length,missing:[...left].flatMap(([k,n])=>Array(n).fill(k)),more};
}
const totals={targets:0,miss:0,extra:0,ids:0,idMiss:0,idExtra:0,local:0,other:0};
for(const r of repos){
 const text=fs.readFileSync(path.join(folder,r.prefix+'.md'),'utf8');
 const {targets,anchors}=M.parse(text);
 const want=r.links.map(([k,s])=>k+' '+norm(s));
 const got=targets.flatMap(t=>t.uses.map(()=>t.kind+' '+norm(t.value)));
 const ids=diff(r.ids,anchors.map(a=>a.id)),all=diff(want,got);
 const local=targets.filter(t=>!P.target(r.file,t).error).reduce((n,t)=>n+t.uses.length,0);
 totals.local+=local;totals.other+=got.length-local;
 totals.targets+=all.want;totals.miss+=all.missing.length;totals.extra+=all.more.length;
 totals.ids+=ids.want;totals.idMiss+=ids.missing.length;totals.idExtra+=ids.more.length;
 console.log(r.repo,all.want,local,all.missing.length,all.more.length,ids.want,ids.missing.length,ids.more.length);
 if(process.argv.includes('--details')){
   for(const g of [all,ids])if(g.more.length+g.missing.length)
     console.log('missing / extra',g.missing.slice(0,5).map(x=>x.slice(0,90)),g.more.slice(0,5).map(x=>x.slice(0,90)));
 }
}
console.log(totals);
