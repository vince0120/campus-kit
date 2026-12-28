'use strict';
const SwapInput=(()=>{
 const Sheet=typeof module==='undefined'?ExamSheet:require('../changes/workbook.js');
 function check(ok,key,where='',line=0,detail=''){
   if(!ok)throw Object.assign(Error(key),{where,line,detail});
 }
 const clean=(s,n=24)=>!!s&&s.length<=n&&!/^[=+\-@＝＋－＠']|[\p{Cc}\p{Cf}/／，,;；"<>]/u.test(s);
 const key=(k,section)=>JSON.stringify([k,section]);
 function rows(src,name){
   check(typeof src==='string'&&src.length<=160000,'size',name);
   if(!src.trim())return [];
   let raw;
   try{raw=Sheet.delimited(src.replaceAll('，',','));}
   catch(e){check(false,'csv',name,+e.where||0);}
   return raw.rows.map(({line,cells})=>{
     while(cells.length&&!cells.at(-1))cells.pop();
     return {line,cells};
   });
 }
 function day(s){
   const parts=s.toLowerCase().replace(/^(?:星期|周|礼拜)/,'').replace('天','日');
   if(/^[1-7]$/.test(parts))return Number(parts);
   if(/^[一二三四五六日]$/.test(parts))return ' 一二三四五六日'.indexOf(parts);
   return 1+['monday','tuesday','wednesday','thursday','friday','saturday','sunday'].findIndex(d=>parts===d||parts===d.slice(0,3));
 }
 function time(s){
   const match=/^([01]?\d|2[0-3])[:：]([0-5]\d)$/.exec(s);
   return match?Number(match[1])*60+Number(match[2]):-1;
 }
 function weeks(s=''){
   if(!s||s==='*')return (1n<<60n)-1n;
   let mask=0n;
   for(const token of s.trim().split(/[\s,;；、|]+/)){
     const m=/^([0-9]{1,2})(?:[-~–]([0-9]{1,2}))?(单|双|odd|even)?$/i.exec(token);
     if(!m)return 0n;
     const a=+m[1],b=+(m[2]||a),odd=/^(单|odd)$/i.test(m[3]);
     if(a<1||a>b||b>60)return 0n;
     let used=false;
     for(let n=a;n<=b;n++)if(!m[3]||!!(n%2)===odd){mask|=1n<<BigInt(n-1);used=true;}
     if(!used)return 0n;
   }
   return mask;
 }
 function first(mask){
   let i=1;while(mask&&!(mask&1n)){mask>>=1n;i++;}return i;
 }
 function overlap(a,b){
   return a.day===b.day&&a.start<b.end&&b.start<a.end&&(a.weeks&b.weeks)!==0n;
 }
 function slot(cells,where,line){
   check((cells.length===3||cells.length===4),'columns',where,line);
   const [d,s,e,w]=cells,meeting={day:day(d),start:time(s),end:time(e),weeks:weeks(w)};
   check(meeting.day&&meeting.start>=0&&meeting.end>meeting.start,'clock',where,line);
   check(meeting.weeks,'weeks',where,line);
   return {...meeting,label:w||'*',line};
 }
 function parse(src,allowEmpty=false){
   check(src&&typeof src.subjects==='string'&&src.subjects.length<=150,'subjects');
   const subjects=src.subjects.split(/[\t,，;；]/).map(v=>v.trim());
   check(subjects.length>=1&&subjects.length<=4&&subjects.every(s=>clean(s,32))&&new Set(subjects).size===subjects.length,'subjects');
   const req=rows(src.requests,'requests'),classes=rows(src.times,'times'),personal=rows(src.blocks,'blocks');
   if(/^(代号|编号|alias|code|id)$/i.test(req[0]?.cells[0])&&/^(原组合|原班|原班级|from|current)$/i.test(req[0].cells[1]))req.shift();
   if(/^(课程|活动|course|subject|activity)$/i.test(classes[0]?.cells[0])&&/^(班号|班级|section|class)$/i.test(classes[0].cells[1]))classes.shift();
   if(/^(代号|编号|alias|code|id)$/i.test(personal[0]?.cells[0])&&/^(星期|day|weekday)$/i.test(personal[0].cells[1]))personal.shift();
   check((allowEmpty||req.length>0)&&req.length<=160,'people','requests');
   check(classes.length<=1000&&personal.length<=1600,'size');
   check(!personal.length||classes.length,'needTimes','times');
   const ids=new Map(),table=new Map(),blocked=new Map();
   const people=req.map(({line,cells},i)=>{
     const [id,...values]=cells;
     const verify=(ok,code)=>check(ok,code,'requests',line,id);
     verify(clean(id),'alias');
     verify(!ids.has(id),'duplicate');ids.set(id,i);
     verify(values.length>=1&&values.length<=5&&values.every(Boolean),'choices');
     const combos=values.map(s=>s.split(/[/／]/).map(v=>v.trim()));
     const [from,...options]=combos;
     verify(combos.every(z=>z.length===subjects.length&&z.every(x=>x==='-'||clean(x))),'combination');
     verify(from.some(x=>x!=='-')&&options.every(z=>z.every((x,k)=>(x==='-')===(from[k]==='-'))),'registration');
     const distinct=new Set(combos.map(z=>z.join('/')));
     verify(distinct.size===combos.length,'repeat');
     return {id,from,options,line};
   });
   for(const {line,cells} of classes){
     const [name,section,...rest]=cells,k=subjects.indexOf(name);
     check(k>=0&&clean(section),'class','times',line);
     const s={...slot(rest,'times',line),k,section};
     const ix=key(k,section);
     if(!table.has(ix))table.set(ix,[]);
     const list=table.get(ix);
     check(!list.some(a=>overlap(a,s)),'self','times',line);
     list.push(s);
   }
   for(const {line,cells} of personal){
     const [id,...rest]=cells,i=ids.get(id);
     check(ids.has(id),'unknown','blocks',line);
     if(!blocked.has(i))blocked.set(i,[]);
     blocked.get(i).push({...slot(rest,'blocks',line),k:-1});
   }
   const issues=[],times=people.map((p,i)=>[p.from,...p.options].map((v,r)=>{
     const periods=[];
     for(const [k,section] of v.entries()){
       if(section==='-'||!table.size)continue;
       const list=table.get(key(k,section));
       check(list,'missing','requests',p.line,subjects[k]+' · '+section);
       periods.push(...list);
     }
     periods.sort((a,b)=>a.day-b.day||a.start-b.start||a.k-b.k);
     const busy=blocked.get(i)||[];
     for(let x=0;x<periods.length;x++){
       const a=periods[x];
       let b=busy.find(b=>overlap(a,b));
       for(let y=x+1;!b&&y<periods.length&&periods[y].day===a.day&&periods[y].start<a.end;y++)
         if(overlap(a,periods[y]))b=periods[y];
       if(b){
         issues.push({i,r,a,b,week:first(a.weeks&b.weeks)});
         break;
       }
     }
     return periods;
   }));
   return {people,subjects,times,blocked,issues,hasTimes:!!table.size};
 }
 function config(data,mode,excluded=[],force=null,prior=null,vary=false){
   const off=new Set(excluded);
   const skip=data.issues.filter(x=>x.r&&!off.has(x.i)).map(x=>[x.i,x.r]);
   check(excluded.length===off.size&&excluded.every(i=>Number.isInteger(i)&&data.people[i]),'draft');
   for(const i of off)data.people[i].options.forEach((_,j)=>skip.push([i,j+1]));
   return {mode,skip,force,prior,vary};
 }
 function sample(en=false){
   const [calc,lab]=en?['Calculus','Physics lab']:['微积分','物理实验'];
   return {subjects:calc+', '+lab,
     requests:[en?'Code,Current,Choice 1,Choice 2':'代号,原组合,志愿1,志愿2',
       'S01,A/1,B/2','S02,B/-,C/-','S03,C/-,A/-','S04,-/2,-/1',
       'S05,D/3,B/3,E/3','S06,E/3,D/3','S07,C/2,B/1,B/2','S08,F/-,D/-'].join('\n'),
     times:[en?'Course,Section,Day,Start,End,Weeks':'课程,班号,星期,开始,结束,周次',
       ...['A,2,08:00,09:50','B,2,10:00,11:50','C,3,08:00,09:50','D,4,14:00,15:50',
         'E,5,08:00,09:50','F,1,08:00,09:50'].map(s=>calc+','+s+',1-16'),
       ...['1,2,10:00,11:50','2,2,08:00,09:50','3,3,14:00,15:50'].map(s=>lab+','+s+',3-14')].join('\n'),
     blocks:[en?'Code,Day,Start,End,Weeks':'代号,星期,开始,结束,周次','S05,2,10:30,12:00,5-9'].join('\n')};
 }
 function csv(rows){
   return '\ufeff'+rows.map(row=>row.map(value=>{
     let s=String(value);
     if(/^\s*[=+@＝＋＠－-]/u.test(s))s="'"+s;
     return '"'+s.replaceAll('"','""')+'"';
   }).join(',')).join('\r\n')+'\r\n';
 }
 function dump(src,mode,excluded,picks){
   return JSON.stringify({kind:'campuskit.section-swap',version:1,src,mode,excluded,picks},null,2);
 }
 function load(raw){
   check(typeof raw==='string'&&raw.length<1500000,'draft');
   let o;
   try{o=JSON.parse(raw);}catch{throw Error('draft');}
   check(o?.kind==='campuskit.section-swap'&&o.version===1&&o.src&&['pair','cycle'].includes(o.mode)
     &&Array.isArray(o.excluded)&&Array.isArray(o.picks),'draft');
   const {subjects,requests,times,blocks}=o.src;
   const src={subjects,requests,times,blocks};
   const data=parse(src),cfg=config(data,o.mode,o.excluded);
   return {src,data,cfg,picks:o.picks,excluded:o.excluded};
 }
 return {parse,weeks,day,time,overlap,config,sample,csv,dump,load};
})();
if(typeof module!=='undefined')module.exports=SwapInput;
