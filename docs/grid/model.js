'use strict';
const GridModel=((K,R,C)=>{
 const {check}=R,MAX=84;
 const normal=text=>cleanLine(String(text)).normalize('NFKC');
 function cleanLine(s){
   return s.replace(/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/gu,' ').replace(/\s+/gu,' ').trim();
 }
 const number=v=>Number.isInteger(v)&&v>0;
 const simple=v=>v.replace(/\s+/gu,'');
 const compact=text=>text.replace(/(\p{Script=Han})\s+(?=\p{Script=Han})/gu,'$1').trim();
 const join=lines=>compact(lines.join(' ')).replace(/([A-Za-z])\s+(\d{2,4})(?!\d)/gu,'$1$2');
 // Keep OCR guesses separate from user-confirmed information. Unqualified
 // numbers are never treated as teaching weeks.
 function suggest(lines,weeks=32,even=false){
   const source=lines.map(l=>compact(normal(l.text))).filter(Boolean);
   const name=[],room=[];
   let when='',range='',extra=false;
   const isTime=/^([0-2]?\d:[0-5]\d)\s*[-~–—至]\s*([0-2]?\d:[0-5]\d)$/i;
   const place=/^(?:@|地点\s*[:：]?|教室\s*[:：]|location\s*[:：]|room\s*[:：]?|classroom\s*[:：]?)/iu;
   const roomCode=/^(?:(?:[A-Za-z]{1,4}[\s-]?)?\d{3,4}[A-Za-z]?|[\p{Script=Han}A-Za-z]{1,9}[\s-]?[A-Za-z]?\d{2,5}[A-Za-z]?|体育馆|体育场|操场|游泳馆|田径场)$/u;
   for(const [i,raw] of source.entries()){
     const text=raw.replace(/^[,，.、\x60"“”\\]+|[,，"“”\\]+$/gu,'').trim();
     if(!text)continue;
     if(/老师|^教师[:：]|^teacher\b|^prof(?:essor)?\.?\s/i.test(text)&&i)continue;
     const split=text.split(/@/g);
     if(split.length>1&&split[0].trim()){
       if(room.length)extra=true;
       name.push(split.shift().trim());room.push(split.join('@').trim());
       continue;
     }
     const test=text.match(isTime);
     if(test){
       if(when)extra=true;
       try{R.span(test[1]+'-'+test[2]);when=test[1]+'-'+test[2];}catch{extra=true;}
       continue;
     }
     if(/(?:^weeks?\b|^(?:odd|even|every|weekly)\b|^第?[\d，,、~\-周()单双\s]+周|^每周$|^[单双]周$)/iu.test(text)){
       try{
         R.weekList(text,weeks,even);
         if(range)extra=true;
         range=text;
       }catch{extra=true;}
       continue;
     }
     if(place.test(text)){
       if(room.length)extra=true;
       room.push(text.replace(place,'').trim());
     }else if(i>0&&(roomCode.test(text)||room.length)){
       if(room.length===1&&/^[A-Za-z]?\d+$/u.test(simple(room[0]))&&roomCode.test(text))extra=true;
       room.push(text);
     }else name.push(text);
   }
   const title=join(name),location=join(room);
   return {title:title.slice(0,128),room:location.slice(0,128),range,when,extra:extra||title.length>128||location.length>128};
 }
 const period=c=>c.first===c.last?String(c.first||''):String(c.first||'')+'-'+String(c.last||'');
 function describe(card,settings){
   const when=card.fixed?card.when:period(card);
   const weeks=settings.mode==='one'?'1':card.weeks;
   return {title:card.title,room:card.room,when,weeks,day:String(card.day||'')};
 }
 function single(card,cfg,settings){
   check(card.title?.trim(),'name');
   check(number(card.day)&&card.day<=7,'weekday');
   if(card.fixed)R.span(card.when);
   else check(number(card.first)&&number(card.last)&&card.last>=card.first&&card.last<=30,'periods');
   const fields=describe(card,settings);
   const rule=R.rule(fields,cfg);
   return {rule,slots:R.expand(rule,cfg,card.id)};
 }
 function term(settings){
   check(['one','term'].includes(settings.mode),'mode');
   return R.term({...settings,weeks:settings.mode==='one'?1:settings.weeks,even:settings.mode==='term'&&settings.even});
 }
 function conflicts(events){
   const ordered=events.slice().sort((a,b)=>a.start-b.start||a.end-b.end);
   const rows=[],ids=new Set();
   let count=0;
   for(const [i,a] of ordered.entries()){
     for(let j=i+1;j<ordered.length&&ordered[j].start<a.end;j++){
       const b=ordered[j];
       ids.add(a.source);ids.add(b.source);count++;
       if(rows.length<160)rows.push([a,b]);
     }
   }
   return {count,rows,ids};
 }
 function schedule(cards,settings){
   check(cards.length<=MAX&&new Set(cards.map(c=>c.id)).size===cards.length,'limit');
   const cfg=term(settings),records=[],pending=[],errors=new Map();
   for(const c of cards){
     if(c.ignore)continue;
     try{
       const {slots,rule}=single(c,cfg,settings);
       if(!c.checked)pending.push(c.id);
       records.push({c,rule,slots});
     }catch(e){errors.set(c.id,e);}
   }
   const adjusted=R.adjust(records.flatMap(v=>v.slots),cfg);
   adjusted.events.sort((a,b)=>a.start-b.start||a.end-b.end);
   return {cfg,records,pending,errors,...adjusted,clashes:conflicts(adjusted.events)};
 }
 // AuditRules uses a fixed UTC+8 clock for day and period arithmetic.
 // Resolve each local wall time independently for the selected campus.
 // Skip no dates and reject DST gaps and folds instead of guessing.
 function zoneConverter(zone){
   check(typeof zone==='string'&&zone.length>0&&zone.length<=80&&!/^[+-]/.test(zone),'zone');
   let fmt;
   try{
     fmt=new Intl.DateTimeFormat('en-US-u-ca-gregory-nu-latn',{timeZone:zone,hourCycle:'h23',
       year:'numeric',month:'numeric',day:'numeric',hour:'numeric',minute:'numeric',second:'numeric'});
   }catch{R.fail('zone');}
   const stored=new Map();
   function displayed(ms){
     if(!stored.has(ms)){
       const parts={};
       for(const {type,value} of fmt.formatToParts(ms))if(type!=='literal')parts[type]=Number(value);
       stored.set(ms,Date.UTC(parts.year,parts.month-1,parts.day,parts.hour,parts.minute,parts.second));
     }
     return stored.get(ms);
   }
   return ms=>{
     const wall=ms+K.CST;
     const offsets=new Set([wall-K.DAY,wall,wall+K.DAY].map(n=>displayed(n)-n));
     const candidates=Array.from(offsets,n=>wall-n).filter(v=>displayed(v)===wall);
     check(candidates.length===1,'dst',K.date(ms));
     return candidates[0];
   };
 }
 function ready(result,settings,accept=false){
   check(!result.errors.size,'invalid');
   check(!result.pending.length,'unchecked');
   check(settings.confirmed,'settings');
   check(!result.unmatched.length,'unmatched');
   check(result.events.length,'none');
   check(!result.clashes.count||accept,'clash');
 }
 function calendar(result,settings,opts={}){
   ready(result,settings,opts.accept);
   const utc=zoneConverter(settings.zone);
   const rows=result.events.map(e=>{
     const id=String(e.source)+'-'+e.week;
     check(/^[a-z0-9_-]{2,84}$/i.test(id),'id');
     const v={title:e.title,location:e.location,start:utc(e.start),end:utc(e.end),id};
     if(opts.reminder!=null){
       check([0,5,10,15,30,60].includes(opts.reminder),'reminder');
       v.reminder=opts.reminder;
     }
     return v;
   });
   return C.calendar(rows,opts.now);
 }
 const safeCell=value=>{
   const s=String(value);
   return '"'+(/^\s*[=+\-@\t\r\n]/u.test(s)?"'":'')+s.replace(/"/g,'""')+'"';
 };
 function csv(result,settings,en=false){
   const labels=en?['Course','Day','Periods','Weeks','Room']:['课程名称','星期','节次','上课周次','教室'];
   const rows=result.records.map(({c})=>{
     const f=describe(c,settings);
     return [f.title,f.day,f.when,f.weeks,f.room];
   });
   return '\uFEFF'+[labels,...rows].map(row=>row.map(safeCell).join(',')).join('\r\n')+'\r\n';
 }
 return {MAX,suggest,period,describe,single,term,conflicts,schedule,zoneConverter,ready,calendar,csv};
})(...(typeof module!=='undefined'?[require('../shared/common.js'),require('../audit/rules.js'),require('../shared/calendar.js')]:[Kit,AuditRules,Calendar]));
if(typeof module!=='undefined')module.exports=GridModel;
