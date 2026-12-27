'use strict';
// One selected scale, one explicit set of complete rows for all statistics.
const Survey=(()=>{
 const version='campuskit-survey-1';
 const check=(value,message)=>{if(!value)throw Error(message);};
 const normalize=s=>s.trim().normalize('NFKC').toLowerCase();
 const split=s=>s.split(/[\n,，、;；]+/u).map(normalize).filter(Boolean);
 const numeric=s=>/^[+-]?\d+(?:\.0+)?$/.test(s)?Number(s):NaN;
 const keyFor=s=>Number.isSafeInteger(numeric(s))?String(numeric(s)):s;
 const code=i=>'T'+String(i+1).padStart(2,'0');
 function suggest(data){
   const items=data.headers.filter(k=>/^(?:(?:q|item|题)[. _-]*\d|第?\d+\s*题)/i.test(normalize(k))).slice(0,60);
   const id=data.headers.find(k=>/^(?:答卷编号|问卷编号|编号|id|response_?id)$/i.test(normalize(k)))??null;
   return {version,low:1,high:5,missing:'NA, N/A, 未答',labels:'',id,items:items.map(name=>({name,reverse:false}))};
 }
 function prepare(data,input){
   check(input&&input.version===version,'请选择问卷核分导出的计分规则');
   const {low,high,missing,labels,id,items}=input;
   check(Number.isInteger(low)&&Number.isInteger(high)&&low>=-10&&high<=10&&low<high&&high-low<=10,
     '请选择 -10 到 10 内的整数上下限，一共 2 至 11 个选项');
   check(typeof missing==='string'&&missing.length<=500&&typeof labels==='string'&&labels.length<=1000,'缺答码或选项文字过长');
   const absent=new Set(split(missing).map(keyFor));
   for(let n=low;n<=high;n++)check(!absent.has(String(n)),'缺答码与选项 '+n+' 重合，请核对上下限');
   const words=split(labels);
   check(!words.length||words.length===high-low+1,'需要依次填写 '+(high-low+1)+' 个选项文字，也可以全部留空');
   const mapping=new Map();
   for(const [i,key] of words.entries()){
     check(!mapping.has(key)&&!absent.has(keyFor(key))&&Number.isNaN(numeric(key)),'选项文字不能重复、使用数字或与缺答码重合');
     mapping.set(key,low+i);
   }
   check(id===null||data.headers.includes(id),'找不到核对重复的编号列，请检查表头');
   check(Array.isArray(items)&&items.length>=2&&items.length<=60,'请为同一维度选择 2 至 60 道题');
   const seen=new Set();
   const cols=items.map((entry,i)=>{
     check(entry&&typeof entry.name==='string'&&typeof entry.reverse==='boolean','题目规则格式不正确');
     const {name,reverse}=entry;
     const index=data.headers.indexOf(name);
     check(index>=0,'缺少题目列「'+name+'」，请检查表头');
     check(name!==id,'编号列不能同时计分');
     check(!seen.has(name),'同一道题只能选一次');seen.add(name);
     return {name,reverse,index,code:code(i)};
   });
   const rules={version,low,high,missing,labels,id,items:cols.map(({name,reverse})=>({name,reverse}))};
   function convert(s,reverse){
     const k=normalize(s);
     if(!k||absent.has(keyFor(k)))return 'missing';
     const n=mapping.has(k)?mapping.get(k):numeric(k);
     if(!Number.isInteger(n)||n<low||n>high)return 'invalid';
     return reverse?low+high-n:n;
   }
   return {rules,cols,idIndex:id===null?-1:data.headers.indexOf(id),convert};
 }
 const add=(x,y)=>x+y;
 const average=v=>v.length?v.reduce(add,0)/v.length:null;
 function alpha(k,trace,total){
   return k>1&&total>0?(k/(k-1))*(1-trace/total):null;
 }
 function correlation(cov,x,y){
   if(x<=0||y<=0)return null;
   return Math.max(-1,Math.min(1,cov/Math.sqrt(x*y)));
 }
 function summary(rows,k,lo,hi){
   const n=rows.length;
   const sums=Array(k).fill(0);
   const counts=Array.from({length:k},()=>Array(hi-lo+1).fill(0));
   const a=Array.from({length:k},()=>Array(k).fill(0));
   for(const {values:v} of rows){
     for(let i=0;i<k;i++){
       const x=v[i];sums[i]+=x;counts[i][x-lo]++;
       for(let j=i;j<k;j++)a[i][j]+=x*v[j];
     }
   }
   // n times the centered cross-product matrix, computed with exact bounded integers.
   for(let i=0;i<k;i++)for(let j=i;j<k;j++)a[j][i]=a[i][j]=n*a[i][j]-sums[i]*sums[j];
   const covSums=a.map(row=>row.reduce(add,0));
   const total=covSums.reduce(add,0),trace=a.reduce((t,row,i)=>t+row[i],0);
   const pairs=[];
   for(let i=0;i<k;i++)for(let j=i+1;j<k;j++){
     const r=correlation(a[i][j],a[i][i],a[j][j]);
     if(r!==null)pairs.push(r);
   }
   const items=a.map((row,i)=>{
     const rest=total-2*covSums[i]+row[i];
     return {
       mean:n?sums[i]/n:null,sd:n>=2?Math.sqrt(row[i]/(n*(n-1))):null,counts:counts[i],
       rest:correlation(covSums[i]-row[i],row[i],rest),
       without:alpha(k-1,trace-row[i],rest)
     };
   });
   return {n,k,mean:n?sums.reduce(add,0)/(n*k):null,
     sd:n>=2?Math.sqrt(total/(n*(n-1)))/k:null,alpha:alpha(k,trace,total),
     meanR:average(pairs),pairCount:pairs.length,maxPairs:k*(k-1)/2,items};
 }
 function score(data,input,chosen=new Set()){
   const {rules,cols,idIndex,convert}=prepare(data,input);
   const counts={missing:0,invalid:0,noId:0,repeated:0,groups:0,settled:0};
   const groups=new Map(),byLine=new Map();
   const records=data.rows.map(({line,cells})=>{
     const values=[],missing=[],invalid=[];
     for(const col of cols){
       const value=convert(cells[col.index],col.reverse);
       if(value==='missing')missing.push(col.code);
       if(value==='invalid')invalid.push(col.code);
       values.push(typeof value==='number'?value:null);
     }
     const identifier=idIndex<0?'':cells[idIndex];
     const noId=idIndex>=0&&!identifier;
     const problems=[];
     if(missing.length){counts.missing++;problems.push('缺答 '+missing.join('、'));}
     if(invalid.length){counts.invalid++;problems.push('值异常 '+invalid.join('、'));}
     if(noId){counts.noId++;problems.push('编号空缺');}
     const row={line,values,missing,invalid,noId,problems,group:0,selected:false,eligible:!problems.length};
     if(identifier){
       if(!groups.has(identifier))groups.set(identifier,[]);
       groups.get(identifier).push(row);
     }
     byLine.set(line,row);
     return row;
   });
   const duplicates=[];
   for(const group of groups.values()){
     if(group.length<2)continue;
     duplicates.push(group);counts.groups++;counts.repeated+=group.length;
     const keep=group.filter(r=>chosen.has(r.line)&&r.eligible);
     if(keep.length===1)counts.settled++;
     for(const r of group){
       r.group=duplicates.length;
       r.selected=keep.length===1&&r===keep[0];
       if(!r.selected)r.problems.push('重复组 '+r.group+(keep.length===1?' 未保留':' 待选'));
     }
   }
   for(const r of records){
     r.used=r.problems.length===0;
     r.sum=r.used?r.values.reduce(add,0):null;
     r.mean=r.used?r.sum/cols.length:null;
   }
   const used=records.filter(r=>r.used);
   const result=summary(used,cols.length,rules.low,rules.high);
   return {rules,cols,counts,records,byLine,duplicates,result,
      excluded:records.length-used.length,reverse:cols.filter(c=>c.reverse).length};
 }
 function choose(report,chosen,line){
   const r=report.byLine.get(line);
   check(r?.group&&r.eligible,'只能从重复组中保留一份有效答卷');
   const next=new Set(chosen);
   for(const member of report.duplicates[r.group-1])next.delete(member.line);
   if(!r.selected)next.add(line);
   return next;
 }
 return {suggest,prepare,score,choose,summary,version};
})();
if(typeof module!=='undefined')module.exports=Survey;
