'use strict';
function createCurves(input){
 const {limit}=input;
 const modes=['ask','mix','from','after','skip'];
 const fail=k=>{throw Object.assign(Error(k),{kind:k});};
 const ok=(condition,code='recipe')=>{if(!condition)fail(code);};
 const integer=v=>Number.isSafeInteger(v)&&v>=0&&v<=limit.step;
 function plan(files){
   input.check(files);
   const parts=[];
   files.forEach(({rows,cuts},s)=>{
     const starts=cuts.slice();
     if(starts[0]?.i!==0)starts.unshift({i:0,type:'file',step:rows[0]?.step??0,at:rows[0]?.at??0});
     starts.forEach((x,k)=>{
       const end=starts[k+1]?.i??rows.length;
       parts.push({s,i:x.i,end,kind:x.type,at:x.at,mark:x.step,mode:parts.length?'ask':x.type==='start'?'from':'mix',
         t:x.step,shift:0,alias:''});
     });
   });
   return {parts,policy:'review',picks:{},ack:false};
 }
 function split(files,settings,n,at){
   const {parts}=settings,p=parts[n],rows=files[p.s].rows;
   ok(parts.length<limit.parts,'parts');
   const i=rows.findIndex((r,j)=>j>=p.i&&j<p.end&&r.at>=at);
   ok(integer(at)&&i>p.i&&i<p.end&&rows[i].at===at,'split');
   parts.splice(n+1,0,{...p,i,kind:'manual',at,mark:rows[i].step,t:rows[i].step+p.shift,mode:'ask'});
   p.end=i;
   settings.picks={};
 }
 function joinable(parts,n){
   const p=parts[n],prev=parts[n-1];
   return !!(p?.kind==='manual'&&prev&&p.s===prev.s&&p.i===prev.end);
 }
 function unsplit(settings,n){
   const {parts}=settings;
   ok(joinable(parts,n),'split');
   parts[n-1].end=parts[n].end;
   parts.splice(n,1);settings.picks={};
 }
 const id=(s,j)=>String.fromCharCode(65+s)+'-'+(j+1);
 const position=(tag,step)=>JSON.stringify([tag,step]);
 function describe(files,p){
   const {rows}=files[p.s];
   let lo=Infinity,hi=-Infinity;
   const tags=new Set();
   for(let j=p.i;j<p.end;j++){
     const r=rows[j];tags.add(r.tag);lo=Math.min(lo,r.step);hi=Math.max(hi,r.step);
   }
   return {lo:tags.size?lo:null,hi:tags.size?hi:null,tags:[...tags],first:rows[p.i]?.at,last:rows[p.end-1]?.at};
 }
 function assemble(files,settings){
   const {parts,policy,picks}=settings;
   const groups=new Map(),result=[],conflicts=[],retained=[],tags=new Set();
   const summaries=[],points=[],counts={};
   let bad=0,questions=0,stale=0,totalNames=0,warnings=0;
   // A later reset bounds the suffix of every earlier branch, even
   // for tags that never recur. T belongs to exactly one side.
   let upper=Infinity,owner=null;
   const upperBounds=new Array(parts.length);
   for(let n=parts.length-1;n>=0;n--){
     const p=parts[n];
     ok(integer(p.t)&&integer(Math.abs(p.shift))&&modes.includes(p.mode),'step');
     upperBounds[n]={upper,owner};
     if(p.mode!=='after'&&p.mode!=='from')continue;
     const through=p.t-Number(p.mode==='from');
     if(through<=upper){upper=through;owner=n;}
   }
   const warned=new Set();
   for(const [n,p] of parts.entries()){
     const file=files[p.s];
     const {upper,owner}=upperBounds[n];
     const desc=describe(files,p);
     if(p.alias){input.label(p.alias);ok(desc.tags.length===1,'alias');}
     const {lo,hi}=desc;
     ok(lo===null||integer(lo+p.shift)&&integer(hi+p.shift),'shift');
     if(p.mode==='ask')questions++;
     if(p.mode!=='skip'&&!warned.has(p.s)){
       warned.add(p.s);
       warnings+=Number(!!(file.tail||file.invalid||file.ignored||file.empty));
     }
     summaries.push({...desc,kept:0,n,upper,owner});
     for(let j=p.i;j<p.end;j++){
       const r=file.rows[j],t=r.step+p.shift,tag=p.alias||r.tag;
       tags.add(tag);
       totalNames+=tag.length;
       ok(tags.size<=limit.keys&&totalNames<=limit.labels,'limit');
       const row={...r,tag,original:r.tag,n,id:id(p.s,j),s:p.s,t,reason:'keep',by:null};
       if(p.mode==='skip')row.reason='skip';
       else if(p.mode==='ask')row.reason='ask';
       else if(p.mode==='after'&&t<=p.t||p.mode==='from'&&t<p.t)row.reason='prefix';
       else if(t>upper){row.reason='tail';row.by=owner;}
       else if(r.v===null){row.reason='invalid';bad++;}
       else{
         const k=position(tag,t);
         if(!groups.has(k))groups.set(k,[row]);
         else groups.get(k).push(row);
       }
       result.push(row);
     }
   }
   ok(['review','first','last'].includes(policy));
   let repeated=0,decided=0;
   const used={};
   for(const [k,cluster] of groups){
     if(cluster.length<2)continue;
     repeated++;
     const equal=cluster.every(r=>r.v===cluster[0].v);
     const pick=Object.hasOwn(picks,k)?cluster.find(r=>r.id===picks[k]):null;
     const chosen=pick|| (equal||policy==='first'?cluster[0]:policy==='last'?cluster.at(-1):null);
     if(pick)used[k]=pick.id;
     if(!equal){
       conflicts.push({k,cluster,chosen,custom:!!pick});
       if(chosen)decided++;
     }
     for(const row of cluster){
       if(!chosen)row.reason='conflict';
       else if(row!==chosen){
         row.reason=row.v===chosen.v?'same':pick?'picked':policy;
         row.by=chosen.id;
       }
     }
   }
   stale=Object.keys(picks).length-Object.keys(used).length;
   for(const row of result){
     counts[row.reason]=(counts[row.reason]||0)+1;
     if(row.reason==='keep'){retained.push(row);summaries[row.n].kept++;}
     if(row.reason!=='skip'&&row.v!==null)points.push(row);
   }
   const order=(a,b)=>a.t-b.t||a.n-b.n;
   retained.sort(order);
   const unresolved=conflicts.length-decided;
   const ready=retained.length>0&&!questions&&!unresolved&&!stale&&(!warnings||settings.ack);
   return {rows:result,points,retained,summaries,counts,bad,questions,repeated,conflicts,decided,
     unresolved,warnings,stale,tags:[...tags],ready};
 }
 function series(state,tag,high=true){
   const values=state.retained.filter(x=>x.tag===tag);
   const raw=state.points.filter(x=>x.tag===tag);
   const byStep=(a,b)=>a.t-b.t||a.n-b.n;
   const best=arr=>arr.reduce((r,x)=>!r||(high?x.v>r.v:x.v<r.v)||x.v===r.v&&byStep(x,r)<0?x:r,null);
   const end=raw.reduce((t,x)=>Math.max(t,x.t),0);
   const start=raw.reduce((t,x)=>Math.min(t,x.t),end);
   return {tag,high,values,raw,start,end,best:best(values),original:best(raw),last:values.at(-1)??null};
 }
 function recipe(files,settings,tag,high){
   return {schema:'campuskit/curve/1',sources:files.map(f=>({sha256:f.hash,format:f.format,
     records:f.records,scalars:f.rows.length,partialBytes:f.tail,nonfinite:f.invalid,skipped:f.skipped,
     emptyRecords:f.empty,ignoredFields:f.ignored})),tag,high,settings};
 }
 function restore(files,book){
   ok(book?.schema==='campuskit/curve/1'&&Array.isArray(book.sources)&&book.sources.length===files.length);
   const order=book.sources.map(r=>r?.sha256);
   ok(files.every((f,i)=>/^[a-f0-9]{64}$/.test(f.hash)&&f.hash===order[i]&&book.sources[i].format===f.format),'match');
   const {parts,picks,policy}=book.settings||{};
   ok(Array.isArray(parts)&&parts.length>=files.length&&parts.length<=limit.parts);
   ok(typeof book.high==='boolean'&&typeof book.tag==='string');
   ok(picks&&typeof picks==='object'&&!Array.isArray(picks)&&Object.values(picks).every(x=>typeof x==='string'));
   const ref=plan(files);
   // Verify each source is fully partitioned, and that a restored recipe
   // cannot hide a reset or silently duplicate a range.
   const clean=[];
   for(const p of parts){
     ok(p&&integer(p.s)&&p.s<files.length&&integer(p.i)&&integer(p.end)&&p.i<=p.end&&
       p.end<=files[p.s].rows.length&&typeof p.alias==='string');
     clean.push(Object.fromEntries(['s','i','end','kind','at','mark','mode','shift','t','alias'].map(k=>[k,p[k]])));
   }
   for(const [s,file] of files.entries()){
     const originals=ref.parts.filter(x=>x.s===s);
     const chunks=clean.filter(x=>x.s===s).sort((a,b)=>a.i-b.i||a.at-b.at);
     let cursor=0,k=0;
     for(const p of chunks){
       ok(p.i===cursor);
       if(p.kind==='manual'){
         const r=file.rows[p.i];
         ok(p.i>0&&p.i<p.end&&p.i<originals[k-1]?.end&&r&&r.at===p.at&&r.step===p.mark&&file.rows[p.i-1].at<r.at);
       }else{
         const x=originals[k++];
         ok(x&&p.i===x.i&&p.kind===x.kind&&p.at===x.at&&p.mark===x.mark);
       }
       cursor=p.end;
     }
     ok(cursor===file.rows.length&&k===originals.length);
   }
   const settings={parts:clean,policy,picks,ack:false};
   const state=assemble(files,settings);
   ok(state.tags.includes(book.tag)&&!state.stale);
   return settings;
 }
 const code=r=>r.reason==='tail'?r.by+1:r.by??'';
 function csv(state,audit=false){
   ok(state.ready,'review');
   // Quote all strings. Prefix spreadsheet formulas only in text cells.
   const field=x=>typeof x==='number'?String(x):'"'+String(x??'').replace(/^(?=\s*[=+\-@＝＋－＠])/,"'").replaceAll('"','""')+'"';
   const lines=[audit?'id,segment,record,source_step,source_tag,step,tag,value,wall_time,reason,chosen_id_or_reset_segment':
     'step,tag,value,wall_time'];
   const data=audit?state.rows:state.retained;
   for(const r of data){
     const fields=[r.t,r.tag,r.v,r.wall];
     if(audit){fields.unshift(r.id,r.n+1,r.at,r.step,r.original);fields.push(r.reason,code(r));}
     lines.push(fields.map(field).join(','));
   }
   return '\ufeff'+lines.join('\r\n')+'\r\n';
 }
 function demo(files,fix=true){
   const state=plan(files);
   if(fix){
     Object.assign(state.parts[1],{mode:'after',t:120});
     Object.assign(state.parts[2],{mode:'after',t:180,shift:180});
   }
   return state;
 }
 return {plan,assemble,series,split,unsplit,joinable,describe,recipe,restore,csv,demo,id,position,modes};
}
const Curves=createCurves(typeof module!=='undefined'?require('./input.js'):CurveInput);
if(typeof module!=='undefined')module.exports=Curves;
