'use strict';
// A timetable is expanded from the source week, then moved to actual dates.
// Never apply a parity marker to the next comma-separated interval.
const AuditRules=((K)=>{
 const {date,midnight,DAY,time}=K;
 const LIMIT=3500;
 const trim=s=>String(s??'').normalize('NFKC').trim();
 const key=s=>trim(s).replace(/\s+/g,' ').toLowerCase();
 const plain=s=>trim(s).replace(/[\u2010-\u2015−~～至]/g,'-').toLowerCase();
 function fail(code,where=''){throw Object.assign(Error(code),{code,where:String(where)});}
 const check=(ok,code,where)=>{if(!ok)fail(code,where);};
 function clean(value,len=128,empty=false){
   check(typeof value==='string'&&value.trim().length<=len&&(empty||value.trim().length)&&
     !/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/.test(value),'field');
   return value.trim();
 }
 function weekList(raw,count,even=false){
   check(!/\d\s+\d/.test(plain(raw)),'weeks');
   const text=plain(raw).replace(/\s+/g,'').replace(/、/g,',');
   check(text&&text.length<=256&&Number.isInteger(count)&&count>=1&&count<=32,'weeks');
   const seen=new Set();
   for(let token of text.split(',')){
     check(token,'weeks');
     token=token.replace(/^\{(.+)\}$/,'$1').replace(/^第/,'').replace(/^weeks?(?=\d)/,'').replace(/weeks?$/,'')
       .replace(/(\d)周-第?(?=\d)/,'$1-');
     // Strip only whole qualifiers. Never infer odd/even from the two ends.
     token=token.replace(/\((每周|全周|每|all|weekly|单周?|双周?|odd|even|周)\)$/,'$1')
       .replace(/周(?=(?:单|双|每|全|odd|even|all|weekly))/,'')
       .replace(/(?:教学)?周$/,'').replace(/单$/,'odd').replace(/双$/,'even')
       .replace(/(?:每|全|全部|weekly|every)$/,'all');
     if(['*','odd','even','all'].includes(token)){
       check(!text.includes(','),'weeks');
       token='1-'+count+(token==='*'?'':token);
     }
     const m=/^(\d{1,2})(?:-第?(\d{1,2}))?(odd|even|all)?$/.exec(token);
     check(m,'weeks');
     const lo=+m[1],hi=+(m[2]||lo);
     check(lo>0&&lo<=hi&&hi<=count,'weekRange');
     let used=0;
     for(let w=lo;w<=hi;w++){
       const odd=(w%2===1)!==even;
       if(m[3]==='odd'&&!odd||m[3]==='even'&&odd)continue;
       check(!seen.has(w),'weekRepeat',w);
       seen.add(w);used++;
     }
     check(used,'weekEmpty');
   }
   return [...seen].sort((a,b)=>a-b);
 }
 function day(raw){
   const t=key(raw).replace(/\.$/,'').replace(/^(星期|周|礼拜)/,'').replace('天','日');
   if(/^[1-7]$/.test(t))return Number(t);
   let i=['一','二','三','四','五','六','日'].indexOf(t);
   if(i<0)i=['monday','tuesday','wednesday','thursday','friday','saturday','sunday'].findIndex(n=>n===t||n.slice(0,3)===t);
   check(i>=0,'weekday');
   return i+1;
 }
 function span(raw){
   check(!/\d\s+\d/.test(plain(raw)),'time');
   const s=plain(raw).replace(/\s/g,'');
   const m=/^([01]?\d|2[0-3]):([0-5]\d)-([01]?\d|2[0-4]):([0-5]\d)$/.exec(s);
   check(m,'time');
   const a=+m[1]*60+(+m[2]),b=+m[3]*60+(+m[4]);
   check(a<b&&b<=1440,'time');
   return [a,b];
 }
 function bells(raw){
   check(typeof raw==='string'&&raw.length<=2000,'bells');
   const list=raw.trim()?raw.trim().split(/\n|[;；]/):[];
   check(list.length<=30,'bells');
   const result=[];
   list.forEach((v,i)=>{
     let pair;
     try{pair=span(v);}catch{fail('bells',i+1);}
     check(!i||pair[0]>=result[i-1][1],'bellOrder',i+1);
     result.push(pair);
   });
   return result;
 }
 function periods(raw){
   check(!/\d\s+\d/.test(plain(raw)),'time');
   const t=plain(raw).replace(/\s/g,'').replace(/^\[(.+)\]$/,'$1').replace(/^\((.+)\)$/,'$1');
   const m=/^(?:第|p|periods?)?(\d{1,2})(?:-(\d{1,2}))?节?$/.exec(t);
   check(m&&+m[1]&&+(m[2]||m[1])>=+m[1]&&+(m[2]||m[1])<=30,'time');
   return [+m[1],+(m[2]||m[1])];
 }
 function timeSpan(raw,table){
   if(trim(raw).includes(':'))return span(raw);
   const [a,b]=periods(raw);
   check(a<=table.length&&b<=table.length,'noBell',b);
   return [table[a-1][0],table[b-1][1]];
 }
 function term(input){
   check(input&&typeof input.start==='string','start');
   let first;
   try{first=midnight(input.start);}catch{fail('start');}
   check(K.weekday(input.start)===1,'start');
   const weeks=input.weeks;
   check(Number.isInteger(weeks)&&weeks>=1&&weeks<=32,'count');
   const stop=first+weeks*7*DAY;
   check(date(stop).slice(0,4)<='2199','start');
   const cfg={start:input.start,weeks,even:!!input.even,first,stop,bells:bells(input.bells),moves:[]};
   const dateInTerm=v=>{
     let value;
     try{value=midnight(v);}catch{fail('moveDate',v);}
     check(value>=first&&value<stop,'moveDate',v);
     return value;
   };
   check(typeof input.moves==='string'&&input.moves.length<=8000,'moves');
   for(const [i,value] of input.moves.split(/\r?\n/).entries()){
     if(!value.trim())continue;
     const parts=value.trim().split(/\s*\|\s*|\t/).map(trim);
     const [from,to,name='',when='',room='']=parts;
     check(parts.length>=2&&parts.length<=5,'moves',i+1);
     const old=dateInTerm(from),target=/^(?:休|停课|取消|off|x)$/i.test(to)?null:dateInTerm(to);
     check(target===null?!when&&!room:when||room||target!==old,'moves',i+1);
     check(!cfg.moves.some(v=>v.old===old&&(!name||!v.name||key(name)===key(v.name))),'moveRepeat',i+1);
     cfg.moves.push({old,target,name:clean(name,128,true),room:clean(room,128,true),times:when?timeSpan(when,cfg.bells):null,line:i+1});
   }
   return cfg;
 }
 function rule(fields,cfg){
   const title=clean(fields.title),location=clean(fields.room||'',128,true);
   const weekday=day(fields.day),[from,to]=timeSpan(fields.when,cfg.bells);
   const weeks=weekList(fields.weeks,cfg.weeks,cfg.even);
   return {title,location,weekday,from,to,weeks};
 }
 function expand(item,cfg,source){
   return item.weeks.map(week=>{
     const base=cfg.first+((week-1)*7+item.weekday-1)*DAY;
     return {title:item.title,location:item.location,source,week,
       start:base+item.from*60000,end:base+item.to*60000};
   });
 }
 function adjust(events,cfg){
   check(events.length<=LIMIT,'many');
   const active=[],changes=[],matched=new Set();
   for(const original of events){
     const startDay=midnight(date(original.start));
     const move=cfg.moves.find(m=>m.old===startDay&&(!m.name||key(m.name)===key(original.title)));
     if(!move){active.push(original);continue;}
     matched.add(move.line);
     let after=null;
     if(move.target!==null){
       const [a,b]=move.times?move.times.map(n=>n*60000):[original.start-startDay,original.end-startDay];
       after={...original,start:move.target+a,end:move.target+b,location:move.room||original.location,original};
       active.push(after);
     }
     changes.push({before:original,after,line:move.line});
   }
   return {events:active,changes,unmatched:cfg.moves.filter(v=>!matched.has(v.line))};
 }
 function label(e){
   const startDay=midnight(date(e.start));
   const clock=ms=>time(Math.floor((ms-startDay)/60000))+(ms%60000?':'+K.pad(new Date(ms).getUTCSeconds()):'');
   return clock(e.start)+'–'+clock(e.end);
 }
 return {LIMIT,fail,check,trim,plain,key,clean,weekList,day,span,bells,periods,timeSpan,term,rule,expand,adjust,label};
})(typeof module!=='undefined'?require('../shared/common.js'):Kit);
if(typeof module!=='undefined')module.exports=AuditRules;
