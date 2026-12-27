'use strict';
const RoomRecords=((R,X,K,C)=>{
 const {check,fail,key,joined,ranges}=R;
 const aliases={
   name:['教室','课室','名称','地点','自习室','room','place','space','name'],
   area:['楼栋','教学楼','区域','楼','building','area','zone'],
   open:['允许','开放','开放时段','开放时间','允许自习','允许时段','open','allowed','opening hours'],
   free:['空闲','当天空闲','空闲时间','空闲时段','无课','free','free time','available'],
   busy:['停用','临时占用','占用','临时停用','临时关闭','busy','closures','blocked'],
   kind:['用途','类型','模式','use','mode','type'],
   power:['电源','插座','power','outlet']
 };
 const col=new Map();
 for(const [name,values] of Object.entries(aliases))for(const alias of values)col.set(alias,name);
 function status(value){
   const v=key(value);
   if(['空','空闲','可用','free','available','✓','√','yes'].includes(v))return 'free';
   if(['占','忙','占用','上课','考试','借用','busy','occupied','closed','×','x','no'].includes(v))return 'busy';
   if(['','?','-','—','未知','unknown'].includes(v))return 'unknown';
   fail('cell',v.slice(0,38));
 }
 function purpose(value){
   const v=key(value);
   if(['安静','静音','静读','自习','quiet','silent'].includes(v))return 'quiet';
   if(['讨论','有声','研讨','talk','group'].includes(v))return 'talk';
   if(['均可','两用','不限','both'].includes(v))return 'both';
   fail('kind');
 }
 function plug(value){
   const v=key(value);
   if(['有','是','✓','√','1','yes','true','y'].includes(v))return true;
   if(['','?','无','未知','否','0','no','false','n','-'].includes(v))return false;
   fail('power');
 }
 function columns(cells){
   const map=new Map(),slots=[];
   cells.forEach((cell,i)=>{
     const k=key(cell);
     if(!k)return;
     const field=col.get(k);
     if(field){
       check(!map.has(field),'repeat',cell);
       map.set(field,i);
     }else if(/\d:\d/.test(k)){
       slots.push({idx:i,span:R.span(k)});
     }
   });
   check(['name','area','open','kind'].every(t=>map.has(t))&&(map.has('free')||slots.length),'header');
   check(!map.has('free')||slots.length===0,'mixed');
   slots.sort((a,b)=>a.span[0]-b.span[0]);
   slots.forEach((s,i)=>{if(i)check(s.span[0]>=slots[i-1].span[1],'overlap');});
   return {map,slots};
 }
 function parse(raw){
   check(raw?.rows?.length&&raw.rows.length<=R.limit.rooms+40,'rooms');
   const i=raw.rows.findIndex(row=>row.cells.some(v=>col.get(key(v))==='name')&&row.cells.some(v=>col.get(key(v))==='area'));
   check(i>=0&&i<40,'header');
   const head=raw.rows[i],{map,slots}=columns(head.cells);
   const data=raw.rows.slice(i+1);
   check(data.length>0&&data.length<=R.limit.rooms,'rooms');
   check(!raw.merges?.some(v=>v.end>=head.line)&&!raw.wide?.some(v=>v.end>=head.line),'merges');
   const ids=new Set(),missed=new Set();
   const rooms=data.map(row=>{
     const name=(row.cells[map.get('name')]||'').trim(),area=(row.cells[map.get('area')]||'').trim();
     try{
       const get=k=>(row.cells[map.get(k)]||'').trim();
       check(name&&area,'name');check(!ids.has(key(name)),'duplicate');ids.add(key(name));
       check(!raw.bad.get(row.line)?.length,'formula');
       const open=get('open'),busy=get('busy'),kind=purpose(get('kind')),power=plug(get('power'));
       let free=get('free'),blocks=busy;
       if(slots.length){
         const positive=[],negative=[];
         for(const s of slots){
           const state=status(row.cells[s.idx]);
           if(state==='free')positive.push(s.span);
           if(state==='busy')negative.push(s.span);
         }
         free=joined(R.union(positive));
         blocks=joined(R.union([...ranges(busy),...negative]));
       }
       row.cells.forEach((v,c)=>{
         if(v&&!col.has(key(head.cells[c]))&&!slots.some(s=>s.idx===c))missed.add(X.colName(c));
       });
       const room={name,area,open,free,busy:blocks,kind,power,skip:false,seen:''};
       for(const field of ['open','free','busy'])ranges(room[field]);
       return room;
     }catch(e){fail(e.code||'table',row.line+' · '+name.slice(0,64)+(e.where?' · '+e.where:''));}
   });
   return {rooms,head:head.line,slots:slots.length,extra:[...missed],notes:raw.notes||{}};
 }
 function fromText(text){
   check(typeof text==='string'&&text.length<=1000000,'size');
   const delimit=text.includes('\t')?'\t':/[|｜]/.test(text)?'|':',';
   return parse(X.delimited(delimit==='|'?text.replace(/｜/g,'|'):text,delimit));
 }
 function tsv(rooms,en=false){
   const quote=value=>{
     let raw=String(value).replace(/[\r\n]+/g,', ');
     if(/^[=+\-@]/.test(key(raw)))raw="'"+raw;
     return /[\t"\n]/.test(raw)?'"'+raw.replace(/"/g,'""')+'"':raw;
   };
   const hdr=en?['Room','Building','Allowed','Free','Blocked','Use','Power']:['教室','楼栋','允许自习','当天空闲','临时占用','用途','电源'];
   return '\ufeff'+[hdr,...rooms.map(r=>[r.name,r.area,r.open,r.free,r.busy,
     en?r.kind:({quiet:'安静',both:'均可',talk:'讨论'}[r.kind]),r.power?(en?'Yes':'有'):'?'])]
     .map(row=>row.map(quote).join('\t')).join('\r\n')+'\r\n';
 }
 // Extract only busy intervals. Names, notes and locations are never retained.
 function gaps(text,date){
   check(R.validDate(date),'date');
   const first=K.midnight(date),minute=60000;
   let data;
   try{data=C.readCalendar(text,first,first+K.DAY,{strict:true});}catch{fail('calendar');}
   check(!data.skipped&&!data.warnings.length,'partial');
   const occupied=R.union(data.events.map(e=>[
     Math.max(0,Math.floor((e.start-first)/minute)),Math.min(1440,Math.ceil((e.end-first)/minute))]));
   const between=occupied.slice(1).map(([t],i)=>[occupied[i][1],t]);
   return {between,occupied};
 }
 function withDate(raw,date,retain=false){
   check(R.validDate(date),'date');
   if(raw.date===date)return raw;
   const rooms=raw.rooms.map(r=>({...r,open:retain?r.open:'',free:retain?r.free:'',busy:retain?r.busy:'',skip:false,seen:''}));
   return {...raw,date,pin:'',rooms};
 }
 function ics(cfg,plan,alert=5,en=false){
   check(plan&&Number.isInteger(alert)&&alert>=0&&alert<=60,'selection');
   const base=K.midnight(cfg.date);
   return C.calendar(plan.stops.map(s=>({
     start:base+s.start*60000,end:base+s.end*60000,
     title:(en?'Study · ':'自习 · ')+s.name,
     location:s.area+' · '+s.name,
     note:(en?'Leave by ':'请于 ')+R.fmt(s.leave)+(en?'. Check current access and seating.':' 前离开，出发前请核实开放情况与座位。'),
     beforeEnd:alert?Math.min(s.minutes,alert):undefined,alertText:(en?'Pack up soon · ':'准备收拾 · ')+s.name
   })));
 }
 function backup(raw,budget=1,demo=false){
   R.prepare(raw);
   return JSON.stringify({type:'CampusKit Study Stops',version:1,data:raw,budget,demo});
 }
 function restore(text){
   try{
     check(typeof text==='string'&&text.length<=1500000,'backup');
     const {type,version,data,budget,demo}=JSON.parse(text);
     check(Number.isInteger(budget)&&budget>=0&&budget<4&&typeof demo==='boolean','backup');
     check(type==='CampusKit Study Stops'&&version===1&&data&&Array.isArray(data.rooms),'backup');
     const pick=(obj,keys)=>Object.fromEntries(keys.map(k=>[k,obj[k]]));
     const result=pick(data,['date','start','end','from','to','min','pack','early','reserve','local','walk','times','kind','power','pin']);
     result.rooms=data.rooms.map(r=>pick(r,['name','area','open','free','busy','skip','seen','kind','power']));
     R.prepare(result);
     return {data:result,budget,demo};
   }catch{fail('backup');}
 }
 return {status,parse,fromText,tsv,gaps,withDate,ics,backup,restore};
})(typeof module!=='undefined'?require('./routes.js'):StudyRoutes,typeof module!=='undefined'?require('../changes/workbook.js'):ExamSheet,
 typeof module!=='undefined'?require('../shared/common.js'):Kit,typeof module!=='undefined'?require('../shared/calendar.js'):Calendar);
if(typeof module!=='undefined')module.exports=RoomRecords;
