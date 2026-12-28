'use strict';
// The Python verifier passes a manifest of already-downloaded local sources.
// Emit fingerprints and structural counts, never full captions or slide text.
const fs=require('node:fs'),path=require('node:path'),a=require('node:assert/strict');
const {pathToFileURL}=require('node:url'),{createHash}=require('node:crypto');
const {chromium}=require('playwright');
const M=require('../docs/notes/pair.js');
const hash=s=>createHash('sha256').update(s).digest('hex');
function evaluate(slides,base,ids){
 const copy=base.map((x,j)=>({...x,id:ids?ids[j]:j}));
 const only=copy.filter(p=>!slides[p.id].hidden);
 const missing=only.filter((_,i)=>i%7!==3);
 const shuffle=missing.slice();
 let seed=18273;
 for(let i=shuffle.length-1;i>0;i--){
   seed=(Math.imul(seed,1664525)+1013904223)>>>0;
   const j=seed%(i+1);[shuffle[i],shuffle[j]]=[shuffle[j],shuffle[i]];
 }
 const inserted=only.slice();inserted.splice(8,0,{text:'Extra class example inserted for this test.',id:-100});
 const duplicate=copy.slice();duplicate.splice(10,0,{...copy[Math.min(6,copy.length-1)],id:-200});
 const tests={original:copy,visible:only,inserted,omitted:missing,shuffled:shuffle,duplicate};
 for(const [key,pages] of Object.entries(tests)){
   const matches=M.measure(slides,pages);
   const table={eligible:0,bySlide:0,byVisible:0,correct:0,wrong:0,review:0,absent:0,falseMatch:0};
   let rank=0;
   for(const [i,r] of matches.rows.entries()){
     if(slides[i].hidden)continue;
     const pos=rank++,expected=pages.findIndex(p=>p.id===i);
     if(expected>=0){
       table.eligible++;if(expected===i)table.bySlide++;if(expected===pos)table.byVisible++;
       if(r.reason)table.review++;
       else if(r.j===expected)table.correct++;
       else table.wrong++;
     }else{
       table.absent++;if(!r.reason)table.falseMatch++;
     }
   }
   tests[key]=table;
 }
 return tests;
}
async function read(p,f){
 a.equal(hash(fs.readFileSync(f.local)),f.sha256);
 await p.setInputFiles('#evalFile',f.local);
 return p.evaluate(async kind=>{
   const file=document.querySelector('#evalFile').files[0];
   if(kind==='pdf'){
     const group=await SlidePages.open(file);
     try{return group.pages;}finally{await Reader.close(group.doc);}
   }
   try{return (await LectureNotes.read(file)).slides;}
   catch(e){if(e.code==='slides')return [];throw e;}
 },f.kind);
}
async function main(){
 const files=JSON.parse(fs.readFileSync(0,'utf8'));
 const b=await chromium.launch({channel:process.env.CHANNEL||undefined});
 try{
   const p=await b.newPage(),bad=[];
   p.on('pageerror',e=>bad.push(e.name));
   p.on('request',r=>{if(/^https?:/.test(r.url()))bad.push('external');});
   await p.context().setOffline(true);
   await p.goto(pathToFileURL(path.resolve(__dirname,'..','docs','notes','index.html')).href);
   await p.evaluate(()=>document.body.insertAdjacentHTML('beforeend','<input id="evalFile" type="file">'));
   const out={};let slides,pages;
   for(const f of files){
     const data=await read(p,f);
     if(f.kind==='pdf'){pages=data;continue;}
     if(f.compare)slides=data;
     out[f.sha256]=data.map(s=>({
       note:hash(s.note.trim().replace(/\s+/gu,' ')),hidden:s.hidden,compat:s.alternatives
     }));
   }
   a.deepEqual(bad,[]);a.equal(slides.length,50);a.equal(pages.length,50);
   process.stdout.write(JSON.stringify({notes:out,pages:evaluate(slides,pages)}));
 }finally{await b.close();}
}
module.exports={read,evaluate};
if(require.main===module)main().catch(e=>{console.error(e);process.exitCode=1;});
