'use strict';
const CueIndex=((T,M)=>{
 const limit=Object.freeze({samples:5402,refine:1800,rows:2400,notes:240,pages:240});
 const options=[1000,2000,4000,8000,15000,30000];
 const fail=code=>{throw Object.assign(new Error(code),{code});};
 const ensure=(ok,code='index')=>{if(!ok)fail(code);};
 const range=(n,a,b)=>Number.isInteger(n)&&n>=a&&n<=b;
 const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
 const clock=(ms,detail=false)=>T.clock(ms,detail);
 function time(text){
   try{return T.parseTime(String(text).trim());}catch{fail('time');}
 }
 function stamps(duration,step){
   ensure(range(duration,1000,28800000)&&options.includes(step),'interval');
   const times=[0];
   for(let at=step;at<duration-100;at+=step){
     if(times.length>=limit.samples-1)fail('interval');
     times.push(at);
   }
   if(duration-times.at(-1)>350)times.push(duration-100);
   return times;
 }
 // Unknown periods form their own runs. Never extend the previous slide
 // through a board, a coding demo or a low-information frame by default.
 const key=e=>e.kind+':'+(e.page??(e.kind==='review'?e.picks[0]?.page||0:0));
 async function scan(duration,step,read,progress=()=>{},signal){
   const times=stamps(duration,step),groups=[];
   let count=0,extra=0;
   const check=()=>{if(signal?.aborted)fail('cancel');};
   async function probe(at){
     check();
     const out=await read(at,signal);count++;
     check();
     return {...out,probe:at};
   }
   for(const at of times){
     progress('scan',count,times.length,at);
     const result=await probe(at),id=key(result);
     if(groups.at(-1)?.id===id)groups.at(-1).list.push(result);
     else groups.push({id,list:[result]});
     ensure(groups.length<=limit.rows,'many');
   }
   const rows=[];
   // Spread a fixed refinement budget over the full recording. Retain a
   // bracket if a transition shows a third state such as a dissolve.
   const levels=Math.min(8,Math.floor(limit.refine/Math.max(1,groups.length-1)));
   for(let i=0;i<groups.length;i++){
     const {id,list}=groups[i];
     const choice=list[Math.floor((list.length-1)/2)];
     let lo=i?groups[i-1].list.at(-1).probe:0,hi=list[0].probe;
     if(i)progress('refine',i,groups.length,hi);
     for(let j=0;i&&j<levels&&hi-lo>200;j++){
       const middle=Math.floor((lo+hi)/2);
       const point=await probe(middle);extra++;
       if(key(point)===id)hi=middle;
       else if(key(point)===groups[i-1].id)lo=middle;
       else break;
     }
     const row={a:hi,b:duration,lo,hi,probe:choice.probe,kind:choice.kind,page:choice.page,
       score:choice.score,picks:choice.picks,note:''};
     if(rows.length)rows.at(-1).b=row.a;
     rows.push(row);
   }
   check();
   return {rows,samples:times.length,extra};
 }
 function at(rows,t){
   let lo=0,hi=rows.length;
   while(lo<hi){
     const mid=(lo+hi)>>1;
     if(rows[mid].a<=t)lo=mid+1;else hi=mid;
   }
   return Math.max(0,lo-1);
 }
 function byPage(rows,count){
   const pages=Array.from({length:count},()=>[]);
   rows.forEach((r,i)=>{if(r.page)pages[r.page-1].push(i);});
   return pages;
 }
 function metrics(rows,count){
   const pages=byPage(rows,count),hits=pages.filter(p=>p.length).length;
   const returns=pages.reduce((n,visits)=>n+visits.filter((v,i)=>i>0&&visits[i-1]+1!==v).length,0);
   return {hits,returns,todo:rows.filter(r=>['review','gap'].includes(r.kind)).length,
     off:rows.filter(r=>r.kind==='board'||r.kind==='gap').length};
 }
 function groupText(rows,cues){
   // Assign each line once, by its midpoint within this recording. A line
   // that straddles a slide switch is never silently duplicated.
   const groups=rows.map(()=>[]),end=rows.at(-1).b;
   let outside=0,cross=0;
   for(const c of cues||[]){
     if(c.a>=end||c.b<=0){outside++;continue;}
     const t=Math.floor((Math.max(0,c.a)+Math.min(c.b,end))/2);
     const i=at(rows,t);
     if(c.a<rows[i].a||c.b>rows[i].b)cross++;
     groups[i].push(c);
   }
   return {groups,outside,cross};
 }
 function clean(value){
   ensure(typeof value==='string'&&value.length<=limit.notes&&!/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/.test(value),'note');
   return value.trim();
 }
 function validate(rows,count,duration){
   ensure(range(count,1,limit.pages)&&range(duration,1000,28800000));
   ensure(Array.isArray(rows)&&range(rows.length,1,limit.rows));
   let expected=0;
   const result=rows.map((r,i)=>{
     ensure(r&&r.a===expected&&range(r.b,expected+1,duration));
     ensure(r.hi===r.a&&range(r.lo,i?rows[i-1].a:0,r.hi));
     ensure(r.probe===null||range(r.probe,r.a,r.b-1));
     ensure(['match','review','gap','assigned','board'].includes(r.kind));
     ensure(r.kind==='match'||r.kind==='assigned'?range(r.page,1,count):r.page===null);
     ensure(Array.isArray(r.picks)&&r.picks.length<=3&&new Set(r.picks.map(p=>p.page)).size===r.picks.length);
     const picks=r.picks.map((p,j)=>{
       ensure(range(p.page,1,count)&&Number.isFinite(p.score)&&p.score>=0&&p.score<=(j?r.picks[j-1].score:1));
       ensure(range(p.support,0,32)&&range(p.coverage,0,32));
       if(j===0)ensure(typeof p.changed==='boolean');
       return {page:p.page,score:p.score,support:p.support,coverage:p.coverage,...(!j?{changed:p.changed}:{})};
     });
     ensure(!picks.length||r.probe!==null);
     if(r.kind==='match'||r.kind==='gap'||(r.kind==='review'&&picks.length)){
       const choice=M.classify(picks);
       ensure(choice.kind===r.kind&&choice.page===r.page);
     }
     expected=r.b;
     return {a:r.a,b:r.b,lo:r.lo,hi:r.hi,kind:r.kind,page:r.page,picks,probe:r.probe,score:picks[0]?.score||0,note:clean(r.note)};
   });
   ensure(expected===duration);
   return result;
 }
 function edit(rows,i,action,count){
   ensure(range(i,0,rows.length-1),'edit');
   const duration=rows.at(-1).b,r=rows[i],out=rows.map(s=>({...s}));
   const cur=out[i];
   if(action.type==='label'){
     if(action.mode==='page'){
       ensure(range(action.page,1,count),'page');
       cur.kind='assigned';cur.page=action.page;
     }else if(action.mode==='board'){
       cur.kind='board';cur.page=null;
     }else ensure(action.mode==='keep','edit');
     cur.note=clean(action.note);
   }else if(action.type==='start'){
     ensure(i>0&&range(action.time,out[i-1].a+1,r.b-1),'time');
     if(action.time===r.a)return rows;
     cur.lo=cur.hi=cur.a=out[i-1].b=action.time;
   }else if(action.type==='split'){
     ensure(out.length<limit.rows,'many');
     const t=action.time;ensure(range(t,r.a+1,r.b-1),'time');
     cur.b=t;
     out.splice(i+1,0,{a:t,b:r.b,lo:t,hi:t,probe:null,page:null,kind:'review',picks:[],score:0,note:''});
   }else if(action.type==='merge'){
     ensure(i+1<out.length,'edit');
     const other=out[i+1];
     cur.b=other.b;
     cur.note=clean([cur.note,other.note].filter(Boolean).join(' / '));
     if(cur.page!==null)cur.kind='assigned';
     out.splice(i+1,1);
   }else fail('edit');
   // A sample that was cut out of its interval cannot support a suggestion.
   for(let j=0;j<out.length;j++){
     const s=out[j];
     if(j&&s.lo<out[j-1].a)s.lo=out[j-1].a;
     if(s.probe!==null&&(s.probe<s.a||s.probe>=s.b)){
       s.probe=null;s.picks=[];s.score=0;
       if(['match','gap'].includes(s.kind)){s.page=null;s.kind='review';}
     }
   }
   return validate(out,count,duration);
 }

 const label=(r,en=false)=>r.page?(en?'Slide '+r.page:'第 '+r.page+' 页'):
   r.kind==='board'?(en?'Outside deck':'课件外'):
   r.kind==='gap'?(en?'No match':'未匹配'):(en?'To review':'待确认');
 const stamp=t=>(t<3600000?'00:':'')+clock(t,true);
 const webText=s=>s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
 const vtt=(rows,en=false)=>'WEBVTT\n\n'+rows.map(r=>stamp(r.a)+' --> '+stamp(r.b)+'\n'+
   webText([label(r,en),r.note].filter(Boolean).join(' · '))).join('\n\n')+'\n';
 const plain=v=>String(v).replace(/[\t\r\n]+/g,' ').trim();
 function safeCell(v){
   const s=plain(v);
   return /^[=+\-@]/.test(s.normalize('NFKC'))?"'"+s:s;
 }
 function tsv(rows,groups=null,en=false){
   const head=en?['Start','End','PDF page','Status','Note']:['开始','结束','PDF 页码','来源','备注'];
   if(groups)head.push(en?'Captions by midpoint':'按中点分组的字幕');
   const status=en?['Visual match','To review','No match','Manual','Outside deck']:['画面匹配','待确认','未匹配','手动指定','课件外'];
   const lines=rows.map((r,i)=>{
     const cells=[stamp(r.a),stamp(r.b),r.page||'',status[['match','review','gap','assigned','board'].indexOf(r.kind)],r.note];
     if(groups)cells.push(groups[i].map(c=>c.text).join(' '));
     return cells.map(safeCell).join('\t');
   });
   return '\ufeff'+[head.join('\t'),...lines,''].join('\r\n');
 }
 const escape=v=>webText(plain(v)).replace(/[\\*_[\]~|#\x60!()]/g,ch=>'\\'+ch);
 function markdown(rows,count,groups=null,en=false){
   const title=en?'Recording index':'录屏索引';
   const out=['# '+title,'',en?'Check estimated times against your original video.':'时间为估算，请对照原视频核实。',''];
   function line(i){
     const r=rows[i];
     out.push('- '+stamp(r.a)+' – '+stamp(r.b)+' · '+label(r,en)+(r.note?' · '+escape(r.note):''));
     if(groups)for(const c of groups[i])out.push('  - '+stamp(c.a)+' '+escape(c.text));
   }
   byPage(rows,count).forEach((visits,i)=>{
     out.push('## '+label({page:i+1},en),'');
     if(visits.length)visits.forEach(line);
     else out.push(en?'No timestamp assigned.':'暂无定位。');
     out.push('');
   });
   const other=rows.map((r,i)=>r.page?null:i).filter(i=>i!==null);
   if(other.length){
     out.push('## '+(en?'Other segments':'其他片段'),'');
     other.forEach(line);out.push('');
   }
   return out.join('\n');
 }
 function settings(raw,duration){
   ensure(raw&&typeof raw.fit==='boolean'&&typeof raw.mask==='string'&&Object.hasOwn(M.masks,raw.mask));
   stamps(duration,raw.step);
   return {fit:raw.fit,step:raw.step,crop:M.box(raw.crop),mask:raw.mask};
 }
 function backup(state,parts){
   const {duration,rows,count,config}=state;
   return JSON.stringify({type:'CampusKit Slide Finder',version:1,duration,count,config:settings(config,duration),
     parts,rows:validate(rows,count,duration)});
 }
 function restore(text,count,duration,parts){
   try{
     ensure(typeof text==='string'&&text.length<=6000000);
     const data=JSON.parse(text);
     ensure(data.type==='CampusKit Slide Finder'&&data.version===1);
     ensure(data.duration===duration&&data.count===count&&JSON.stringify(data.parts)===JSON.stringify(parts),'mismatch');
     return {rows:validate(data.rows,count,duration),config:settings(data.config,duration)};
   }catch(e){fail(e?.code==='mismatch'?'mismatch':'index');}
 }
 return {limit,options,fail,ensure,range,clamp,time,clock,stamp,stamps,scan,at,byPage,metrics,groupText,
   validate,edit,label,vtt,tsv,markdown,settings,backup,restore};
})(typeof module!=='undefined'?require('../replay/transcript.js'):Transcript,typeof module!=='undefined'?require('./match.js'):SlideMatch);
if(typeof module!=='undefined')module.exports=CueIndex;
