'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const P=require('../docs/shelf/paths'),M=require('../docs/shelf/parse'),C=require('../docs/shelf/check');
const sets=JSON.parse(fs.readFileSync(path.join(process.argv[2],'sample.json'),'utf8'));
const join=path.posix,encode=p=>p.split('/').map(encodeURIComponent).join('/');
const swap=s=>s.replace(/[A-Za-z]/,c=>c===c.toUpperCase()?c.toLowerCase():c.toUpperCase());
const test=(r,t)=>r.filter(t).length;
async function run(repo){
 const files=new Set(repo.files);
 const wanted=Array.from(new Set(repo.links.map(x=>x[1]).filter(s=>s&&!/^(?:[a-z][\w+.-]*:|\/\/|#)/i.test(s))
   .map(s=>join.normalize(decodeURIComponent(s.split(/[?#]/)[0]).replace(/^\//,'')))
   .filter(f=>files.has(f)&&/[a-zA-Z]/.test(f)&&!files.has(swap(f))&&!P.avoid.test(f))));
 assert.ok(wanted.length<=M.ROWS);
 if(!wanted.length)return Array(8).fill(0);
 const names=new Map();
 for(const f of files)names.set(join.basename(f).toLowerCase(),1+(names.get(join.basename(f).toLowerCase())||0));
 const unique=wanted.filter(f=>names.get(join.basename(f).toLowerCase())===1);
 const file='check-doc/README.md';
 async function diagnose(paths,entries){
   const project={tree:P.index(entries),files:new Map([...entries].map(p=>[p,true]))};
   const text=paths.map((v,i)=>'[ref '+i+'](../'+encode(v)+')').join('\r\n')+'\r\n';
   const report=await C.report({project,file,text,cache:new Map(),doc:M.parse(text)});
   assert.equal(report.rows.length,paths.length);
   return report;
 }
 async function patch(report,expected){
   const changes=new Map();
   for(const row of report.rows){
     const fix=(await C.suggest(report,row,row.actual)).patch;
     if(fix)changes.set(row.id,fix);
   }
   if(!expected.length)return 0;
   const draft=C.edit(report,changes).trimEnd().split('\r\n');
   return test(draft,(s,i)=>{
     const dest=s.slice(s.indexOf('](')+2,-1);
     return join.normalize(join.join('check-doc',decodeURIComponent(dest)))===expected[i];
   });
 }
 const clean=await diagnose(wanted,files),bad=await diagnose(wanted.map(swap),files);
 const gone=new Set([...files].filter(p=>!unique.includes(p)));
 const missing=await diagnose(unique,gone);
 const restored=unique.map(p=>'replacement/'+join.basename(p));
 const moved=await diagnose(unique,new Set([...gone,...restored]));
 return [wanted.length,test(clean.rows,r=>r.key==='ok'),test(bad.rows,r=>r.key==='case'),
   await patch(bad,wanted),unique.length,test(missing.rows,r=>r.key==='missing'),
   test(moved.rows,r=>r.key==='moved'),await patch(moved,restored)];
}
(async()=>{
 const totals=Array(8).fill(0);
 for(const repo of sets){
   const row=await run(repo);console.log(repo.repo,row.join(' '));row.forEach((v,i)=>totals[i]+=v);
 }
 console.log('total / OK / case / restored / unique / absent / moved / restored');
 console.log(totals.join(' '));
})().catch(e=>{console.error(e);process.exitCode=1;});
