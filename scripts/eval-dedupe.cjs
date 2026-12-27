'use strict';
// node scripts/eval-dedupe.cjs <directory-with-three-UTF-8-CSV-files>
// The corpus stays outside this repository. See research/README.md for its revision.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const T=require('../docs/pair/input.js'),D=require('../docs/dedupe/desk.js'),M=require('../docs/dedupe/match.js');
const dir=process.argv[2];
if(!dir)throw Error('Pass a directory containing the DBLP-ACM CSV files');
const input=name=>({name,source:fs.readFileSync(path.join(dir,name),'utf8')});
const files=['DBLP2.utf8.csv','ACM.csv'].map(input);
const lib=D.open(files);
const rows=lib.records;
const ids=[0,1].map(f=>new Map(rows.filter(r=>r.file===f).map(r=>[r.key,r.id])));
assert.deepEqual(ids.map(x=>x.size),[2616,2294]);
assert.equal(rows.length,4910);

// Reproduce the first pass on these CSV files: same normalized title, or
// a matching first author token with a near title and a year difference of at most one.
function initial(){
 const normalize=s=>s.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]/gu,'');
 const parents=rows.map(r=>r.id);
 const root=i=>{while(i!==parents[i])i=parents[i];return i;};
 const join=(i,j)=>{const a=root(i),b=root(j);parents[Math.max(a,b)]=Math.min(a,b);};
 const keys=new Map(),blocks=new Map();
 const data=files.flatMap(file=>T.table(file.source).rows.map(({cells})=>{
   const raw=cells[2].split(/[;；]/)[0].trim();
   const first=normalize(raw.includes(',')?raw.split(',')[0]:raw.split(/\s+/).at(-1));
   return {title:normalize(cells[1]),first,year:Number(cells[4])};
 }));
 for(const [i,r] of data.entries()){
   if(r.title){
     if(keys.has(r.title))join(i,keys.get(r.title));else keys.set(r.title,i);
   }
   if(!r.first||!r.year||r.title.length<14||r.title.length>450)continue;
   const k=r.first+'\n'+r.year;
   if(!blocks.has(k))blocks.set(k,new Map());
   blocks.get(k).set(r.title,i);
 }
 for(const block of blocks.values()){
   if(block.size>64)continue;
   const first=data[block.values().next().value];
   const older=blocks.get(first.first+'\n'+(first.year-1));
   const seen=older&&older.size<=64?Array.from(older.values()):[];
   for(const i of block.values()){
     for(const j of seen)if(M.dice(M.grams(data[i].title),M.grams(data[j].title))>=.9)join(i,j);
     seen.push(i);
   }
 }
 return parents.map((_,i)=>root(i));
}
const initialGroups=initial();
const candidateGroups=Array.from(lib.which,(group,id)=>group<0?-id-1:group);
const cases=T.table(input('DBLP-ACM_perfectMapping.csv').source);
assert.deepEqual(cases.headers,['idDBLP','idACM']);
const golden=new Map();
for(const {cells:[x,y]} of cases.rows){
 assert.ok(ids[0].has(x)&&ids[1].has(y)&&!golden.has(ids[0].get(x)));
 golden.set(ids[0].get(x),ids[1].get(y));
}
assert.equal(golden.size,2224);

function report(groups,subset){
 const byGroup=new Map();
 for(const i of ids[1].values()){
   if(!byGroup.has(groups[i]))byGroup.set(groups[i],[]);
   byGroup.get(groups[i]).push(i);
 }
 let count=0,pairs=0,candidates=0,hit=0;
 for(const i of ids[0].values()){
   if(subset!=='all'&&(i%5===2)!==(subset==='development'))continue;
   count++;
   const options=byGroup.get(groups[i])||[];
   candidates+=options.length;
   if(golden.has(i)){
     pairs++;
     if(options.includes(golden.get(i)))hit++;
   }
 }
 const pct=(v,n)=>(100*v/n).toFixed(2)+'%';
 return {count,pairs,candidates,hit,extra:candidates-hit,missed:pairs-hit,precision:pct(hit,candidates),recall:pct(hit,pairs)};
}
for(const subset of ['development','held-out','all']){
 console.log(subset,'initial',JSON.stringify(report(initialGroups,subset)));
 console.log(subset,'current',JSON.stringify(report(candidateGroups,subset)));
}
