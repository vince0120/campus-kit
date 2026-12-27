'use strict';
const SlotForms=(()=>{
 const K=typeof module!=='undefined'?require('../shared/common.js'):Kit;
 const X=typeof module!=='undefined'?require('../changes/workbook.js'):ExamSheet;
 const M=typeof module!=='undefined'?require('./match.js'):SlotMatch;
 const {need,fail}=M;
 const base='https://vince0120.github.io/campus-kit/slots/';
 function demo(en=false){
   const list=[
     ['A','18:00','18:20','101',2,'G1'],['B','18:00','18:20','102',2,'G2'],
     ['C','18:25','18:45','101',2,'G1'],['D','18:25','18:45','102',3,'G2'],
     ['E','18:50','19:10','101',2,'G1'],['F','18:50','19:10','102',2,'G2']
   ];
   const slots=list.map(([id,start,end,n,cap,panel])=>({id,date:'2027-03-13',start,end,room:(en?'Hall ':'学生活动中心 ')+n,cap,panel}));
   const people=[['A'],['A','B'],['B','C'],['B'],['C'],['C'],['','A'],['D','E'],['D'],['E','D'],['E','F'],['F']]
     .map(([a,b],i)=>({id:'Q'+K.pad(i+1),first:a?[a]:[],also:b?[b]:[]}));
   return {slots,people,locks:[{id:'Q01',slot:'A'}],seed:1};
 }
 const quote=(v,sep)=>{const s=String(v);return s.includes(sep)||/[\r\n"]/.test(s)?'"'+s.replaceAll('"','""')+'"':s;};
 const protect=v=>/^[\s\p{Cf}]*[=+\-@＝＋－＠]/u.test(String(v))?"'"+v:v;
 function text(rows,sep='\t',guard=false){
   return rows.map(row=>row.map(v=>quote(guard?protect(v):v,sep)).join(sep)).join('\r\n');
 }
 const table=s=>{
   need(typeof s==='string'&&s.trim().length&&s.length<=750000,'table');
   try{return X.delimited(s).rows;}catch{fail('table');}
 };
 const norm=s=>s.normalize('NFKC').trim();
 function normalTime(s){
   const m=/^(\d{1,2}):(\d{2})(?::00)?$/.exec(norm(s));
   return m?K.pad(m[1])+':'+m[2]:'';
 }
 function normalDate(s){
   const m=/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/.exec(norm(s));
   return m?m[1]+'-'+K.pad(m[2])+'-'+K.pad(m[3]):'';
 }
 function readTimes(s){
   const rows=table(s),slots=[];
   for(const {line,cells:c} of rows){
     if(!slots.length&&/^(日期|date)$/i.test(c[1]))continue;
     need(c.length===6||c.length===7,'timeRow',line);
     const [id,date,start,end,room,cap,panel='']=c;
     need(/^\d+$/.test(norm(cap)),'timeRow',line);
     slots.push({id:norm(id),date:normalDate(date),start:normalTime(start),end:normalTime(end),room,cap:+norm(cap),panel:norm(panel)});
   }
   return M.times(slots);
 }
 function writeTimes(slots,en=false){
   const head=en?['Slot','Date','Start','End','Room','Seats','Panel']:['场次','日期','开始','结束','地点','名额','面试组'];
   return text([head,...slots.map(s=>[s.id,s.date,s.start,s.end,s.room,s.cap,s.panel])]);
 }
 function build({prefix,date,start,duration,gap,count,room,cap,panel}){
   need(M.safe(prefix)&&prefix.length<=16,'id',prefix);
   need([duration,gap,count].every(Number.isSafeInteger)&&duration>=1&&gap>=0&&count>=1&&count<=M.limit.slots,'series');
   const first=normalTime(start);need(first,'time');
   const begin=Number(first.slice(0,2))*60+Number(first.slice(3));
   return M.times(Array.from({length:count},(_,i)=>{
     const a=begin+i*(duration+gap);need(a+duration<1440,'series');
     return {id:prefix+K.pad(i+1),date,start:K.time(a),end:K.time(a+duration),room,cap,panel};
   }));
 }
 const split=s=>norm(s||'').split(/[\s,，、;；|/]+/).filter(Boolean);
 function roster(s,slots){
   if(typeof s==='string'&&!s.trim())return [];
   const rows=table(s);
   let header=rows[0].cells.map(norm);
   const named=/^(id|code|代号|编号)$/i.test(header[0]);
   const matrix=named&&header.length>1&&!/^(首选|优先|preferred|first)$/i.test(header[1]);
   if(named)rows.shift();
   if(matrix){
     header=header.slice(1);
     need(new Set(header).size===header.length&&header.every(id=>slots.some(v=>v.id===id)),'matrix');
   }
   const people=rows.map(({line,cells})=>{
     const [id,...rest]=cells.map(norm);
     need(M.safe(id),'rowID',line);
     if(!matrix){
       need(rest.length<=2,'personRow',line);
       return {id,first:split(rest[0]),also:split(rest[1])};
     }
     need(rest.length<=header.length,'personRow',line);
     const first=[],also=[];
     for(const [i,v] of rest.entries()){
       if(/^(1|首选|优先|first|preferred|★)$/i.test(v))first.push(header[i]);
       else if(/^(2|可以|可去|可选|yes|ok|also|✓|√)$/i.test(v))also.push(header[i]);
       else need(/^(0|不可|不行|否|no|-)?$/i.test(v),'mark',line);
     }
     return {id,first,also};
   });
   return M.validate({people,slots}).people;
 }
 function writePeople(people,en=false){
   const head=en?['ID','First','Also']:['代号','首选','可去'];
   return text([head,...people.map(p=>[p.id,p.first.join(' '),p.also.join(' ')])]);
 }
 function template(slots,people=[]){
   const names=slots.map(s=>s.id);
   return text([['ID',...names],...people.map(p=>[p.id,...names.map(id=>p.first.includes(id)?1:p.also.includes(id)?2:0)])]);
 }
 function changeTimes(data,list){
   const used=new Set(data.people.flatMap(p=>p.first.concat(p.also)));
   const keys=new Set(list.map(M.signature));
   for(const s of data.slots)need(!used.has(s.id)||keys.has(M.signature(s)),'stale',s.id);
   return M.validate({...data,slots:list});
 }
 function changePeople(data,list){
   return M.validate({...data,people:list});
 }

 function pack(raw){
   const s=JSON.stringify(raw);
   need(s.length<=22000,'large');
   const buf=new TextEncoder().encode(s);
   need(buf.length<=36000,'large');
   return btoa(String.fromCharCode(...buf)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
 }
 function unpack(s){
   need(typeof s==='string'&&s.length<=48000&&/^[a-zA-Z0-9_-]+$/.test(s),'ticket');
   try{
     const raw=Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
     return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(raw));
   }catch{fail('ticket');}
 }
 const view=s=>[s.id,s.date,s.start,s.end,s.room];
 function fromView(a){
   need(Array.isArray(a)&&a.length===5,'ticket');
   const [id,date,start,end,room]=a;
   return M.slot({id,date,start,end,room,cap:1,panel:''});
 }
 function invitation(slots){
   const rows=M.times(slots).filter(s=>s.cap);
   need(rows.length,'noOpen');
   return 'CKS1.'+pack(rows.map(view));
 }
 const link=(code,en=false)=>base+(en?'?lang=en':'')+'#'+code;
 function readInvite(raw){
   const code=String(raw).trim().split('#').at(-1);
   need(code.startsWith('CKS1.'),'ticket');
   const data=unpack(code.slice(5));
   need(Array.isArray(data)&&data.length<=M.limit.slots,'ticket');
   return M.times(data.map(fromView));
 }
 function reply(slots,person){
   const [p]=M.validate({slots,people:[person]}).people;
   const choose=ids=>ids.map(id=>view(slots.find(s=>s.id===id)));
   need(p.first.length+p.also.length,'emptyReply');
   return 'CKR1.'+pack([p.id,choose(p.first),choose(p.also)]);
 }
 function replies(data,s){
   need(typeof s==='string'&&s.trim()&&s.length<=3000000,'ticket');
   const byID=new Map(data.people.map(p=>[p.id,p]));
   const valid=new Set(data.slots.filter(s=>s.cap).map(M.signature));
   const seen=new Set(),updated=[];
   for(const code of s.trim().split(/\s+/)){
     need(code.startsWith('CKR1.'),'ticket');
     const arr=unpack(code.slice(5));
     need(Array.isArray(arr)&&arr.length===3,'ticket');
     const [id,a,b]=arr;
     need(M.safe(id),'id');
     need(!seen.has(id),'duplicate',id);seen.add(id);
     const selection=list=>{
       need(Array.isArray(list)&&list.length<=M.limit.slots,'ticket');
       return list.map(item=>{
         const s=fromView(item);
         need(valid.has(M.signature(s)),'closed',s.id);
         return s.id;
       });
     };
     const p={id,first:selection(a),also:selection(b)};
     need(p.first.length+p.also.length,'emptyReply');
     if(byID.has(id))updated.push(id);
     byID.set(id,p);
     need(byID.size<=M.limit.people,'people');
   }
   return {data:changePeople(data,[...byID.values()]),updated,count:seen.size};
 }
 function save(plan){
   return JSON.stringify({format:'CampusKit.slots.1',data:plan.data,bookings:plan.bookings.map(({id,slot})=>({id,slot}))},null,2);
 }
 function restore(s){
   need(typeof s==='string'&&s.length<=3000000,'backup');
   let raw;try{raw=JSON.parse(s);}catch{fail('backup');}
   need(raw&&raw.format==='CampusKit.slots.1'&&Array.isArray(raw.bookings),'backup');
   const next=M.solve(raw.data,raw.bookings);
   need(next.retained===raw.bookings.length&&next.bookings.length===raw.bookings.length,'backup');
   return next;
 }
 function notice(slot,id,en=false){
   const when=slot.date+' '+slot.start+'–'+slot.end;
   return en?id+' · Interview '+slot.id+' · '+when+' · '+slot.room+'. Please confirm or request a change.':
     id+' 同学，你的面试安排在 '+when+'，地点为'+slot.room+'（'+slot.id+' 场）。请回复确认，有冲突请尽快联系。';
 }
 function csv(plan,en=false){
   const headers=en?['ID','Slot','Date','Start','End','Room','Panel']:['代号','场次','日期','开始','结束','地点','面试组'];
   const rows=plan.groups.flatMap(s=>s.ids.map(id=>[id,s.id,s.date,s.start,s.end,s.room,s.panel]));
   return '\ufeff'+text([headers,...rows],',',true)+'\r\n';
 }
 return {demo,text,readTimes,writeTimes,build,roster,writePeople,template,changeTimes,changePeople,invitation,link,readInvite,reply,replies,save,restore,notice,csv};
})();
if(typeof module!=='undefined')module.exports=SlotForms;
