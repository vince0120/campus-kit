'use strict';
(()=>{
 const {$,h,icon,toast,download}=Kit,R=ShuttleRoutes,B=ShuttleRecords,S=ShuttleSample,T=ShuttleWords,X=ExamSheet,{t}=T;
 T.header();
 let state=S.initial(T.en),schedule,plan,current=null,chosen='',epoch=0;
 const undo=[],box=$('box'),pane=$('pane');
 const value=id=>$(id).value;
 const clock=m=>B.clock(m,T.en);
 const mins=m=>m+t(' 分钟',' min');
 const btn=(id,title,cls='')=>'<button type="button" id="'+id+'" class="'+cls+'">'+title+'</button>';
 const hint=text=>'<p class="hint">'+text+'</p>';
 const field=(id,title,v='',type='text',attr='')=>'<label class="field"><span>'+title+'</span><input id="'+id+'" type="'+type+'" value="'+h(v)+'" '+attr+'></label>';
 const number=(id,title,v)=>field(id,title,v,'number','inputmode="numeric" min="0" max="120" step="1"');
 const option=(v,title=v,yes=false)=>'<option value="'+h(v)+'"'+(yes?' selected':'')+'>'+h(title)+'</option>';
 const actions=html=>'<div class="actions">'+html+'</div>';
 const badge=(str,b='')=>'<span class="badge '+b+'">'+h(str)+'</span>';
 const replace=(next,save=true)=>{
   const revised=R.table(next.rows,next.meta);
   if(save){undo.push(state);if(undo.length>16)undo.shift();}
   state=next;schedule=revised;chosen='';
   if(box.open)box.close();
   draw();
 };
 function open(title,content,css=''){
   epoch++;box.className=css;
   $('boxTitle').textContent=title;$('warn').hidden=true;pane.innerHTML=content;
   if(!box.open)box.showModal();
   box.scrollTop=0;
 }
 box.addEventListener('close',()=>{epoch++;});
 $('close').onclick=()=>box.close();
 function warn(e){
   const msg=T.reason(e);
   if(!box.open){toast(msg);return;}
   $('warn').textContent=msg;$('warn').hidden=false;box.scrollTop=0;
 }
 function safe(task){
   return async(...args)=>{
     const before=epoch;$('warn').hidden=true;
     try{await task(...args);}catch(e){if(epoch===before)warn(e);}
   };
 }
 function week(date){
   try{return t(Kit.week(date),['Sun','Mon','Tue','Wed','Thu','Fri','Sat'][Kit.weekday(date)]);}catch{return '';}
 }
 function validText(meta){
   return [meta.source,meta.start||meta.end?(meta.start||'…')+' – '+(meta.end||'…'):''].filter(Boolean).join(' · ');
 }
 const lineLabel=p=>p.a.tag+(p.b?' → '+p.b.tag:'');
 function onTime(p){
   if(p.ok)return p.margin?t('提前 ','')+mins(p.margin)+t(' 到',' early'):t('准时到','On time');
   return p.margin<0?t('晚到 ','')+mins(-p.margin)+t('',' late'):t('预留少 ','Short of buffer by ')+mins(-p.extra);
 }
 function draw(){
   $('undo').hidden=!undo.length;$('demo').hidden=!state.demo;
   $('timetable').textContent=t('班次表','Timetable')+' · '+schedule.items.length;
   const v=state.trip;
   for(const id of ['from','to'])$(id).innerHTML=schedule.nodes.map(n=>option(n,n,n===v[id])).join('');
   for(const id of ['after','before','date','delay'])$(id).value=v[id];
   for(const id of ['direct','tomorrow'])$(id).checked=v[id];
   calculate();
 }
 function calculate(){
   plan=null;current=null;
   const q=state.trip;
   $('weekday').textContent=week(q.date)||'';
   $('source').textContent=[validText(schedule.meta),t('UTC+8 · 非实时','UTC+8 · Timetable only')].filter(Boolean).join(' · ');
   $('buffers').innerHTML=icon('edit',15)+h(t('步行 '+q.walk+' + '+q.last+' · 候车 '+q.queue+' · 换乘 '+q.change+' · 提前 '+q.early+' 分',
     'Walk '+q.walk+' + '+q.last+' · Board '+q.queue+' · Transfer '+q.change+' · Early '+q.early+' min'));
   $('results').hidden=true;$('problem').hidden=false;
   try{plan=R.plan(schedule,q);}
   catch(e){return problem(T.reason(e),t('请检查日期、时间和线路。','Check dates, times and lines.'));}
   if(!plan.all.length){
     const detail=plan.missed&&plan.missed.leave>=0?
       t('上一种能满足要求的方案要在 ','Your last on-time option needed a start at ')+clock(plan.missed.leave)+t(' 出门，早于你能走的时间。',', before you are free.'):
       !plan.services?t('这天没有开行的班车。请核对特殊日期。','No service on these dates. Check timetable exceptions.'):
       !plan.departures?t('这天上车站没有班次。请检查方向和运行日。','No departures from this stop. Check direction and operating days.'):
       plan.blocked?t('检查直达限制、换乘站名及候车时间。','Review the direct-only setting, transfer stop names and boarding buffer.'):
       t('从这里发出的车已经赶不上了。','Departures from here are too early to board.');
     return problem(t('没找到能搭上的车','No reachable itinerary'),detail);
   }
   current=plan.all.find(p=>p.a.id===chosen)||plan.baseline.choice;
   chosen=current.a.id;
   $('problem').hidden=true;$('results').hidden=false;
   show();
 }
 function problem(title,reason){
   $('notice').textContent=title;
   $('problem').innerHTML='<h2>'+h(title)+'</h2><p>'+h(reason)+'</p>'+
     actions(btn('reviewSchedule',t('核对班次表','Check timetable'),'soft')+
       (state.trip.direct?btn('allow',t('允许换车','Allow transfers')):'')+
       (plan?.missed&&plan.missed.leave>=0?btn('earlier',t('查看提前出门方案','See earlier start')):''));
   $('reviewSchedule').onclick=tableDialog;
   if($('allow'))$('allow').onclick=()=>updateTrip({direct:false});
   if($('earlier'))$('earlier').onclick=()=>updateTrip({after:Kit.time(plan.missed.leave)});
 }
 function updateTrip(part){
   if(Object.keys(part).every(k=>state.trip[k]===part[k]))return;
   replace({...state,trip:{...state.trip,...part}});
 }
 function choose(id){
   const found=plan?.all.find(x=>x.a.id===id);if(!found)return;
   current=found;chosen=id;
   if(box.open)box.close();show();
   const ticket=$('ticket'),r=ticket.getBoundingClientRect();
   if(r.top<0||r.top>innerHeight*.68)ticket.scrollIntoView({block:'start'});
 }
 function show(){
   const p=current,{q,baseline}=plan;
   const left=clock(p.leave),arrival=clock(p.arrive);
   const bigTime=(m,label)=>'<div><span>'+label+(m>=1440?' · '+t(m>=2880?'后天':'次日','D+'+Math.floor(m/1440)):'')+'</span><strong>'+Kit.time(m%1440)+'</strong></div>';
   const isLatest=p===baseline.last,isFirst=p===baseline.first;
   const tag=isLatest?t('最晚出门','Latest start'):isFirst?t('最早到达','Earliest arrival'):t('已选方案','Selected trip');
   $('notice').textContent=tag+' · '+left+' → '+arrival+' · '+onTime(p);
   const headline='<div class="ticketHead"><div class="between wrap">'+badge(tag)+
     '<span class="tripDate">'+h(q.date)+' · '+week(q.date)+'</span></div>'+
     '<div class="journey">'+bigTime(p.leave,t('出门','Leave'))+
     '<div class="road">'+bus()+'<small>'+mins(p.arrive-p.leave)+'</small></div>'+
     bigTime(p.arrive,t('到目的地','Arrive'))+'</div>'+
     '<div class="between wrap ticketEnd"><span>'+h(q.from)+' → '+h(q.to)+'</span>'+
     '<b class="'+(p.ok?'':'late')+'">'+onTime(p)+'</b></div></div>';
   const leg=(time,title,note,css='')=>'<li class="'+css+'"><time>'+clock(time)+'</time><div><b>'+title+'</b><small>'+note+'</small></div></li>';
   const route=(r,first)=>leg(r.dep,badge(r.tag,first?'green':'blue')+' '+h(r.from)+' → '+h(r.to),
     t('乘车 ','Ride ')+mins(r.arr-r.dep)+' · '+clock(r.arr)+t(' 到站',' at stop'),first?'bus':'bus blue');
   const steps=[
     leg(p.a.dep-q.queue,t('步行到 ','Walk to ')+h(q.from),mins(q.walk)+t('，提前候车 ',', board ')+mins(q.queue)+t('',' early')),
     route(p.a,true)
   ];
   if(p.b){
     steps.push(leg(p.a.arr,t('在 ','Transfer at ')+h(p.a.to)+t(' 换乘','')+' '+badge(t('余 ','Spare ')+mins(p.spare),p.spare<5?'gold':'green'),
       t('换乘步行 ','Walk ')+mins(q.change)+' + '+t('提前候车 ','boarding ')+mins(q.queue),'hub'));
     steps.push(route(p.b,false));
   }
   steps.push(leg(p.arrive,t('步行到目的地','Walk to destination'),mins(q.last)+' · '+t('目标 ','Target ')+clock(q.before)+t('，预留 ','. Buffer ')+mins(q.early),'end'));
   $('ticket').innerHTML=headline+'<ol class="stops">'+steps.join('')+'</ol>'+
     (p.ok?'':'<p class="error">'+(baseline.last?t('这班赶不上要求，可切换到「最晚出门」。','This ride misses your target. Choose Latest start.'):t('没有满足到达要求的方案。','No ride meets your target.'))+'</p>')+
     '<div class="actions ticketActions">'+btn('copyTrip',icon('copy')+t('复制行程','Copy trip'),'link')+
       btn('miss',t('没赶上这班','Missed this ride?'),'link')+
       (p.ok?btn('alarm',icon('calendar')+t('出门提醒','Reminder'),'soft'):'')+'</div>';
   $('copyTrip').onclick=()=>Kit.copy(B.itinerary(p,q,T.en,state.demo),t('已复制原定行程','Scheduled trip copied'));
   $('miss').onclick=missed;
   if($('alarm'))$('alarm').onclick=reminder;
   impact();choices();
 }
 function bus(){
   return '<svg class="busIcon" viewBox="0 0 70 34" width="66" height="32" aria-hidden="true"><path d="M6 23V8Q6 4 11 4H51Q58 4 61 10L65 18V26H6Z" fill="#dcf78c"/><path fill="#144b43" d="M10 8h9v8h-9zM22 8h9v8h-9zM34 8h9v8h-9zM48 8h5q4 0 5 3l2 5H48Z"/><path d="M6 22h59" stroke="#efae49" stroke-width="2"/><g fill="#11352f" stroke="#fff" stroke-width="2"><circle cx="16" cy="26" r="4.5"/><circle cx="54" cy="26" r="4.5"/></g></svg>';
 }

 function impact(){
   const p=current,{q,stress}=plan;
   const revised=plan.delayed.get(p.a.id),status=R.describe(p,revised);
   $('mins').value=mins(q.delay);$('delay').setAttribute('aria-valuetext',mins(q.delay));
   $('delay').style.setProperty('--filled',q.delay/45*100+'%');
   const fail=!revised?.ok,changed=['lost','changed'].includes(status);
   const title=changed?t('差 ','Missed by ')+mins(q.delay-p.spare)+t(' 没赶上',''):
     p.b?t('还能换上车','Connection holds'):revised.ok?t('直达，仍来得及','Direct and on time'):t('直达也来不及','Direct but too late');
   const board=p.a.arr+q.delay+q.change+q.queue;
   const message=p.b?
     clock(p.a.arr+q.delay)+t(' 到 ',' at ')+h(p.a.to)+t('。走到站台并留够候车时间，要到 ','. Ready to board at ')+
       '<b>'+clock(board)+'</b>'+t('。','.')+(changed?t('原班次 ',' Original departure ')+clock(p.b.dep)+t(' 发车。','.'):
       ''):(t('原定到站 ','Scheduled stop ')+clock(p.a.arr)+t('，晚到后 ','. With delay ')+clock(p.a.arr+q.delay)+t('，还要步行 ',', walk ')+mins(q.last)+t('。','.'));
   const next=revised?'<div class="newTime"><strong>'+clock(revised.arrive)+'</strong><span>'+onTime(revised)+'</span></div>':'';
   const connection=changed?(revised?t('改乘 ','Switch to ')+clock(revised.b.dep)+' '+h(revised.b.tag):t('查不到后续接驳车。','No fallback connection in the timetable.')):
     p.b?t('仍坐 ','Keep ')+clock(p.b.dep)+' '+h(p.b.tag)+t('，余 ',', spare ')+mins(revised.spare):'';
   $('impact').className=fail?'loss':'';
   $('impact').innerHTML='<h3>'+title+'</h3><p>'+message+'</p>'+(connection?'<p>'+connection+'</p>':'')+next;
   const safe=stress.last;
   const different=safe&&p.a.id!==safe.a.id;
   const caption=safe?(different?
     t('同样晚到 ','With the same ')+mins(q.delay)+t('，最晚可在 ',' delay, the latest start is ')+
       '<b>'+clock(safe.leave)+'</b>'+t(' 出门，预计 ','. Arrive at ')+clock(safe.arrive)+t(' 到。','.'):
     t('这班已是该晚到情形下能赶上的最晚出门方案。','This is the latest start that still meets your target with this delay.')):
     t('假如所有首程都晚到这么久，目前没有能满足要求的方案。','No departure meets the target if every first ride has this delay.');
   $('backup').innerHTML='<p>'+caption+'</p>'+
     (different?btn('adopt',t('看 ','See ')+clock(safe.a.dep)+' '+h(safe.a.tag)+t(' 的原定行程',' schedule'),'primary full'):'')+
     hint(t('只模拟首程晚到。原定行程和提醒不随滑块变化。','Only the first arrival changes. Reminders stay on the original schedule.'));
   if(different)$('adopt').onclick=()=>choose(safe.a.id);
 }
 function missed(){
   const p=current,{q}=plan,next=R.next(plan,p).first;
   const threshold=p.a.dep+Math.max(q.queue,1);
   open(t('错过了 ','Missed ')+clock(p.a.dep)+' '+p.a.tag,
     '<p>'+t('按已经在 ','Assume you are at ')+h(q.from)+t(' 计算。保留候车时间，检查 ','. Keep the boarding buffer and check departures from ')+
     clock(threshold)+t(' 起的班次。','.')+'</p>'+
     (next?'<div class="note"><h3>'+clock(next.a.dep)+' · '+h(lineLabel(next))+'</h3><p>'+
       t('最早 ','Earliest arrival ')+clock(next.arrive)+t(' 到，',', ')+onTime(next)+'</p></div>'+
       (p.a.dep<1440&&p.a.dep+(q.queue?0:1)<q.before&&p.a.dep+(q.queue?0:1)<1440?btn('replan',t('从站台重新计算','Replan from this stop'),'primary'):''):
      '<p class="error">'+t('当前日期范围内没有后续可达方案。','No remaining route in these service days.')+'</p>')+
     hint(t('这里只比较首班错过后的替代车。如果已在车上，请使用晚到滑块。','Use the delay slider instead if you are already on board.')));
   if($('replan'))$('replan').onclick=()=>{
     const after=p.a.dep+(q.queue?0:1);
     if(after>=q.before||after>=1440){choose(next.a.id);return;}
     updateTrip({walk:0,after:Kit.time(after)});choose(next.a.id);
   };
 }
 const optionCard=(p,i)=>'<button data-choice="'+i+'" aria-pressed="'+(current===p)+'" class="option '+(p.ok?'':'dim')+'">'+
   '<span class="between"><b>'+clock(p.leave)+' → '+clock(p.arrive)+'</b><i>'+(p===current?'✓':'')+'</i></span>'+
   '<span class="by">'+clock(p.a.dep)+' · '+h(lineLabel(p))+'</span><small>'+
     (p.b?t('换乘余 ','Transfer spare ')+mins(p.spare):t('直达','Direct'))+' · '+onTime(p)+'</small></button>';
 function choices(){
   const {baseline,all,stress,q}=plan;
   const valid=all.filter(p=>p.ok);
   $('summary').textContent=t('共 '+all.length+' 种首程，'+valid.length+' 种满足要求。','Reachable first rides '+all.length+' · On time '+valid.length+'.')+
     (q.direct?'':t(' 每班只列最早到的接法。',' Best arrival per departure.'));
   $('lastBus').disabled=!baseline.last||current===baseline.last;
   $('firstBus').disabled=current===baseline.first;
   const index=all.indexOf(current),list=new Set([current,baseline.last,baseline.first,all.find(p=>p.a.id===stress.last?.a.id)].filter(Boolean));
   for(let d=1;d<all.length&&list.size<4;d++){
     if(all[index-d])list.add(all[index-d]);
     if(list.size<4&&all[index+d])list.add(all[index+d]);
   }
   $('choices').innerHTML=all.map((p,i)=>list.has(p)?optionCard(p,i):'').join('');
   $('lastBus').onclick=()=>choose(baseline.last.a.id);
   $('firstBus').onclick=()=>choose(baseline.first.a.id);
 }
 function pickOption(e){
   const b=e.target.closest('[data-choice]');
   if(b)choose(plan.all[+b.dataset.choice].a.id);
 }
 $('choices').onclick=pickOption;
 $('allBuses').onclick=()=>{
   const {all}=plan;
   let page=Math.floor(all.indexOf(current)/30);
   open(t('按出门时间选择','Compare start times'),'<div id="pages"></div><div id="options"></div>','wide');
   $('options').onclick=pickOption;
   function showPage(){
     $('pages').innerHTML=btn('prev','←')+'<span>'+(page+1)+' / '+Math.ceil(all.length/30)+'</span>'+btn('next','→');
     $('options').innerHTML=all.slice(30*page,30*(page+1)).map((v,i)=>optionCard(v,i+30*page)).join('');
     $('prev').disabled=!page;$('next').disabled=(page+1)*30>=all.length;
     for(const [id,n] of [['prev',-1],['next',1]]){
       $(id).onclick=()=>{page+=n;showPage();};
       $(id).setAttribute('aria-label',n<0?t('上一页','Previous page'):t('下一页','Next page'));
     }
     box.scrollTop=0;
   }
   showPage();
 };
 function reminder(){
   const p=current;
   open(t('在出门前提醒','Departure reminder'),
     '<p>'+h(state.trip.date)+' · '+clock(p.leave)+' → '+clock(p.arrive)+' · '+h(lineLabel(p))+'</p>'+
     (state.demo?'<p class="error">'+t('当前是模拟班次。示例日历会带上模拟标记。','These are sample times. The event will be marked as a sample.')+'</p>':'')+
     number('alarmMin',t('提前几分钟提醒','Minutes before leaving'),5)+
     hint(t('UTC+8。只导出这次行程和换乘信息。请在日历中检查提醒和时区，避免重复导入。','One scheduled trip, including stops. Times use UTC+8. Check your calendar for time zone and alerts. Avoid duplicate imports.'))+
     btn('saveCal',t('下载日历 .ics','Download .ics'),'primary'));
   $('saveCal').onclick=safe(()=>{
     const raw=value('alarmMin');
     R.check(/^\d{1,3}$/.test(raw),'calendar');
     const file=B.calendar(p,plan.q,T.en,state.demo,+raw);
     download('CampusKit-shuttle-'+state.trip.date+'.ics',file,'text/calendar;charset=utf-8');
     box.close();
   });
 }
 $('delay').oninput=()=>{
   if(!current)return;
   const delay=+$('delay').value;
   state={...state,trip:{...state.trip,delay}};
   plan=R.plan(schedule,state.trip);
   current=plan.all.find(p=>p.a.id===chosen);
   impact();choices();
 };
 for(const id of ['from','to','date','after','before','direct','tomorrow']){
   $(id).onchange=()=>updateTrip({[id]:['direct','tomorrow'].includes(id)?$(id).checked:value(id)});
 }
 $('today').onclick=()=>updateTrip({date:Kit.date()});
 $('undo').onclick=()=>{const last=undo.pop();if(last)replace(last,false);};
 $('buffers').onclick=()=>{
   const q=state.trip,fields=[
     ['walk','走到上车站','Walk to first stop'],['last','下车走到目的地','Walk to destination'],['queue','每次提前候车','At each stop before departure'],
     ['change','换乘步行','Transfer walk'],['early','提前到目的地','Arrive early']
   ];
   open(t('预留时间 · 分钟','Time buffers · minutes'),
     '<div class="duo">'+fields.map(([k,z,e])=>number('f'+k,t(z,e),q[k])).join('')+'</div>'+
     hint(t('换乘时先走到下一站台，再留够提前候车时间。每项 0–120 分钟。','Allow for the walk between platforms and the second boarding buffer. Each setting accepts 0–120 whole minutes.'))+
     btn('setBuffers',t('重新计算','Recalculate'),'primary'));
   $('setBuffers').onclick=safe(()=>{
     const changes={};
     for(const [k] of fields){
       const v=value('f'+k);R.check(/^\d{1,3}$/.test(v)&&+v<=120,'buffer');changes[k]=+v;
     }
     updateTrip(changes);
   });
 };
 $('reverse').onclick=()=>{
   const q=state.trip;
   open(t('安排回程','Plan a return'),
     '<p>'+h(q.to)+' → '+h(q.from)+'</p>'+field('dateBack',t('回程日期','Return date'),q.date,'date')+
     '<div class="duo">'+field('endClass',t('下课能走','Free from'),'17:20','time')+field('reach',t('希望到达','Arrive by'),'19:00','time')+'</div>'+
     '<label><input type="checkbox" id="backTomorrow"> '+t('次日到达','Arrive next day')+'</label>'+
     hint(t('交换上、下车站和两段步行时长。沿用提前到达等设置。回程替换当前查询，点撤销可返回。','Reverse the stops and walking times. Keep other buffers. This replaces your current search. Undo takes you back.'))+
     btn('applyBack',t('查看回程','See return'),'primary'));
   $('applyBack').onclick=safe(()=>{
     const trip={...q,date:value('dateBack'),from:q.to,to:q.from,walk:q.last,last:q.walk,after:value('endClass'),before:value('reach'),tomorrow:$('backTomorrow').checked};
     R.options(trip,schedule);replace({...state,trip});
   });
 };

 function scheduleCard(r,active,preview=false){
   return '<article class="service"><div class="between wrap"><b>'+badge(r.tag,active?'green':'')+' '+h(r.from)+' → '+h(r.to)+'</b>'+
      '<span>'+mins(r.ride)+(preview?'':active?badge(t('运行','Runs'),'green'):badge(t('停开','Off')))+'</span></div>'+
      '<p class="times">'+r.times.map(m=>clock(m)).join('　')+'</p><div class="between wrap">'+
      '<small>'+t('运行日 ','Days ')+(r.days||t('仅加开','Special dates only'))+
      (r.omit.length?t(' · 停开 ',' · Skip ')+r.omit.join(' '):'')+
      (r.add.length?t(' · 加开 ',' · Add ')+r.add.join(' '):'')+'</small>'+
      (preview?'':'<div><button class="link" data-edit="'+(r.row-1)+'">'+t('编辑','Edit')+'</button>'+
      '<button class="link" data-point="'+(r.row-1)+'">'+t('另加上车点','Add pickup')+'</button>'+
      '<button class="link" data-direction="'+(r.row-1)+'">'+t('查这段','Plan this leg')+'</button></div>')+'</div></article>';
 }
 function tableDialog(){
   open(t('班次表','Timetable'),
     actions(btn('newLine',icon('plus')+t('加一条线路','Add a line'),'primary')+
       btn('editLabel',t('来源和有效期','Source and dates'))+btn('newSheet',t('换表','Replace table')))+
     hint(h(validText(schedule.meta))+' · '+t(schedule.count+' 个发车时间，下面显示 '+state.trip.date+' 的开行情况。数字 1–7 对应周一至周日。',schedule.count+' departure times. Status for '+state.trip.date+'. 1–7 = Mon–Sun.'))+
     (state.demo?'<p class="note">'+t('在示例上修改仍会保留模拟标记。录入真实班次请选「换表」。','Edits to the sample keep its label. Choose Replace table for real service.')+'</p>':'')+
     '<div id="serviceList">'+schedule.items.map(r=>scheduleCard(r,!!week(state.trip.date)&&R.available(r,state.trip.date))).join('')+'</div>','wide');
   $('newLine').onclick=()=>editLine(-1);
   $('newSheet').onclick=importDialog;
   $('editLabel').onclick=metaDialog;
   $('serviceList').onclick=e=>{
     const b=e.target.closest('button');if(!b)return;
     if(b.dataset.edit!==undefined)return editLine(+b.dataset.edit);
     if(b.dataset.point!==undefined)return newPickup(+b.dataset.point);
     const {from,to}=schedule.items[+b.dataset.direction];
     updateTrip({from,to});
   };
 }
 function newPickup(i){
   const item=schedule.items[i];
   open(t('同一班车的另一上车点','Another pickup on this run'),
     '<p>'+h(item.tag)+' · '+h(item.from)+' → '+h(item.to)+'</p>'+
     field('pickName',t('新上车站','New boarding stop'),'','text','maxlength="44"')+
     field('deltaMin',t('发车相差几分钟 · 提前用负数','Minutes from original · negative for earlier'),-10,'number','min="-120" max="120"')+
     hint(t('例如提前 10 分钟填 -10。终点到达时间不变。仅在通知明确所有班次都按此偏移且同日运行时使用。','For a pickup 10 minutes earlier, enter -10. The arrival stays fixed. Only use this if the published offset applies to every trip on these dates.'))+
     '<div class="note" id="stopPreview"></div>'+
     hint(t('新行复制当前运行日和例外，之后两行独立编辑。原上车站不变。','This copies the current days and exceptions to a separate row. Later changes do not sync. The original stop stays available.'))+
     actions(btn('returnList',t('返回','Back'))+btn('addPickup',t('添加并查看','Add and plan'),'primary')));
   $('returnList').onclick=tableDialog;
   const row=()=>R.boardingPoint(item,value('pickName'),value('deltaMin'));
   const preview=()=>{
     $('warn').hidden=true;
     try{
       if(!value('pickName')){$('stopPreview').hidden=true;return;}
       const data=row();
       $('stopPreview').hidden=false;
       $('stopPreview').textContent=data.from+' → '+data.to+' · '+mins(data.ride)+' · '+data.times;
     }catch(e){$('stopPreview').hidden=false;$('stopPreview').textContent=T.reason(e);}
   };
   $('pickName').oninput=$('deltaMin').oninput=preview;preview();
   $('addPickup').onclick=safe(()=>{
     const extra=row(),rows=state.rows.concat(extra);
     const trip={...state.trip,from:extra.from,to:extra.to};
     const added=R.table(rows,state.meta);
     if(week(trip.date))R.trips(added,trip);
     replace({...state,rows,trip});
   });
 }
 function metaFields(meta){
   return field('label',t('时刻表来源或版本 · 选填','Source or version · optional'),meta.source,'text','maxlength="160"')+
     '<div class="duo">'+field('starts',t('开始日期 · 可空','Valid from · optional'),meta.start,'date')+
     field('ends',t('结束日期 · 可空','Through · optional'),meta.end,'date')+'</div>';
 }
 function readMeta(){
   return {source:value('label'),start:value('starts'),end:value('ends')};
 }
 function metaDialog(){
   open(t('来源和有效期','Source and dates'),metaFields(schedule.meta)+hint(t('查询日期超出这里的范围会暂停计算。留空则不限制日期。','Planning stops outside these dates. Blank fields give no limit.'))+
     actions(btn('cancelEdit',t('返回','Back'))+btn('applyLabel',t('保存','Save'),'primary')));
   $('cancelEdit').onclick=tableDialog;
   $('applyLabel').onclick=safe(()=>replace({...state,meta:readMeta()}));
 }
 function dateFor(s){
   const day=Kit.date();
   if(s.meta.start&&s.meta.start>day)return s.meta.start;
   if(s.meta.end&&s.meta.end<day)return s.meta.end;
   return day;
 }
 function defaultTable(data){
   const next=S.replace(state,data);
   if(!data.trip){
     if(state.demo&&!data.demo){
       next.trip={...S.initial(T.en).trip,from:next.trip.from,to:next.trip.to,date:dateFor(data.schedule)};
     }else next.trip={...next.trip};
   }
   return next;
 }
 function editLine(i,fresh=false){
   const saved=i>=0,r=saved?state.rows[i]:{tag:'',from:'',to:'',days:'1-5',times:'',ride:'',omit:'',add:''};
   const input=(id,attr='')=>field('e'+id,B.label(id,T.en),r[id],'text',attr);
   const title=fresh?t('从一条线路开始','Start a timetable'):saved?t('编辑线路','Edit a line'):t('添加线路','Add a line');
   const suggestions=fresh?'':'list="knownStops"';
   open(title,(fresh?hint(t('这条线路会替换整张旧表。可撤销。保存后可继续添加。','This replaces the old table. You can undo and add more rows.')):'')+
     '<div class="duo">'+input('tag','maxlength="44" placeholder="A1"')+input('ride','inputmode="numeric" placeholder="25"')+
     input('from',suggestions)+input('to',suggestions)+'</div>'+
     (fresh?'':'<datalist id="knownStops">'+schedule.nodes.map(v=>option(v)).join('')+'</datalist>')+
     input('times','placeholder="07:05 07:30 08:00-09:00/20"')+
     hint(t('用上车站时间，空格分隔。08:00-09:00/20 表示每 20 分钟一班，含两端。','Use times at your stop, separated by spaces. 08:00-09:00/20 means every 20 minutes including both ends.'))+
     input('days')+hint(t('1–7 为周一到周日。1-5 为周一至周五，67 为周末，* 为每天，- 为仅加开。','1–7 = Mon–Sun. 1-5 for weekdays, 67 for weekends, * for daily, - for added dates only.'))+
     '<div class="duo">'+input('omit','placeholder="YYYY-MM-DD"')+input('add','placeholder="YYYY-MM-DD"')+'</div>'+
     hint(t('可空，多个日期用空格隔开。例外作用于这一行的全部发车时间。','Optional, separated by spaces. Exceptions apply to all times on the row.'))+
     '<div id="expanded" class="note" hidden></div>'+
     actions(btn('backLine',t('返回','Back'))+(saved&&schedule.items.length>1?btn('dropLine',t('删除该行','Delete row'),'danger'):'')+
       btn('saveLine',fresh?t('启用新表','Use new table'):t('保存','Save'),'primary')),'edit');
   const dismiss=()=>fresh?importDialog():tableDialog();
   $('backLine').onclick=dismiss;
   function preview(){
     let text='';
     try{
       const list=R.departures(value('etimes'));
       text=t('共 '+list.length+' 班 · ',list.length+' trips · ')+list.slice(0,12).map(m=>Kit.time(m)).join('  ')+(list.length>12?' …':'');
     }catch{}
     $('expanded').textContent=text;$('expanded').hidden=!text;
   }
   preview();$('etimes').oninput=preview;
   $('saveLine').onclick=safe(()=>{
     const line=Object.fromEntries(B.keys.map(k=>[k,value('e'+k).trim()]));
     R.line(line);
     if(fresh){
       const rows=[line];return replace(defaultTable({rows,schedule:R.table(rows)}));
     }
     const rows=state.rows.slice();rows[saved?i:rows.length]=line;
     const planTable=R.table(rows,state.meta);
     const updated=S.replace(state,{rows,schedule:planTable,demo:state.demo});
     replace(updated);
   });
   if($('dropLine'))$('dropLine').onclick=()=>{
     open(t('删除这条线路？','Delete this service?'),
       '<p>'+h(r.tag)+' · '+h(r.from)+' → '+h(r.to)+'</p>'+actions(btn('keep',t('保留','Keep'))+btn('drop',t('删除','Delete'),'danger')));
     $('keep').onclick=()=>editLine(i);
     $('drop').onclick=safe(()=>{
       const rows=state.rows.filter((_,n)=>i!==n);
       replace(S.replace(state,{rows,schedule:R.table(rows,state.meta),demo:state.demo}));
     });
   };
 }
 const saveSchedule=()=>download('CampusKit-shuttle-table.json',B.serialize(state,false),'application/json');
 function scheduleNote(){
   open(t('只发班次表','Just the timetable'),
     '<p>'+t('文件含站点、线路、运行日期、例外和来源。请先核对分享权限。不会带上当前查询、出门时间或步行设置。','Includes stops, service, dates, exceptions and source. Check sharing permission. It omits your query, start window and walking settings.')+'</p>'+
     hint(t('让同学在「赶校车」中点「换成我的表」导入 JSON，然后自行设置出行时间。','Others can open this JSON under Use my timetable and set their own travel times.'))+
     btn('shareFile',t('保存班次 JSON','Save timetable JSON'),'primary'));
   $('shareFile').onclick=safe(saveSchedule);
 }
 function importDialog(){
   const sampleRows=S.initial(T.en).rows;
   const model=B.tsv(sampleRows.slice(0,2),T.en);
   open(t('换成我的表','Use my timetable'),
     actions(btn('fresh',icon('plus')+t('手填第一条','Start a new table'),'soft')+
       btn('readFile',icon('upload')+t('打开文件','Open file'))+btn('template',t('表格模板','Template'),'link'))+
     '<input id="file" type="file" accept=".csv,.tsv,.txt,.xlsx,.json" hidden><div id="sheets" hidden></div>'+
     hint(t('支持 XLSX、UTF-8 CSV / TSV 和本工具的 JSON。预览并确认后才会替换整张班次表。','XLSX, UTF-8 CSV / TSV or an exported JSON. Preview first, then confirm replacement of the entire table.'))+
     '<div class="guide"><strong>'+t('或从表格复制，连同表头一起粘贴','Or paste a table including its header')+'</strong>'+
     '<p>'+B.keys.slice(0,6).map(k=>B.label(k,T.en)).join(' · ')+'</p>'+
     hint(t('另可加「停开日期」「加开日期」两列。运行日 1-5 表示周一至周五，* 表示每日。','Optional columns Skip and Add take YYYY-MM-DD dates. Days 1-5 = weekdays, * = daily.'))+'</div>'+
     '<textarea id="paste" rows="4" spellcheck="false" aria-label="'+t('粘贴班次','Paste timetable')+'" placeholder="'+h(model)+'"></textarea>'+
     actions(btn('parseTable',t('预览粘贴内容','Preview pasted data'))+btn('fillDemo',t('试填模板','Try sample'),'link'))+
     '<div id="preview" hidden></div>','wide');
   $('fresh').onclick=()=>editLine(-1,true);
   $('readFile').onclick=()=>$('file').click();
   $('template').onclick=()=>download('CampusKit-shuttle-template.tsv','\uFEFF'+model,'text/tab-separated-values;charset=utf-8');
   let seq=0,sampleFill=false;
   function reset(sheet=false){
     seq++;$('preview').hidden=true;$('preview').innerHTML='';$('warn').hidden=true;
     if(!sheet){$('sheets').hidden=true;$('sheets').innerHTML='';}
     sampleFill=false;
   }
   function preview(data){
     const target=$('preview'),s=data.schedule;
     const nested=!!data.trip;
     const next=defaultTable(data);
     const endpoint=(id,title,stop)=>'<label class="field">'+title+'<select id="'+id+'">'+
       s.nodes.map(v=>option(v,v,v===stop)).join('')+'</select></label>';
     const warnings=[];
     if(data.inherited)warnings.push(t('合并单元格补入 ','Filled from merged cells ')+data.inherited);
     if(data.hidden)warnings.push(t('含隐藏行或列 ','Includes hidden rows or columns ')+data.hidden);
     if(data.ignored)warnings.push(t('忽略其他列 ','Ignored columns ')+data.ignored);
     if(data.demo)warnings.push(t('模拟班次','Sample times'));
     if(nested)warnings.push(t('还将恢复出行设置','Also restores trip settings'));
     target.innerHTML='<h3>'+t(s.items.length+' 行 · '+s.count+' 个发车时间',s.items.length+' rows · '+s.count+' departures')+'</h3>'+
       hint(h(validText(s.meta)))+(warnings.length?'<p class="error">'+warnings.map(h).join(' · ')+'</p>':'')+
       '<div id="examples">'+s.items.map(r=>scheduleCard(r,false,true)).join('')+'</div>'+
       (nested?'':'<div class="duo">'+endpoint('pickFrom',t('查询起点','Trip origin'),next.trip.from)+
         endpoint('pickTo',t('查询终点','Destination'),next.trip.to)+'</div>')+
       hint(t('确认线路、行驶时间和日期后再替换。可撤销。','Check lines, minutes and dates first. You can undo.'))+
       btn('applyTable',nested?t('恢复个人存档','Restore backup'):t('替换班次表','Replace timetable'),'primary full');
     target.hidden=false;target.scrollIntoView({block:'nearest'});
     $('applyTable').onclick=safe(()=>{
       if(!nested){
         next.trip.from=value('pickFrom');next.trip.to=value('pickTo');
         R.check(next.trip.from!==next.trip.to,'tripSame');
       }
       replace(next);
     });
   }
   $('paste').oninput=()=>reset();
   $('fillDemo').onclick=()=>{reset();$('paste').value=model;sampleFill=true;};
   $('parseTable').onclick=safe(()=>{
     const demo=sampleFill||value('paste').trim().replace(/\r/g,'')===model.replace(/\r/g,'');reset();
     preview({...B.text(value('paste')),demo});
   });
   const gen=epoch;
   $('file').onchange=safe(async()=>{
     const file=$('file').files[0];if(!file)return;
     reset();$('paste').value='';$('file').value='';
     const id=seq,valid=()=>gen===epoch&&seq===id;
     R.check(file.size>0&&file.size<=8*1024*1024,'file');
     if(/\.xlsx$/i.test(file.name)){
       const book=await X.workbook(file);if(!valid())return;
       const first=Math.max(0,book.sheets.findIndex(s=>!s.hidden));
       $('sheets').innerHTML='<label class="field">'+t('只用此工作表','Only this worksheet')+'<select id="sheet">'+
         book.sheets.map((v,i)=>option(i,v.name+(v.hidden?t('（隐藏）',' (hidden)'):''),i===first)).join('')+'</select></label>';
       $('sheets').hidden=false;
       async function change(){
         reset(true);const n=seq;
         try{
           const raw=await book.read(+value('sheet'));
           if(gen===epoch&&n===seq)preview(B.parse(raw));
         }catch(e){if(gen===epoch&&n===seq)warn(e);}
       }
       $('sheet').onchange=change;return change();
     }
     R.check(/\.(json|tsv|txt|csv)$/i.test(file.name),'file');
     const bytes=await file.arrayBuffer();if(!valid())return;
     const src=X.decode(new Uint8Array(bytes));
     if(/\.json$/i.test(file.name))preview(B.restore(src));
     else preview({...B.text(src),demo:src.trim().replace(/\r/g,'')===model.replace(/\r/g,'')});
   });
 }

 $('export').onclick=()=>{
   open(t('带走行程','Export'),
     (current?'<h3>'+h(lineLabel(current))+' · '+clock(current.leave)+' → '+clock(current.arrive)+'</h3>'+
      actions((current.ok?btn('ics',t('出门提醒 .ics','Reminder .ics'),'primary'):'')+btn('copy',t('复制原定行程','Copy schedule'))):'')+
     hint(t('行程和提醒按原定时刻。提醒里会有两端站名和具体班次。','Trip and calendar use scheduled times. Calendars contain the stops and departures.'))+
     '<hr class="rule">'+btn('personal',t('保存个人存档 JSON','Save personal backup JSON'),'soft')+
     hint(t('包括班次表和出行设置。在「换成我的表」中打开。关闭页面后不保留输入。','Includes service and trip settings. Open under Use my timetable. Entries are lost on close.'))+
     btn('shareTable',t('单独导出班次表','Share timetable separately')));
   if($('ics'))$('ics').onclick=reminder;
   if($('copy'))$('copy').onclick=()=>{box.close();Kit.copy(B.itinerary(current,plan.q,T.en,state.demo),t('已复制行程','Trip copied'));};
   $('personal').onclick=safe(()=>download('CampusKit-shuttle-personal.json',B.serialize(state,true),'application/json'));
   $('shareTable').onclick=scheduleNote;
 };
 $('saveTable').onclick=scheduleNote;
 $('sample').onclick=()=>{
   open(t('恢复模拟班次？','Restore sample?'),
     '<p>'+t('会替换当前班次和出行设置。请先导出想保留的内容。','This replaces your timetable and trip. Export what you want to keep first.')+'</p>'+
     actions(btn('cancel',t('取消','Cancel'))+btn('restore',t('恢复示例','Restore sample'),'primary')));
   $('cancel').onclick=()=>box.close();$('restore').onclick=()=>replace(S.initial(T.en));
 };
 $('help').onclick=()=>open(t('赶校车 · 使用说明','Shuttle Planner guide'),T.guide(),'guideBox');
 $('language').onclick=()=>{
   const old=S.initial(T.en);
   T.switchLanguage();
   if(state.demo&&JSON.stringify(state.rows)===JSON.stringify(old.rows)){
     const next=S.initial(T.en);
     const translated=new Map(old.rows.flatMap((r,i)=>['from','to'].map(k=>[r[k],next.rows[i][k]])));
     state={...state,rows:next.rows,meta:{...state.meta,source:state.meta.source===old.meta.source?next.meta.source:state.meta.source},
       trip:{...state.trip,from:translated.get(state.trip.from)||state.trip.from,to:translated.get(state.trip.to)||state.trip.to}};
     schedule=R.table(state.rows,state.meta);
   }
   draw();
 };
 $('timetable').onclick=tableDialog;
 $('importData').onclick=importDialog;
 replace(state,false);
})();
