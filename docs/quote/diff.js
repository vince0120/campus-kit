'use strict';
// Near matches are leads only. Exact matching, omission checks and all
// document/page decisions are independent of this bounded search.
const QuoteDiff=(()=>{
 const M=typeof module==='object'?require('./map'):QuoteMap;
 function diff(q,s){
   const a=Array.from(q),b=Array.from(s);
   let first=0,end=0;
   while(first<a.length&&a[first]===b[first])first++;
   while(end<Math.min(a.length,b.length)-first&&a[a.length-end-1]===b[b.length-end-1])end++;
   return {left:a.slice(0,first).join(''),draft:a.slice(first,a.length-end).join(''),
     source:b.slice(first,b.length-end).join(''),right:a.slice(a.length-end).join('')};
 }
 function windowMatch(q,text,start,max){
   const n=q.length,base=Math.max(0,start-max),end=Math.min(text.length,start+n+max),w=end-base;
   if(w<n-max)return null;
   const INF=max+1,tmp=text.slice(base,end);
   let prev=new Uint16Array(w+1),next=new Uint16Array(w+1),from=new Uint16Array(w+1),at=new Uint16Array(w+1);
   for(let j=0;j<=w;j++){
     const k=j+base;
     // Initialize at any valid start in the small band. A changed prefix
     // may not leave a perfect first character to anchor on.
     const can=j<w&&M.boundary(text,k,text.length);
     prev[j]=can?0:j?Math.min(prev[j-1]+1,INF):INF;
     from[j]=can?j:from[j-1]||0;
   }
   for(let i=1;i<=n;i++){
     next.fill(INF);
     const l=Math.max(0,i-max),r=Math.min(w,i+max*3);
     for(let j=l;j<=r;j++){
       let z=prev[j]+1,f=from[j];
       if(j>0){
         const d=prev[j-1]+(tmp[j-1]===q[i-1]?0:1);
         if(d<=z){z=d;f=from[j-1];}
         if(next[j-1]+1<z){z=next[j-1]+1;f=at[j-1];}
       }
       next[j]=Math.min(z,INF);at[j]=f;
     }
     [prev,next]=[next,prev];[from,at]=[at,from];
   }
   let best=null;
   for(let j=1;j<=w;j++){
     const edits=prev[j],a=base+from[j],b=base+j;
     if(edits>max||b-a<n-max||!M.boundary(text,a,b))continue;
     const rank=edits*1000+Math.abs(a-start)+Math.abs(b-a-n);
     if(!best||rank<best.rank)best={rank,a,b,edits};
   }
   return best;
 }
 function search(q,doc,remaining=12,preferred=null){
   if(q.length<8||remaining<=0)return {matches:[],truncated:false,windows:0};
   const max=Math.min(18,Math.max(2,Math.floor(q.length*.19))),size=Math.min(13,Math.max(3,Math.floor(q.length/4)));
   const matches=[],hits=new Map(),text=doc.normal.text;
   const wanted=pos=>preferred?Number(preferred(M.locate(doc.starts,doc.normal.from[Math.max(0,pos)]))):0;
   let truncated=false,windows=0;
   // Select several literal pieces from across the quote. Count agreement
   // between nearby offsets so repeated boilerplate cannot dominate.
   const seeds=[...new Set([0,1,2,3,4,5].map(i=>Math.round(i*(q.length-size)/5)))];
   for(const offset of seeds){
     const token=q.slice(offset,offset+size);let pos=-1;
     if(!token.trim())continue;
     for(let j=0;j<80;j++){
       pos=text.indexOf(token,pos+1);if(pos<0)break;
       const guess=pos-offset;if(guess< -max||guess+q.length>text.length+max)continue;
       const bucket=Math.round(guess/(max+1));
       const v=hits.get(bucket)||{guess,count:0,priority:wanted(guess)};v.count++;hits.set(bucket,v);
       if(j===79)truncated=true;
     }
   }
   const taken=[];
   for(const {guess} of [...hits.values()].sort((a,b)=>b.priority-a.priority||b.count-a.count)){
     if(taken.some(x=>Math.abs(x-guess)<=max))continue;
     if(windows>=remaining){truncated=true;break;}
     taken.push(guess);windows++;
     const hit=windowMatch(q,text,guess,max);
     if(hit&&hit.edits&&!matches.some(v=>v.a===hit.a&&v.b===hit.b))matches.push(hit);
   }
   matches.sort((a,b)=>wanted(b.a)-wanted(a.a)||a.rank-b.rank||a.a-b.a);
   return {matches:matches.slice(0,3),truncated:truncated||matches.length>3,windows};
 }
 // An exact passage can coexist with a second passage differing in only
 // one number. Report that alternative even when exact matching succeeded.
 // Keep every other character fixed. Never interpolate a query into a regex.
 const numeric=/[+\-−]?(?:\d+(?:[.,]\d+)*|\.\d+)(?:[Ee][+\-]?\d+)?[%％]?/g;
 function numbers(q,doc){
   const t=doc.normal.text,leads=[],tokens=Array.from(q.matchAll(numeric));
   let limited=tokens.length>8;
   for(const part of tokens.slice(0,8)){
     const prefix=q.slice(0,part.index),suffix=q.slice(part.index+part[0].length);
     if((prefix+suffix).replace(/[^\p{L}]/gu,'').length<4)continue;
     const left=prefix.length>=suffix.length,anchor=left?prefix:suffix;
     let i=-1;
     for(let tries=0;(i=t.indexOf(anchor,i+1))!==-1;tries++){
       if(tries>=160||leads.length>=24){limited=true;break;}
       const start=left?i+prefix.length:Math.max(0,i-42);
       const chunk=t.slice(start,left?start+42:i);
       const v=left?/^[+\-−]?(?:\d+(?:[.,]\d+)*|\.\d+)(?:[Ee][+\-]?\d+)?[%％]?/.exec(chunk):
         /[+\-−]?(?:\d+(?:[.,]\d+)*|\.\d+)(?:[Ee][+\-]?\d+)?[%％]?$/.exec(chunk);
       if(!v||v[0]===part[0]||v[0].length>=42)continue;
       const a=start+v.index-prefix.length,b=a+prefix.length+v[0].length+suffix.length;
       if(a<0||b>t.length||!t.startsWith(prefix,a)||!t.startsWith(suffix,b-suffix.length)||!M.boundary(t,a,b))continue;
       leads.push({a,b,number:[part[0],v[0]],prefix,suffix});
     }
   }
   return {leads,limited};
 }
 return {diff,windowMatch,search,numbers};
})();
if(typeof module==='object')module.exports=QuoteDiff;
