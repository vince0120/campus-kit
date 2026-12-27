'use strict';
(()=>{
 const {$,h,icon,toast,download,copy}=Kit;
 const F=SlotForms,M=SlotMatch,L=SlotLanguage,{t,tr,en}=L;
 const modal=$('modal'),action=(id,label,cls='')=>'<button type="button" id="'+id+'" class="'+cls+'">'+label+'</button>';
 const buttons=(...list)=>'<div class="buttons">'+list.join('')+'</div>';
 const field=(id,title,body)=>'<label class="field" for="'+id+'">'+title+body+'</label>';
 const input=(id,title,value='',more='')=>field(id,title,'<input id="'+id+'" value="'+h(value)+'" autocomplete="off" '+more+'>');
 const area=(id,title,rows=5,cls='')=>field(id,title,'<textarea autocomplete="off" autocapitalize="off" spellcheck="false" id="'+id+'" class="'+cls+'" rows="'+rows+'"></textarea>');
 const note=(s,cls='')=>'<p class="note '+cls+'">'+s+'</p>';
 const hint=s=>'<p class="hint">'+s+'</p>';
 const show=(id,s)=>{$(id).textContent=s;$(id).hidden=!s;};
 const people=n=>tr(n+' 人',n+(n===1?' person':' people'));
 const count=n=>tr(n+' 场',n+(n===1?' slot':' slots'));
 const slotName=id=>tr(h(id)+' 场','Slot '+h(id));
 const baseSlot=id=>plan.groups.find(s=>s.id===id);
 let plan,example=true,history=[],filter='all',page=0,selected='',last=[],offer=null,session=0;
 function dialog(title,body,wide=false){
   session++;modal.classList.toggle('wide',wide);$('modalTitle').textContent=title;
   $('details').innerHTML=body;show('error','');
   if(!modal.open)modal.showModal();modal.scrollTop=0;
 }
 function close(){session++;modal.close();$('details').replaceChildren();}
 function guard(fn){
   return (...args)=>{
     show('error','');
     try{return fn(...args);}catch(e){show('error',L.explain(e));$('error').scrollIntoView({block:'nearest'});}
   };
 }
 function clear(){
   filter='all';page=0;$('find').value='';selected='';last=[];
   $('status').hidden=true;$('status').replaceChildren();
 }
 function init(next,demo=false){
   history=[];plan=next;example=demo;clear();draw();
 }
 function commit(next,demo=example){
   history.push({plan,example});if(history.length>10)history.shift();
   const diffs=M.differences(plan,next);
   plan=next;example=demo;clear();last=diffs;
   draw();
   $('status').hidden=false;
   $('status').innerHTML='<span>'+tr('已更新排期','Schedule updated')+
     (diffs.length?tr('，'+diffs.length+' 人的安排有变化。', ' · '+diffs.length+' changed appointment(s).'):tr('，个人安排未变。','. No appointment changes.'))+'</span>'+
     (diffs.length?action('seeChanges',tr('查看变化','See changes')):'');
   if(diffs.length)$('seeChanges').onclick=()=>dialog(tr('上次变动','Last changes'),table(last));
 }
 function stage(id,symbol,label,desc){
   $(id).innerHTML='<span class="badge">'+icon(symbol,20)+'</span><span><strong>'+label+'</strong><small>'+desc+'</small></span>'+icon('right',15);
 }
 function stats(){
   const {slots,people:list,locks}=plan.data;
   const seated=plan.bookings.length;
   const enabled=slots.filter(s=>s.cap).length;
   $('demo').hidden=!example;
   stage('times','clock',tr('设置场次','Edit slots'),count(enabled)+' · '+tr('共 '+slots.reduce((n,s)=>n+s.cap,0)+' 席',slots.reduce((n,s)=>n+s.cap,0)+' seats'));
   stage('invite','send',t('invite'),tr('分享空白选时表','Share a blank form'));
   stage('roster','people',tr('导入名单','Roster'),tr('粘贴表格或修改','Paste or edit a list'));
   stage('reply','copy',t('replies'),tr('批量粘贴回执码','Paste reply codes'));
   const stat=(value,label,sub='',warn=false)=>'<div class="stat'+(warn?' warning':'')+'"><b>'+value+(sub!==''?'<em> / '+sub+'</em>':'')+'</b>'+label+'</div>';
   $('kpis').innerHTML=stat(seated,tr('已安排','Scheduled'),list.length)+stat(plan.preferred,t('first'))+
     stat(locks.length,t('locked'))+stat(plan.waiting.length,t('pending'),'',!!plan.waiting.length);
   $('undo').disabled=!history.length;$('export').disabled=!seated;$('replan').disabled=!list.length;
   $('legend').innerHTML='<span><i class="dot"></i>'+t('first')+'</span><span><i class="dot alt"></i>'+t('also')+'</span><span>'+icon('lock',14)+t('locked')+'</span>';
 }
 function group(s,byID){
   const free=s.cap-s.ids.length;
   const room='<div class="room"><span class="label">'+h(s.id)+'</span>'+h(s.room)+(s.panel?'<small>'+t('panel')+' '+h(s.panel)+'</small>':'')+'</div>';
   const tags=s.ids.map(id=>{
     const b=byID.get(id);
     return '<button data-person="'+h(id)+'" class="'+(b.first?'':'alt')+(b.locked?' confirmed':'')+'" aria-label="'+h(id)+' · '+t(b.first?'first':'also')+(b.locked?' · '+t('locked'):'')+'">'+(b.locked?icon('lock',13):'')+h(id)+'</button>';
   }).join('')+(free?'<span class="empty">'+tr('余 '+free+' 席',free+' free')+'</span>':'');
   return '<div class="group'+(!s.cap?' off':'')+'" data-slot="'+h(s.id)+'">'+room+
    (s.cap?'<div class="seats"><div class="actions attendees">'+tags+'</div><div class="capacity"><span><b>'+s.ids.length+'</b> / '+s.cap+'</span>'+
      '<div class="meter"><i style="width:'+100*s.ids.length/s.cap+'%"></i></div></div></div>':hint(tr('已暂停','Paused')))+'</div>';
 }
 function schedule(){
   const rows=[],byID=new Map(plan.bookings.map(b=>[b.id,b]));
   const dates=new Map();
   for(const s of plan.groups){
     if(!dates.has(s.date))dates.set(s.date,new Map());
     const times=dates.get(s.date),key=s.start+' '+s.end;
     if(!times.has(key))times.set(key,[]);
     times.get(key).push(s);
   }
   for(const [date,periods] of dates){
     rows.push('<div class="day">'+icon('calendar',16)+date+' · '+tr(Kit.week(date),['Sun','Mon','Tue','Wed','Thu','Fri','Sat'][Kit.weekday(date)])+'</div>');
     for(const groupList of periods.values()){
       const s=groupList[0];
       rows.push('<div class="period"><div class="hours"><b>'+s.start+'</b><small>– '+s.end+'</small></div>'+
         '<div class="groups">'+groupList.map(row=>group(row,byID)).join('')+'</div></div>');
     }
   }
   $('schedule').innerHTML=rows.join('');
 }
 function fix(){
   const {waiting,gap}=plan;
   const list=gap.add,choose=list.find(a=>a.slot===selected)||(example&&list.find(a=>a.slot==='C'))||list[0];
   if(!waiting.length||!choose){
     selected='';
     const title=waiting.length?tr('还需要新的时段','More times needed'):plan.bookings.length?tr('大家都有时间了','Everyone has a time'):tr('先收集意向','Collect availability');
     const desc=waiting.length?tr('检查尚未选择开放时段的同学，或新增场次后补收意向。','Check for missing availability or offer new times and collect updated replies.'):
       plan.bookings.length?tr('逐一核对个人安排，收到回复后点「确认」。重排时这些时段会保留。','Check assignments and mark each reply confirmed. Replanning keeps confirmed times.'):
       tr('分享空白选时表，或直接粘贴报名名单。','Share the blank form or paste your roster.');
     $('fix').innerHTML='<div><h2>'+title+'</h2><p>'+desc+'</p></div><div>'+action('continue',waiting.length?t('pending'):plan.bookings.length?tr('查看个人安排','View appointments'):t('invite'),'go')+'</div>';
     $('continue').onclick=()=>{
       if(waiting.length)shortage();
       else if(plan.bookings.length)person(plan.bookings[0].id);
       else invite();
     };
     return;
   }
   selected=choose.slot;
   const tabs=list.map(({slot,path})=>'<button data-plus="'+h(slot)+'" aria-pressed="'+(slot===selected)+'">'+slotName(slot)+
     '<small>'+(path.length===1?tr('直接排入','Direct'):tr('调 '+(path.length-1)+' 人',(path.length-1)+(path.length===2?' move':' moves')))+'</small></button>').join('');
   const old=new Map(plan.bookings.map(b=>[b.id,b.slot]));
   const path=choose.path;
   const chain=path.slice(0,5).map(({id,slot})=>'<div class="step"><b>'+h(id)+'</b><span>'+(old.has(id)?slotName(old.get(id)):t('pending'))+'</span>'+icon('arrow',16)+'<strong>'+slotName(slot)+'</strong></div>').join('');
   const desc=tr('扣除已确认的预约，'+gap.people.length+' 人可选的场次共 '+gap.seats+' 席。',people(gap.people.length)+' can reach '+gap.seats+' seats after confirmations.');
   $('fix').innerHTML='<div><h2>'+icon('plus')+tr('给哪一场加座？','Where would a seat help?')+'</h2><p>'+desc+
     ' '+action('cause',tr('查看原因','Why?'),'more')+'</p><div class="suggestions">'+tabs+'</div></div>'+
     '<div><div class="path">'+chain+(path.length>5?hint(tr('还有 '+(path.length-5)+' 步','Plus '+(path.length-5)+' steps')):'')+'</div>'+
     '<span class="hint">'+tr('上方是一种调法，试排会重新核对首选。','One possible path. Preview recalculates preferences.')+'</span>'+
     action('trySeat',tr('试排 · '+h(selected)+' 场加 1 席','Preview +1 in '+h(selected))+' '+icon('right',15),'go')+'</div>';
   $('cause').onclick=shortage;
   $('trySeat').onclick=guard(()=>{
     const preview=M.trySeat(plan,selected);
     propose(preview.next,tr('给 '+selected+' 场加 1 席','One more seat in '+selected),
       tr('先核实场地和面试组能否接待。应用前不会改动原排期。','Check room and panel capacity. The plan changes only when you apply.'));
   });
 }
 function list(){
   const text=$('find').value.trim().toUpperCase(),rows=new Map(plan.bookings.map(b=>[b.id,b]));
   const all=plan.data.people.filter(p=>p.id.toUpperCase().includes(text)&&(filter==='all'||(filter==='locked'?rows.get(p.id)?.locked:!rows.has(p.id))));
   const max=Math.ceil(all.length/9);
   page=Math.max(0,Math.min(max-1,page));
   $('tabs').innerHTML=['all','pending','locked'].map(k=>'<button data-filter="'+k+'" aria-pressed="'+(filter===k)+'">'+t(k)+'</button>').join('');
   $('list').innerHTML=all.slice(page*9,page*9+9).map(p=>{
     const b=rows.get(p.id);
     return '<button class="entry" data-person="'+h(p.id)+'"><span>'+h(p.id)+'</span><small class="'+(!b?'warning':'')+'">'+
       (b?(b.locked?icon('lock',13)+' ':'')+slotName(b.slot):t('pending'))+'</small>'+icon('right',15)+'</button>';
   }).join('')||hint(tr('暂无符合条件的报名。','No matching applicants.'));
   $('pages').hidden=max<=1;$('prev').disabled=page===0;$('next').disabled=page>=max-1;
   $('page').textContent=(page+1)+' / '+max;
 }
 function draw(){stats();schedule();fix();list();}

 function shortage(){
   const {gap}=plan;
   const join=a=>a.map(h).join(' · ')||'—';
   dialog(tr('缺口在哪里','Why some applicants are waiting'),
     note(tr('扣除已确认名额后，以下 '+gap.people.length+' 人合计可用 '+gap.seats+' 席，至少差 '+plan.waiting.length+' 席。',
       'With confirmed seats held, '+gap.people.length+' people can reach '+gap.seats+' seats. The shortfall is '+plan.waiting.length+'.'),'attention')+
     '<p><b>'+t('pending')+'</b><br>'+join(plan.waiting)+'</p>'+
     '<p><b>'+tr('受影响的同学（含可调动的已安排者）','Affected IDs including movable occupants')+'</b><br>'+join(gap.people)+'</p>'+
     '<p><b>'+tr('可去的开放场次','Reachable active slots')+'</b><br>'+join(gap.slots)+'</p>'+
     (gap.missing.length?'<p><b>'+tr('没有选中任何开放场次，请单独联系','No active choices. Contact separately')+'</b><br>'+join(gap.missing)+'</p>':'')+
     hint(tr('从待安排者出发，沿可去的场次和可调动的占座者追溯。其他场次即便有空位也帮不上这个缺口。加座一次只保证多排进一人。','Starting from waiting IDs, follow possible appointments and movable occupants. Empty seats elsewhere cannot fill this gap. One extra seat can help one person.')));
 }
 const table=changes=>'<div class="changeSet">'+changes.map(r=>'<div class="transfer"><b>'+h(r.id)+'</b><span>'+(r.from?slotName(r.from):'—')+'</span>'+
   icon('arrow',16)+'<strong>'+(r.to?slotName(r.to):'—')+'</strong></div>').join('')+'</div>';
 function propose(next,title,explanation,options={}){
   const reset=!!options.reset,changes=reset?[]:M.differences(plan,next);
   const displaced=changes.filter(r=>r.from&&next.waiting.includes(r.id)).map(r=>h(r.id));
   const go=()=>{
     if(reset)init(next,false);else commit(next,options.demo??example);
     close();
   };
   const summary=tr('安排 '+next.bookings.length+' 人，'+next.preferred+' 人在首选时段，'+next.waiting.length+' 人待安排。',
      next.bookings.length+' scheduled, '+next.preferred+' preferred, '+next.waiting.length+' waiting.');
   dialog(title,hint(h(explanation))+note(summary)+
     (reset?note(tr('应用后会替换当前排期和撤销记录。','Applying replaces the current plan and undo history.'),'attention'):
       changes.length?'<p><b>'+tr(changes.length+' 人的安排将变化',changes.length+' appointment change(s)')+'</b></p>'+table(changes):
         hint(tr('个人安排未变。','No appointment changes.')))+
     (displaced.length?note('<label><input id="acceptWait" type="checkbox"> '+tr('我已知悉，以下同学会从已安排转为待安排','I understand these scheduled IDs will return to the waiting list')+' · '+displaced.join(' · ')+'</label>','attention'):'')+
     buttons(action('cancel',t('cancel')),action('apply',t('apply'),'primary')));
   if(displaced.length){
     $('apply').disabled=true;
     $('acceptWait').onchange=()=>{$('apply').disabled=!$('acceptWait').checked;};
   }
   $('cancel').onclick=options.back||close;$('apply').onclick=go;
 }
 function replan(){
   dialog(tr('重新排期','Replan'),hint(tr('每人最多一场。始终先保留已确认的预约，再尽量多安排人。','One appointment per person. Keep confirmations and schedule as many people as possible.'))+
    '<label><input type="checkbox" id="retain" checked> '+tr('优先少改动原安排','Preserve existing appointments first')+'</label>'+
    hint(tr('然后优先满足更多人的首选，再均衡场次人数。不勾选时，已确认的预约仍然保持。','Then maximize preferred appointments and balance group sizes. Confirmations stay fixed with either setting.'))+
    input('seed',tr('同分排序编号','Tie-break seed'),plan.data.seed,'type="number" min="1" max="999999"')+
    hint(tr('编号仅用于打破同分，可能影响谁排上。请提前说明安排规则，待安排者仍需联系。','A seed can change who gets a slot in a tie. Explain your policy and follow up with everyone waiting.'))+
    buttons(action('run',t('preview'),'primary')));
   $('run').onclick=guard(()=>{
     const keep=$('retain').checked,next=M.solve({...plan.data,seed:+$('seed').value},keep?plan.bookings:[]);
     propose(next,tr('重排预览','Replan preview'),keep?tr('优先保留原安排。','Prioritizing existing appointments.'):tr('只保留已确认的预约。','Only confirmed times are fixed.'));
   });
 }
 function choices(slots,p){
   const items=slots.map(s=>{
     const pref=p.first.includes(s.id)?'first':p.also.includes(s.id)?'also':'no';
     const buttons=['first','also','no'].map(v=>'<button type="button" data-pick="'+v+'" aria-pressed="'+(pref===v)+'">'+t(v)+'</button>');
     return '<div class="item" data-choice="'+h(s.id)+'"><div class="summaryText"><b>'+h(s.id)+' · '+s.date+' · '+s.start+'–'+s.end+'</b>'+
       '<small>'+h(s.room)+(!s.cap?tr('（暂停）',' (paused)'):'')+'</small></div><div class="toggle">'+buttons.join('')+'</div></div>';
   });
   return '<div class="choiceList" id="choices">'+items.join('')+'</div>';
 }
 function bindChoices(cb=()=>{}){
   $('choices').onclick=e=>{
    const b=e.target.closest('[data-pick]');if(!b)return;
    for(const item of b.parentElement.children)item.setAttribute('aria-pressed',String(item===b));
    cb();
   };
 }
 function readChoices(id){
   const p={id,first:[],also:[]};
   for(const row of $('choices').children){
     const key=row.querySelector('[aria-pressed=true]').dataset.pick;
     if(key!=='no')p[key].push(row.dataset.choice);
   }
   return p;
 }
 function editPerson(p){
   const adding=!p;
   dialog(adding?t('add'):tr('修改意向 · ','Edit choices · ')+p.id,
     (adding?input('newID',t('person'),'','maxlength="20"'):'')+
     (adding&&example?note(tr('添加到当前示例。排自己的名单请先新建排期。','Adding to the demo. Start a new plan for your own roster.'),'attention'):'')+
     hint(tr('可选多个首选。全部选「不行」的同学将保留在待安排名单。','Multiple preferred times are allowed. With no choices, this ID stays on the waiting list.'))+
     choices(plan.data.slots,p||{first:[],also:[]})+buttons(action('update',t('preview'),'primary')),true);
   bindChoices();
   $('update').onclick=guard(()=>{
     const row=readChoices(adding?$('newID').value.trim().normalize('NFKC'):p.id);
     const list=adding?[...plan.data.people,row]:plan.data.people.map(item=>p.id===item.id?row:item);
     const next=M.solve(F.changePeople(plan.data,list),plan.bookings);
     propose(next,row.id,tr('优先保留现有安排。若想优先满足首选，可另行重排。','Keeping existing times first. Replan to prioritize preferences instead.'),{back:()=>editPerson(row.id&&p?row:p)});
   });
 }
 function person(id){
   const p=plan.data.people.find(row=>row.id===id);if(!p)return;
   const b=plan.bookings.find(row=>row.id===id),s=b&&baseSlot(b.slot);
   const list=a=>a.map(h).join(' · ')||'—';
   const line=s?'<h3>'+h(s.id)+' · '+s.date+' · '+s.start+'–'+s.end+'</h3>'+h(s.room):t('pending');
   dialog(t('person')+' · '+id,'<div class="note">'+line+'</div>'+
     '<div class="rowNote"><p>'+t('first')+'　'+list(p.first)+'</p><p>'+t('also')+'　'+list(p.also)+'</p></div>'+
     (s?'<div class="actions">'+action('lock',b.locked?tr('解除确认','Unlock'):tr('确认时段','Confirm time'),'primary')+
       action('notice',tr('复制个人通知','Copy notice'))+action('ics',tr('个人日历','Calendar'))+'</div>'+
       hint(tr('收到本人确认后再锁定。这里只复制文字，不会发送消息。','Lock a time after the applicant confirms. Copying does not send a message.')):'')+
     '<hr class="rule">'+buttons(action('remove',tr('退出排期','Withdraw'),'danger'),action('edit',tr('修改意向','Edit choices'))+
       (b?.locked?'':action('assign',tr('指定场次','Set time'),'soft'))));
   if(!b?.locked){
     const choices=plan.groups.filter(s=>s.cap&&s.id!==b?.slot&&(p.first.includes(s.id)||p.also.includes(s.id)));
     $('assign').disabled=!choices.length;
     $('assign').onclick=()=>assign(id,choices);
   }
   $('edit').onclick=()=>editPerson(p);
   $('remove').disabled=!!b?.locked;
   $('remove').onclick=guard(()=>{
     const data=F.changePeople(plan.data,plan.data.people.filter(row=>row.id!==id));
     propose(M.solve(data,plan.bookings),tr('移除报名 · ','Withdraw · ')+id,tr('移除后将尝试给待安排者补位。','A waiting applicant may take the freed seat.'));
   });
   if(!s)return;
   $('lock').onclick=guard(()=>{
     const locks=b.locked?plan.data.locks.filter(r=>r.id!==id):[...plan.data.locks,{id,slot:s.id}];
     commit(M.solve({...plan.data,locks},plan.bookings));close();
   });
   $('notice').onclick=()=>copy(F.notice(s,id,en()),tr('已复制个人通知','Notice copied'));
   $('ics').onclick=()=>calendar(s,id);
 }
 function assign(id,choices){
   const options=choices.map(s=>'<option value="'+h(s.id)+'">'+h([s.id,s.date,s.start+'–'+s.end,s.room].join(' · '))+'</option>');
   dialog(tr('指定场次 · ','Set time · ')+id,
     hint(tr('只列出这位同学勾选的其他开放场次。请和本人确认后再操作，应用后将锁定该预约。','Only other available times chosen by this applicant are listed. Confirm with them before applying. This locks the appointment.'))+
     field('destination',t('slot'),'<select id="destination">'+options.join('')+'</select>')+
     buttons(action('checkAssignment',t('preview'),'primary')));
   $('checkAssignment').onclick=guard(()=>{
     const slot=$('destination').value;
     const data={...plan.data,locks:[...plan.data.locks,{id,slot}]};
     propose(M.solve(data,plan.bookings),tr('确认预约','Confirm time'),
       tr(id+' 将锁定在 '+slot+' 场。请先核对受到影响的同学。',id+' will be locked in '+slot+'. Check who else is affected.'),
       {back:()=>assign(id,choices)});
   });
 }
 function calendar(s,id){
   dialog(tr('导出个人日历','Export one appointment'),note(h(F.notice(s,id,en())))+
     input('offset',tr('面试当天当地时差（UTC）','Local UTC offset on this date'),'+08:00','maxlength="6"')+
     hint(tr('请核对时区和夏令时。只包含这一次预约，安排变动后请删除旧日程。','Check daylight saving time. Only this appointment is included. Remove the old event if the time changes.'))+
     buttons(action('event','ICS ↓','primary')));
   $('event').onclick=guard(()=>{
     const m=/^([+-])(\d\d):([0-5]\d)$/.exec($('offset').value.trim());
     M.need(m,'offset');const n=(+m[2]*60+Number(m[3]))*(m[1]==='-'?-1:1);
     M.need(n>=-720&&n<=840,'offset');
     const stamp=time=>M.instant(s.date,time)+(480-n)*60000;
     const event={title:tr('面试','Interview')+' · '+id+' · '+s.id,start:stamp(s.start),end:stamp(s.end),location:s.room};
     download('interview.ics',Calendar.calendar([event]),'text/calendar;charset=utf-8');close();
   });
 }

 function scheduleEditor(fresh=false,preset=null){
   const initially=!!(fresh&&preset==null);
   dialog(fresh?t('new'):tr('设置场次','Set interview slots'),
     '<div class="actions">'+action('series',tr('连续生成','Generate times'),'soft short')+
      action('sample',tr('查看填写示例','Sample table'),'short')+'</div>'+
     '<div id="builder" class="revision"'+(initially?'':' hidden')+'>'+
       '<div class="three">'+input('prefix',tr('代号前缀','Prefix'),'S','maxlength="16"')+
       input('date',tr('日期','Date'),Kit.addDay(Kit.date(),7),'type="date"')+
       input('begin',tr('开始时间','Start'),'18:00','type="time"')+
       input('duration',tr('每场分钟','Minutes per slot'),20,'type="number" min="1"')+
       input('break',tr('间隔分钟','Break in minutes'),5,'type="number" min="0"')+
       input('quantity',tr('场数','Number of slots'),4,'type="number" min="1" max="80"')+
       input('venue',t('room'),'','maxlength="48"')+input('capacity',t('seats'),3,'type="number" min="1" max="200"')+
       input('panel',t('panel'),'','maxlength="20"')+'</div>'+
       buttons(action('generate',tr('加入下表','Add to table'),'soft'))+'</div>'+
     area('timesText',tr('场次表 · 可直接从表格粘贴','Times · paste a spreadsheet'),6,'gridText')+
     hint(tr('按场次、日期、开始、结束、地点、名额、面试组的顺序填写。用制表符或逗号分隔，面试组可留空。名额为 0 表示暂停。','Use slot ID, date, start, end, room, seats and an optional panel ID. Separate columns with tabs or commas. Zero seats pauses a slot.'))+
     (!fresh&&example?note(tr('应用后使用这些场次开始新排期，清除示例名单。','Applying starts a new schedule with these times and clears the demo roster.')):'')+
     buttons(action('checkTimes',t('preview'),'primary')),true);
   $('timesText').value=preset??F.writeTimes(fresh?[]:plan.data.slots,en());
   $('series').onclick=()=>{$('builder').hidden=!$('builder').hidden;};
   $('sample').onclick=()=>{
     const txt=$('timesText').value;
     dialog(tr('场次表样例','Sample times'),area('exampleText',t('slots'),7,'gridText')+buttons(action('return',tr('返回编辑','Back'))),true);
     $('exampleText').value=F.writeTimes(F.demo(en()).slots,en());$('exampleText').readOnly=true;
     $('return').onclick=()=>scheduleEditor(fresh,txt);
   };
   $('generate').onclick=guard(()=>{
     const value=id=>$(id).value.trim().normalize('NFKC');
     const block=F.build({prefix:value('prefix'),date:value('date'),start:value('begin'),duration:Number(value('duration')),
       gap:Number(value('break')),count:Number(value('quantity')),room:$('venue').value.trim(),cap:Number(value('capacity')),panel:value('panel')});
     const s=$('timesText').value.trim();
     const previous=!s||s===F.writeTimes([],en()).trim()?[]:F.readTimes(s);
     const slots=M.times([...previous,...block]);$('timesText').value=F.writeTimes(slots,en());
     $('builder').hidden=true;$('timesText').focus();
   });
   $('checkTimes').onclick=guard(()=>{
     const source=$('timesText').value,slots=F.readTimes(source),reset=fresh||example;
     const next=reset?M.solve({slots,people:[]}):M.solve(F.changeTimes(plan.data,slots),plan.bookings);
     propose(next,t('slots'),count(slots.length)+' · '+tr('合计 '+slots.reduce((n,s)=>n+s.cap,0)+' 个名额。','Total seats '+slots.reduce((n,s)=>n+s.cap,0)+'.'),
       {reset,back:()=>scheduleEditor(fresh,source)});
   });
 }
 function roster(text=null){
   const data=plan.data;
   dialog(t('people'),hint(tr('每行依次填代号、首选场次、其他可去场次。列用制表符分隔，同一格中的场次用空格分隔。','Use ID, preferred times, then other possible times. Tab between columns and use spaces between slot IDs in a cell.'))+
     '<div class="actions">'+action('simple',tr('三列格式','Three columns'),'short')+action('matrix',tr('时段矩阵','Time matrix'),'short')+
       action('copyTemplate',tr('复制矩阵表头','Copy matrix header'),'link short')+'</div>'+
     area('peopleText',tr('粘贴完整名单（会替换原名单）','Paste the complete roster (replaces the old list)'),9,'gridText')+
     hint(tr('也可用时段矩阵。首行写代号和各场次，每行用 1 表示首选，2 表示可去，0 或留空表示不行。','Matrix mode uses ID and a column per slot. Use 1 for preferred, 2 for available and 0 or blank for unavailable.'))+
     (example?note(tr('应用后清除示例的确认记录，沿用当前场次。换成自己的场次请先新建。','This clears demo confirmations but keeps these times. Start a new schedule to use your own slots.'),'attention'):
       '<label><input id="keep" type="checkbox" checked> '+tr('优先少改动已有安排','Keep existing appointments first')+'</label>')+
     buttons(action('checkRoster',t('preview'),'primary')),true);
   $('peopleText').value=text??F.writePeople(data.people,en());
   const parsed=()=>F.roster($('peopleText').value,data.slots);
   $('simple').onclick=guard(()=>{$('peopleText').value=F.writePeople(parsed(),en());});
   $('matrix').onclick=guard(()=>{$('peopleText').value=F.template(data.slots,parsed());});
   $('copyTemplate').onclick=()=>copy(F.template(data.slots),tr('已复制矩阵表头','Header copied'));
   $('checkRoster').onclick=guard(()=>{
     const source=$('peopleText').value,rows=parsed();
     const next=M.solve(F.changePeople(example?{...data,locks:[]}:data,rows),$('keep')?.checked?plan.bookings:[]);
     const removed=data.people.filter(p=>!rows.some(r=>r.id===p.id));
     const message=tr('完整替换名单。新名单 '+rows.length+' 人。','Full replacement with '+people(rows.length)+'.');
     const warning=!example&&removed.length?tr(' 将移除 ',' Removing ')+removed.map(p=>p.id).join(' · '):'';
     propose(next,t('preview'),message+warning,{reset:example,back:()=>roster(source)});
   });
 }
 function invite(){
   guard(()=>{
     const code=F.invitation(plan.data.slots),url=F.link(code,en()),long=url.length>3900;
     const slots=F.readInvite(code);
     dialog(t('invite'),hint(tr('发送给报名者。用代号选择时段，再把回执码私下发给你。链接不含名单，持有链接的人都能查看下面的时间和地点。','Send this to applicants. They choose times with an alias and return a reply code privately. Anyone with the link can read the times and rooms below. No roster is included.'))+
       '<div class="inviteList">'+slots.map(s=>'<p>'+h(s.id)+' · '+s.date+' '+s.start+'–'+s.end+' · '+h(s.room)+'</p>').join('')+'</div>'+
       (long?note(tr('场次较多，请复制邀请码，在面试排期的「新建 / 示例」里打开邀请码。','The link would be long. Copy the code and open it under New / demo in Interview Planner.'),'attention'):'')+
       area('inviteText',long?tr('邀请码','Invitation code'):tr('选时链接','Availability link'),3)+
       hint(tr('回执只记录意向，不验证代号归属。不要把含私人地址的链接公开。','Replies record preferences and do not authenticate IDs. Avoid sharing private addresses.'))+
       buttons(action('openForm',tr('预览填写页','Preview form')),action('copyCode',tr('复制邀请码','Copy code')),
         ...(long?[]:[action('copyLink',tr('复制链接','Copy link'),'primary')])));
     $('inviteText').value=long?code:url;$('inviteText').readOnly=true;
     $('copyCode').onclick=()=>copy(code,tr('已复制邀请码','Invitation code copied'));
     if(!long)$('copyLink').onclick=()=>copy(url,tr('已复制链接','Link copied'));
     $('openForm').onclick=()=>{close();responsePage(slots,true);};
   })();
 }
 function replies(text=''){
   dialog(t('replies'),hint(tr('每位同学的回执码单独一行，可以一次收多份。代号相同会更新意向，提交前请核实发送者。','Paste one code per line. Matching IDs update existing preferences. Verify the sender before accepting.'))+
     area('replyText',tr('粘贴 CKR1 开头的回执码','Paste CKR1 reply codes'),6)+
     (example?note(tr('导入后替换示例名单，保留这些场次。','Replies will replace the demo roster and keep these slots.'),'attention'):'')+
     buttons(action('checkReply',t('preview'),'primary')));
   $('replyText').value=text;
   $('checkReply').onclick=guard(()=>{
     const source=$('replyText').value;
     const base=example?{...plan.data,people:[],locks:[]}:plan.data;
     const {data,updated,count}=F.replies(base,source);
     const msg=tr('收到 '+count+' 份回执。',count+' replies.')+(updated.length?tr(' 更新已有代号 ',' Updating ')+updated.join(' · '):'');
     const next=M.solve(data,example?[]:plan.bookings);
     propose(next,t('preview'),msg,{reset:example,back:()=>replies(source)});
   });
 }
 function responsePage(slots,preview=false,current=null){
   offer={slots,preview};
   $('board').hidden=true;$('respond').hidden=false;
   const p=current||{id:'',first:[],also:[]};
   $('respond').innerHTML='<div class="lead"><h1>'+tr('你能在哪些时段面试？','When can you attend?')+'</h1>'+
    '<p>'+tr('按面试地点当地时间选择。可多选。填写意向后，请把生成的回执码发给组织者。','Choose all possible times in local campus time. Send the reply code back to the organizer when done.')+'</p></div>'+
    '<div class="card">'+input('myID',t('person'),p.id,'maxlength="20"')+
    hint(tr('按组织者分配的代号填写。请勿填写姓名、手机号等个人信息。','Use the alias supplied by the organizer. Omit personal information.'))+
    choices(slots,p)+
    '<p id="replyError" class="error" role="alert" hidden></p>'+buttons(action('makeReply',tr('生成回执码','Make reply code'),'primary'))+
    '<div class="revision" id="finished" hidden>'+note(tr('还没有发送。回执含代号和勾选的场次信息，复制后请私发给组织者，等待最终确认。','Nothing has been sent. Copy this code containing your ID and selected times, send it privately and wait for confirmation.'))+
    area('answer',tr('回执码','Reply code'),4)+buttons(action('copyReply',tr('复制回执码','Copy reply'),'primary'))+'</div></div>'+
    '<div class="actions">'+action('leave',preview?tr('返回排期','Back to planner'):tr('打开面试排期','Open planner'),'link')+'</div>';
   function invalidate(){$('finished').hidden=true;$('answer').value='';show('replyError','');}
   bindChoices(invalidate);$('myID').oninput=invalidate;$('answer').readOnly=true;
   $('makeReply').onclick=()=>{
     invalidate();
     try{
       const row=readChoices($('myID').value.trim().normalize('NFKC'));
       $('answer').value=F.reply(slots,row);
       $('finished').hidden=false;$('finished').scrollIntoView({block:'nearest'});
     }catch(e){show('replyError',L.explain(e));}
   };
   $('copyReply').onclick=()=>copy($('answer').value,tr('已复制，请私发给组织者','Copied. Send privately to the organizer.'));
   $('leave').onclick=()=>{
     offer=null;$('respond').replaceChildren();$('respond').hidden=true;$('board').hidden=false;
     if(location.hash)try{window.history.replaceState(null,'',location.href.split('#')[0]);}catch{}
     draw();window.scrollTo(0,0);
   };
   window.scrollTo(0,0);
 }

 function start(){
   dialog(tr('从哪里开始','Get started'),hint(tr('新建或载入示例将替换当前排期，请先保存需要的存档。','New plans and demos replace the current schedule. Save a backup first.'))+
     buttons(action('sample',tr('载入示例','Load demo')),action('new',t('new'),'primary'))+
     '<hr class="rule">'+area('invitation',tr('收到邀请码或选时链接？','Have an invitation code or link?'),3)+
     buttons(action('read',tr('打开选时表','Open form'),'soft')));
   $('sample').onclick=()=>{init(M.solve(F.demo(en())),true);close();};
   $('new').onclick=()=>scheduleEditor(true);
   $('read').onclick=guard(()=>{
     const slots=F.readInvite($('invitation').value);close();responsePage(slots,true);
   });
 }
 function files(){
   dialog(tr('排期存档','Plan backup'),note(tr('存档包含所有代号、意向、确认和场次。仅供组织者保存，不要公开。刷新页面不会自动保留数据。','This file contains all IDs, choices, confirmations and slots. Keep it private. The page does not autosave.'),'attention')+
    '<input type="file" id="file" accept=".json" hidden>'+
    buttons(action('load',tr('打开存档','Open backup')),action('save',tr('下载存档','Save backup'),'primary')));
   $('save').onclick=()=>{download('interview-plan.json',F.save(plan),'application/json');close();};
   $('load').onclick=()=>$('file').click();
   const active=session;
   $('file').onchange=async()=>{
     const file=$('file').files[0];$('file').value='';if(!file)return;
     try{
       M.need(file.size<=6000000,'backup');const content=await file.text();if(session!==active)return;
       const next=F.restore(content);
       propose(next,tr('恢复存档','Restore backup'),file.name,{reset:true,back:files});
     }catch(e){if(session===active)show('error',L.explain(e));}
   };
 }
 function exportPlan(){
   dialog(tr('导出面试安排','Export appointments'),
    note(tr('导出已安排的 '+plan.bookings.length+' 人。未排入的 '+plan.waiting.length+' 人不会列出。',plan.bookings.length+' scheduled IDs included. '+plan.waiting.length+' waiting IDs excluded.'))+
    hint(tr('只含代号、场次、日期、起止时间、地点和面试组。分享前请确认范围。编号有前导零时，按文本列导入。','Includes only IDs, slots, dates, times, rooms and panels. Review before sharing. Import IDs as text to preserve leading zeros.'))+
    hint(tr('点击主表中的代号可以复制单人通知或生成个人日历。','Select an ID on the schedule for a single notice or calendar file.'))+
    buttons(action('csv',tr('下载 CSV','Download CSV'),'primary')));
   $('csv').onclick=()=>{download('interviews.csv',F.csv(plan,en()),'text/csv;charset=utf-8');close();};
 }
 function help(){
   const steps=[
    tr('新建排期。每一场需要已经确定好的地点和面试组，名额指这一场可接待的总人数。面试组代号留空时不会检查该组的冲突。','Create slots with rooms and ready-to-work panels. Seats are total capacity per slot. Blank panel IDs skip panel conflict checks.'),
    tr('从名单导入所有意向，或发送空白选时表并粘贴收到的回执码。每人至多安排一场，只分配勾选的时间。','Paste a full roster or collect codes from the invitation form. Each ID receives at most one appointment, only in a chosen slot.'),
    tr('已确认的安排不变。先最大化安排人数，默认再尽量保留原安排、满足更多首选，最后减小各场人数的平方和。','Confirmations stay fixed. Maximize attendance, then retained appointments by default, then preferred times. Finally minimize the sum of squared group sizes.'),
    tr('「重排」可以取消优先保留旧安排。名单按代号排序后，用排序编号打破同分。排期不代表录取结果。','Use Replan to turn off retention. IDs are sorted and shuffled using the tie-break seed. Appointments do not decide admissions.'),
    tr('加座前先预览需要换场的同学。每次改动可撤销，最多保留最近十步。应用新排期和恢复存档会清除撤销记录。','Preview moves before adding a seat. Undo up to ten changes. Starting over and restoring a backup clear undo history.'),
    tr('最多 400 人、80 场、每场 200 席、共 24,000 个可选关系。重开或刷新后需要重新导入存档。','Up to 400 IDs, 80 slots, 200 seats per slot and 24,000 availability choices. Reload a backup after reopening the page.')
   ];
   dialog(t('help'),'<ol class="explain">'+steps.map(s=>'<li>'+s+'</li>').join('')+'</ol>');
 }
 function fromHash(){
   if(!location.hash)return;
   if(modal.open)close();
   try{responsePage(F.readInvite(location.hash));}
   catch{
     offer=null;$('board').hidden=true;$('respond').hidden=false;
     $('respond').innerHTML=note(L.explain({code:'ticket'}),'attention')+action('return',tr('打开面试排期','Open planner'));
     $('return').onclick=()=>{
       try{window.history.replaceState(null,'',location.href.split('#')[0]);}catch{}
       $('respond').replaceChildren();$('respond').hidden=true;$('board').hidden=false;draw();
     };
   }
 }
 L.header();
 $('close').onclick=close;modal.oncancel=e=>{e.preventDefault();close();};
 $('help').onclick=help;$('start').onclick=start;$('files').onclick=files;$('export').onclick=exportPlan;
 $('lang').onclick=()=>{
   L.toggle();$('status').hidden=true;
   if(offer)responsePage(offer.slots,offer.preview,readChoices($('myID').value));
   else if(!$('respond').hidden)fromHash();
   else draw();
 };
 $('times').onclick=()=>scheduleEditor();$('roster').onclick=()=>roster();$('reply').onclick=()=>replies();
 $('invite').onclick=invite;$('add').onclick=()=>editPerson(null);
 $('replan').onclick=replan;
 $('undo').onclick=()=>{
   const before=history.pop();if(!before)return;
   plan=before.plan;example=before.example;clear();draw();toast(tr('已撤销','Undone'));
 };
 $('fix').onclick=e=>{
   const button=e.target.closest('[data-plus]');if(!button)return;
   selected=button.dataset.plus;fix();
   const target=Array.from($('fix').querySelectorAll('[data-plus]')).find(b=>b.dataset.plus===selected);
   if(target){target.focus({preventScroll:true});target.parentElement.scrollLeft=target.offsetLeft-target.parentElement.offsetLeft;}
 };
 for(const section of ['schedule','list'])$(section).onclick=e=>{
   const b=e.target.closest('[data-person]');if(b)person(b.dataset.person);
 };
 $('tabs').onclick=e=>{const b=e.target.closest('[data-filter]');if(b){filter=b.dataset.filter;page=0;list();}};
 $('find').oninput=()=>{page=0;list();};
 $('prev').onclick=()=>{page--;list();};$('next').onclick=()=>{page++;list();};
 init(M.solve(F.demo(en())),true);
 window.addEventListener('hashchange',fromHash);fromHash();
})();
