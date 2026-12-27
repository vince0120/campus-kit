'use strict';
(()=>{
 const {$,h,icon,toast,download,date,weekday,week,shortDate,time,addDay,DAY,randomId}=Kit;
 const base={start:'2027-03-01',weeks:16,gap:40,early:'09:00',priority:'early',exceptions:'2027-04-05 休\n2027-04-11 2027-04-05'};
 const sample=[
  '高等数学 | A | 周一 | 08:00-09:40 | 每周 | 东区 | 理 102',
  '高等数学 | A | 周三 | 10:00-11:40 | 每周 | 东区 | 理 102',
  '高等数学 | B | 周一 | 10:00-11:40 | 每周 | 东区 | 理 202',
  '高等数学 | B | 周三 | 14:00-15:40 | 每周 | 东区 | 理 202',
  '程序设计 | 01 | 周二 | 09:00-10:40 | 每周 | 西区 | 工 305',
  '程序设计 | 01 | 周四 | 10:00-11:40 | 单周 | 西区 | 机房 3',
  '程序设计 | 02 | 周三 | 10:00-11:40 | 每周 | 东区 | 理 205',
  '程序设计 | 02 | 周五 | 14:00-15:40 | 双周 | 东区 | 机房 1',
  '大学英语 | 1 | 周二 | 11:00-12:40 | 每周 | 东区 | 文 201',
  '大学英语 | 2 | 周四 | 14:00-15:40 | 每周 | 西区 | 文 204',
  '大学物理 | 甲 | 周一 | 14:00-15:40 | 每周 | 东区 | 理 301',
  '大学物理 | 甲 | 周五 | 09:00-10:40 | 单周 | 东区 | 实验楼 4',
  '大学物理 | 乙 | 周三 | 14:00-15:40 | 每周 | 西区 | 工 203',
  '体育 | 羽毛球 | 周二 | 14:00-15:40 | 每周 | 西区 | 南馆',
  '体育 | 游泳 | 周四 | 10:00-11:40 | 每周 | 东区 | 泳馆'
 ].join('\n');
 const colors=[
  ['#ece9ff','#7961c2','#473579'],['#dcf4f0','#189484','#175653'],['#ffe9db','#e78e53','#813f16'],
  ['#e2efff','#4f87c9','#244e83'],['#ffe6ef','#cc6d94','#823558'],['#eff3d6','#8a9f38','#42551a']
 ];
 const dialog=$('dialog');
 let state,result,selected,job=0,notice='',saved=false;
 const color=name=>{
  const i=state.p.groups.findIndex(x=>x.name===name)%colors.length;
  const [l,s,t]=colors[i];return '--light:'+l+';--strong:'+s+';--tone:'+t;
 };
 const dot=name=>'<i class="swatch" style="'+color(name)+'"></i>';
 const issueList=list=>'<ul>'+list.slice(0,8).map(item=>'<li>'+h(Term.describe(item,state.p.cfg))+'</li>').join('')+'</ul>'+
  (list.length>8?'<p>另有 '+(list.length-8)+' 项，调整指定班级后可继续查看。</p>':'');
 const when=slot=>time(slot.from)+'–'+time(slot.to);
 const where=slot=>[slot.campus,slot.room].filter(Boolean).join(' · ');
 const label=slot=>slot.course+' '+slot.code;
 const setProblem=html=>{$('problem').hidden=!html;$('problem').innerHTML=html;};
 function modal(title,body,ok='知道了',submit,wide=false){
   dialog.classList.toggle('wide',wide);
   dialog.innerHTML='<form><div class="between"><h2 id="dt">'+title+'</h2><button type="button" id="close" class="close" aria-label="关闭">'+icon('close')+'</button></div>'+body+
     '<div id="error" class="error" role="alert" hidden></div><button class="primary" type="submit" id="confirm">'+ok+'</button></form>';
   dialog.setAttribute('aria-labelledby','dt');$('close').onclick=()=>dialog.close();
   dialog.querySelector('form').onsubmit=e=>{
     e.preventDefault();
     try{submit?.();dialog.close();}catch(err){formError(err.message);}
   };
   dialog.showModal();dialog.scrollTop=0;
 }
 function formError(msg){$('error').textContent=msg;$('error').hidden=false;$('error').scrollIntoView({block:'nearest'});}
 function install(next,example=false){
   state=next;notice='';saved=example;
   $('demo').hidden=!example;
   controls();calculate();
 }
 const example=()=>install({text:sample,p:Term.prepare(sample,base),locks:new Map(),uid:randomId(),shownWeek:1},true);
 function controls(){
   const {p:{cfg:c,groups,sections,taken},locks}=state;
   $('term').innerHTML='<strong>'+groups.length+' 门课 · '+sections.length+' 个教学班</strong><br>'+c.start+' 开学 · 共 '+c.weeks+' 周';
   $('goal').value=c.priority;$('gap').value=c.gap;
   $('release').disabled=!locks.size;
   $('locks').innerHTML=groups.map((g,i)=>{
     const key=locks.get(g.name);
     return '<label><span>'+dot(g.name)+h(g.name)+'</span><select data-id="'+i+'" class="'+(key===undefined?'':'pinned')+'">'+
       '<option value="">任一班</option>'+g.options.map(o=>'<option value="'+o.id+'" '+(key===o.id?'selected':'')+'>'+h(o.code)+'</option>').join('')+
       '<option value="-1" '+(key===-1?'selected':'')+'>本次不排</option></select></label>';
   }).join('');
   $('busy').textContent=taken.length?'已避开 '+taken.length+' 个合并后的忙碌时段。'+notice+' 再次导入会替换。':'可导入实习、社团或其他课表，仅提取本学期的忙碌时间。';
   $('forget').hidden=!taken.length;
   $('week').innerHTML=Array.from({length:c.weeks},(_,i)=>'<option value="'+(i+1)+'">第 '+(i+1)+' 周 · '+shortDate(addDay(c.start,i*7))+'</option>').join('');
 }
 function change(next,keep=true){
   state.p=next;if(!keep)state.locks.clear();saved=false;controls();calculate();
 }
 async function calculate(prefer=0){
   const run=++job;
   result=null;selected=0;setProblem('');
   $('weekcard').hidden=$('warnings').hidden=true;$('panel').hidden=false;
   $('panel').classList.add('busy');$('number').textContent='正在比较教学班…';$('ranking').textContent='';
   const it=PlanSearch.search(state.p,state.locks);
   let last=performance.now();
   for(let step=it.next();;step=it.next()){
     if(step.done){result=step.value;break;}
     if(performance.now()-last<12)continue;
     $('ranking').textContent='已检查 '+step.value.visited+' 个分支';
     await new Promise(fn=>setTimeout(fn,0));if(run!==job)return;
     last=performance.now();
   }
   $('panel').classList.remove('busy');
   $('panel').hidden=!result.best.length;
   if(!result.active){
     setProblem('所有课程都已跳过。请至少选一门，或 <button id="all" class="soft">全部解除</button>');
     $('all').onclick=()=>{$('release').click();};return;
   }
   if(!result.complete){
     setProblem('<strong>只查完了部分组合</strong><p>已检查 '+result.visited+' 个分支。'+(result.total?'当前排序仅对已找到的方案有效。':'暂时没找到方案，仍可能有解。')+'可先指定几门课的班号，缩小搜索范围。</p>');
   }else if(!result.total){
     const {names,minimal,examples}=result.conflict;
     setProblem('<strong>当前条件下没有可行课表</strong><p>'+h(names.join('、'))+' 无法同时安排。'+(minimal?'在这组课中，去掉任一门后其余课程可排。':'先检查以下冲突。')+'</p>'+
       issueList(examples)+'<div class="actions">'+names.map((name,i)=>'<button data-omit="'+i+'">暂不排 '+h(name)+'</button>').join('')+'<button id="review">编辑课表</button></div>');
     $('review').onclick=()=>edit(false);
     for(const button of $('problem').querySelectorAll('[data-omit]'))button.onclick=()=>{
       state.locks.set(names[+button.dataset.omit],-1);change(state.p);
     };
     return;
   }
   if(!result.total)return;
   $('number').textContent=(result.complete?'共 ':'已找到 ')+result.total.toLocaleString('zh-CN')+' 套可行课表';
   $('ranking').textContent=PlanSearch.goals[state.p.cfg.priority]+'优先 · 展示前 '+result.best.length+' 套';
   $('weekcard').hidden=false;
   show(Math.min(prefer,result.best.length-1));
 }
 function show(n){
   selected=n;
   const {p,locks}=state,c=p.cfg,{stats:s,picks}=result.best[n];
   $('options').innerHTML=result.best.map((x,i)=>'<button data-option="'+i+'" aria-pressed="'+(i===n)+'" class="'+(i===n?'primary':'')+'">方案 '+(i+1)+'</button>').join('');
   $('metrics').innerHTML=[
    ['early',c.early+' 前',s.early,'节'],['days','上课日',s.days,'天'],['travel','跨校区',s.travel,'次'],
    ['idle','课间空档',+(s.idle/60).toFixed(1),'小时']
   ].map(([k,title,v,unit])=>'<div class="'+(k===c.priority?'active':'')+'">'+title+'<b>'+v+'<i>'+unit+'</i></b></div>').join('');
   const ref=result.best[0];
   const changes=picks.filter(a=>!ref.picks.includes(a));
   const caption=changes.length?'相比方案 1，改选了 '+changes.map(label).join('、')+'。':'按全学期统计，空档含午休。点课块查看班号、教室与调课详情。';
   $('explain').textContent=caption;
   $('legend').innerHTML=picks.map(a=>'<span>'+dot(a.course)+h(label(a))+'</span>').join('');
   const warnings=[];
   for(const section of p.sections){
     if(locks.has(section.course)&&locks.get(section.course)!==section.id)continue;
     if(p.self.has(section.id))warnings.push(p.self.get(section.id));
     else for(const pick of picks){
       const err=p.pairs[section.id].get(pick.id);if(err)warnings.push(err);
     }
   }
   $('warnings').hidden=!warnings.length;
   $('warnings').innerHTML=warnings.length?'<details><summary>为什么有些班不能直接替换？（'+warnings.length+' 项冲突）</summary><div class="hint">'+issueList(warnings)+'</div></details>':'';
   renderWeek();
 }
 function renderWeek(){
   const c=state.p.cfg,n=state.shownWeek,offset=(n-1)*7;
   const picks=result.best[selected].picks;
   const slots=picks.flatMap(g=>g.slots).filter(a=>a.actual>=offset&&a.actual<offset+7).sort((a,b)=>a.start-b.start);
   $('week').value=n;$('prev').disabled=n===1;$('next').disabled=n===c.weeks;
   const min=Math.min(...slots.map(a=>Math.floor(a.from/60)),8);
   const max=Math.max(...slots.map(a=>Math.ceil(a.to/60)),16);
   const step=52;
   const cal=$('calendar');
   const count=Math.max(5,...slots.map(a=>a.actual-offset+1));
   const dates=Array.from({length:count},(_,i)=>addDay(c.start,offset+i));
   cal.style.gridTemplateColumns='43px repeat('+count+',minmax(0,1fr))';cal.style.setProperty('--step',step+'px');
   let html='<div class="corner"></div>'+dates.map(day=>'<div class="dayhead">'+week(day)+'<span>'+shortDate(day)+'</span></div>').join('');
   html+='<div class="ticks">'+Array.from({length:max-min+1},(_,i)=>'<span style="--at:'+100*i/(max-min)+'%">'+time((min+i)*60)+'</span>').join('')+'</div>';
   for(const [i,day] of dates.entries()){
     html+='<div class="day" data-day="'+week(day)+' · '+day+'" style="height:'+(max-min)*step+'px">';
     for(const a of slots.filter(x=>x.actual===offset+i)){
       const dur=a.to-a.from;
       const info=[day,label(a),when(a),where(a)].join(' ');
       html+='<button title="'+h(info)+'" aria-label="'+h(info)+'" data-slot="'+slots.indexOf(a)+'" class="slot'+(dur<65?' short':'')+
         '" style="'+color(a.course)+';--at:'+(a.from/60-min)*step+'px;--dur:'+Math.max(1,dur/60*step-2)+'px">'+
         '<b>'+h(a.course)+'</b><small>'+when(a)+'</small><small>'+h(where(a)||a.code)+'</small></button>';
     }
     html+='</div>';
   }
   cal.innerHTML=html;
   const list=slots.map(a=>'<section><strong>'+shortDate(date(a.start))+' '+week(date(a.start))+' · '+when(a)+'</strong><span>'+dot(a.course)+h(label(a))+'</span><span>'+h(where(a)||'未填地点')+'</span></section>').join('');
   $('agenda').hidden=!slots.length;
   $('agendaList').innerHTML=list;
   $('paper').innerHTML='<h1>第 '+n+' 周课表</h1><p>'+dates[0]+' 至 '+addDay(c.start,offset+6)+' · 方案 '+(selected+1)+'</p>'+list;
   cal.onclick=e=>{
     const btn=e.target.closest('[data-slot]');if(!btn)return;
     const a=slots[+btn.dataset.slot];
     modal(h(label(a)),'<p>'+date(a.start)+' '+week(date(a.start))+' · '+when(a)+'</p><p>'+h(where(a)||'未填写地点')+'</p><p>原课表第 '+a.weeks.join('、')+' 周 · 周'+'一二三四五六日'[a.day-1]+'</p>'+
       (a.orig===a.actual?'':'<p class="note">本次按 '+addDay(c.start,a.orig)+' 的课表上课。</p>'),
       '指定这个班',()=>{state.locks.set(a.course,picks.find(x=>x.course===a.course).id);change(state.p);});
   };
   const changed=c.mapping.slice(offset,offset+7).flatMap((v,i)=>v===offset+i?[]:[shortDate(addDay(c.start,offset+i))+(v<0?' 停课':' 按 '+shortDate(addDay(c.start,v))+' 上课')]);
   $('weekNote').textContent='第 '+n+' 周 · '+(slots.length?slots.length+' 次课':'本周没有课')+' · 北京时间'+(changed.length?' · '+changed.join('，'):'');
 }

 function edit(fresh){
   const {p}=state;
   const today=date(),monday=addDay(today,-((weekday(today)+6)%7));
   const c=fresh?{...base,start:monday,exceptions:''}:p.cfg;
   modal(fresh?'新建学期':'编辑课表',
     '<div class="columns"><label class="field">第一周的周一<input id="start" type="date" required></label><label class="field">教学周数<input type="number" min="1" max="25" id="weeks" required></label><label class="field">早课分界<input type="time" id="early" required></label></div>'+
     '<label class="field">备选课表 · 一行一个时段<textarea rows="7" maxlength="48000" id="raw" wrap="off" spellcheck="false" placeholder="高等数学 | A | 周一 | 08:00-09:40 | 1-16 | 东区 | 理 102"></textarea><small>课程 | 班号 | 星期 | 起止时间 | 周次 | 校区 | 教室</small></label>'+
     '<p class="hint">可从表格粘贴这七列，后两列可省略。同课同班的多行会一起选。周次可写每周、单周、双周、1-6,9-14 或 1-15单。校区用同一写法，网课填“线上”。</p>'+
     '<details '+(fresh?'open':'')+'><summary>逐条添加时段</summary><div class="rowentry">'+
       '<label class="field">课程<input id="course" maxlength="44" placeholder="高等数学"></label>'+
       '<label class="field">班号<input id="code" maxlength="25" value="A"></label>'+
       '<label class="field">星期<select id="day">'+[...'一二三四五六日'].map(x=>'<option>周'+x+'</option>').join('')+'</select></label>'+
       '<label class="field">周次<input id="range" value="每周" maxlength="100"></label>'+
       '<label class="field">开始<input id="from" type="time" value="08:00"></label><label class="field">结束<input id="to" type="time" value="09:40"></label>'+
       '<label class="field">校区<input id="campus" maxlength="24" placeholder="可选"></label><label class="field">教室<input id="room" maxlength="44" placeholder="可选"></label></div>'+
       '<button type="button" id="insert" class="soft" style="margin-top:10px">＋ 添加到上方课表</button></details>'+
     '<details '+(c.exceptions?'open':'')+'><summary>整日停课与补课</summary><label class="field">实际日期 + 休 / 原课表日期<textarea id="exceptions" rows="3" maxlength="12000" placeholder="2027-04-05 休&#10;2027-04-11 2027-04-05"></textarea></label>'+
       '<p class="hint">补课会覆盖当天的全部课表。原日若停课，另写一行“休”。补课按原日期的周次，不会连锁套用。</p></details>'+
     (!fresh&&p.taken.length?'<p class="note">已导入忙碌时间。如需更改开学日期或周数，请先移除 ICS 并在修改后重新导入。</p>':'')+
     (fresh&&!saved?'<p class="note">应用后会替换当前未保存方案。可先关闭此窗口保存 JSON。</p>':''),
     '应用并比较',()=>{
       if(draft)throw Error('逐条录入的时段还未添加，请点“添加到上方课表”或清空课程名。');
       const cfg=settings();
       if(!fresh&&p.taken.length&&(c.start!==cfg.start||c.weeks!==cfg.weeks))throw Error('请先移除已有的 ICS，再调整学期范围');
       const text=$('raw').value;
       const next=Term.prepare(text,cfg,fresh?[]:p.taken);
       const locks=new Map();
       if(!fresh){
         for(const g of next.groups){
           const id=state.locks.get(g.name);
           if(id===-1)locks.set(g.name,-1);
           else if(id!==undefined){
             const before=p.sections[id],keep=g.options.find(o=>o.code===before.code);
             if(keep)locks.set(g.name,keep.id);
           }
         }
       }
       const oldNotice=notice;
       install({text,p:next,locks,uid:fresh?randomId():state.uid,shownWeek:fresh?1:Math.min(state.shownWeek,cfg.weeks)});
       if(!fresh&&oldNotice){notice=oldNotice;controls();}
     },true);
   const settings=()=>({start:$('start').value,weeks:$('weeks').valueAsNumber,early:$('early').value,
     gap:c.gap,priority:c.priority,exceptions:$('exceptions').value});
   for(const key of ['start','weeks','early','exceptions'])$(key).value=c[key];
   $('raw').value=fresh?'':state.text;
   let draft=false;
   dialog.querySelector('.rowentry').oninput=()=>draft=Boolean($('course').value.trim());
   $('insert').onclick=()=>{
     try{
       const cols=['course','code','day','from','range','campus','room'].map(k=>$(k).value.trim());
       cols[3]+='-'+$('to').value;
       if(cols.some(x=>/[\t|｜]/.test(x)))throw Error('单个输入框中请勿填写分隔符');
       const row=cols.join(' | ');
       Term.prepare(row,settings());
       const raw=$('raw'),next=(raw.value.trimEnd()?raw.value.trimEnd()+'\n':'')+row;
       Term.prepare(next,settings());
       raw.value=next;raw.scrollTop=raw.scrollHeight;$('error').hidden=true;draft=false;
       $('insert').textContent='已添加 · 继续添加时段';
     }catch(e){formError(e.message);}
   };
 }
 $('modify').onclick=()=>edit(false);
 $('new').onclick=()=>edit(true);
 $('sample').onclick=()=>saved?example():modal('恢复示例','<p>当前未保存的课表会被替换。</p>','恢复示例',example);
 $('goal').innerHTML=Object.entries(PlanSearch.goals).map(([k,v])=>'<option value="'+k+'">'+v+'</option>').join('');
 $('goal').onchange=()=>{
   const {p}=state;change({...p,cfg:{...p.cfg,priority:$('goal').value}});
 };
 $('gap').onchange=()=>{
   const {p}=state;
   try{change(Term.prepare(state.text,{...p.cfg,gap:$('gap').valueAsNumber},p.taken));}
   catch(e){$('gap').value=p.cfg.gap;toast(e.message);}
 };
 $('locks').onchange=e=>{
   const i=+e.target.dataset.id,key=state.p.groups[i].name,val=e.target.value;
   if(val==='')state.locks.delete(key);else state.locks.set(key,+val);
   change(state.p);$('locks').querySelector('[data-id="'+i+'"]').focus({preventScroll:true});
 };
 $('release').onclick=()=>change(state.p,false);
 $('options').onclick=e=>{
   const btn=e.target.closest('[data-option]');if(!btn||!result)return;
   show(+btn.dataset.option);$('options').children[selected].focus({preventScroll:true});saved=false;
 };
 const go=n=>{if(!result?.best.length)return;state.shownWeek=n;renderWeek();saved=false;};
 $('week').onchange=()=>go(+$('week').value);
 $('prev').onclick=()=>go(state.shownWeek-1);$('next').onclick=()=>go(state.shownWeek+1);
 $('print').onclick=()=>window.print();
 $('ics').onclick=()=>{
   const plan=result?.best[selected];if(!plan)return;
   const events=Term.calendar(plan,state.uid);
   modal('导出本学期课程','<p>方案 '+(selected+1)+' · 共 '+events.length+' 次课，已应用停课和补课。仅导出选中的课程，不含导入的忙碌时间。</p>'+
     '<label class="field">课前提醒<select id="reminder"><option value="">不设置</option><option value="10">提前 10 分钟</option><option value="30">提前 30 分钟</option><option value="60">提前 1 小时</option></select></label>'+
     '<p class="hint">北京时间，写成 UTC 时间。建议导入单独的课程日历以便整体替换，反复导入可能重复。</p>','下载 ICS',()=>{
       const mins=$('reminder').value;
       download('课表-'+state.p.cfg.start+'-方案'+(selected+1)+'.ics',
         Calendar.calendar(Term.calendar(plan,state.uid,mins===''?undefined:+mins)),'text/calendar;charset=utf-8');
     });
 };
 $('pick').onclick=()=>$('ical').click();
 $('forget').onclick=()=>{notice='';change(Term.prepare(state.text,state.p.cfg));};
 $('ical').onchange=async e=>{
   const file=e.target.files[0];e.target.value='';if(!file)return;
   const {p,text}=state,id=job;
   try{
     if(file.size>3*1024*1024)throw Error('日历限 3 MB 以内');
     const data=await file.text();if(id!==job)return;
     const {events,skipped,warnings}=Calendar.readCalendar(data,p.cfg.first,p.cfg.stop);
     const warn=warnings.length?'跳过 '+skipped+' 项，'+warnings.join('、')+'。请手动核对。':'';
     if(!events.length)throw Error('本学期没有读到忙碌时段。'+warn);
     const next=Term.prepare(text,p.cfg,events);
     modal('导入忙碌时间','<p>共 '+events.length+' 次日程，已合并为 '+next.taken.length+' 段。只保留起止时间，会替换原先导入的忙碌时间。</p>'+
       (warn?'<p class="error">'+h(warn)+'</p>':'')+'<p class="hint">只检查时间重叠，不推断已有安排的地点或通勤。若有特殊重复规则，请对照原日历核实。</p>','确认导入',()=>{
         notice=warn;change(next);
       });
   }catch(err){toast(err.message);}
 };
 $('save').onclick=()=>{
   const {p,text,locks,uid,shownWeek}=state;
   const data=Term.project(text,p.cfg,p.taken,locks,uid,shownWeek);
   data.selected=selected;
   if(notice)data.partialImport=true;
   download('选课拼图-'+p.cfg.start+'.json',JSON.stringify(data,null,2),'application/json');
   saved=true;toast(p.taken.length?'已导出课表和忙碌时间，请妥善保存':'已导出可继续编辑的课表');
 };
 $('open').onclick=()=>$('json').click();
 $('json').onchange=async e=>{
   const file=e.target.files[0];e.target.value='';if(!file)return;
   const id=job;
   try{
     if(file.size>3*1024*1024)throw Error('方案超过 3 MB');
     const data=JSON.parse(await file.text());if(id!==job)return;
     const next=Term.restore(data);
     const apply=()=>{
       install(next);saved=true;
       if(data.partialImport===true){notice='上次 ICS 导入有跳过项，请核对原日历。';controls();}
       if(Number.isInteger(data.selected)&&data.selected>0&&data.selected<6)calculate(data.selected);
     };
     if(!saved)modal('替换当前方案','<p>恢复文件会替换未保存的改动。</p>','恢复方案',apply);
     else apply();
   }catch(err){toast(err instanceof SyntaxError?'请选择有效的 JSON 文件':err.message);}
 };
 $('help').onclick=()=>modal('使用说明',
  '<p>先点“新建学期”，按教务系统给出的实际时间添加备选班级。同名课程只选一班，相同班号的讲课、实验会一并安排。</p>'+
  '<p>设好跨校区预留和早课分界，再指定想上的班级。上课日含线上课，跨校区次数按同一天连续的已知线下校区统计。预留时间只检查两个已知且不同的线下校区。</p>'+
  '<p>结果按一个优先指标排序，平分时依次比上课日、早课、跨校区和空档，再按录入顺序。搜索过大时会提示仅比较了一部分。</p>'+
  '<p>本页按北京时间排课。不会登录教务系统，不核验名额、先修课或学分，也不会替你选课。</p>'+
  '<p class="note">关闭后不自动保留。保存方案含课表、指定班级和导入的忙碌时间，不含原日程名称。请妥善保管 JSON。</p>');
 example();
})();
