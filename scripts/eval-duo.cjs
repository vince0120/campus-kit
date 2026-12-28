'use strict';
// Real caption texts stay in a separate, untracked directory. Report only
// file identifiers, interval counts and alignment statistics.
const fs=require('node:fs'),path=require('node:path'),a=require('node:assert/strict'),{createHash}=require('node:crypto');
const T=require('../docs/duo/parallel.js');
const sources=require('../research/duo-sources.json');
if(!process.argv[2])throw Error('Specify a local input folder, see research/duo-study.md');
const folder=path.resolve(process.argv[2]);
const norm=text=>text.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]/gu,'');
function locate(cues){
 const starts=new Map(),ends=new Map();
 let body='';
 cues.forEach((c,i)=>{
   const v=norm(c.text);
   if(v){starts.set(body.length,i);body+=v;ends.set(body.length,i+1);}
 });
 return s=>{
   const v=norm(s),i=body.indexOf(v);
   if(!v||i<0||body.lastIndexOf(v)!==i||!starts.has(i)||!ends.has(i+v.length))return null;
   return [starts.get(i),ends.get(i+v.length)];
 };
}
function read(sample){
 const raw=sources.paths.map((f,i)=>{
   const data=fs.readFileSync(path.join(folder,sample.clip,f));
   a.equal(createHash('sha256').update(data).digest('hex'),sample.sha256[i]);
   return data.toString('utf8').replace(/^\ufeff/,'');
 });
 const [A,B,C]=[raw[0],raw[1],raw[3]].map(T.parse);
 const left=A.cues,right=B.cues,other=C.cues,ref=JSON.parse(raw[2]);
 const L=locate(left),R=locate(right),pairs=[];
 for(const row of ref){
   const p=L(row.input),q=R(row.translatedText);
   if(p&&q)pairs.push([...p,...q]);
 }
 return {name:sample.clip,left,right,other,pairs,repairs:{a:A.fixes,b:B.fixes},total:ref.length,fixes:A.fixes.length+B.fixes.length+C.fixes.length,
   blanks:[left,right,other].flat().filter(c=>!c.text).length};
}

const fmt=x=>x.join(':');
const exact=(out,pairs)=>{
 const key=new Set(out.map(T.key));
 return pairs.filter(x=>key.has(fmt(x))).length;
};

function punctuate(cues){
 const runs=[];
 let i=0,j=0;
 for(;j<cues.length;j++){
   if(!/[.?!。？！…]$/.test(cues[j].text)&&j<cues.length-1&&cues[j+1].a-cues[j].b<1150&&j-i<7)continue;
   runs.push({i,j:j+1,a:cues[i].a,b:cues[j].b});i=j+1;
 }
 return runs;
}
function baseline(left,right,mode){
 const A=punctuate(left),B=punctuate(right);
 const result=[];
 let last=-1;
 for(const [index,u] of A.entries()){
   let target=index;
   if(mode==='overlap'){
     let best=0;target=-1;
     for(let k=last+1;k<B.length&&B[k].a<u.b;k++){
       const v=B[k],ratio=(Math.min(u.b,v.b)-Math.max(u.a,v.a))/(Math.max(u.b,v.b)-Math.min(u.a,v.a));
       if(ratio>best){best=ratio;target=k;}
     }
   }
   const v=B[target];
   if(v){last=target;result.push({i:u.i,j:u.j,k:v.i,l:v.j});}
 }
 return result;
}
function jitters(input,seed){
 let x=seed;
 const noise=()=>{x=(Math.imul(x,1664525)+1013904223)>>>0;return (x/4294967296-.5)*700;};
 let last=-1;
 return input.map(c=>{
   const a=Math.max(0,last+1,Math.round(c.a+noise()));last=a;
   return {...c,a,b:Math.max(a+10,Math.round(c.b+noise()))};
 });
}
function deletion(left,right,pairs){
 let missing=0,isolated=0;
 for(let step=0;step<7;step++){
   const omit=new Set(),expected=new Set();
   for(const [index,[i,j,k,l]] of pairs.entries())if(index%7===step){
     for(let r=k;r<l;r++)omit.add(r);
     for(let a=i;a<j;a++)expected.add(a);
   }
   const reduced=right.filter((c,i)=>!omit.has(i));
   if(!reduced.length)continue;
   // Test just the time model under omissions, holding the left track fixed.
   const units=T.align(left,reduced);
   missing+=expected.size;
   for(const u of units)if(u.l===u.k)for(let j=u.i;j<u.j;j++)if(expected.has(j))isolated++;
 }
 return {missing,isolated};
}
function measure(item,s){
 const {name,left,right,other,pairs,repairs,total,fixes,blanks}=read(item);
 const fit=T.pair(left,right),community=T.pair(left,other);
 const shifted=jitters(right,1234+s);
 const stretched=right.map(c=>({...c,a:Math.round(c.a*1.25),b:Math.round(c.b*1.25)}));
 const count=exact(fit.units,pairs);
 const flagged=new Set(),keys=new Set(fit.units.map(T.key));
 const preview=T.report(left,right,fit.units,repairs);
 for(const row of preview.rows){
   if(row.review)for(let i=row.u.i;i<row.u.j;i++)flagged.add(i);
 }
 let flaggedCorrect=0,flaggedMiss=0;
 for(const p of pairs)if(left.slice(p[0],p[1]).some(c=>flagged.has(c.i))){
   if(keys.has(fmt(p)))flaggedCorrect++;
   else flaggedMiss++;
 }
 const missed=total-pairs.length;
 const sparse=community.units.filter(u=>u.i===u.j||u.k===u.l).length;
 return {name,split:item.split,mode:fit.mode,scores:{
   total,eligible:pairs.length,unscored:missed,index:exact(baseline(left,right,'order'),pairs),
   overlap:exact(baseline(left,right,'overlap'),pairs),time:exact(T.align(left,right),pairs),
   length:exact(T.byLength(left,right),pairs),auto:count,groups:fit.units.length,flaggedCorrect,flaggedMiss,
   jitter:exact(T.pair(left,shifted).units,pairs),jitterOverlap:exact(baseline(left,shifted,'overlap'),pairs),
   stretch:exact(T.pair(left,stretched).units,pairs),stretchOverlap:exact(baseline(left,stretched,'overlap'),pairs),
   English:left.length,Chinese:right.length,community:other.length,communityGroups:community.units.length,
   communitySingles:sparse,fixes,blanks,...deletion(left,right,pairs)
 }};
}
const records=sources.samples.map(measure);
const totals={};
for(const {split,scores} of records){
 const sums=totals[split]??={};
 for(const [key,n] of Object.entries(scores))sums[key]=(sums[key]||0)+n;
}
console.log(JSON.stringify(totals,null,2));
if(process.argv[3]==='--json')console.log(JSON.stringify(records));
