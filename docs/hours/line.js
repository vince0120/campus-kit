'use strict';
// Event log for a single operator. Times are whole minutes since the session
// started. A projected return is never treated as real attendance.
const HoursLine=(()=>{
 const LIMIT={desks:4,people:200,actions:3000,minutes:720,clock:10080,number:999};
 const tag='campuskit-hours/1';
 const check=(ok,reason='input')=>{if(!ok)throw Object.assign(Error(reason),{reason});};
 const integer=(n,a,b,reason='input')=>{check(Number.isSafeInteger(n)&&n>=a&&n<=b,reason);return n;};
 const bool=x=>{check(typeof x==='boolean');return x;};
 const fields=(o,keys)=>{
   check(o&&typeof o==='object'&&!Array.isArray(o));
   const allowed=keys.split(' ');
   check(Object.keys(o).length===allowed.length&&allowed.every(k=>Object.hasOwn(o,k)));
 };
 function clean(s){
   check(typeof s==='string'&&s.length<=130,'topic');
   const v=s.normalize('NFKC').trim().replace(/\s+/gu,' ');
   check(Array.from(v).length<=24&&!/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/u.test(v),'topic');
   return v;
 }
 function policy({end,pace,slow,cap,first}){
   integer(end,1,LIMIT.minutes,'end');integer(pace,1,60,'pace');
   integer(slow,pace,60,'slow');integer(cap,1,4,'cap');bool(first);
   return {end,pace,slow,cap,first};
 }
 const defaults={end:60,pace:8,slow:12,cap:1,first:false};
 const topicKey=s=>s.toLowerCase();
 const active=p=>p.status==='ready'||p.status==='away';
 const person=(s,id)=>{
   const p=s.people.find(p=>p.id===id);check(p,'person');return p;
 };
 const desk=(s,k)=>{integer(k,1,s.desks.length,'desk');return s.desks[k-1];};
 const seat=n=>({n,on:true,busy:null});
 function create(opts){
   fields(opts,'start epoch desks end pace slow cap first');
   const start=integer(opts.start,0,1439),epoch=integer(opts.epoch,0,90000000000);
   const desks=Array.from({length:integer(opts.desks,1,LIMIT.desks,'desk')},(_,i)=>seat(i+1));
   return {start,epoch,desks,rules:policy(opts),now:0,accept:true,sequence:0,high:0,people:[],history:[]};
 }
 function wait(p,now){
   const until=p.status==='ready'?now:p.status==='away'?p.out:p.stop;
   return until-p.joined-p.paused;
 }
 const priority=(p,rules)=>rules.first&&p.served?1:0;
 const order=rules=>(a,b)=>priority(a,rules)-priority(b,rules)||a.seq-b.seq;
 const eligible=s=>s.people.filter(p=>p.status==='ready').sort(order(s.rules));
 // Only a consecutive prefix of the eligible line can form a group.
 // Topic equality alone is insufficient. Each ticket must explicitly opt in.
 function batch(list,rules){
   if(!list.length)return [];
   const first=list[0],out=[first.id];
   if(!first.share||!first.topic)return out;
   for(let i=1;i<Math.min(rules.cap,list.length);i++){
     const p=list[i];
     if(!p.share||priority(p,rules)!==priority(first,rules)||topicKey(p.topic)!==topicKey(first.topic))break;
     out.push(p.id);
   }
   return out;
 }
 const next=s=>batch(eligible(s),s.rules);
 function assign(p,topic,share){
   p.topic=clean(topic);p.share=bool(share);
   check(!p.share||!!p.topic,'consent');
 }
 function admit(s,p,op){
   check(s.accept&&s.now<s.rules.end,'closed');
   assign(p,op.topic,op.share);
   Object.assign(p,{status:'ready',seq:++s.sequence,joined:s.now,paused:0,out:null,eta:null,stop:null,visit:p.visit+1});
 }
 function finish(s,p,status,n=null,group=0){
   if(status==='done')p.served++;
   else{
     if(p.status==='away')p.paused+=s.now-p.out;
     p.stop=s.now;
   }
   p.status=status;p.out=null;p.eta=null;
   const entry={id:p.id,visit:p.visit,seq:p.seq,joined:p.joined,paused:p.paused,wait:wait(p,s.now),
     called:status==='done'?p.stop:null,ended:s.now,desk:n,group,status};
   s.history.push(entry);
   // A returning student must make a new consent choice.
   p.topic='';p.share=false;
 }
 const same=(a,b)=>Array.isArray(a)&&a.length===b.length&&b.every((v,i)=>v===a[i]);
 // Mutate a new draft only. No external callbacks or real-time reads.
 function step(s,op){
   const schema=keys=>fields(op,'at key'+(keys?' '+keys:''));
   check(op&&typeof op==='object');
   s.now=integer(op.at,s.now,LIMIT.clock,'clock');
   switch(op.key){
     case 'add':{
       schema('id topic share');check(s.people.length<LIMIT.people,'people');
       const id=integer(op.id,s.high+1,LIMIT.number,'number');
       const p={id,visit:0,served:0};
       admit(s,p,op);s.high=id;s.people.push(p);break;
     }
     case 'again':{
       schema('id topic share');const p=person(s,op.id);
       check(['done','left'].includes(p.status),'duplicate');
       admit(s,p,op);break;
     }
     case 'edit':{
       schema('id topic share');const p=person(s,op.id);
       check(active(p),'person');assign(p,op.topic,op.share);break;
     }
     case 'away':{
       schema('id eta');const p=person(s,op.id);
       check(active(p),'person');
       if(op.eta!==null)integer(op.eta,s.now+1,LIMIT.clock,'eta');
       if(p.status==='ready')p.out=s.now;
       p.status='away';p.eta=op.eta;break;
     }
     case 'back':{
       schema('id');const p=person(s,op.id);
       check(p.status==='away','person');p.paused+=s.now-p.out;
       p.status='ready';p.out=null;p.eta=null;break;
     }
     case 'leave':{
       schema('id');const p=person(s,op.id);
       check(active(p),'person');finish(s,p,'left');break;
     }
     case 'call':{
       schema('desk ids');const d=desk(s,op.desk);
       check(d.on&&!d.busy,'desk');
       check(s.now+s.rules.pace<=s.rules.end,'time');
       const ids=next(s);
       check(ids.length>0&&same(op.ids,ids),'line');
       d.busy={at:s.now,ids,pace:s.rules.pace,slow:s.rules.slow};
       for(const id of ids){const p=person(s,id);p.status='talk';p.stop=s.now;}
       break;
     }
     case 'done':
     case 'recall':{
       schema('desk');const d=desk(s,op.desk);check(d.busy,'desk');
       for(const id of d.busy.ids){
         const p=person(s,id);check(p.status==='talk','person');
         if(op.key==='done')finish(s,p,'done',d.n,d.busy.ids.length);
         else{p.status='ready';p.stop=null;}
       }
       d.busy=null;break;
     }
     case 'toggle':{
       schema('desk');const d=desk(s,op.desk);d.on=!d.on;break;
     }
     case 'extra':
       schema();check(s.desks.length<LIMIT.desks,'desk');
       s.desks.push(seat(s.desks.length+1));break;
     case 'rules':
       schema('end pace slow cap first');
       s.rules=policy(op);break;
     case 'intake':
       schema();s.accept=!s.accept;break;
     default:check(false);
   }
 }
 const apply=(s,op)=>{
   const copy=structuredClone(s);step(copy,op);return copy;
 };
 function tick(s,minute){
   integer(minute,s.now,LIMIT.clock,'clock');
   return {...s,now:minute};
 }
 const fresh=setup=>({format:tag,setup:{...setup},actions:[],high:0,state:create(setup)});
 function command(book,op){
   check(book.actions.length<LIMIT.actions,'actions');
   const item={...structuredClone(op),at:book.state.now};
   if(item.key==='add')item.id=book.high+1;
   const s=apply(book.state,item);
   return {...book,actions:book.actions.concat(item),high:Math.max(s.high,book.high),state:s};
 }
 function replay({setup,actions,high,now}){
   const s=create(setup);
   check(Array.isArray(actions)&&actions.length<=LIMIT.actions,'actions');
   for(const op of actions)step(s,op);
   integer(high,s.high,LIMIT.number,'number');
   return {format:tag,setup,actions,high,state:tick(s,now)};
 }
 function advance(book,now){return {...book,state:tick(book.state,now)};}
 function undo(book){
   check(book.actions.length,'undo');
   // Time and already issued numbers do not roll back.
   return replay({...book,now:book.state.now,actions:book.actions.slice(0,-1)});
 }
 const save=({format,setup,actions,high,state})=>JSON.stringify({format,setup,actions,high,now:state.now});
 function restore(raw){
   check(typeof raw==='string'&&raw.length<=1200000,'backup');
   let obj;try{obj=JSON.parse(raw);}catch{check(false,'backup');}
   fields(obj,'format setup actions high now');check(obj.format===tag,'backup');
   return replay(obj);
 }
 function wall(book,stamp){
   const s=book.state;
   if(!s.epoch)return book;
   const minute=Math.min(LIMIT.clock,Math.max(s.now,Math.floor(stamp/60000)-s.epoch));
   return minute===s.now?book:advance(book,minute);
 }
 // Simulate starts in time order. A desk about to go off duty can finish
 // a real call but cannot take another one. A running call never finishes
 // automatically on the operator's screen, even when it is overdue.
 function forecast(s,mode='pace'){
   check(mode==='pace'||mode==='slow');
   const length=s.rules[mode],end=s.rules.end;
   const jobs=s.people.filter(active).sort(order(s.rules));
   const arrived=p=>p.status==='ready'?s.now:p.eta!==null&&p.eta>s.now?p.eta:Infinity;
   const planned=jobs.filter(p=>Number.isFinite(arrived(p)));
   const unknown=jobs.filter(p=>!Number.isFinite(arrived(p))).map(p=>p.id);
   const free=s.desks.filter(d=>d.on).map(d=>({
     desk:d.n,time:d.busy?Math.max(s.now+1,d.busy.at+d.busy[mode]):s.now
   }));
   const entries=[],byId=new Map();
   let cursor=s.now;
   while(planned.length&&free.length){
     const t=Math.max(cursor,Math.min(...free.map(d=>d.time)),Math.min(...planned.map(arrived)));
     if(t+length>end)break;
     const d=free.find(d=>d.time<=t);
     const ids=batch(planned.filter(p=>arrived(p)<=t),s.rules);
     check(ids.length,'line');
     const unit={desk:d.desk,start:t,end:t+length,ids};
     entries.push(unit);
     for(const id of ids){
       byId.set(id,unit);
       planned.splice(planned.findIndex(p=>p.id===id),1);
     }
     cursor=t;d.time=unit.end;
   }
   return {entries,byId,unknown,unplaced:planned.map(p=>p.id),length,
     total:jobs.length,served:byId.size};
 }
 // Try each future minute separately. Voluntary groups and changing
 // eligibility mean a usable return time is not a guaranteed deadline.
 function awayPlan(s,id,delay){
   const p=person(s,id);check(active(p),'person');
   if(delay!==null)integer(delay,1,720,'eta');
   const trial={...s,people:s.people.map(q=>q.id===id?
     {...q,status:'away',eta:delay===null?null:s.now+delay}:q)};
   return {pace:forecast(trial,'pace').byId.get(id)||null,
     slow:forecast(trial,'slow').byId.get(id)||null};
 }
 function returns(s,id,horizon=60){
   integer(horizon,1,60,'eta');
   const rows=[];
   for(let m=1;m<=horizon;m++){
     const {pace,slow}=awayPlan(s,id,m);
     rows.push({delay:m,pace:pace?.start??null,slow:slow?.start??null});
   }
   return rows;
 }
 function intervals(rows,key){
   const result=[];
   for(const row of rows)if(row[key]!==null){
     const last=result.at(-1);
     if(last&&last[1]+1===row.delay)last[1]=row.delay;
     else result.push([row.delay,row.delay]);
   }
   return result;
 }
 function compare(s,candidate){
   const other=apply(s,{...candidate,at:s.now});
   function report(mode){
     const before=forecast(s,mode),after=forecast(other,mode);
     const changes=s.people.filter(active).map(p=>{
       const from=before.byId.get(p.id),to=after.byId.get(p.id);
       const effect=!from&&!to?'none':!from?'gain':!to?'lost':to.start<from.start?'earlier':to.start>from.start?'later':'same';
       return {id:p.id,from,to,effect};
     });
     return {before,after,changes};
   }
   return {pace:report('pace'),slow:report('slow')};
 }
 const num=n=>String(n).padStart(2,'0');
 const name=id=>'#'+num(id);
 function clock(s,m){
   const v=s.start+m,days=Math.floor(v/1440);
   return num(Math.floor(v/60)%24)+':'+num(v%60)+(days?' +'+days:'');
 }
 // Never pass the book or any free text to the audience window.
 function board(s){
   const ready=eligible(s),staff=s.desks.map(d=>({desk:d.n,on:d.on,ids:d.busy?d.busy.ids.slice():[]}));
   const canCall=staff.some(d=>d.on&&!d.ids.length)&&s.now+s.rules.pace<=s.rules.end;
   const preview=canCall?batch(ready,s.rules):[];
   return {now:clock(s,s.now),end:clock(s,s.rules.end),open:s.now<s.rules.end&&s.accept,
     practice:!s.epoch,staff,next:preview,line:ready.map(p=>p.id),
     away:s.people.filter(p=>p.status==='away').map(p=>p.id)};
 }
 const csvKeys=['id','visit','seq','status','joined','paused','wait','called','ended','desk','group'];
 function summary(s){
   const pending=s.people.filter(p=>active(p)||p.status==='talk').map(p=>{
     const d=s.desks.find(d=>d.busy?.ids.includes(p.id));
     return {id:p.id,visit:p.visit,seq:p.seq,status:p.status,joined:p.joined,
       paused:p.paused+(p.status==='away'?s.now-p.out:0),wait:wait(p,s.now),
       called:p.stop,ended:null,desk:d?.n??null,group:d?.busy.ids.length??0};
   });
   return s.history.concat(pending).sort((a,b)=>a.seq-b.seq);
 }
 function csv(s){
   const rows=summary(s).map(r=>csvKeys.map(k=>r[k]).join(','));
   return [csvKeys.join(','),...rows].join('\r\n')+'\r\n';
 }
 function sample(en=false){
   let book=fresh({...defaults,start:14*60+24,epoch:0,desks:1,end:36});
   const at=(minute,op)=>{book=command(advance(book,minute),op);};
   const pair=en?'Q3 recursion':'第 3 题递归';
   at(0,{key:'add',topic:en?'Index':'下标',share:false});
   at(0,{key:'call',ids:[1],desk:1});
   at(2,{key:'add',topic:pair,share:true});
   at(3,{key:'add',topic:pair,share:true});
   at(4,{key:'add',topic:en?'Linked list':'链表反转',share:false});
   at(8,{key:'done',desk:1});
   at(9,{key:'again',id:1,topic:en?'Boundary':'边界条件',share:false});
   at(10,{key:'away',id:4,eta:21});
   return advance(book,12);
 }
 return {LIMIT,defaults,check,integer,clean,policy,active,person,desk,wait,eligible,next,
   create,apply,tick,fresh,command,advance,undo,save,restore,wall,forecast,awayPlan,returns,intervals,compare,clock,name,board,summary,csv,sample};
})();
if(typeof module==='object')module.exports=HoursLine;
