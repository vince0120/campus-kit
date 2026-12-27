'use strict';
// Sheet projects include the extracted cells, edits and term settings.
// Neither the original workbook nor the comparison calendar is embedded.
const AuditProject=((A,S)=>{
 const {check}=A;
 function text(v,cap,single=false){
   check(typeof v==='string'&&v.length<=cap&&!/[\u0000\u202a-\u202e\u2066-\u2069]/.test(v)&&(!single||!/[\n\r\t]/.test(v)),'backup');
   return v;
 }
 function fields(arr){
   check(Array.isArray(arr)&&arr.length&&arr.length<=16,'backup');
   return arr.map(v=>Object.fromEntries(['title','day','weeks','when','room'].map(k=>[k,text(v[k],5000)])));
 }
 function restore(json){
   try{
     check(typeof json==='string'&&json.length<12000000,'backup');
     const data=JSON.parse(json);
     check(data?.type==='CampusKit Timetable Audit'&&data.version===1,'backup');
     const name=text(data.name,280,true);
     const {start,weeks,even,bells,moves,alias}=data.input;
     check(typeof even==='boolean','backup');
     const input={start,weeks,even,bells,moves,alias:text(alias,8000)};
     const cfg=A.term(input);
     const {type,entries,header,notes={}}=data.source;
     check(['flat','grid'].includes(type)&&Number.isSafeInteger(header)&&header>=1&&header<=1048576,'backup');
     check(Array.isArray(entries)&&entries.length>0&&entries.length<=600,'backup');
     const ids=new Set();
     const list=entries.map(e=>{
       const id=text(e.id,14,true);
       check(!ids.has(id)&&/^[A-Z]{1,3}\d{1,7}$/.test(id),'backup');ids.add(id);
       check(['','outside','parse','unread','periodDiff','merge','split'].includes(e.problem),'backup');
       const item={id,problem:e.problem,raw:text(e.raw,5000),fields:fields(e.fields)};
       if(e.axis!==undefined)item.axis=text(e.axis,5000);
       if(e.inherited){
         check(Array.isArray(e.inherited)&&e.inherited.length<=10,'backup');
         item.inherited=e.inherited.map(v=>text(v,3,true));
       }
       return item;
     });
     const kept={};
     for(const k of ['hidden','hiddenCols','formulas','unread','large','merged']){
       if(k in notes){
         check(Number.isSafeInteger(notes[k])&&notes[k]>=0&&notes[k]<=500000,'backup');
         kept[k]=notes[k];
       }
     }
     const source={type,entries:list,header,notes:kept};
     check(Array.isArray(data.edits)&&data.edits.length<=600,'backup');
     const edits=new Map();
     for(const [id,v] of data.edits){
       check(ids.has(id)&&!edits.has(id),'backup');
       edits.set(id,v.ignored===true?{ignored:true}:{fields:fields(v.fields)});
     }
     S.compile(source,edits,cfg);
     return {source,edits,name,input,cal:null,targetName:'',demo:false};
   }catch{A.fail('backup');}
 }
 function backup({source,name,edits,input}){
   check(!Object.hasOwn(source,'ics'),'backup');
   const json=JSON.stringify({type:'CampusKit Timetable Audit',version:1,source,name,edits:Array.from(edits),input});
   restore(json);
   return json;
 }
 return {backup,restore};
})(typeof module!=='undefined'?require('./rules.js'):AuditRules,typeof module!=='undefined'?require('./sheet.js'):AuditSheet);
if(typeof module!=='undefined')module.exports=AuditProject;
