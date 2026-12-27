'use strict';
const BibDesk=(()=>{
 const I=typeof module==='undefined'?BibInput:require('./read.js');
 const M=typeof module==='undefined'?BibMatch:require('./match.js');
 const keys=Object.keys(I.fields),format='campuskit-dedupe/1';
 const check=(ok,msg)=>{if(!ok)throw Error(msg);};
 const plain=x=>x&&typeof x==='object'&&!Array.isArray(x);
 const label=i=>'K'+String(i+1).padStart(4,'0');
 function open(files,links=[]){
   const parsed=I.parse(files);
   const graph=M.find(parsed.records,links);
   const lib={...parsed,...graph,files:files.map(f=>({name:f.name,source:f.source})),links:links.map(p=>p.slice())};
   for(const g of lib.groups){
     g.risks=M.risks(lib.sig,g.ids);
     g.exact=!g.risks.length&&M.identical(lib.records,lib.sig,g.ids);
     g.actions=[];g.remaining=g.ids.slice();g.closed=false;g.folded=0;
   }
   return lib;
 }
 function options(lib,ids,base){
   const choices={},fill={};
   const risks=M.risks(lib.sig,ids),source=lib.records[base];
   for(const k of keys){
     const seen=new Set(),variants=[];
     for(const i of [base,...ids]){
       const v=lib.records[i][k];
       if(!v.length)continue;
       const s=JSON.stringify(v);
       if(!seen.has(s)){variants.push(i);seen.add(s);}
     }
     if(!variants.length||variants.length===1&&source[k].length)continue;
     choices[k]=variants;
     if(!source[k].length&&variants.length===1&&!risks.length)fill[k]=variants[0];
   }
   return {choices,fill,risks};
 }
 // Actions refer to the original row indices. Each source record can enter only one fold.
 function replay(lib,g,actions){
   check(Array.isArray(actions)&&actions.length<=g.ids.length,'记录的操作数量有误');
   const pool=new Set(g.ids),log=[];
   let closed=false,folded=0;
   for(const a of actions){
     check(!closed&&plain(a),'该组已处理，请先撤回上一步');
     if(a.kind==='keep'){
       log.push({kind:'keep'});closed=true;continue;
     }
     check(a.kind==='merge'&&Array.isArray(a.ids)&&a.ids.length>=2&&a.ids.length<=pool.size&&a.ids.includes(a.base),
       '请至少选择两条记录，并从中选一条作为主记录');
     const ids=new Set(a.ids);
     check(ids.size===a.ids.length&&a.ids.every(i=>pool.has(i)),'条目重复、跨组或已经合并');
     check(a.confirmed===true||!M.risks(lib.sig,a.ids).length,'所选条目可能是不同版本，请核对后再确认');
     const picks={};
     check(plain(a.picks),'字段来源格式有误');
     for(const [field,i] of Object.entries(a.picks)){
       check(Object.hasOwn(I.fields,field)&&ids.has(i)&&i!==a.base&&lib.records[i][field].length,'选定的字段来源无效');
       picks[field]=i;
     }
     const sorted=Array.from(ids).sort((a,b)=>a-b);
     log.push({kind:'merge',base:a.base,ids:sorted,picks,confirmed:a.confirmed===true});
     for(const i of ids)pool.delete(i);
     folded+=ids.size-1;
     closed=pool.size<=1;
   }
   return {actions:log,remaining:Array.from(pool),closed,folded};
 }
 function change(lib,index,action){
   const g=lib.groups[index];
   check(!!g,'找不到候选组');
   const actions=action?[...g.actions,action]:g.actions.slice(0,-1);
   Object.assign(g,replay(lib,g,actions));
 }
 function bulk(lib){
   const ready=lib.groups.filter(g=>g.exact&&!g.actions.length);
   for(const g of ready)change(lib,g.id,{kind:'merge',ids:g.ids,base:g.ids[0],picks:{}});
   return ready.map(g=>g.id);
 }
 function counts(lib){
   const groups=lib.groups.length;
   let folded=0,remaining=0,identical=0,risky=0;
   for(const g of lib.groups){
     folded+=g.folded;
     if(!g.closed){remaining++;if(g.risks.length)risky++;}
     if(g.exact&&!g.actions.length)identical++;
   }
   return {groups,folded,remaining,identical,risky,total:lib.records.length,kept:lib.records.length-folded};
 }
 function stored(lib){
   return {format,files:lib.files,links:lib.links,groups:lib.groups.filter(g=>g.actions.length).map(g=>({first:g.ids[0],actions:g.actions}))};
 }
 function hydrate(saved){
   check(plain(saved)&&saved.format===format&&Array.isArray(saved.links)&&Array.isArray(saved.groups),'请选择本工具保存的进度 JSON');
   const lib=open(saved.files,saved.links);
   check(saved.groups.length<=lib.groups.length,'存档的候选组数量有误');
   const seen=new Set();
   for(const s of saved.groups){
     const g=plain(s)&&Number.isInteger(s.first)&&lib.groups[lib.which[s.first]];
     check(g&&!seen.has(g.id)&&s.first===g.ids[0],'候选组丢失或出现重复，无法恢复');
     seen.add(g.id);
     Object.assign(g,replay(lib,g,s.actions));
   }
   return lib;
 }
 function load(s){
   let data;
   try{data=JSON.parse(s.replace(/^\ufeff/,''));}catch{throw Error('无法读取进度文件');}
   return hydrate(data);
 }
 function relink(lib,pair){
   const s=stored(lib);
   const removing=!pair;
   const change=removing?lib.links.at(-1):pair;
   check(change&&change.length===2&&change.every(i=>Number.isInteger(i)&&lib.records[i]),'请输入两条有效的原始记录号');
   check(change[0]!==change[1]&&(removing||lib.which[change[0]]===-1||lib.which[change[0]]!==lib.which[change[1]]),'两条记录已经在同一候选组');
   for(const i of change)check(!lib.groups[lib.which[i]]?.actions.length,'请先撤回这两条所在组的处理记录');
   s.links=removing?lib.links.slice(0,-1):[...lib.links,pair];
   return hydrate(s);
 }
 function assemble(lib,a){
   const r={...lib.records[a.base]};
   for(const [field,i] of Object.entries(a.picks))r[field]=lib.records[i][field];
   return r;
 }
 function collect(lib){
   const source=lib.records,merged=new Map(),origin=new Map(),pending=new Set();
   for(const g of lib.groups){
     if(!g.closed)for(const i of g.remaining)pending.add(i);
     for(const a of g.actions)if(a.kind==='merge'){
       merged.set(a.base,assemble(lib,a));
       for(const i of a.ids)origin.set(i,a);
     }
   }
   const output=[],audit=[];
   for(const r of source){
     const id=r.id,a=origin.get(id),base=a?a.base:id,group=lib.which[id];
     const decision=a?base===id?'主记录':'已并入':pending.has(id)?'待核对，独立保留':group>=0?'分别保留':'单独记录';
     const fields=keys.filter(k=>(a?.picks[k]??base)===id&&r[k].length);
     if(id===base)output.push({record:merged.get(id)||r,ids:a?.ids||[id]});
     audit.push({id,base,group,decision,fields,confirmed:a?.confirmed||false});
   }
   check(output.length===counts(lib).kept&&audit.length===source.length,'导出数量不一致');
   return {output,audit};
 }
 return {open,counts,change,bulk,options,label,collect,assemble,stored,load,relink};
})();
if(typeof module!=='undefined')module.exports=BibDesk;
