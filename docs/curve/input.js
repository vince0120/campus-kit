'use strict';
// One import produces an immutable stream. Edits operate on ranges of that
// stream so every exclusion still points back to the original observation.
function createCurveInput(events){
 const limit={files:12,parts:72,points:200000,keys:180,bytes:64*1024*1024,total:96*1024*1024,
   text:24*1024*1024,labels:9000000,step:1000000000000};
 const fail=(kind,at)=>{throw Object.assign(Error(kind),{kind,at});};
 const ok=(cond,k,i)=>{if(!cond)fail(k,i);};
 const num=/^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i;
 const nan=/^[+-]?(?:nan|inf(?:inity)?)$/i;
 const label=(s,i)=>{
   ok(typeof s==='string'&&s.trim().length&&s.length<=128&&!/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069\ud800-\udfff]/u.test(s),'tag',i);
   return s;
 };
 const missing=v=>v==null||typeof v==='string'&&!v.trim();
 const numeric=(v,k,i)=>{
   ok((typeof v==='number'||typeof v==='string'&&num.test(v.trim()))&&Number.isFinite(+v),k,i);
   return +v;
 };
 const index=(v,i)=>{
   const step=numeric(v,'step',i);
   ok(Number.isSafeInteger(step)&&step>=0&&step<=limit.step,'step',i);
   return step;
 };
 const key=s=>s.trim().toLowerCase().replace(/[\s_-]+/g,'');
 const times=new Set(['walltime','walltimes','timestamp','timestampms','walltimems']);
 function time(v,unit,i){
   if(missing(v))return null;
   const value=numeric(v,'time',i);
   ok(value>=0&&value<=8640000000000000,'time',i);
   return unit.endsWith('ms')?value/1000:value;
 }
 function delimited(text,each){
   let rec=[],field='',quoted=false,closed=false,at=1;
   const sep=text.split(/\r?\n/,1)[0].includes('\t')?'\t':',';
   function push(){
     ok(rec.length<256,'columns',at);rec.push(field);field='';closed=false;
   }
   for(let j=0;j<=text.length;j++){
     const c=text[j];
     if(quoted){
       if(c==='"'){
         if(text[j+1]==='"'){field+='"';j++;}
         else {quoted=false;closed=true;}
       }else {ok(c!==undefined,'csv',at);field+=c;}
     }else if(c===sep)push();
     else if(c===undefined||c==='\r'||c==='\n'){
       if(c==='\r'&&text[j+1]==='\n')j++;
       push();
       if(rec.some(x=>!missing(x)))each(rec,at);
       rec=[];at++;
     }else if(c==='"'){
       ok(!field&&!closed,'csv',at);quoted=true;
     }else{
       ok(!closed||c===' '||c==='\t','csv',at);
       if(!closed)field+=c;
     }
     ok(field.length<=8192,'csv',at);
   }
   return sep;
 }
 function read(bytes,name='',left=limit.points){
   ok(bytes.length>0&&bytes.length<=limit.bytes,'size');
   const rows=[],cuts=[],pool=new Map(),previous=new Map();
   let labelSize=0,invalid=0,records=0,skipped=0,empty=0,ignored=0,tail=0,format='',single=false;
   function mark(step,at,type){
     ok(cuts.length<limit.parts,'parts',at);
     let i=rows.length;
     // When one of several Summary tags goes backwards, keep all
     // scalars from this record together in the suggested segment.
     if(type==='back')while(i&&rows[i-1].at===at)i--;
     cuts.push({i,step,at,type});previous.clear();
     for(let j=i;j<rows.length;j++)previous.set(rows[j].tag,rows[j].step);
   }
   function add(step,wall,at,tag,value){
     index(step,at);
     if(!pool.has(tag)){label(tag,at);pool.set(tag,tag);}
     tag=pool.get(tag);
     labelSize+=tag.length;
     ok(rows.length<left&&pool.size<=limit.keys&&labelSize<=limit.labels,'limit',at);
     if(previous.has(tag)&&step<previous.get(tag))mark(step,at,'back');
     previous.set(tag,step);
     if(!Number.isFinite(value)){
       ok(typeof value==='number'||typeof value==='string'&&nan.test(value.trim()),'number',at);
       value=null;invalid++;
     }
     rows.push({step,wall,at,tag,v:value});
   }
   const number=(v,i)=>typeof v==='number'||typeof v==='string'&&nan.test(v.trim())?v:numeric(v,'number',i);
   const addRow=(values,at,strict=false)=>{
     let step,unit,wall,tag,tagField,numberField;
     const cols=Object.keys(values);
     ok(cols.length<=256,'columns',at);
     for(const col of cols){
       const k=key(col);
       if(k==='step'||k==='globalstep'){
         ok(step===undefined,'header',at);
         step=index(values[col],at);
       }else if(times.has(k)){
         ok(!unit,'header',at);
         unit=k;wall=time(values[col],k,at);
       }else if(k==='tag'||k==='metric'||k==='key')tagField=col;
       else if(k==='value')numberField=col;
     }
     ok(step!==undefined,'step',at);
     if(tagField&&numberField)tag=label(values[tagField],at);
     const length=rows.length;
     const metrics=cols.filter(x=>!['step','globalstep'].includes(key(x))&&!times.has(key(x)));
     if(tag){
       ok(metrics.length===2,'long',at);
       const v=values[numberField];
       if(!missing(v))add(step,wall??null,at,tag,number(v,at));
     }else{
       for(const col of metrics){
         const v=values[col];
         if(missing(v))continue;
         if(!strict&&typeof v!=='number'&&(typeof v!=='string'||!num.test(v.trim())&&!nan.test(v.trim()))){
           ignored++;continue;
         }
         add(step,wall??null,at,col,number(v,at));
       }
       if(metrics.length===1&&numberField)single=true;
     }
     if(length===rows.length)empty++;
     records++;
   };
   function json(text){
     function item(obj,at){
       ok(obj&&typeof obj==='object'&&!Array.isArray(obj),'json',at);
       addRow(obj,at);
     }
     let data;
     try{data=JSON.parse(text);}
     catch{
       format='JSONL';
       let i=0;
       for(const line of text.split(/\r\n?|\n/)){
         i++;
         if(!line.trim())continue;
         let obj;
         try{obj=JSON.parse(line);}catch{fail('json',i);}
         item(obj,i);
       }
       return;
     }
     format='JSON';
     if(data&&Object.hasOwn(data,'log_history')){
       ok(Array.isArray(data.log_history),'json');data=data.log_history;format='Trainer';
     }
     if(Array.isArray(data))data.forEach((row,i)=>item(row,i+1));
     else item(data,1);
   }
   const isEvent=bytes.subarray(0,12).includes(0)||/tfevents/i.test(name)&&!/[.](?:csv|tsv|jsonl?|txt)$/i.test(name);
   if(isEvent){
     format='TensorBoard';
     ({records,skipped,tail}=events.read(bytes,(step,wall,i,result)=>{
       if(result===null)mark(index(step,i),i,'start');
       else add(step,wall,i,result.tag,result.num);
     }));
   }else{
     ok(bytes.length<=limit.text,'size');
     let text;
     try{text=new TextDecoder('utf-8',{fatal:true}).decode(bytes);}catch{fail('utf8');}
     text=text.trimStart();
     if(/^[\[{]/.test(text))json(text);
     else if(/^\d+\s/.test(text)){
       // The legacy MLflow file store uses one metric per file. Avoid
       // inferring keys from paths, which may contain private identifiers.
       format='MLflow';single=true;
       let i=0;
       for(const line of text.split(/\r\n?|\n/)){
         i++;
         if(!line.trim())continue;
         const parts=line.trim().split(/\s+/);
         ok(parts.length===3&&/^\d+$/.test(parts[0]),'mlflow',i);
         add(index(parts[2],i),time(parts[0],'timestampms',i),i,'value',number(parts[1],i));
         records++;
       }
     }else{
       let header=null;
       const sep=delimited(text,(row,i)=>{
         if(!header){
           header=row.map(v=>label(v,i));
           ok(new Set(header).size===row.length&&header.some(v=>['step','globalstep'].includes(key(v))),'header',i);
           return;
         }
         ok(row.length===header.length,'columns',i);
         addRow(Object.fromEntries(row.map((v,j)=>[header[j],v])),i,true);
       });
       format=sep===','?'CSV':'TSV';
     }
   }
   ok(rows.length||cuts.length,'empty');
   return {name,format,rows,cuts,single:pool.size===1&&single,records,skipped,empty,ignored,tail,invalid,labelSize};
 }
 const readText=(s,name)=>read(new TextEncoder().encode(s),name);
 function check(files){
   const sum=fn=>files.reduce((tot,f)=>tot+fn(f),0);
   ok(files.length>0&&files.length<=limit.files,'files');
   ok(sum(f=>f.labelSize)<=limit.labels&&sum(f=>f.rows.length)<=limit.points,'limit');
   ok(sum(f=>f.rows.length)>0,'empty');
   ok(sum(f=>f.cuts.length+Number(f.cuts[0]?.i!==0))<=limit.parts,'parts');
   const tags=new Set();
   for(const f of files)for(const row of f.rows)tags.add(row.tag);
   ok(tags.size<=limit.keys,'limit');
 }
 return {read,readText,limit,label,check};
}
const CurveInput=createCurveInput(typeof module!=='undefined'?require('./events.js'):RunEvents);
if(typeof module!=='undefined')module.exports=CurveInput;
