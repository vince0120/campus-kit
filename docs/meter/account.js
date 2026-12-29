'use strict';
// All posted money is integer cents. Dates are local civil-day labels,
// not timestamps; a boundary is before the first top-up of that day.
const PowerBook=(()=>{
 const L=typeof module==='object'?require('../share/ledger'):Ledger;
 const {sum,divide,money}=L;
 const format='CampusKit/meter/1',max=99999999,DAY=86400000;
 const limits={people:12,meters:2,days:366,topups:500,paid:500,amount:max};
 const zero=n=>Array(n).fill(0);
 function guard(v,key='format'){
   if(!v)throw Error(key);
 }
 function number(v,lo,hi,reason='format'){
   guard(Number.isSafeInteger(v)&&v>=lo&&v<=hi,reason);return v;
 }
 function text(s,n=18){
   guard(typeof s==='string'&&s.trim()&&s.trim().length<=n&&!/[\p{Cc}\p{Cf}\p{Cs}]/u.test(s),'name');
   return s.trim();
 }
 function unique(xs){
   guard(new Set(xs.map(x=>x.normalize('NFKC').toLowerCase())).size===xs.length,'duplicate');
 }
 function array(xs,lo,hi,convert,reason='format'){
   guard(Array.isArray(xs)&&xs.length>=lo&&xs.length<=hi,reason);return Array.from(xs,convert);
 }
 const cents=v=>number(v,0,max,'amount');
 const positive=v=>number(v,1,max,'amount');
 function parse(s){
   try{return L.parse(s);}
   catch{throw Error('amount');}
 }
 function date(s){
   guard(typeof s==='string'&&/^(?:19|20|21)\d\d-\d\d-\d\d$/.test(s),'date');
   const t=Date.parse(s+'T00:00:00.000Z');
   guard(Number.isFinite(t)&&new Date(t).toISOString().slice(0,10)===s,'date');
   return t/DAY;
 }
 const when=(start,i)=>new Date((date(start)+i)*DAY).toISOString().slice(0,10);
 function day(book,str,lo=0,hi=book.days){
   return number(date(str)-date(book.start),lo,hi,'outside');
 }
 function convert(kwh,rate){
   const scaled=(input,before,after,code)=>{
     const s=String(input).trim().normalize('NFKC');
     guard(new RegExp('^\\d{1,'+before+'}(?:\\.\\d{1,'+after+'})?$').test(s),code);
     const [a,b='']=s.split('.');
     return BigInt(a+b.padEnd(after,'0'));
   };
   const units=scaled(kwh,6,4,'kwh'),price=scaled(rate,3,6,'rate');
   guard(price>0n,'rate');
   // 4 and 6 decimal places to two. Round exactly once, half up.
   return cents(Number((units*price+50000000n)/100000000n));
 }
 function normalize(raw){
   guard(raw&&raw.format===format);
   const start=raw.start,days=number(raw.days,1,limits.days,'days');
   date(when(start,days));
   const people=array(raw.people,2,limits.people,x=>text(x),'people'),n=people.length;
   unique(people);
   const stayed=array(raw.stayed,n,n,s=>{
     guard(typeof s==='string'&&s.length===days&&/^[01]+$/.test(s),'stay');return s;
   });
   const member=i=>number(i,0,n-1,'member');
   const rule=raw.rule;
   guard(rule==='nights'||rule==='daily','rule');
   const meters=array(raw.meters,1,limits.meters,m=>{
     guard(m&&typeof m==='object');
     const name=text(m.name),open=array(m.open,n,n,cents);
     const close=m.close===null?null:cents(m.close);
     const use=m.use,owners=array(m.owners,0,n,member);
     guard(['carry','refund','pending'].includes(use)&&new Set(owners).size===owners.length,'owners');
     const points=array(m.points,0,days-1,r=>{
       guard(r);
       return {day:number(r.day,1,days-1,'outside'),amount:cents(r.amount)};
     }).sort((a,b)=>a.day-b.day);
     guard(new Set(points.map(p=>p.day)).size===points.length,'point');
     const topups=array(m.topups,0,limits.topups,r=>{
       guard(r);
       return {day:number(r.day,0,days-1,'outside'),by:member(r.by),amount:positive(r.amount)};
     },'many').sort((a,b)=>a.day-b.day);
     cents(sum(open)+sum(topups.map(r=>r.amount)));
     return {name,open,close,use,owners,points,topups};
   },'meters');
   unique(meters.map(m=>m.name));
   const paid=array(raw.paid,0,limits.paid,r=>{
     guard(r&&r.from!==r.to,'member');
     return {from:member(r.from),to:member(r.to),amount:number(r.amount,1,99999999999,'transferLimit')};
   },'many');
   guard(sum(paid.map(t=>t.amount))<=99999999999,'transferLimit');
   return {format,start,days,people,stayed,rule,meters,paid};
 }
 function freshMeter(n,name){
   return {name,open:zero(n),close:null,use:'carry',owners:[],points:[],topups:[]};
 }
 function create(start,end,people,meters){
   const days=number(date(end)-date(start),1,limits.days,'days');
   return normalize({format,start,days,people,stayed:people.map(()=>'1'.repeat(days)),rule:'nights',
     meters:meters.map(name=>freshMeter(people.length,name)),paid:[]});
 }
 function addPerson(raw,name){
   const s=normalize(raw);
   s.people.push(name);s.stayed.push('0'.repeat(s.days));
   for(const m of s.meters)m.open.push(0);
   return normalize(s);
 }
 function removePerson(raw,i){
   const s=normalize(raw);
   number(i,0,s.people.length-1,'member');
   const next=v=>v>i?v-1:v;
   for(const m of s.meters){
     guard(!m.open[i]&&!(m.close&&m.use!=='pending'&&m.owners.includes(i))&&!m.topups.some(t=>t.by===i),'linked');
     m.open.splice(i,1);m.owners=m.owners.filter(id=>id!==i).map(next);
     for(const t of m.topups)t.by=next(t.by);
   }
   for(const t of s.paid){
     guard(t.from!==i&&t.to!==i,'linked');
     t.from=next(t.from);t.to=next(t.to);
   }
   s.people.splice(i,1);s.stayed.splice(i,1);
   return normalize(s);
 }
 function attendance(book,i,a,b,v){
   number(i,0,book.people.length-1,'member');
   number(a,0,book.days-1,'outside');number(b,a+1,book.days,'outside');
   const s=book.stayed[i];
   return s.slice(0,a)+(v?'1':'0').repeat(b-a)+s.slice(b);
 }
 function nightStats(book){
   const days=Array.from({length:book.days},(_,d)=>book.stayed.map(bits=>Number(bits[d])));
   const counts=days.map(sum);
   const nights=book.stayed.map(bits=>bits.split('1').length-1);
   const changes=days.flatMap((row,d)=>d&&row.some((v,i)=>v!==days[d-1][i])?[d]:[]);
   return {days,counts,nights,changes,empty:counts.filter(n=>!n).length};
 }
 // LCM(1..12) permits exact daily fractions even when the guest count
 // varies. Avoid rounding to cents until the total interval is divided.
 function weights(stats,a,b,rule){
   const w=zero(stats.nights.length),nights=w.slice();let empty=0;
   for(let d=a;d<b;d++){
     const k=stats.counts[d];
     if(!k){empty++;continue;}
     for(const [i,on] of stats.days[d].entries())if(on){
       w[i]+=rule==='daily'?27720/k:1;
       nights[i]++;
     }
   }
   return {w,nights,empty,changes:stats.changes.filter(d=>d>a&&d<b)};
 }
 function evaluate(raw){
   const book=normalize(raw),n=book.people.length,attendance=nightStats(book);
   const issues=[],warnings=[];
   const rows=book.people.map((name,i)=>({name,nights:attendance.nights[i],open:0,paid:0,used:0,carry:0,refund:0,sent:0,got:0,net:null}));
   const reports=book.meters.map((m,index)=>{
     const open=sum(m.open),paid=sum(m.topups.map(t=>t.amount));
     const paidBy=zero(n),usedBy=zero(n);
     const flow=(key,extra={})=>({key,index,...extra});
     const fail=(key,info)=>issues.push(flow(key,info));
     const warn=(key,info)=>warnings.push(flow(key,info));
     const topDays=zero(book.days),seen=new Set();
     for(const t of m.topups){
       const id=[t.day,t.by,t.amount].join(',');
       if(seen.has(id))warn('repeat',{day:t.day,person:t.by});
       seen.add(id);
       topDays[t.day]+=t.amount;paidBy[t.by]+=t.amount;
     }
     const close=m.close,segments=[];
     let from=0,balance=open,accounted=0;
     for(const [j,p] of m.points.concat({day:book.days,amount:close}).entries()){
       const to=p.day,top=sum(topDays.slice(from,to));
       const used=p.amount===null?null:balance+top-p.amount;
       const {w,nights,changes,empty}=weights(attendance,from,to,book.rule);
       const segment={from,to,balance,top,end:p.amount,used,w,nights,changes,empty,shares:null};
       if(used===null)fail('missing',{from,to});
       else if(used<0)fail('rise',{from,to,amount:-used});
       else if(used>max)fail('funds',{from,to});
       else if(used&&!sum(w))fail('vacant',{from,to,amount:used});
       else{
         if(used&&changes.length)warn('estimated',{from,to,changes});
         if(used&&empty)warn('empty',{from,to,empty});
         segment.shares=used?divide(used,w,(index+j)%n):zero(n);
         accounted+=sum(segment.shares);
         segment.shares.forEach((v,i)=>usedBy[i]+=v);
       }
       segments.push(segment);
       from=to;balance=p.amount;
     }
     const used=close===null?null:open+paid-close;
     const valid=segments.every(s=>s.shares);
     if(valid)guard(accounted===used,'sum');
     let reserve=zero(n);
     if(close){
       if(m.use==='pending')fail('pending',{amount:close});
       else if(!m.owners.length||m.use==='refund'&&m.owners.length!==1)fail('owners');
       else{
         const w=rows.map((_,i)=>Number(m.owners.includes(i)));
         reserve=divide(close,w,index);
         if(m.use==='carry')for(const i of m.owners){
           if(book.stayed[i].at(-1)==='0')warn('left',{person:i});
         }
       }
     }
     for(const [i,r] of rows.entries()){
       r.open+=m.open[i];r.paid+=paidBy[i];r.used+=usedBy[i];
       if(m.use==='carry')r.carry+=reserve[i];
       if(m.use==='refund')r.refund+=reserve[i];
     }
     return {index,open,paid,used,close,valid,segments,paidBy,usedBy,reserve};
   });
   const seen=new Set();
   for(const [i,p] of book.paid.entries()){
     const id=[p.from,p.to,p.amount].join(',');
     if(seen.has(id))warnings.push({key:'duplicatePayment',row:i});
     seen.add(id);
     rows[p.from].sent+=p.amount;rows[p.to].got+=p.amount;
   }
   const total=k=>reports.some(r=>r[k]===null)?null:sum(reports.map(r=>r[k]));
   const totals={open:total('open'),paid:total('paid'),used:total('used'),close:total('close')};
   const ready=!issues.length;
   let transfers=[];
   if(ready){
     for(const r of rows)r.net=r.open+r.paid-r.used-r.carry-r.refund+r.sent-r.got;
     guard(sum(rows.map(r=>r.net))===0&&sum(rows.map(r=>r.used))===totals.used&&sum(rows.map(r=>r.carry+r.refund))===totals.close,'sum');
     transfers=L.settle(rows.map(r=>r.net)).transfers.map(t=>({from:t.from,to:t.to,amount:t.value}));
   }
   return {book,attendance,reports,totals,issues,warnings,ready,rows,transfers};
 }
 function endpoints(raw){
   const book=normalize(raw);
   for(const m of book.meters)m.points=[];
   return evaluate(book);
 }
 function record(result,transfer){
   const s=evaluate(result.book);
   guard(s.ready&&s.transfers.some(t=>t.from===transfer?.from&&t.to===transfer.to&&t.amount===transfer.amount),'stale');
   s.book.paid.push({...transfer});return normalize(s.book);
 }
 function next(raw,end){
   const s=evaluate(raw),b=s.book;
   guard(s.ready&&!s.transfers.length,'unsettled');
   const start=when(b.start,b.days);
   const newBook=create(start,end,b.people,b.meters.map(m=>m.name));
   newBook.rule=b.rule;
   newBook.stayed=b.stayed.map(str=>str.at(-1).repeat(newBook.days));
   for(const [i,m] of b.meters.entries()){
     if(m.use==='carry'){
       newBook.meters[i].open=s.reports[i].reserve.slice();
     }
   }
   return normalize(newBook);
 }
 function demo(en=false,variant='switch'){
   const names=en?['Ari','Bo','June','Dana']:['小夏','阿林','小乔','小苗'];
   if(variant==='refund'){
     const s=create('2026-06-01','2026-06-11',names.slice(0,3),[en?'Room power':'宿舍电表']);
     s.stayed[2]='1110000111';
     const m=s.meters[0];
     m.open=[300,300,300];m.topups=[{day:0,by:0,amount:5000}];
     m.close=1700;m.owners=[];m.use='pending';
     return s;
   }
   const s=create('2026-09-01','2026-09-11',names,en?['Lighting','AC']:['照明','空调']);
   s.stayed[2]='1111000000';s.stayed[3]='0000111111';
   const [a,b]=s.meters;
   a.open=[1000,1000,1000,0];a.topups=[{day:0,by:0,amount:6000}];
   b.topups=[{day:1,by:0,amount:4000},{day:1,by:1,amount:2000}];
   a.points=[{day:4,amount:6000}];b.points=[{day:4,amount:6000}];
   a.close=4200;b.close=1800;
   a.owners=[0,1,3];b.owners=[0,1,3];
   return s;
 }
 // Append a whole rectangular selection or keep the original book unchanged.
 // Meter readings use two columns. Deposits include a payer as column two.
 function batch(raw,index,source,kind){
   const book=normalize(raw),meter=book.meters[number(index,0,book.meters.length-1)];
   const readings=kind==='points';
   guard(readings||kind==='topups');
   guard(typeof source==='string'&&source.length<=65536,'pasteSize');
   const key=p=>readings?p.day:[p.day,p.by,p.amount].join(',');
   const seen=new Set(meter[kind].map(key));
   const col=readings?2:3;
   const list=[];
   const names=book.people.map(x=>x.normalize('NFKC').toLowerCase());
   let available=sum(meter.open)+sum(meter.topups.map(t=>t.amount));
   for(const [i,line] of source.split(/\r\n?|\n/).entries()){
     if(!line.trim())continue;
     try{
       // Preserve blank cells. Do not infer the month/day order or direction.
       const fields=(line.includes('\t')?line.split('\t'):line.split(/[,，]/)).map(s=>s.trim().normalize('NFKC'));
       guard(fields.length===col&&fields.every(Boolean), 'columns');
       const match=/^(\d{4})([-/])(\d{1,2})\2(\d{1,2})$/.exec(fields[0]);
       guard(match,'pasteDate');
       const d=match[1]+'-'+match[3].padStart(2,'0')+'-'+match[4].padStart(2,'0');
       const offset=day(book,d,readings?1:0,book.days-1);
       const item={day:offset,amount:parse(fields.at(-1))};
       if(!readings){
         item.by=names.indexOf(fields[1].toLowerCase());
         guard(item.by>=0,'payer');
         guard(item.amount>0,'positive');
       }
       guard(!seen.has(key(item)),readings?'point':'twice');
       seen.add(key(item));
       if(!readings){
         guard(meter.topups.length<limits.topups,'many');
         available=cents(available+item.amount);
       }
       meter[kind].push(item);
       list.push(item);
     }catch(e){e.row=i+1;throw e;}
   }
   guard(list.length,'columns');
   return {book:normalize(book),list};
 }
 function transferAmount(input){
   const s=String(input).normalize('NFKC').trim();
   guard(/^\d{1,9}(?:\.\d{1,2})?$/.test(s),'transferLimit');
   const [whole,frac='']=s.split('.');
   const value=Number(whole)*100+Number(frac.padEnd(2,'0'));
   guard(value>0,'positive');
   return value;
 }
 function names(s,anonymous,en){
   return s.book.people.map((v,i)=>anonymous?(en?'Roommate ':'室友 ')+(i+1):v);
 }
 return {format,limits,parse,money,date,day,when,convert,normalize,create,freshMeter,addPerson,removePerson,
   attendance,nightStats,weights,evaluate,endpoints,record,next,demo,names,batch,transferAmount};
})();
if(typeof module==='object')module.exports=PowerBook;
