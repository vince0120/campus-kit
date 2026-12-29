'use strict';
const Rally=((Q)=>{
 const MAX=48,MAX_COURTS=6,LIMIT=1200,END=7*86400;
 const check=(v,k='state')=>{if(!v)throw Error(k);};
 const integer=(v,min=0,max=END)=>Number.isSafeInteger(v)&&v>=min&&v<=max;
 const record=(x,fields,k='state')=>check(x&&typeof x==='object'&&!Array.isArray(x)&&
   Object.keys(x).length===fields.length&&fields.every(key=>Object.hasOwn(x,key)),k);
 function clean(value){
   check(typeof value==='string','name');
   const name=value.trim().normalize('NFC');
   check(name&&Array.from(name).length<=18&&!/[\p{Cc}\p{Cs}\p{Zl}\p{Zp}\u200b\u202a-\u202e\u2066-\u2069\ufeff]/u.test(name),'name');
   return name;
 }
 function person(o){
   record(o,['name','level'],'name');const name=clean(o.name);
   check(integer(o.level,1,3),'level');
   return {name,level:o.level};
 }
 function names(value){
   check(typeof value==='string'&&value.length<=6000,'roster');
   const items=value.split(/\r?\n/).filter(line=>line.trim());
   return items.map((line,i)=>{
     try{
       const fields=line.split('\t');
       check(fields.length<=2,'level');
       return person({name:fields[0],level:fields[1]?.trim()?Number(fields[1].trim()):2});
     }catch(e){e.line=i+1;throw e;}
   });
 }
 function unique(players){
   const folded=players.map(p=>p.name.normalize('NFKC').toLowerCase());
   check(new Set(folded).size===folded.length,'duplicate');
 }
 function rules(mode,even){
   check(['fifo','mix'].includes(mode)&&typeof even==='boolean','rules');
   return {mode,even};
 }
 function add(s,entries,at){
   check(Array.isArray(entries)&&entries.length>=1&&entries.length+s.players.length<=MAX,'capacity');
   const people=entries.map(person);unique(s.players.concat(people));
   for(const r of people){
     const id=s.players.length;
     s.players.push({...r,id,arrival:at,since:at,status:'wait',passed:false,delays:0,
       games:0,play:0,wait:0,longest:0,rests:0,restTime:0});
     s.queue.push(id);
   }
 }
 function make(config){
   record(config,['people','courts','mode','even']);
   check(integer(config.courts,1,MAX_COURTS),'courts');
   const matrix=()=>Array.from({length:MAX},()=>Array(MAX).fill(0));
   const s={players:[],queue:[],finished:[],starts:0,at:0,actions:0,partner:matrix(),opponent:matrix(),
     courts:Array.from({length:config.courts},()=>({match:null,closed:false})),...rules(config.mode,config.even)};
   add(s,config.people,0);return s;
 }
 function byId(s,id){check(integer(id,0,s.players.length-1),'player');return s.players[id];}
 function court(s,n){check(integer(n,0,s.courts.length-1),'court');return s.courts[n];}
 function attend(p,time,as){
   const elapsed=time-p.since;
   if(p.status==='wait'){
     p.wait+=elapsed;p.longest=Math.max(p.longest,elapsed);
   }else if(p.status==='play')p.play+=elapsed;
   else p.restTime+=elapsed;
   p.since=time;p.status=as;p.passed=false;
   if(as==='rest')p.rests++;
 }
 function start(s,e){
   record(e,['type','at','court','ids']);
   const c=court(s,e.court);
   check(!c.closed&&!c.match,'occupied');
   check(Array.isArray(e.ids)&&e.ids.length===4,'team');
   const pick=Q.choices(s).find(p=>p.ids.every((id,i)=>id===e.ids[i]));
   check(pick,'team');
   const waits=pick.ids.map(id=>e.at-s.players[id].since);
   const returned=s.queue.filter(id=>pick.ids.includes(id));
   const match={number:s.starts+1,court:e.court,start:e.at,ids:pick.ids,returned,waits,passed:pick.passed,mode:s.mode,even:s.even};
   for(const id of pick.ids)attend(s.players[id],e.at,'play');
   for(const id of pick.passed){s.players[id].passed=true;s.players[id].delays++;}
   s.queue=s.queue.filter(id=>!pick.ids.includes(id));
   c.match=match;s.starts++;
 }
 function end(s,e){
   record(e,['type','at','court','rest','score']);
   const c=court(s,e.court),m=c.match;
   check(m&&!c.closed,'empty');
   check(Array.isArray(e.rest)&&e.rest.length<=4&&new Set(e.rest).size===e.rest.length&&e.rest.every(x=>m.ids.includes(x)),'player');
   check(e.score===null||Array.isArray(e.score)&&e.score.length===2&&e.score.every(x=>integer(x,0,99)),'score');
   Q.paired(s,m.ids);
   for(const id of m.ids){
     const p=s.players[id];p.games++;
     attend(p,e.at,e.rest.includes(id)?'rest':'wait');
   }
   // Same finish time: fewer finished games first, then fewer seconds on court,
   // then original queue order via stable sort. Existing waiters keep their places.
   const back=m.returned.filter(id=>!e.rest.includes(id)).sort((a,b)=>
     s.players[a].games-s.players[b].games||s.players[a].play-s.players[b].play);
   s.queue.push(...back);
   s.finished.push({...m,end:e.at,score:e.score?.slice()??null,rest:e.rest.slice()});
   c.match=null;
 }
 function apply(s,e){
   check(s.actions<LIMIT,'actions');
   check(integer(e?.at,s.at),'time');
   if(e.type==='start')start(s,e);
   else if(e.type==='end')end(s,e);
   else if(e.type==='pause'||e.type==='return'){
     record(e,['type','at','id']);
     const p=byId(s,e.id);
     if(e.type==='pause'){
       check(p.status==='wait','live');
       attend(p,e.at,'rest');s.queue=s.queue.filter(x=>x!==e.id);
     }else{
       check(p.status==='rest','live');
       attend(p,e.at,'wait');s.queue.push(e.id);
     }
   }else if(e.type==='join'){
     record(e,['type','at','people']);add(s,e.people,e.at);
   }else if(e.type==='profile'){
     record(e,['type','at','id','person']);
     const p=byId(s,e.id),who=person(e.person);unique(s.players.filter(x=>x!==p).concat(who));
     Object.assign(p,who);
   }else if(e.type==='court'){
     record(e,['type','at','court']);
     const c=court(s,e.court);check(!c.match,'occupied');c.closed=!c.closed;
   }else if(e.type==='extra'){
     record(e,['type','at']);
     check(s.courts.length<MAX_COURTS,'courts');s.courts.push({match:null,closed:false});
   }else if(e.type==='rule'){
     record(e,['type','at','mode','even']);Object.assign(s,rules(e.mode,e.even));
   }else throw Error('state');
   s.at=e.at;s.actions++;
   return s;
 }
 function stats(s,id,at){
   const p=byId(s,id),diff=Math.max(0,at-p.since),active=p.status==='play';
   const waited=p.status==='wait'?diff:0;
   return {...p,play:p.play+(active?diff:0),wait:p.wait+waited,waiting:waited,
     restTime:p.restTime+(p.status==='rest'?diff:0),longest:Math.max(p.longest,waited),
     partners:s.partner[id].filter(Boolean).length,calls:p.games+Number(active)};
 }
 function replay(model){
   record(model,['config','log']);
   check(Array.isArray(model.log)&&model.log.length<=LIMIT,'actions');
   const s=make(model.config);
   for(const e of model.log)apply(s,e);
   return s;
 }
 function pack(model,seconds){
   check(integer(seconds),'time');
   return JSON.stringify({format:'CampusKit.rally',version:1,seconds,model});
 }
 function unpack(json){
   check(typeof json==='string'&&json.length<=600000,'state');
   const data=JSON.parse(json);record(data,['format','version','seconds','model']);
   check(data.format==='CampusKit.rally'&&data.version===1,'state');
   const state=replay(data.model);
   check(integer(data.seconds,state.at),'time');
   return {state,model:data.model,seconds:data.seconds};
 }
 return {MAX,MAX_COURTS,LIMIT,END,names,clean,person,unique,make,apply,stats,replay,pack,unpack,...Q};
})(typeof module!=='undefined'?require('./pairs'):RallyPairs);
if(typeof module!=='undefined')module.exports=Rally;
