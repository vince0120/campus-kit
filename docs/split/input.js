'use strict';
// The browser and Node checks use the same explicit column mapping.
// IDs are strings. Never parse them as numbers or infer kinship from a filename.
const SplitInput=(()=>{
 const limit={bytes:12*1024*1024,rows:50000,columns:128,cells:1600000,labels:120,keys:4};
 const fail=(kind,at=0,extra='')=>{throw Object.assign(Error(kind),{kind,at,extra});};
 const check=(ok,...args)=>{if(!ok)fail(...args);};
 const invalid=/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069\ud800-\udfff]/u;
 function clean(s,kind,at,max=240){
   check(typeof s==='string'&&s.length<=max&&!invalid.test(s),kind,at);
   return s.trim();
 }
 const key=v=>v.normalize('NFKC').toLowerCase().trim().replace(/[\s_-]+/g,'');
 const collate=(a,b)=>a<b?-1:a>b?1:0;
 function separator(raw){
   const counts=new Map([['\t',0],[',',0],[';',0]]);
   let quote=false;
   for(let i=0;i<raw.length;i++){
     const c=raw[i];
     if(c==='"')quote=!quote;
     if(quote)continue;
     if(c==='\n'||c==='\r'){
       if(Array.from(counts.values()).some(n=>n))break;
     }
     if(counts.has(c))counts.set(c,counts.get(c)+1);
   }
   return Array.from(counts).sort((a,b)=>b[1]-a[1])[0][0];
 }
 function read(text,sep=''){
   check(typeof text==='string'&&text.length<=limit.bytes,'size');
   check(new TextEncoder().encode(text).length<=limit.bytes,'size');
   const raw=text.replace(/^\ufeff/,'');
   if(!sep)sep=separator(raw);
   check(['\t',',',';'].includes(sep),'delimiter');
   const data=[];
   let cols=null,at=1,line=1,cells=0,rec=[],field='',quoted=false,closed=false;
   const push=()=>{
     check(++cells<=limit.cells&&rec.length<limit.columns,'columns',at);
     rec.push(field);field='';closed=false;
   };
   function keep(){
     if(rec.length===1&&!rec[0].trim())return;
     if(!cols){
       cols=rec.map(c=>clean(c,'header',at,88));
       check(cols.length>=2&&cols.every(Boolean)&&new Set(cols).size===cols.length,'header',at);
     }else{
       check(rec.length===cols.length,'width',at,cols.length);
       check(data.length<limit.rows,'size');
       data.push({at,cells:rec});
     }
   }
   for(let i=0;i<=raw.length;i++){
     const c=raw[i];
     if(quoted){
       if(c==='"'){
         if(raw[i+1]==='"'){field+='"';i++;}
         else{quoted=false;closed=true;}
       }else{
         check(c!==undefined,'csv',at);
         if(c==='\n'||c==='\r'&&raw[i+1]!=='\n')line++;
         field+=c;
       }
     }else if(c===sep)push();
     else if(c===undefined||c==='\r'||c==='\n'){
       if(c==='\r'&&raw[i+1]==='\n')i++;
       push();keep();rec=[];at=++line;
     }else if(c==='"'){
       check(!closed&&field==='','csv',at);quoted=true;
     }else{
       check(!closed||c===' '||c==='\t','csv',at);
       if(!closed)field+=c;
     }
     check(field.length<=8192,'csv',at);
   }
   check(cols&&data.length,'empty');
   return {cols,data,sep};
 }
 const aliases={
   id:'id|filename|imageid|rowid|sample|sampleid|path|file|image|样本|样本编号|样本号|样本id|文件名|路径|序号',
   side:'split|partition|subset|set|splits|数据集|划分|原划分|分区|集合|用途|所属集',
   label:'label|target|class|category|activity|classid|类别|分类|活动|标签|类名',
   group:'group|groups|groupid|origin|originid|source|sourceid|original|originalid|video|videoid|clip|clipid|subject|subjectid|session|sessionid|speaker|speakerid|participant|participantid|person|personid|recording|recordingid|digest|md5|sha256|hash|来源|原图|原图号|源文件|来源编号|视频|视频号|参与者|受试者|受试者编号|被试|被试编号|说话人|录音|组号|片段|同源号|原片|分组|来源组|人物|批次'
 };
 function suggest({cols}){
   const names=cols.map(key);
   const indices=k=>aliases[k].split('|').map(n=>names.indexOf(n)).filter(n=>n>=0);
   const get=k=>indices(k)[0]??-1;
   return {id:get('id'),side:get('side'),label:get('label'),
     group:[...new Set(indices('group'))].sort((a,b)=>a-b).slice(0,limit.keys),fold:false};
 }
 function partition(v,at){
   switch(key(v)){
     case 'train':case 'training':case '训练':case '训练集':return 'train';
     case 'val':case 'dev':case 'valid':case 'validation':case '验证':case '验证集':case '开发集':return 'val';
     case 'test':case 'testing':case 'holdout':case '测试':case '测试集':case '留出集':return 'test';
     default:fail('side',at);
   }
 }
 function select(table,map){
   const {id,side,label,group,fold}=map;
   const {cols,data}=table;
   check(Array.isArray(group)&&group.length>=1&&group.length<=limit.keys,'keys');
   const list=[...[id,side,label].filter(i=>i!==-1),...group];
   check(list.every(i=>Number.isInteger(i)&&i>=0&&i<cols.length)&&
     new Set(list).size===list.length&&typeof fold==='boolean','mapping');
   const seen=new Map(),labels=new Set(),blanks=group.map(()=>0);
   const rows=data.map(({cells,at},i)=>{
     const part=side===-1?'train':partition(clean(cells[side],'side',at,80),at);
     const name=id===-1?'row-'+(i+1):cells[id];
     check(clean(name,'id',at)!=='','id',at);
     check(!seen.has(name),'duplicate',at,seen.get(name));seen.set(name,at);
     // Never access test labels, even to score a proposed class distribution.
     const outcome=part==='test'||label===-1?null:clean(cells[label],'label',at,120);
     if(outcome!==null){
       check(outcome.length,'label',at);labels.add(outcome);
       check(labels.size<=limit.labels,'classes',at);
     }
     const keys=group.map((j,k)=>{
       const v=clean(cells[j],'key',at);
       if(!v)blanks[k]++;
       return fold?v.normalize('NFKC').toLowerCase().trim():v;
     });
     check(keys.some(Boolean),'missing',at);
     return {i,at,id:name,side:part,label:outcome,keys};
   });
   return {rows,cols:group.map(i=>cols[i]),labels:Array.from(labels).sort(collate),
     blanks,map:{...map,group:group.slice()},headers:cols.slice()};
 }
 function escape(s){
   let v=String(s);
   if(/^[\s\u0000-\u001f]*[=+\-@＝＋－＠]/u.test(v)||/^[\r\n\t]/.test(v))v="'"+v;
   return '"'+v.replaceAll('"','""')+'"';
 }
 const csv=lines=>lines.map(row=>row.map(escape).join(',')).join('\r\n')+'\r\n';
 return {limit,check,fail,read,suggest,select,partition,csv,collate};
})();
if(typeof module==='object')module.exports=SplitInput;
