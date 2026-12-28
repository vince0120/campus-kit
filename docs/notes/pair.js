'use strict';
// Content-based, one-to-one suggestions for a PPTX and a one-slide-per-page
// PDF. Every page may be unused. In particular, a hidden slide can still
// consume its own page in the PDF without appearing in the student's notes.
const NotePair=((M)=>{
 const check=(ok,name='pair')=>{if(!ok)throw Error(name);};
 const norm=s=>s.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]/gu,'');
 function cut(s){
   const raw=norm(s),a=Array.from(raw),words=new Set();
   const step=Math.max(1,Math.ceil(a.length/2600));
   for(let i=0;i+2<a.length;i+=step)words.add(a[i]+a[i+1]+a[i+2]);
   if(a.length&&a.length<3)words.add(raw);
   return {raw,words,n:a.length};
 }
 function measure(slides,pages){
   const n=slides.length,m=pages.length;
   check(n&&m&&n<=300&&m<=320,'size');
   const S=slides.map(s=>cut(s.text)),P=pages.map(p=>cut(p.text));
   const freq=new Map();
   for(const entry of [...S,...P]){
     for(const g of entry.words)freq.set(g,(freq.get(g)||0)+1);
   }
   const weights=new Map([...freq].map(([g,count])=>[g,1+Math.log((n+m+1)/(1+count))]));
   function load(entry){
     entry.weight=0;
     for(const g of entry.words)entry.weight+=weights.get(g);
   }
   S.forEach(load);P.forEach(load);
   function compare(a,b){
     if(!a.n||!b.n)return 0;
     if(a.raw===b.raw)return 1;
     if(a.words.size>b.words.size)[a,b]=[b,a];
     let overlap=0;
     for(const g of a.words)if(b.words.has(g))overlap+=weights.get(g);
     return 2*overlap/(a.weight+b.weight);
   }
   const scores=S.map(a=>P.map(b=>compare(a,b)));
   const reverse=scores[0].map((_,j)=>scores.map(r=>r[j]));
   const accepted=M.assign(scores.map(row=>row.map(s=>Math.max(0,s-.28))));
   const other=(v,k)=>v.reduce((best,score,i)=>i===k?best:Math.max(best,score),0);
   const rows=accepted.map((j,i)=>{
     const score=scores[i][j]||0;
     const gap=j<0?0:score-Math.max(other(scores[i],j),other(reverse[j],i));
     const short=j<0||Math.min(S[i].n,P[j].n)<12;
     const reason=j<0?'missing':short?'short':score<.69?'weak':gap<.16?'duplicate':'';
     return {j,score,gap,reason};
   });
   const used=new Set(accepted.filter(j=>j>=0));
   const visible=slides.flatMap((s,i)=>s.hidden?[]:[i]);
   for(const [i,row] of rows.entries()){
     if(row.j>=0)continue;
     const hint=n===m?i:visible.length===m?visible.indexOf(i):-1;
     if(hint>=0&&!used.has(hint)){
       // Position can help someone review an image-only pair. This remains
       // unresolved and is never exported until explicitly confirmed.
       row.j=hint;row.reason='position';row.score=scores[i][hint];used.add(hint);
     }
   }
   // Covers and course templates sometimes agree across two different
   // lectures. Sparse evidence anywhere in the deck should stay provisional.
   const anchors=rows.filter(r=>!r.reason).length,base=Math.min(n,m);
   const sparse=anchors<Math.min(2,base)||anchors*4<base;
   if(sparse)for(const r of rows)if(!r.reason)r.reason='deck';
   return {rows,scores,n,m,anchors,sparse};
 }
 function choices(info,i,count=5){
   return info.scores[i].map((score,j)=>({j,score})).filter(x=>x.score>.06)
     .sort((a,b)=>b.score-a.score||a.j-b.j).slice(0,count);
 }
 function mapping(info){
   return info.rows.map(o=>({j:o.j,manual:false}));
 }
 function checkMap(map,n,m){
   const used=new Set();
   check(Array.isArray(map)&&map.length===n);
   for(const x of map){
     check(x&&typeof x.manual==='boolean'&&Number.isInteger(x.j)&&x.j>=-1&&x.j<m);
     if(x.j<0)continue;
     check(!used.has(x.j));used.add(x.j);
   }
   return map;
 }
 function change(map,i,j,m){
   check(Number.isInteger(i)&&map[i]&&Number.isInteger(j)&&j>=-1&&j<m);
   const out=map.slice();
   if(j>=0){
     const k=out.findIndex(r=>r.j===j);
     if(k>=0&&k!==i)out[k]={j:-1,manual:false};
   }
   out[i]={j,manual:true};
   return checkMap(out,map.length,m);
 }
 function reason(info,map,i){
   if(!info||map[i].manual)return '';
   return map[i].j<0?'missing':info.rows[i].reason;
 }
 function use(info,map,i){
   return info&&!reason(info,map,i)?map[i].j:-1;
 }
 // Offer order-based completion only if all already resolved matches agree
 // with the same count convention. Nothing is applied without confirmation.
 function ordered(slides,info,map){
   const full=info.m===slides.length;
   if(!full&&slides.filter(s=>!s.hidden).length!==info.m)return null;
   let rank=0;
   const next=[],rows=[];
   for(const [i,s] of slides.entries()){
     const target=!full&&s.hidden?-1:rank++;
     const r=map[i];
     // Even an unconfirmed page with a strong individual match can reveal
     // an order conflict. Do not suggest the shortcut in that case.
     if(!r.manual&&info.rows[i].reason==='deck'&&r.j>=0&&r.j!==target)return null;
     if(!reason(info,map,i)){
       if(r.j>=0&&r.j!==target)return null;
       next.push(r);continue;
     }
     if(target>=0)rows.push([i,target]);
     next.push({j:target,manual:target>=0});
   }
   return rows.length?{full,rows,map:checkMap(next,slides.length,info.m)}:null;
 }
 return {measure,choices,mapping,change,checkMap,reason,use,ordered};
})(typeof module==='undefined'?DeltaMatch:require('../delta/match.js'));
if(typeof module!=='undefined')module.exports=NotePair;
