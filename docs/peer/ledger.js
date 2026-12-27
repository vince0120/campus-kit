'use strict';
const Ledger=(()=>{
 const P=typeof module!=='undefined'?require('./match.js'):Peer;
 const state=P.state;
 const phases=Object.keys(state);
 const note=s=>{
   if(typeof s!=='string'||s.length>500||/[\x00-\x08\x0b\x0c\x0e-\x1f\ufffd]/.test(s))throw Error('任务说明请控制在 500 字以内');
   return s.trim();
 };
 function sample(){
   const cfg={roster:Array.from({length:8},(_,i)=>'P0'+(i+1)+',G'+Math.floor(1+i/2)).join('\n'),
     need:2,cap:2,rules:'P02 P05\nP07 P04',seed:13,groups:true};
   const list=P.solve(cfg).links;
   ['done','done','sent','open','done','sent','open','sent'].forEach((v,i)=>list[i].state=v);
   return P.inspect(cfg,list);
 }
 function progress(z,by,work,value){
   let changed=false;
   const next=z.links.map(t=>{
     if(t.by!==by||t.work!==work)return t;
     changed=true;
     return {...t,state:value};
   });
   if(!changed)throw Error('未找到任务');
   return P.inspect(z.cfg,next);
 }
 function sent(z,by){
   const next=z.links.map(t=>t.state==='open'&&(!by||by===t.by)?{...t,state:'sent'}:t);
   return P.inspect(z.cfg,next);
 }
 function pin(z,s){
   if(typeof s!=='string'||!s.trim()||s.length>60000)throw Error('请粘贴要保留的评阅记录，每行一条');
   const all=new Map(z.links.map(t=>[P.key(t.by,t.work),t])),seen=new Set();
   for(const [i,line] of s.normalize('NFKC').replace(/\r\n?/g,'\n').split('\n').entries()){
     if(!line.trim())continue;
     const f=line.trim().split(/\s*[,>→]\s*|\s+/);
     if(!seen.size&&f.join(',')==='评阅人,作品,进度')continue;
     const [by,work,status='已发']=f;
     const id=P.key(by,work),current=all.get(id),where='第 '+(i+1)+' 行';
     if(f.length<2||f.length>3||!['已发','完成','sent','done'].includes(status))throw Error(where+'请按「评阅人 作品 已发」或「评阅人 作品 完成」填写');
     if(seen.has(id))throw Error(where+'任务重复');
     seen.add(id);
     const value=['完成','done'].includes(status)?'done':'sent';
     if(current?.state==='done'&&value==='sent')throw Error(where+'已经完成，不能通过补录倒退进度');
     all.set(id,{by,work,state:value});
   }
   if(!seen.size)throw Error('没有可保留的任务');
   const z2=P.solve(z.cfg,[...all.values()]);
   const updated=z2.links.filter(t=>seen.has(P.key(t.by,t.work)));
   return {...z2,delta:P.diff(z.links,z2.links),updated};
 }
 function record(z,message){
   const {cfg,links}=P.inspect(z.cfg,z.links);
   return JSON.stringify({format:'CampusKit-Peer-1',cfg,links,message:note(message)},null,2);
 }
 function restore(s){
   if(typeof s!=='string'||s.length>1024*1024)throw Error('进度文件过大，请核对');
   let raw;
   try{raw=JSON.parse(s.replace(/^\uFEFF/,''));}catch{throw Error('无法读取 JSON 进度文件');}
   if(raw?.format!=='CampusKit-Peer-1')throw Error('需要本工具导出的 JSON 进度文件');
   return {plan:P.inspect(raw.cfg,raw.links),message:note(raw.message)};
 }
 function csv(z){
   const quote=s=>'"'+s.replaceAll('"','""')+'"';
   const lines=z.links.map(t=>[t.by,t.work,state[t.state]].map(quote).join(','));
   return '\uFEFF评阅人,作品,进度\r\n'+lines.join('\r\n')+'\r\n';
 }
 function tickets(z,message,scope){
   if(!['open','active','all'].includes(scope))throw Error('请选择派发范围');
   const out=[],info=note(message);
   for(const p of z.rows){
     const list=p.out.filter(t=>scope==='all'||(scope==='active'?t.state!=='done':t.state==='open'));
     if(!list.length)continue;
     const body=['课程互评 · '+p.id,'',...list.map((t,i)=>(i+1)+'. 作品 '+t.work+
       (scope==='all'?'（'+state[t.state]+'）':''))];
     if(info)body.push('',info);
     out.push({id:p.id,tasks:list.length,name:'互评-'+p.id+'.txt',body:body.join('\r\n')+'\r\n'});
   }
   return out;
 }
 // Set a single personal limit without changing all other participants' defaults.
 function limit(z,id,newCap){
   const p=z.rows.find(p=>p.id===id);
   if(!p)throw Error('未找到这个评阅人');
   if(!Number.isSafeInteger(newCap)||newCap<0||newCap>P.limits.cap)throw Error('上限应为 0 至 8 的整数');
   const lines=P.lines(z.cfg.roster),fields=P.fieldsOf(lines[p.line]);
   fields[3]=String(newCap);
   lines[p.line]=fields.join(',');
   const next={...z.cfg,roster:lines.join('\n')};
   return P.solve(next,z.links);
 }
 return {state,phases,sample,progress,sent,pin,record,restore,csv,tickets,limit};
})();
if(typeof module!=='undefined')module.exports=Ledger;
