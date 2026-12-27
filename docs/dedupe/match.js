'use strict';
const BibMatch=(()=>{
 const Input=typeof module==='undefined'?BibInput:require('./read.js');
 const fields=Object.keys(Input.fields);
 const fold=x=>x.normalize('NFKD').replace(/([A-Za-z])\p{M}+/gu,'$1').normalize('NFC').toLowerCase();
 const plain=x=>fold(x).replace(/[^\p{L}\p{N}\p{M}]/gu,'');
 function titleKey(s){
   const key=plain(s.replace(/\\(?:textbf|textit|emph|mathrm|textsc)\b/g,'').replace(/<\/?(?:i|b|sub|sup)>/gi,''));
   if(!key||['na','notitle','untitled','unknown','无题','无标题','佚名','缺题名','暂无','未提供'].includes(key))return '';
   return key;
 }
 function surname(s){
   const first=(s||'').normalize('NFKC').trim().toLowerCase();
   const key=plain(first.includes(',')?first.split(',')[0]:first.split(/\s+/).at(-1));
   return ['unknown','佚名','etal','anonymous'].includes(key)?'':key;
 }
 function signature(r){
   const title=titleKey(r.title),doi=Input.doi(r.doi).toLowerCase(),first=surname(r.authors[0]);
   const weight=(r.title?100:0)+(doi?37:0)+(r.abstract?31:0)+(r.authors.length?21:0)+(r.year?8:0)+
     (r.venue?4:0)+fields.filter(k=>r[k].length).length;
   const authors=r.authors.map(plain).join('|');
   const operators=(r.title.normalize('NFKC').match(/[+#≠≈=<>±×÷≤≥−]/gu)||[]).join('')||'none';
   const words=fold(r.authors.join(' ')).split(/[^\p{L}\p{N}\p{M}]+/u)
     .filter(s=>s.length>=2&&s.length<=80&&!['and','van','von','de','del','et','al','unknown','佚名','anonymous'].includes(s));
   const names=Array.from(new Set(words)).slice(0,24);
   return {title,doi,first,weight,authors,operators,names,year:Number(r.year),type:r.type,
     warning:r.alerts.some(a=>!['缺摘要','缺年份','缺题名'].includes(a))};
 }
 // Multiset Sørensen–Dice over adjacent Unicode code points, including repeated pairs.
 function grams(s){
   const chars=Array.from(s),counts=new Map();
   for(let i=1;i<chars.length;i++){
     const k=chars[i-1]+chars[i];
     counts.set(k,1+(counts.get(k)||0));
   }
   return {counts,size:Math.max(0,chars.length-1)};
 }
 function dice(a,b){
   if(!a.size||!b.size)return 0;
   if(a.counts.size>b.counts.size)return dice(b,a);
   let common=0;
   for(const [k,n] of a.counts)common+=Math.min(n,b.counts.get(k)||0);
   return 2*common/(a.size+b.size);
 }
 const nearEligible=s=>s.title.length>=14&&s.title.length<=450&&s.year&&s.names.length;
 function similar(a,b,get=entry=>grams(entry.title)){
   if(!nearEligible(a)||!nearEligible(b)||Math.abs(a.year-b.year)>1||a.title===b.title)return 0;
   const sameYear=a.year===b.year;
   if(!sameYear&&(a.first!==b.first||a.authors!==b.authors||a.recurring||b.recurring))return 0;
   const shared=a.names.filter(w=>b.names.includes(w)).length;
   if(!shared)return 0;
   const shorter=Math.min(a.title.length,b.title.length),longer=Math.max(a.title.length,b.title.length);
   if(shorter<.4*longer)return 0;
   const score=dice(get(a),get(b));
   if(!sameYear)return score>=.96?score:0;
   const covered=shared/Math.min(a.names.length,b.names.length);
   if(score>=.90||score>=.8&&covered>=2/3)return score;
   if(shared>=2&&covered>=.75&&score>=.74)return score;
   if(shared>=2&&covered===1&&a.names.length===b.names.length&&score>=.64)return score;
   if(shorter>=18&&covered>=2/3&&(a.title.includes(b.title)||b.title.includes(a.title)))return score;
   return 0;
 }
 function reason(a,b){
   const why=[];
   if(a.doi&&a.doi===b.doi)why.push('相同 DOI');
   if(a.title&&a.title===b.title)why.push('同题名');
   else{
     const score=similar(a,b);
     if(score)why.push('题名近似 '+Math.round(100*score)+'%');
   }
   return why;
 }
 function find(records,manual=[]){
   const sig=records.map(signature),n=sig.length;
   const parent=Int32Array.from(sig,(_,i)=>i);
   const root=i=>{
     while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}
     return i;
   };
   const join=(a,b)=>{
     a=root(a);b=root(b);
     if(a!==b)parent[Math.max(a,b)]=Math.min(a,b);
   };
   const doi=new Map(),title=new Map(),blocks=new Map(),limit=64;
   const exact=(map,key,i)=>{
     if(!key)return;
     if(map.has(key))join(map.get(key),i);else map.set(key,i);
   };
   for(const [i,t] of sig.entries()){
     exact(doi,t.doi,i);
     if(t.title){
       if(!title.has(t.title))title.set(t.title,[]);
       title.get(t.title).push(i);
     }
     if(!nearEligible(t))continue;
     for(const word of t.names){
       const key=word+'\n'+t.year;
       if(!blocks.has(key))blocks.set(key,new Map());
       blocks.get(key).set(t.title,i);
     }
   }
   let recurring=0;
   for(const ids of title.values()){
     // Repeated headings can belong to unrelated issues of a journal.
     const split=ids.length>=4&&new Set(ids.map(i=>sig[i].year).filter(Boolean)).size>=2;
     if(split)recurring++;
     const byYear=new Map();
     for(const i of ids){
       sig[i].recurring=split;
       if(split){
         if(sig[i].year)exact(byYear,sig[i].year,i);
       }else join(ids[0],i);
     }
   }
   const skipped=Array.from(blocks.values()).filter(b=>b.size>limit).length;
   let compared=0;
   // Only retain the current row's comparisons. Very common author tokens are
   // ignored individually. Other author tokens can still retrieve a candidate.
   const cached=new Map();
   const get=t=>{
     if(!cached.has(t)){
       if(cached.size>=1200)cached.delete(cached.keys().next().value);
       cached.set(t,grams(t.title));
     }
     return cached.get(t);
   };
   for(const [i,t] of sig.entries()){
     if(!nearEligible(t))continue;
     const candidates=new Set();
     for(const word of t.names)for(const y of [t.year,t.year-1,t.year+1]){
       const block=blocks.get(word+'\n'+y);
       if(!block||block.size>limit)continue;
       for(const j of block.values()){
         if(j>i&&root(i)!==root(j)&&t.title!==sig[j].title)candidates.add(j);
       }
     }
     for(const j of candidates){
       if(root(i)===root(j))continue;
       compared++;
       if(similar(t,sig[j],get))join(i,j);
     }
   }
   if(!Array.isArray(manual)||manual.length>n)throw Error('手动关联数量有误');
   for(const p of manual){
     if(!Array.isArray(p)||p.length!==2||!p.every(i=>Number.isInteger(i)&&i>=0&&i<n)||root(p[0])===root(p[1]))
       throw Error('手动关联必须指向两个不同的候选组');
     join(p[0],p[1]);
   }
   const sets=new Map();
   for(let i=0;i<n;i++){
     const id=root(i);
     if(!sets.has(id))sets.set(id,[]);
     sets.get(id).push(i);
   }
   const groups=[],which=new Int32Array(n).fill(-1);
   for(const ids of sets.values())if(ids.length>1){
     const id=groups.length;
     for(const i of ids)which[i]=id;
     groups.push({id,ids});
   }
   return {groups,which,sig,skipped,compared,recurring};
 }
 function risks(sig,ids){
   const data=ids.map(i=>sig[i]);
   const diff=key=>new Set(data.map(r=>r[key]).filter(Boolean)).size>1;
   const warnings=[];
   if(diff('doi'))warnings.push('不同 DOI');
   if(diff('title'))warnings.push('题名有差异');
   if(diff('year'))warnings.push('不同年份');
   if(diff('type'))warnings.push('类型不同');
   if(diff('first'))warnings.push('首位作者有差异');
   else if(diff('authors'))warnings.push('作者名单有差异');
   if(diff('operators'))warnings.push('标题符号有差异');
   if(data.some(r=>r.warning))warnings.push('源字段存疑');
   if(data.some(r=>r.recurring))warnings.push('跨年重复的题名');
   if(data.some(r=>!r.title))warnings.push('缺题名');
   if(!data.every(r=>r.doi&&r.doi===data[0].doi)){
     if(data.some(r=>!r.first||!r.year))warnings.push('缺少可交叉核对的字段');
     if(data.some(r=>r.title.length<6||['editorial','introduction','preface','foreword'].includes(r.title)))warnings.push('题名过短或常见');
     if(data.some(r=>!r.title||r.title!==data[0].title))warnings.push('请逐条比对版本');
   }
   return warnings;
 }
 const best=(sig,ids)=>ids.reduce((a,b)=>sig[b].weight>sig[a].weight?b:a);
 function identical(records,sig,ids){
   const f=sig[ids[0]],base=records[ids[0]];
   if(!f.doi||!f.title||!f.year||!f.first||f.warning)return false;
   return ids.every(i=>!sig[i].warning&&fields.every(k=>{
     const a=base[k],b=records[i][k];
     return Array.isArray(a)?a.length===b.length&&a.every((v,j)=>v===b[j]):a===b;
   }));
 }
 return {titleKey,surname,signature,grams,dice,reason,find,risks,best,identical};
})();
if(typeof module!=='undefined')module.exports=BibMatch;
