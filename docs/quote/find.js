'use strict';
const QuoteFind=(()=>{
 const M=typeof module==='object'?require('./map'):QuoteMap;
 const D=typeof module==='object'?require('./diff'):QuoteDiff;
 const priority={same:0,document:0,any:0,page:1,source:2};
 const kindScore={exact:0,layout:1,hyphen:2,omission:3,near:4};
 function hit(doc,query,map,intervals,edits=0,mixedLine=false){
   const spans=intervals.map(([a,b])=>[map.from[a],map.to[b-1]]);
   const start=spans[0][0],end=spans.at(-1)[1];
   const first=M.locate(doc.starts,start),last=M.locate(doc.starts,end-1);
   if(last-first>1)return null;
   const raw=doc.raw.slice(start,end),dehyphenated=mixedLine||map===doc.alternative&&
     spans.some(([a,b])=>/[A-Za-z]-[ \t]*[\n\r\f]\s*[a-z]/.test(doc.raw.slice(a,b)));
   const kind=edits?'near':spans.length===2?'omission':dehyphenated?'hyphen':raw===query.q?'exact':'layout';
   const info={key:doc.key,spans,first,last,kind,claim:M.claim(query,doc,first,last),dehyphenated};
   if(edits){
     info.edits=edits;info.diff=D.diff(query.parts[0],map.text.slice(intervals[0][0],intervals[0][1]));
   }
   if(kind==='omission')info.gap=doc.raw.slice(spans[0][1],spans[1][0]);
   return info;
 }
 function compare(a,b){
   return (a.kind==='near')-(b.kind==='near')||priority[a.claim]-priority[b.claim]||
     kindScore[a.kind]-kindScore[b.kind]||Number(!!b.number)-Number(!!a.number)||(a.edits||0)-(b.edits||0)||
     a.key.localeCompare(b.key)||a.spans[0][0]-b.spans[0][0];
 }
 // Match against the line-preserving stream as well as the joined stream.
 // A single quotation may retain a compound hyphen, lose a break hyphen
 // and end at a third, still visible one. Keep offsets in the original layer.
 function mixed(doc,q,budget){
   const m=doc.normal,t=m.text,found=[],cuts=m.optional;
   if(!cuts?.size||q.length<2)return found;
   let next=0;
   for(const point of cuts){
     const begin=Math.max(next,point-q.length+1);
     const s=t.slice(begin,point);
     for(let j=s.indexOf(q[0]);j!==-1;j=s.indexOf(q[0],j+1)){
       const a=begin+j;
       let k=0,b=a,skips=0;
       while(k<q.length&&b<t.length){
         if(++budget.steps>2500000){budget.truncated=true;return found;}
         if(q[k]===t[b]){b++;k++;continue;}
         if(cuts.has(b)){b++;skips++;continue;}
         break;
       }
       if(!skips||k!==q.length||!M.boundary(t,a,b))continue;
       found.push([a,b]);
       if(found.length>=40){budget.truncated=true;return found;}
     }
     next=point;
   }
   return found;
 }
 // Visit the requested page before long sequences of repeated headers
 // fill the candidate list. The complete file is still checked afterwards.
 function positions(m,doc,q){
   const all=[[0,doc.raw.length]];
   if(q.key!==doc.key||!q.pages)return all;
   const first=doc.starts.findIndex((_,i)=>M.value(doc,i)===q.pages[0]);
   if(first<1)return all;
   let a=0,b=m.text.length;
   while(a<b){
     const c=a+b>>1;
     if(m.from[c]<doc.starts[first])a=c+1;else b=c;
   }
   return [[a,doc.starts[first+1]??doc.raw.length],...all];
 }
 function search(query,docs,options={}){
   const hits=[],seen=new Set(),[head,tail]=query.parts;
   let truncated=false,nearLimited=false;
   const add=(d,map,pairs,edits,varied=false,variant=null)=>{
     const candidate=hit(d,query,map,pairs,edits,varied);
     if(!candidate)return;
     const k=d.key+' '+candidate.spans.flat().join();
     if(seen.has(k))return;
     if(variant){
       const {number,prefix,suffix}=variant;
       candidate.number=number;delete candidate.edits;
       candidate.diff={left:prefix,draft:number[0],source:number[1],right:suffix};
     }
     seen.add(k);hits.push(candidate);
   };
   for(const doc of docs){
     const before=hits.length;
     let scanned=0;
     if(!tail&&doc.normal.optional.size){
       const budget={steps:0,truncated:false};
       for(const candidate of mixed(doc,head,budget))add(doc,doc.normal,[candidate],0,true);
       if(budget.truncated)truncated=true;
     }
     for(const m of [doc.normal,doc.alternative]){
       if(!m)continue;
       const t=m.text;
       for(const [begin,bound] of positions(m,doc,query)){
         let pos=begin-1;
         while((pos=t.indexOf(head,pos+1))>=0&&m.from[pos]<bound){
           if(++scanned>30000||hits.length-before>=40){truncated=true;break;}
           const b=pos+head.length;
           if(!M.boundary(t,pos,b))continue;
           if(!tail){add(doc,m,[[pos,b]]);continue;}
           // A gap is explicit, bounded and must omit visible material. Do
           // not run untrusted regular expressions or cross file boundaries.
           const stop=Math.min(t.length,b+M.limit.gap+tail.length);
           const segment=t.slice(b,stop);let j=0;
           while((j=segment.indexOf(tail,j+1))>=0){
             if(++scanned>30000||hits.length-before>=40){truncated=true;break;}
             if(!segment.slice(0,j).trim())continue;
             const s=b+j,e=s+tail.length;
             if(M.boundary(t,s,e))add(doc,m,[[pos,b],[s,e]]);
           }
         }
       }
     }
   }
   const strong=hits.slice();
   if(!tail&&options.near!==false&&/\d/.test(head)){
     for(const d of docs){
       const r=D.numbers(head,d);
       if(r.limited)nearLimited=true;
       for(const c of r.leads)add(d,d.normal,[[c.a,c.b]],1,false,c);
     }
   }
   // When a source is specified, also show possible wording changes there
   // even if the quote occurs exactly in another paper.
   if(!tail&&options.near!==false&&(!strong.length||query.key&&!strong.some(h=>h.key===query.key&&h.claim!=='page'))){
     const targets=strong.length?docs.filter(v=>v.key===query.key):docs;
     for(const doc of targets){
       const prefer=query.key===doc.key&&query.pages?i=>M.value(doc,i)===query.pages[0]:null;
       const r=D.search(head,doc,12,prefer);
       if(r.truncated)nearLimited=true;
       for(const x of r.matches)add(doc,doc.normal,[[x.a,x.b]],x.edits);
     }
   }
   hits.sort(compare);
   const direct=hits.filter(x=>x.kind!=='near').length;
   return {query,hits,direct,truncated,nearLimited};
 }
 function inspect(doc,h,radius=90){
   const first=h.spans[0][0],last=h.spans.at(-1)[1];
   const before=Math.max(doc.starts[h.first],first-radius);
   const after=Math.min((doc.starts[h.last+1]??(doc.raw.length+1))-1,last+radius);
   return {before:doc.raw.slice(before,first),after:doc.raw.slice(last,after),body:doc.raw.slice(first,last),
     slices:h.spans.map(([a,b])=>doc.raw.slice(a,b))};
 }
 function flags(report){
   const h=report.hits[0];
   if(!h)return [report.truncated?'limit':'none'];
   const tags=[h.kind];
   if(h.claim==='source'||h.claim==='page')tags.push(h.claim);
   if(report.direct>1)tags.push('several');
   if(report.hits.some(v=>v.number))tags.push('numbers');
   if(report.truncated)tags.push('limit');
   if(h.first!==h.last)tags.push('cross');
   return tags;
 }
 return {search,compare,inspect,flags};
})();
if(typeof module==='object')module.exports=QuoteFind;
