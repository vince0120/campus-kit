'use strict';
const ScreenDesk=(()=>{
 const I=typeof module==='undefined'?BibInput:require('../dedupe/read.js');
 const W=typeof module==='undefined'?BibOutput:require('../dedupe/write.js');
 const version='campuskit-screen/1';
 const answers=['read','exclude','discuss'];
 const wording={read:'查全文',exclude:'排除',discuss:'待讨论'};
 const roles={A:'甲',B:'乙'};
 const states={gap:'待补筛',conflict:'方向不同',reason:'理由不同',unsure:'有待讨论',agree:'两人一致'};
 const requireThat=(flag,msg)=>{if(!flag)throw Error(msg);};
 const object=x=>!!x&&typeof x==='object'&&!Array.isArray(x);
 const code=i=>'R'+String(i+1).padStart(4,'0');
 const numbered=(i,q)=>code(i)+' · '+(q.title||'缺题名');
 const integer=(n,min,max)=>Number.isInteger(n)&&n>=min&&n<=max;
 const line=(x,n,name,allowEmpty=true)=>{
   requireThat(typeof x==='string'&&x.length<=n&&!/[\x00-\x08\x0b\x0c\x0e-\x1f\ufffd]/.test(x),name+'应为不超过 '+n+' 字的文本');
   const s=x.replace(/\r\n?/g,'\n').trim();
   requireThat(allowEmpty||s,name+'不能为空');
   return s;
 };
 function protocol(p){
   requireThat(object(p),'缺少筛选规则');
   const name=line(p.name,120,'主题',false);
   const goal=line(p.goal,3000,'查全文的条件',false);
   requireThat(Array.isArray(p.reasons)&&p.reasons.length>0&&p.reasons.length<=15,'请提供 1 至 15 条排除理由');
   const reasons=p.reasons.map(s=>line(s,90,'排除理由',false));
   requireThat(![name,...reasons].some(s=>/[\t\r\n]/.test(s)),'每条理由和主题各占一行');
   requireThat(new Set(reasons.map(s=>s.normalize('NFKC').toLowerCase())).size===reasons.length,'排除理由不能重复');
   return {name,goal,reasons};
 }
 // The distributed dataset contains normalized records, not filenames, paths or raw inputs.
 function paper(r,i){
   const fail='第 '+(i+1)+' 条书目';
   requireThat(object(r)&&r.id===i&&integer(r.file,0,29)&&integer(r.at,1,I.maxRecords),fail+'编号或顺序不符');
   const t={id:i,file:r.file,at:r.at,key:line(r.key,2000,fail+'源编号')};
   for(const [k,label] of Object.entries(I.fields)){
     const v=r[k];
     if(k==='authors'||k==='keywords'){
       requireThat(Array.isArray(v)&&v.length<=3000,fail+label+'格式有误');
       t[k]=v.map(s=>line(s,90000,fail+label,false));
       requireThat(t[k].join('; ').length<=90000,fail+label+'过长');
     }else t[k]=line(v,k==='abstract'?80000:k==='title'?3000:5000,fail+label);
   }
   requireThat(/^[A-Z][A-Z0-9]{1,11}$/.test(t.type)&&(!t.year||/^[12]\d{3}$/.test(t.year)),fail+'类型或年份有误');
   return t;
 }
 function batchCheck(x){
   requireThat(object(x)&&typeof x.id==='string'&&/^[a-f0-9]{32}$/.test(x.id),'批次号有误');
   requireThat(Array.isArray(x.records)&&integer(x.records.length,1,I.maxRecords),'书目数量应在 1 至 8,000 条之间');
   const b={id:x.id,rules:protocol(x.rules),records:x.records.map(paper)};
   requireThat(JSON.stringify(b).length<=16000000,'书目过大，请分批处理');
   return b;
 }
 function create(files,rules,id){
   if(id===undefined)id=Array.from(crypto.getRandomValues(new Uint8Array(16)),v=>v.toString(16).padStart(2,'0')).join('');
   const {records}=I.parse(files);
   return batchCheck({id,rules,records});
 }
 const empty=batch=>Array.from(batch.records,()=>null);
 function sheet(batch,role){
   requireThat(Object.hasOwn(roles,role)&&typeof role==='string','请选择甲或乙');
   return {version,phase:'sheet',batch,role,votes:empty(batch)};
 }
 function vote(batch,i,v,final=false){
   const msg=code(i)+' · ';
   requireThat(integer(i,0,batch.records.length-1),'没有这条文献');
   if(v===null)return null;
   requireThat(object(v)&&v.id===i,msg+'判断与文献编号不符');
   const value=v.value;
   requireThat(answers.includes(value)&&!(final&&value==='discuss'),msg+(final?'讨论后请决定查全文或排除':'请选择查全文、排除或待讨论'));
   if(value==='exclude')requireThat(integer(v.reason,0,batch.rules.reasons.length-1),msg+'请选一条排除理由');
   else requireThat(v.reason===null,msg+'非排除判断不应带有排除理由');
   const note=line(v.note,280,msg+'备注');
   return {id:i,value,reason:v.reason,note};
 }
 function validateVotes(batch,data,final=false){
   requireThat(Array.isArray(data)&&data.length===batch.records.length,'判断条数与书目不一致');
   return Array.from(data,(v,i)=>vote(batch,i,v,final));
 }
 function restore(data){
   requireThat(object(data)&&data.version===version,'请选择双人初筛生成的任务或进度 JSON');
   const {phase}=data;
   const batch=batchCheck(data.batch);
   if(phase==='sheet'){
     const w=sheet(batch,data.role);w.votes=validateVotes(batch,data.votes);return w;
   }
   requireThat(phase==='joint','不支持的进度版本');
   const joint={version,phase,batch,A:validateVotes(batch,data.A),B:validateVotes(batch,data.B),final:validateVotes(batch,data.final,true)};
   requireThat(!gaps(joint).length,'存在未完成的个人判断，请先分别补齐后再合并');
   return joint;
 }
 function parse(s){
   requireThat(typeof s==='string'&&s.length<=36000000,'进度过大，请检查文件');
   let data;
   try{data=JSON.parse(s.replace(/^\ufeff/,''));}catch{throw Error('无法读取 JSON，请检查文件是否完整');}
   return restore(data);
 }
 function combine(first,second){
   const x=restore(first),y=restore(second);
   requireThat(x.phase==='sheet'&&y.phase==='sheet','请选甲、乙两人的个人文件');
   requireThat(x.role!==y.role,'选到了同一角色的两份文件，请分别选择甲和乙的文件');
   requireThat(x.batch.id===y.batch.id,'两份文件的批次号不同。请使用同一份分发包中的甲乙任务');
   requireThat(JSON.stringify(x.batch.rules)===JSON.stringify(y.batch.rules),'两份筛选规则不一致，请核对任务版本');
   requireThat(JSON.stringify(x.batch.records)===JSON.stringify(y.batch.records),'两份书目内容或顺序不同，请核对任务版本');
   const A=x.role==='A'?x:y,B=x.role==='B'?x:y;
   return {version,phase:'joint',batch:A.batch,A:A.votes,B:B.votes,final:empty(A.batch)};
 }
 function gaps(j){
   const out=[];
   for(const [i,r] of j.batch.records.entries()){
     if(j.A[i]&&j.B[i])continue;
     out.push({id:i,A:!j.A[i],B:!j.B[i]});
   }
   return out;
 }
 function state(a,b){
   if(!a||!b)return 'gap';
   if(a.value==='discuss'||b.value==='discuss')return 'unsure';
   if(a.value!==b.value)return 'conflict';
   return a.reason!==b.reason?'reason':'agree';
 }
 function agree(A,B){
   const n=A.length;
   requireThat(n>0&&n===B.length,'两人记录数不一致');
   const matrix=answers.map(()=>[0,0,0]),rows=[0,0,0],cols=[0,0,0];
   let same=0;
   for(let i=0;i<n;i++){
     const a=answers.indexOf(A[i]?.value),b=answers.indexOf(B[i]?.value);
     requireThat(a>=0&&b>=0,'请先补齐两人的判断');
     matrix[a][b]++;rows[a]++;cols[b]++;if(a===b)same++;
   }
   const expected=rows.reduce((sum,v,i)=>sum+v*cols[i],0);
   const kappa=expected===n*n?null:(n*same-expected)/(n*n-expected);
   return {matrix,same,n,kappa};
 }
 function decision(j,i){
   const kind=state(j.A[i],j.B[i]);
   const resolved=j.final[i];
   const agreed=kind==='agree'?j.A[i]:null;
   return {id:i,kind,resolved,result:resolved||agreed};
 }
 function compare(j){
   requireThat(j.phase==='joint','请先合并两份个人进度');
   const missing=gaps(j);
   if(missing.length)return {missing};
   const stats=agree(j.A,j.B);
   const tally={read:0,exclude:0,pending:0,manual:0,agree:0,conflict:0,reason:0,unsure:0};
   const reasons=j.batch.rules.reasons.map(()=>0),entries=[];
   for(let i=0;i<stats.n;i++){
     const e=decision(j,i);
     tally[e.kind]++;
     if(e.resolved)tally.manual++;
     if(e.result){
       tally[e.result.value]++;
       if(e.result.value==='exclude')reasons[e.result.reason]++;
     }else tally.pending++;
     entries.push(e);
   }
   return {missing,stats,tally,reasons,entries};
 }
 function record(work,i,value){
   const final=work.phase==='joint';
   if(final)requireThat(!gaps(work).length,'请先补齐个人判断');
   const entry=vote(work.batch,i,value,final);
   (final?work.final:work.votes)[i]=entry;
 }
 const why=(batch,v)=>v?.value==='exclude'?batch.rules.reasons[v.reason]:'';
 function missingCsv(j){
   return W.csv([['任务编号','源编号','题名','甲需补筛','乙需补筛'],...gaps(j).map(p=>{
     const r=j.batch.records[p.id];
     return [code(p.id),r.key,r.title,p.A?'是':'',p.B?'是':''];
   })]);
 }
 function resultFiles(work){
   const j=restore(work),z=compare(j);
   requireThat(!z.missing.length&&!z.tally.pending,'还有待讨论的条目，请先核对完毕');
   const {batch}=j;
   const read=z.entries.filter(e=>e.result.value==='read').map(e=>({record:batch.records[e.id]}));
   const audit=[['任务编号','源编号','来源顺序','源条目','题名','年份','DOI','摘要状态','甲','甲排除理由','甲备注','乙','乙排除理由','乙备注',
     '初始关系','处理方式','结论','最终排除理由','共同备注']];
   const describe=v=>[wording[v.value],why(batch,v),v.note];
   for(const e of z.entries){
     const i=e.id,r=batch.records[i];
     audit.push([code(i),r.key,r.file+1,r.at,r.title,r.year,r.doi,r.abstract?'有':'缺',
       ...describe(j.A[i]),...describe(j.B[i]),states[e.kind],e.resolved?'讨论后确认':'沿用一致判断',
       wording[e.result.value],why(batch,e.result),e.resolved?.note||'']);
   }
   const list=[['任务编号','源编号','题名','作者','年份','刊名或会议','DOI','网址','摘要'],...read.map(({record:r})=>
     [code(r.id),r.key,r.title,r.authors.join('; '),r.year,r.venue,r.doi,r.url,r.abstract])];
   const {tally:t,stats:s}=z;
   const report=[batch.rules.name,'批次 '+batch.id,'','查全文的条件',batch.rules.goal,'',
     '共 '+s.n+' 条题录，查全文 '+t.read+' 条，排除 '+t.exclude+' 条。',
     '初始一致 '+t.agree+' 条，方向不同 '+t.conflict+' 条，排除理由不同 '+t.reason+' 条，有待讨论 '+t.unsure+' 条。',
     '人工确认 '+t.manual+' 条。以上仅为题名与摘要初筛，尚未核对全文。','',
     '排除理由',...z.reasons.map((v,i)=>batch.rules.reasons[i]+'　'+v+' 条'),'',
     '初始三类判断的一致数 '+s.same+' / '+s.n+'，包括两人都选待讨论和排除理由不同的情况。',
     '未加权 Cohen κ '+(s.kappa===null?'无法计算（两人始终给出相同的单一类别）':s.kappa.toFixed(4)),
     '行是甲，列是乙。类别依次为查全文、排除、待讨论。',...s.matrix.map(r=>r.join('  ')),''].join('\r\n');
   const output={'screening.csv':W.csv(audit),'full-text.csv':W.csv(list),'summary.txt':report};
   if(read.length)output['full-text.ris']=W.ris(read,code);
   return output;
 }
 return {version,roles,answers,wording,states,code,numbered,protocol,create,sheet,parse,restore,combine,gaps,state,agree,
   decision,compare,record,why,missingCsv,resultFiles};
})();
if(typeof module!=='undefined')module.exports=ScreenDesk;
