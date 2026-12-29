'use strict';
const TopicForms=(()=>{
 const X=typeof module==='undefined'?TopicMatch:require('./engine.js');
 const Sheet=typeof module==='undefined'?ExamSheet:require('../changes/workbook.js');
 const kinds=['topics','people','pools'];
 const heads={
   topics:[['题号','题目','名额','共享组'],['Topic','Title','Seats','Pool']],
   people:[['学生代号','志愿'],['Student','Choice ']],
   pools:[['共享组','共享上限'],['Pool','Limit']]
 };
 function fail(key,where='',part='',line=0){throw Object.assign(Error(key),{where,part,line});}
 function integer(s,part,line){
   if(!/^\d{1,3}$/.test(s))fail('cap',s,part,line);
   return Number(s);
 }
 function header(key,c){
   const a=c[0]?.toLowerCase(),b=c[1]?.toLowerCase();
   if(key==='topics')return ['题号','课题编号','topic','topic id'].includes(a)&&['题目','题名','名称','title','name'].includes(b);
   if(key==='pools')return ['共享组','组号','pool','pool id'].includes(a)&&['上限','共享上限','limit','cap','capacity'].includes(b);
   return ['学生代号','学生编号','代号','编号','student','student id'].includes(a)&&
     /^(?:志愿\s*1|第一志愿|choice\s*1|rank\s*1)$/i.test(b);
 }
 function parsePart(key,src){
   if(typeof src!=='string'||src.length>600000)fail('size','',key);
   if(!src.trim())return [];
   let lines;
   try{lines=Sheet.delimited(src).rows;}catch(e){fail('csv','',key,Number(e.where)||0);}
   if(lines.length&&header(key,lines[0].cells))lines.shift();
   const seen=new Set();
   return lines.map(({line,cells})=>{
     const c=Array.from(cells,x=>(x??'').trim());
     while(c.length&&!c.at(-1))c.pop();
     const id=c[0];
     if(!X.safe(id))fail('id',id,key,line);
     if(seen.has(id.toUpperCase()))fail('repeat',id,key,line);
     seen.add(id.toUpperCase());
     if(key==='topics'){
       if(c.length!==3&&c.length!==4)fail('columns',id,key,line);
       if(!X.title(c[1]))fail('title',id,key,line);
       return {id,title:c[1],cap:integer(c[2],key,line),pool:c[3]||''};
     }
     if(key==='pools'){
       if(c.length!==2)fail('columns',id,key,line);
       return {id,cap:integer(c[1],key,line)};
     }
     const choices=c.slice(1).map(s=>{
       const ids=s.split(/[=＝]/u).map(v=>v.trim());
       if(ids.some(k=>!k))fail('tier',id,key,line);
       return ids;
     });
     return {id,choices};
   });
 }
 function parse(parts,seed){
   if(!/^[1-9]\d{0,9}$/.test(String(seed)))fail('seed');
   const data={seed:Number(seed)};
   for(const k of kinds)data[k]=parsePart(k,parts[k]);
   return X.dataset(data);
 }
 function lines(d,k,en=false){
   const head=heads[k][+en];
   if(k==='topics')return [head,...d.topics.map(t=>[t.id,t.title,t.cap,t.pool])];
   if(k==='pools')return [head,...d.pools.map(a=>[a.id,a.cap])];
   const n=Math.max(1,...d.people.map(p=>p.choices.length));
   return [[head[0],...Array.from({length:n},(_,i)=>head[1]+(i+1))],
     ...d.people.map(p=>[p.id,...Array.from({length:n},(_,j)=>p.choices[j]?.join('=')||'')])];
 }
 function field(x,sep){
   const text=String(x??'');
   return text.includes(sep)||/["\t\r\n]/.test(text)?'"'+text.replaceAll('"','""')+'"':text;
 }
 function encode(rows,sep){
   return rows.map(r=>Array.from(r,s=>field(s,sep)).join(sep)).join('\r\n')+'\r\n';
 }
 function csv(rows){
   // Ensure an exported free-text field cannot be interpreted as a formula.
   const clean=v=>typeof v==='string'&&/^[\s\ufeff]*[=+\-@＝＋－＠]/u.test(v)?"'"+v:v;
   return '\ufeff'+encode(rows.map(r=>r.map(clean)),',');
 }
 function forms(d,en=false){
   return Object.fromEntries(kinds.map(k=>[k,encode(lines(d,k,en),'\t')]));
 }
 function printSheet(raw){
   if(raw.bad.size||raw.merges.length||raw.wide.length||raw.notes.formulas||raw.notes.hidden||
     raw.notes.hiddenCols||raw.notes.large)fail('sheet');
   if(!raw.rows.length)fail('empty');
   return encode(raw.rows.map(r=>r.cells),'\t');
 }
 async function open(file){
   if(!file?.size||file.size>24*1048576)fail('size');
   if(/\.xlsx$/i.test(file.name)){
     const book=await Sheet.workbook(file);
     const choices=book.sheets.map((s,i)=>({i,name:s.name,hidden:s.hidden})).filter(s=>!s.hidden);
     if(!choices.length)fail('empty');
     return {choices,read:async i=>{
       if(!choices.some(s=>s.i===i))fail('sheet');
       return printSheet(await book.read(i));
     }};
   }
   if(!/\.(csv|tsv|txt)$/i.test(file.name))fail('type');
   if(file.size>2*1048576)fail('size');
   const text=Sheet.decode(new Uint8Array(await file.arrayBuffer()));
   if(!text.trim())fail('empty');
   return {choices:[],read:async()=>text};
 }
 function updateList(d,trial){
   const result=[];
   for(const k of ['topics','pools'])for(const [i,t] of d[k].entries()){
     const other=trial[k][i];
     if(t.id!==other.id)fail('updates');
     if(t.cap!==other.cap)result.push({kind:k==='topics'?'topic':'pool',id:t.id,cap:other.cap,from:t.cap});
   }
   return result;
 }
 function backup(base,test,rule){
   return JSON.stringify({type:'campuskit-topics-1',data:base.d,changes:test?updateList(base.d,test.d):[],rule},null,2);
 }
 function restore(text){
   if(typeof text!=='string'||text.length>2000000)fail('backup');
   let raw;try{raw=JSON.parse(text);}catch{fail('backup');}
   if(raw?.type!=='campuskit-topics-1'||!['sum','worst'].includes(raw.rule)||!Array.isArray(raw.changes))fail('backup');
   const base=X.solve(raw.data);
   const test=raw.changes.length?X.simulate(base,raw.changes):null;
   return {base,trial:test,rule:raw.rule};
 }
 function sample(en=false){
   const titles=en?['River sensors','Rain maps','Tree survey','Bike routes','Night lighting','Urban birds']:
     ['河流水质','降雨地图','校园树木','骑行路线','夜间照明','城市鸟类'];
   return X.dataset({
     topics:[2,2,2,1,2,2].map((cap,i)=>({id:'ABCDEF'[i],title:titles[i],cap,pool:i<2?'LAB':''})),
     pools:[{id:'LAB',cap:3}],
     people:['AB','B','A','AB','CD','FA','EFC','FD','AFED','DCF',''].map((s,i)=>({id:'S'+String(i+1).padStart(2,'0'),choices:[...s]})),
     seed:2026
   });
 }
 return {kinds,heads,parsePart,parse,lines,forms,csv,printSheet,open,updateList,backup,restore,sample};
})();
if(typeof module!=='undefined')module.exports=TopicForms;
