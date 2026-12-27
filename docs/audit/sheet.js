'use strict';
// Keep an entry for every data row (flat lists) or non-empty timetable
// cell (weekly grids). Unsupported text remains visible and editable.
const AuditSheet=((A,X)=>{
 const {trim,plain,key,fail,check}=A;
 const norm=s=>key(s).replace(/[\s:()/_-]/g,'');
 const aliases={
   title:'课程|课程名称|课程名|科目|课名|教学课程|course|subject|title|course name|name|课程标题',
   day:'星期|星期几|周几|上课星期|星期序号|星期名称|weekday|day|day of week',
   weeks:'周次|教学周|上课周|周范围|开设周次|上课周次|起止周|开课周次|周数|周次范围|weeks|week|teaching weeks|week range',
   when:'时间|节|节次|节数|上课节次|上课时间|起止节次|起止时间|上课时段|时间段|时段|time|period|periods|slot|time slot|time range|节次时间',
   from:'开始时间|开始时刻|开始节次|开始节|起始节|起始节次|上课开始时间|start|start time|from|first period',
   to:'结束时间|结束时刻|结束节次|结束节|终止节|终止节次|上课结束时间|end|end time|to|last period',
   room:'地点|教室|上课教室|场地|上课地点|教室名称|教室名|教室地点|room|classroom|location|venue'
 };
 const names=new Map();
 for(const [k,values] of Object.entries(aliases))for(const name of values.split('|'))names.set(norm(name),k);
 function inspect(row){
   const map={},days=new Map(),repeat=new Set(),seen=new Set();
   row.cells.forEach((v,i)=>{
     if(!trim(v))return;
     const id=names.get(norm(v));
     if(id){if(id in map)repeat.add(id);else map[id]=i;return;}
     if(/^\d+$/.test(trim(v)))return;
     let d;
     try{d=A.day(v);}catch{return;}
     if(seen.has(d))repeat.add('weekday');
     seen.add(d);days.set(i,d);
   });
   const flat=['title','day','weeks'].every(k=>k in map)&&('when'in map||'from'in map&&'to'in map);
   if(flat)return {type:'flat',map,repeat:repeat.size>0,score:20+Object.keys(map).length};
   if(!days.size)return null;
   const first=days.keys().next().value;
   const axis=map.when??(first>0?first-1:-1);
   return {type:'grid',days,axis,repeat:repeat.size>0,score:days.size+('when'in map?2:0)};
 }
 function headers(table){
   check(table&&Array.isArray(table.rows)&&table.rows.length>1,'header');
   const out=[];
   table.rows.forEach((r,i)=>{
     const shape=inspect(r);
     if(shape&&i<table.rows.length-1)out.push({index:i,line:r.line,label:r.cells.filter(Boolean).join(' / ').slice(0,100),...shape});
   });
   return out.sort((a,b)=>b.score-a.score||a.index-b.index);
 }
 function blank(day='',when=''){return {title:'',day:String(day),when,weeks:'',room:''};}
 const compact=s=>trim(s).replace(/\s*\n\s*/g,' ');
 function position(raw,day,when){
   const pieces=trim(raw).split('|').map(trim);
   if(pieces.length>1){
     check(pieces.length<=4,'parse');
     return {title:pieces[0],day:String(day),weeks:pieces[1],room:pieces[2]||'',when:pieces[3]||when};
   }
   // Parse a single clearly delimited week field and keep the rest for review.
   let text=trim(raw).replace(/\r\n?/g,'\n').replace(/\s*\/\s*/g,'\n');
   const explicit=[...text.matchAll(/\[(?:第)?\s*\d{1,2}(?:\s*[-–—~至]\s*\d{1,2})?\s*节?\]/g)];
   check(explicit.length<=1,'split');
   if(explicit.length){
     const slot=explicit[0][0];
     text=text.replace(slot,' ');
     if(when){
       let same=false;
       try{same=String(A.periods(slot))===String(A.periods(when));}catch{}
       check(same,'periodDiff');
     }
     when=slot;
   }
   const chunks=text.split(/\n|@/).map(trim).filter(Boolean);
   const looks=s=>/(?:^|\s|:|[{(])(?:第?\d[\d\s,、.第\-–—~至()单双]*[周单双]|单周|每周|双周|all\b|(?:odd|even)\b|weeks?\s*\d)/i.test(s);
   const cleanRoom=s=>s.replace(/^(?:地点|教室|上课地点|room|location)\s*:\s*/i,'');
   const cleanName=s=>s.replace(/^(?:课程|课名|课程名称|course)\s*:\s*/i,'');
   const ids=chunks.flatMap((s,i)=>looks(s)?[i]:[]);
   check(ids.length===1,ids.length?'split':'parse');
   let part=chunks[ids[0]].replace(/^(?:周次|上课周次)\s*:\s*/,'');
   const start=part.search(/(?:^|\s|[{(])(?:第?\d[\d\s,、.第\-–—~至()单双]*[周单双]|单周|每周|双周|all\b|(?:odd|even)\b|weeks?\s*\d)/i);
   check(start>=0,'parse');
   const before=chunks.slice(0,ids[0]),after=chunks.slice(ids[0]+1);
   const prefix=part.slice(0,start).trim();
   if(prefix)before.push(prefix);
   const weekPart=part.slice(start).trim().replace(/^[{(](.*)[)}]$/,'$1');
   const m=/^(.*(?:周|[)\}]|单|双|even|odd|all))\s+([^\s]+)$/i.exec(weekPart);
   let weeks=weekPart;
   if(m&&!/^[\d(单双\-]/.test(m[2])&&!/[,、]$/.test(m[1])){
     weeks=m[1];after.unshift(m[2]);
   }
   if(!before.length&&after.length)before.push(after.shift());
   check(before.length===1&&after.length<=1,'parse');
   return {title:cleanName(before[0]),day:String(day),when,weeks,room:cleanRoom(after[0]||'')};
 }
 function propose(raw,day,when){
   const pieces=trim(raw).split(/(?:\n\s*\n+|;|^[-=]{3,}$)/m).map(trim).filter(Boolean);
   const blocks=pieces.flatMap(s=>{
     const list=s.split('\n').map(trim).filter(Boolean);
     if(list.length<2)return [s];
     if(list.every(line=>line.includes('|')))return list;
     try{list.forEach(line=>position(line,day,when));return list;}catch{return [s];}
   });
   check(blocks.length>=1&&blocks.length<=16,'split');
   return blocks.map(piece=>position(piece,day,when));
 }
 function gridAxis(table,rows,index,column,axis){
   const row=rows[index];
   const m=table.merges.find(r=>r.start===row.line&&r.col===column);
   const basis=trim(row.cells[axis]);
   if(!m)return basis;
   const span=m.end-m.start;
   check(span<=30,'merge');
   let a,b;
   for(let i=0;i<=span;i++){
     const q=rows[index+i];
     check(q?.line===row.line+i,'merge');
     let pair;
     try{pair=A.periods(q.cells[axis]);}catch{fail('merge');}
     if(i===0)a=pair[0];
     else check(pair[0]===b+1&&!q.cells[column],'merge');
     b=pair[1];
   }
   return a+'-'+b;
 }
 function records(table,index){
   const shape=table.rows[index]&&inspect(table.rows[index]);
   check(shape&&!shape.repeat,shape?'repeat':'header');
   check(table.rows.length<=1100&&table.merges.length<=4000,'many');
   const entries=[];
   const append=(id,raw,fields,problem='',meta={})=>{
     check(entries.length<600&&raw.length<=5000,'many');
     entries.push({id,raw,fields,problem,...meta});
   };
   let extra=0;
   const over=(table.wide||[]).filter(r=>r.start>table.rows[index].line);
   if(shape.type==='flat'){
     const sheet=X.layout(table,index,true),map=shape.map;
     const used=Object.values(map),columns=sheet.names;
     for(const r of sheet.rows){
       const value=k=>(r.values[map[k]]||'').trim();
       const both='when'in map&&('from'in map||'to'in map);
       const time=both?value('when'):('when'in map?value('when'):value('from')+'-'+value('to'));
       const raw=r.values.map((s,i)=>s?X.colName(i)+' · '+columns[i]+'　'+s:'').filter(Boolean).join('\n');
       const fields=[{day:value('day'),title:value('title'),when:time,weeks:value('weeks'),room:value('room')}];
       const problem=used.some(i=>r.bad.includes(i))?'unread':both?'periodDiff':
         over.some(v=>v.start===r.line&&used.some(i=>i>=v.col&&i<=v.last))?'merge':'';
       append('R'+r.line,raw,fields,problem,{inherited:r.inherited.filter(i=>used.includes(i)).map(X.colName)});
     }
   }else{
     const {axis,days}=shape;
     const rows=table.rows.slice(index+1);
     const anchors=new Set(['上午','下午','晚上','晚间','早上','中午','早','晚','morning','afternoon','evening','am','pm']);
     rows.forEach((row,r)=>{
       const bad=table.bad.get(row.line)||[];
       row.cells.forEach((value,c)=>{
         const raw=(value||'').trim();
         if(!raw)return;
         const which=days.get(c);
         const ref=X.colName(c)+row.line;
         if(!which){
           if(c===axis&&!bad.includes(c)){
             try{if(raw.includes(':'))A.span(raw);else A.periods(raw);return;}catch{}
           }
           if(anchors.has(key(raw)))return;
           append(ref,raw,[blank()],'outside');extra++;
           return;
         }
         let basis=trim(row.cells[axis]),fields,problem='';
         try{
           check(!bad.includes(c)&&!bad.includes(axis),'unread');
           check(!over.some(v=>v.start===row.line&&v.col===c),'merge');
           basis=gridAxis(table,rows,r,c,axis);
           fields=propose(raw,which,basis);
         }catch(e){
           problem=e.code||'parse';
           fields=[{...blank(which,basis),title:compact(raw.split(/[\n|]/)[0]).slice(0,128)}];
         }
         append(ref,raw,fields,problem,{axis:basis});
       });
     });
   }
   check(entries.length,'empty');
   return {entries,extra,type:shape.type,header:table.rows[index].line,notes:table.notes||{}};
 }
 function compile(sheet,edits,cfg){
   const list=[],events=[];
   for(const entry of sheet.entries){
     const fix=edits.get(entry.id);
     const fields=fix?.fields||entry.fields;
     const item={...entry,fields,edited:!!fix,ignored:!!fix?.ignored,problem:fix?'':entry.problem,rows:[],events:[]};
     if(!item.ignored&&!item.problem){
       try{
         check(Array.isArray(fields)&&fields.length>0&&fields.length<=16,'split');
         item.rows=fields.map(f=>A.rule(f,cfg));
         item.events=item.rows.flatMap(row=>A.expand(row,cfg,entry.id));
       }catch(e){item.problem=e.code||'field';item.where=e.where||'';}
     }
     check(events.length+item.events.length<=A.LIMIT,'many');
     events.push(...item.events);list.push(item);
   }
   return {list,events,pending:list.filter(x=>x.problem).length,ignored:list.filter(x=>x.ignored).length};
 }
 return {headers,records,blank,propose,compile};
})(typeof module!=='undefined'?require('./rules.js'):AuditRules,typeof module!=='undefined'?require('../changes/workbook.js'):ExamSheet);
if(typeof module!=='undefined')module.exports=AuditSheet;
