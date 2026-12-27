'use strict';
(()=>{
 const K=Kit,C=ReviewClock,F=ReviewFlow,O=ReviewOut;
 const {$,h,icon,download,toast,randomId,week,shortDate,date,midnight,addDay}=K;
 const dialog=$('dialog'),show=(id,y)=>{$(id).hidden=!y;},set=(id,x)=>{$(id).textContent=x;};
 const nextDate=(p,n)=>addDay(p.start,n);
 const badge=(name,classes='')=>'<span class="tag '+classes+'">'+h(name)+'</span>';
 const current=()=>{
   const now=Math.ceil(Date.now()/60000)*60000,start=date(now);
   return {date:start,after:K.time((now-midnight(start))/60000)};
 };
 let z=F.solve(O.example()),sample=true,selected=0,history=[],colors;
 const accents=[['#376d9c','#e9f2fc'],['#7d5295','#f2ecfa'],['#18735a','#e6f5ed'],['#9a5926','#fff0e0'],['#9a455c','#fbeaf1'],['#426f41','#ecf4dd']];
 const color=t=>{
   const [accent,pale]=accents[colors.get(t.course)%accents.length];
   return '--accent:'+accent+';--pale:'+pale;
 };
 const names=t=>t.course+' · '+t.label;
 const find=id=>z.p.topics.find(t=>t.id===id);
 const priority=['','一般','常规','优先'];
 function modal(title,content,ok='关闭',submit=null,wide=false){
   dialog.classList.toggle('wide',wide);
   dialog.innerHTML='<form><div class="between"><h2 id="dlg">'+title+'</h2><button class="close" id="close" type="button" aria-label="关闭">'+icon('close')+'</button></div>'+
      content+'<p class="error" id="error" role="alert" hidden></p><button type="submit" class="primary" id="confirm">'+ok+'</button></form>';
   dialog.setAttribute('aria-labelledby','dlg');
   const form=dialog.querySelector('form');
   $('close').onclick=()=>dialog.close();
   form.onsubmit=e=>{
     e.preventDefault();
     try{submit?.();if(form.isConnected)dialog.close();}
     catch(err){set('error',err.message);show('error',true);$('error').scrollIntoView({block:'nearest'});}
   };
   if(!dialog.open)dialog.showModal();
   dialog.scrollTop=0;
 }
 const reportError=err=>{set('errorTop',err.message);show('errorTop',true);$('errorTop').scrollIntoView({block:'nearest'});};
 function update(next,message,day=selected,s=sample,retain=true){
   if(retain){history.push({p:z.p,sample,selected});if(history.length>25)history.shift();}
   else history=[];
   z=next;sample=s;selected=Math.max(0,Math.min(day,z.days.length-1));
   show('errorTop',false);paint();
   if(message)toast(message);
 }
 function change(fn,message,day=selected){
   const p=C.validate(z.p);fn(p);update(F.solve(p),message,day);
 }
 function paint(){
   const {p}=z;
   colors=new Map([...new Set(p.topics.map(t=>t.course))].map((x,i)=>[x,i]));
   show('demo',sample);show('partial',p.partial);
   $('undo').disabled=!history.length;$('ics').disabled=!z.assigned;
   $('text').disabled=$('print').disabled=!z.total;
   const count=(s,n,k='')=>'<span class="'+k+'">'+s+'<b>'+n+'</b></span>';
   $('counts').innerHTML=count('目标次数',z.total)+count('已完成',z.done)+count('已安排',z.assigned)+count('还差',z.short,z.short?'miss':'');
   $('meter').innerHTML=[z.done,z.assigned,z.short].map((n,i)=>n?'<span style="flex:'+n+';background:'+['#184f46','#76c6aa','#e4a260'][i]+'"></span>':'').join('');
   show('meter',!!z.total);
   $('alert').innerHTML=z.short?'<div class="warning"><div><b>还差 '+z.short+' 次</b>有 '+z.stats.filter(x=>x.missing).length+
     ' 章没排满。可以给合适的日期多留时间。</div><button class="warn" id="why">看缺口和建议 →</button></div>':
     z.total?'':'<p class="note">先添加一个章节和考试日期，再检查每日可用时段。</p>';
   if($('why'))$('why').onclick=why;
   const busy=p.busy.length?'<button class="link" id="clearBusy">清除 '+p.busy.length+' 段忙碌</button>':'未导入课表';
   $('basis').innerHTML='<strong>每次 '+p.duration+' 分钟 · 休息 '+p.rest+' 分钟 · 每天最多 '+p.cap+' 次</strong>'+
     '<small>'+shortDate(p.from)+' '+p.after+' 起　'+busy+'</small>';
   if($('clearBusy'))$('clearBusy').onclick=()=>modal('清除课表占用','<p>移除当前计划中课表的忙碌时间，保留手填学习时段与已完成记录。</p>','确认清除',
      ()=>change(q=>{q.busy=[];q.partial=false;},'已清除课表占用'));
   const groups=new Map();
   p.topics.forEach((t,i)=>{
     const k=JSON.stringify([t.course,t.exam]);
     if(!groups.has(k))groups.set(k,{course:t.course,exam:t.exam,entries:[]});
     groups.get(k).entries.push({t,i});
   });
   $('topics').innerHTML=[...groups.values()].sort((a,b)=>a.exam.localeCompare(b.exam)).map(g=>{
     const content=g.entries.map(({t,i})=>{
       const dots=Array.from({length:t.rounds},(_,j)=>'<i class="'+(j<t.done.length?'filled':j>=t.rounds-z.stats[i].missing?'unset':'')+'"></i>').join('');
       return '<button data-edit="'+i+'" class="topic" aria-label="'+h(t.label)+'，已完成 '+t.done.length+' 次，目标 '+t.rounds+' 次，还缺 '+z.stats[i].missing+' 次"><span>'+h(t.label)+'</span>'+
         '<span class="rounds">'+(z.stats[i].missing?'<em>缺 '+z.stats[i].missing+'</em>':'')+dots+'<small>'+t.done.length+'/'+t.rounds+'</small></span></button>';
     }).join('');
     return '<div class="course" style="'+color(g.entries[0].t)+'"><div class="between wrap"><h3>'+h(g.course)+'</h3><small>'+shortDate(g.exam)+' 考试</small></div>'+content+
        '<div><button class="link tiny" data-more="'+g.entries[0].i+'">＋ 同科章节</button></div></div>';
   }).join('')||'<p class="empty">可一次添加多章，每行一个。目标次数和优先级可逐章调整。</p>';
   $('add').disabled=p.topics.length>=C.limit;
   draw();
   printPlan();
 }
 function draw(){
   const d=z.days[selected],p=z.p,start=selected-selected%7;
   const part=z.days.slice(start,start+7);
   $('prev').disabled=!start;$('next').disabled=start+7>=z.days.length;
   $('first').disabled=!z.assigned;
   set('period',part[0].date.slice(0,4)+' 年 · '+shortDate(part[0].date)+' – '+shortDate(part.at(-1).date));
   $('strip').innerHTML=part.map(x=>{
     const sections=[...x.recorded,...x.sessions];
     const marks=sections.length>4?sections.length+' 次':sections.map(s=>'<i class="dot" style="'+color(find(s.id))+'"></i>').join('');
     return '<button data-day="'+x.i+'" aria-label="'+x.date+'，'+sections.length+' 次复习'+(x.exam.length?'，有考试':'')+'" aria-pressed="'+(x.i===selected)+'">'+
       '<span>'+week(x.date)+'</span><b>'+Number(x.date.slice(-2))+'</b><span class="signals">'+
       (x.exam.length?'<span class="exam">考试</span>':marks||'—')+'</span></button>';
   }).join('');
   const sub=[d.closed?'考试日留空':d.prior?'重排起点之前':'学习时段 '+(C.format(d.windows)||'未开放')];
   if(d.busy.length)sub.push('课表占用 '+C.format(d.busy));
   const list=[...d.recorded.map(x=>({...x,done:true})),...d.sessions].sort((a,b)=>a.begin-b.begin);
   const entries=list.map(s=>{
     const t=find(s.id),next=!s.done&&s.round===t.done.length+1;
     const info=s.done?'已完成':O.task(s.round,t.rounds)+' · 第 '+s.round+' / '+t.rounds+' 次';
     return '<article class="session'+(s.done?' done':'')+'" style="'+color(t)+'">'+
       '<div class="time">'+O.when(s)+'</div><div class="info"><h3>'+h(names(t))+'</h3><small>'+info+'</small></div><div class="actions">'+
       (s.done?'<button data-undo="'+s.id+'">取消完成</button>':
       '<button class="link" data-skip="'+t.id+'">这天跳过</button>'+
       (next?'<button data-finish="'+t.id+'">✓ 已学完</button>':'<button data-earlier="'+t.id+'">看上次安排</button>'))+
       '</div></article>';
   }).join('');
   const skipped=p.topics.filter(t=>t.skip.includes(d.date));
   const reason=d.closed?'留给考试，不安排其他章节。':d.prior?'这天在重排起点之前，已完成的记录仍然保留。':d.slots.length?'这天暂时没有复习任务。':'没有放得下完整一段的可用时间。';
   $('day').innerHTML='<div class="between wrap"><h3>'+shortDate(d.date)+'　'+week(d.date)+'</h3><button class="soft" id="editDay">调整这天</button></div>'+
     (d.exam.length?'<p class="note">考试 · '+h(d.exam.join('、'))+'</p>':'')+
     '<p class="whens">'+h(sub.join('　·　'))+'</p>'+(entries||'<p class="empty">'+reason+'</p>')+
     skipped.map(t=>'<div class="between wrap"><span class="hint">已跳过 '+h(names(t))+'</span><button data-resume="'+t.id+'">重新允许</button></div>').join('')+
     (d.slots.length>d.sessions.length&&entries?'<small>在每日上限内还空着 '+(d.slots.length-d.sessions.length)+' 段。</small>':'');
   $('editDay').onclick=()=>editDay(selected);
 }
 function printPlan(){
   const {p}=z;
   const info='目标 '+z.total+' 次　已完成 '+z.done+' 次　待复习 '+z.assigned+' 次　缺 '+z.short+' 次';
   const header='<h1>复习倒排 · '+p.from+' 起</h1><p>'+info+'　北京时间</p>';
   const alerts=p.partial?'<p>课表有未解析项，请核对原日历。</p>':'';
   const examList=[...new Set(p.topics.map(x=>x.exam+' '+x.course))].sort();
   const chapters=z.stats.flatMap((s,i)=>s.missing?[names(p.topics[i])+' 缺 '+s.missing+' 次']:[]);
   const body=z.days.map(d=>{
     const lines=[...d.recorded.map(x=>({...x,done:true})),...d.sessions].sort((a,b)=>a.begin-b.begin);
     if(!lines.length&&!d.exam.length)return '';
     return '<article><h2>'+d.date+'　'+week(d.date)+(d.exam.length?'　考试 · '+h(d.exam.join('、')):'')+'</h2>'+
       lines.map(x=>{
         const t=find(x.id);
         return '<p>'+(x.done?'☑':'□')+'　'+O.when(x)+'　'+h(names(t))+'　'+(x.done?'已完成':O.task(x.round,t.rounds)+'　'+x.round+'/'+t.rounds)+'</p>';
       }).join('')+'</article>';
   }).join('');
   $('paper').innerHTML=header+alerts+'<p>考试　'+h(examList.join('　·　'))+'</p>'+(chapters.length?'<p>未排满　'+h(chapters.join('　·　'))+'</p>':'')+body;
 }

 function why(){
   const b=z.bottleneck;
   const need=b.topics.map(i=>z.p.topics[i]);
   const options=b.opportunities.map(i=>z.days[i]).filter(d=>d.slots.length+d.recorded.length<12)
     .sort((a,b)=>Number(a.slots.length+a.recorded.length>=z.p.cap)-Number(b.slots.length+b.recorded.length>=z.p.cap)||a.i-b.i);
   const chips=options.map(d=>{
     const reason=d.slots.length+d.recorded.length>=z.p.cap?'需提高日上限':'可扩展时段';
     return '<button type="button" data-fix="'+d.i+'">'+shortDate(d.date)+' '+week(d.date)+'<small>'+reason+'</small></button>';
   }).join('');
   modal('为什么还差 '+z.short+' 次',
     '<p>下面 '+b.topics.length+' 章一共还需 <b>'+b.demand+' 次</b>。受考试日、可用时段、已完成记录和同章每天一次的限制，这些章节合计最多再排 <b>'+b.capacity+' 次</b>。</p>'+
     '<details><summary>查看涉及的章节</summary><p class="subtle">'+need.map(t=>h(names(t))).join('、')+'</p></details>'+
     (chips?'<p class="subtle">下列任一天如能增加一个可用名额，单独调整就能少缺一次。若当天已达上限，也要修改每日上限。调整后重新计算，多个日期的效果不能直接相加。</p><div class="limits">'+chips+'</div>':
     '<p class="note">这些章节已受可用日期数限制。请检查被跳过的日期、额外留空天数、截止日期或复习目标。</p>')+
     '<p class="subtle">程序先尽可能多排，再优先照顾轮数较少和优先级较高的章节。若时间充裕，会尽量分散日期、平衡每天的次数。</p>',
     '修改整体时段',()=>settings(),true);
   for(const b of dialog.querySelectorAll('[data-fix]'))b.onclick=()=>editDay(+b.dataset.fix);
 }
 function editDay(index){
   const d=z.days[index];
   modal('调整 '+shortDate(d.date)+' '+week(d.date),
     '<label class="field">只改这一天的可用时间<input id="daily" maxlength="230" value="'+h(d.template)+'"></label>'+
     '<p class="subtle">可填写 09:00-11:00 19:00-21:00。清空表示这天不复习。课表占用和已完成时段会自动扣除。</p>'+
     (d.busy.length?'<p class="note">课表占用　'+C.format(d.busy)+'</p>':'')+
     (d.closed||d.prior?'<p class="error">当前'+(d.closed?'考试日整体留空':'日期早于重排起点')+'，调整可用时间后仍不会排入复习。</p>':'')+
     '<div class="actions"><button type="button" id="usual" class="soft">恢复每周时段</button><button type="button" id="noTime">这天留空</button></div>'+
     '<label class="field">每日上限（整份计划）<input id="dailyCap" type="number" min="1" max="12" value="'+z.p.cap+'" required></label>'+
     '<p class="note" id="impact" aria-live="polite"></p>','应用并重排',()=>update(preview(),'已更新日期与安排',index));
   const preview=()=>{
     const next=C.validate(z.p),hours=C.format(C.ranges($('daily').value));
     if(hours===next.week[K.weekday(d.date)])delete next.custom[d.date];
     else next.custom[d.date]=hours;
     next.cap=Number($('dailyCap').value);
     return F.solve(next);
   };
   let id;
   function refresh(){
     try{
       const next=preview(),slots=next.days[index].slots.length;
       set('impact','这天可安排 '+slots+' 段。整份计划'+(next.short?'仍缺 '+next.short+' 次。':'的目标能全部排下。'));
     }catch(err){set('impact',err.message);}
   }
   $('daily').oninput=$('dailyCap').oninput=()=>{clearTimeout(id);const node=$('impact');id=setTimeout(()=>{if(node.isConnected)refresh();},200);};
   $('usual').onclick=()=>{$('daily').value=z.p.week[K.weekday(d.date)];refresh();};
   $('noTime').onclick=()=>{$('daily').value='';refresh();};
   refresh();
 }
 const numberField=(name,id,value,lo,hi)=>'<label class="field">'+name+'<input id="'+id+'" type="number" min="'+lo+'" max="'+hi+'" value="'+value+'" required></label>';
 function settings(){
   const p=z.p;
   modal('每周学习时段',
     '<div class="three">'+numberField('每次学习 · 分','duration',p.duration,10,120)+numberField('段间休息 · 分','rest',p.rest,0,60)+numberField('每天最多 · 次','cap',p.cap,1,12)+'</div>'+
     '<p class="subtle">分段用空格隔开，清空表示这天不复习。同一天相邻的学习段之间会留出休息。需要通勤时请在可用时段里预留时间。</p>'+
     '<div class="weekFields">'+[1,2,3,4,5,6,0].map(i=>'<label>周'+'日一二三四五六'[i]+'<input id="w'+i+'" maxlength="230" value="'+h(p.week[i])+'"></label>').join('')+'</div>'+
     '<div class="actions"><button type="button" id="weekdays" class="soft">周一复制到工作日</button><button type="button" id="weekend" class="soft">周六复制到周日</button></div>'+
     numberField('每章在考试日前额外留空的天数','buffer',p.buffer,0,7)+
     '<label class="check"><input id="allExams" type="checkbox" '+(p.allExams?'checked':'')+'><span>所有考试当天都留空。关闭后可安排其他未考课程，注意避开实际考试时段。</span></label>'+
     (Object.keys(p.custom).length?'<label class="check"><input id="clearCustom" type="checkbox"><span>同时重置 '+Object.keys(p.custom).length+' 个单日设置。未勾选时单日设置仍优先。</span></label>':''),
     '应用时段',()=>change(next=>{
       for(const key of ['duration','rest','cap','buffer'])next[key]=Number($(key).value);
       next.week=next.week.map((_,i)=>$('w'+i).value);
       next.allExams=$('allExams').checked;
       if($('clearCustom')?.checked)next.custom={};
     },'已按可用时间重新安排'),true);
   $('weekdays').onclick=()=>{for(let i=2;i<=5;i++)$('w'+i).value=$('w1').value;};
   $('weekend').onclick=()=>{$('w0').value=$('w6').value;};
 }
 function chapter(mode='add',source=null){
   const fresh=mode==='new',edit=mode==='edit',now=current(),p=z.p;
   const day=fresh?now.date:p.start;
   const exam=source?.exam||addDay(day,Math.min(C.horizon,Math.max(7,fresh?7:C.dayIndex(p.start,p.from)+7)));
   const name=fresh?'新建复习计划':edit?'修改章节':'增加复习章节';
   modal(name,(fresh?'<div class="two"><label class="field">计划起点<input id="start" type="date" min="2000-01-01" max="2099-10-31" value="'+day+'" required></label>'+
     '<label class="field">首日最早时刻<input id="after" type="time" value="'+now.after+'" required></label></div>'+
     '<p class="subtle">可规划从起点算起的八周。新建会替换当前计划，建议先保存已有进度。</p>':'')+
     '<div class="two"><label class="field">课程<input id="course" value="'+h(source?.course||'')+'" placeholder="例如 高等数学" maxlength="36" required></label>'+
     '<label class="field">考试日<input type="date" id="exam" min="'+addDay(day,1)+'" max="'+addDay(day,C.horizon)+'" value="'+exam+'" required></label></div>'+
     '<label class="field">'+(edit?'章节<input id="labels" maxlength="64" required value="'+h(source.label)+'">':'复习章节 · 每行一章<textarea id="labels" rows="4" placeholder="函数极限&#10;定积分换元&#10;无穷级数" maxlength="2200" required></textarea>')+'</label>'+
     '<div class="two">'+numberField('每章复习几次','rounds',edit?source.rounds:2,edit?Math.max(1,source.done.length):1,8)+
     '<label class="field">优先级<select id="rank">'+[1,2,3].map(i=>'<option value="'+i+'" '+(i===(source?.priority||2)?'selected':'')+'>'+priority[i]+'</option>').join('')+'</select></label></div>'+
     '<p class="subtle">同一章一天最多一次，最晚排在考试前一天。同门课程可有不同考试日。'+(edit?'这里仅修改当前一章。':'')+'</p>'+
     (edit?'<div class="actions"><button id="remove" type="button" class="danger">删除本章</button>'+(source.skip.length?'<label class="check"><input type="checkbox" id="unskip">恢复跳过的 '+source.skip.length+' 天</label>':'')+'</div>':''),
     fresh?'建立计划':'保存并重排',()=>{
       const next=fresh?C.create($('start').value,$('after').value):C.validate(p);
       const labels=$('labels').value.split(/\r?\n/).map(s=>s.trim()).filter(Boolean);
       if(!labels.length)throw Error('请至少填写一个章节');
       const values={course:$('course').value,rounds:+$('rounds').value,priority:+$('rank').value,exam:$('exam').value};
       for(const label of labels){
         const item=edit?next.topics.find(t=>t.id===source.id):{id:randomId(),done:[],skip:[]};
         Object.assign(item,values,{label});
         if($('unskip')?.checked)item.skip=[];
         if(!edit)next.topics.push(item);
       }
       update(F.solve(next),fresh?'计划已建立，请继续添加章节或导入课表':'清单已更新',fresh?0:selected,fresh?false:sample,!fresh);
     },true);
   if(fresh)$('start').onchange=()=>{
     const day=$('start').value;if(!day||!$('start').checkValidity())return;
     $('exam').min=addDay(day,1);$('exam').max=addDay(day,C.horizon);
     $('exam').value=addDay(day,7);$('after').value=day===now.date?now.after:'00:00';
   };
   if(edit)$('remove').onclick=()=>modal('删除这一章','<p>将从本地计划中移除 '+h(names(source))+' 及其 '+source.done.length+' 次完成记录。</p>','删除并重排',
      ()=>change(p=>{p.topics=p.topics.filter(t=>t.id!==source.id);},'已移除，可撤销'));
 }

 function unfinish(id,day){
   const t=find(id);
   modal('取消完成标记','<p>把 '+day+' 的「'+h(names(t))+'」放回待复习清单。后续已完成的记录保留，剩余次数会从最后完成日之后再排。</p>','取消并重排',
     ()=>change(p=>{const x=p.topics.find(y=>y.id===id);x.done=x.done.filter(v=>v.date!==day);},'已放回待复习清单'));
 }
 $('progress').onclick=()=>{
   const log=z.days.flatMap(d=>d.recorded.map(x=>({...x,t:find(x.id)})));
   modal('已完成 '+log.length+' 次','<div class="log">'+(log.map((s,i)=>'<div class="between wrap"><span><b>'+h(names(s.t))+'</b><br><small>'+s.date+'　'+O.when(s)+'</small></span><button type="button" data-back="'+i+'">取消完成</button></div>').join('')||
      '<p>学完一段，在当天的安排上点“已学完”。已完成的记录会在下次排程时保留。</p>')+'</div><p class="hint">练习顺序按实际完成日期计算。用“保存进度”下载可继续编辑的计划。</p>');
   for(const button of dialog.querySelectorAll('[data-back]'))button.onclick=()=>{
     const item=log[+button.dataset.back];unfinish(item.id,item.date);
   };
 };
 $('topics').onclick=e=>{
   const b=e.target.closest('button');if(!b)return;
   if(b.dataset.edit!=null)chapter('edit',z.p.topics[+b.dataset.edit]);
   if(b.dataset.more!=null)chapter('more',z.p.topics[+b.dataset.more]);
 };
 $('new').onclick=()=>chapter('new');
 $('add').onclick=()=>chapter();
 $('settings').onclick=settings;
 $('move').onclick=()=>{
   const p=z.p,now=current(),today=now.date>=p.start&&now.date<nextDate(p,C.horizon);
   const d=today?now.date:p.from;
   modal('从指定时间重排','<p>保留已完成记录，重新安排其他复习。之前没打勾的仍算待复习，原有的跳过和单日设置继续生效。</p>'+
     '<div class="two"><label class="field">从哪天起<input type="date" id="from" min="'+p.start+'" max="'+nextDate(p,C.horizon-1)+'" value="'+d+'" required></label>'+
     '<label class="field">最早时刻<input type="time" id="after" value="'+(today?now.after:p.after)+'" required></label></div>'+
     (today?'':'<p class="note">今天不在此计划的八周内，已保留原重排起点。</p>'),'重新安排',
     ()=>change(next=>{next.from=$('from').value;next.after=$('after').value;},'已保留完成记录并重排',C.dayIndex(p.start,$('from').value)));
   $('from').onchange=()=>{$('after').value=$('from').value===now.date?now.after:'00:00';};
 };
 function go(i){selected=Math.min(z.days.length-1,Math.max(0,i));draw();}
 $('strip').onclick=e=>{const b=e.target.closest('button');if(b)go(+b.dataset.day);};
 $('prev').onclick=()=>go(selected-7);
 $('next').onclick=()=>go(selected+7);
 $('first').onclick=()=>go(z.days.findIndex(d=>d.sessions.length));
 $('day').onclick=e=>{
   const b=e.target.closest('button');if(!b)return;
   const {skip,resume,finish,undo,earlier}=b.dataset,d=z.days[selected];
   try{
     if(skip)change(p=>p.topics.find(x=>x.id===skip).skip.push(d.date),'已跳过这天并重排该章');
     if(resume)change(p=>{
       const t=p.topics.find(x=>x.id===resume);t.skip=t.skip.filter(x=>x!==d.date);
     },'已恢复这个可用日期');
     if(finish)update(F.record(z,finish,d.date),'已完成一次，其他复习已更新');
     if(undo)unfinish(undo,d.date);
     if(earlier)go(z.days.findIndex(x=>x.sessions.some(s=>s.id===earlier)));
   }catch(err){reportError(err);}
 };
 $('undo').onclick=()=>{
   const prev=history.pop();if(!prev)return;
   z=F.solve(prev.p);sample=prev.sample;selected=prev.selected;
   paint();toast('已撤销上一步');
 };
 $('example').onclick=()=>modal('恢复虚构示例','<p>将替换当前计划和撤销历史。需要保留时请先保存进度。</p>','恢复示例',()=>update(F.solve(O.example()),'',0,true,false));
 $('save').onclick=()=>modal('保存当前进度',
   '<p>JSON 中包含章节、考试日、进度和可推断日程的忙碌区间。不包含原课表的地点或活动名。仅存到你选择的下载位置。</p>'+
   '<p class="note">下次用“打开计划”选择这个文件，先补记已学完的内容，再按实际日期重排。</p>',
   '保存 JSON',()=>download('复习计划-'+z.p.start+'.json',JSON.stringify({...z.p,example:sample},null,2),'application/json'));
 $('restore').onclick=()=>$('json').click();
 $('import').onclick=()=>$('busy').click();
 for(const type of ['json','busy'])$(type).onchange=async e=>{
   const f=e.target.files[0];e.target.value='';if(!f)return;
   const before=z;
   try{
     if(f.size>4*1024*1024)throw Error('文件过大，请选择单个计划或本学期的课表');
     let raw;
     try{raw=new TextDecoder('utf-8',{fatal:true}).decode(await f.arrayBuffer());}
     catch{throw Error('无法读取文件，请检查 UTF-8 编码');}
     if(z!==before||dialog.open)throw Error('计划已变化，请重新选择文件');
     if(type==='json'){
       let obj;
       try{obj=JSON.parse(raw);}catch{throw Error('请打开本工具保存的 JSON 进度文件');}
       const next=F.solve(obj);
       modal('打开 '+next.p.start+' 的计划',
         '<p>包含 '+next.p.topics.length+' 个章节，已完成 '+next.done+' 次。打开后会替换当前计划及撤销历史。</p>','打开计划',
         ()=>update(next,'已恢复进度',C.dayIndex(next.p.start,next.p.from),obj.example===true,false));
     }else{
       const x=C.importICS(raw,z.p.start);
       if(!x.count)throw Error('在 '+z.p.start+' 起的八周内没有读到有效占用时间。'+x.warnings.join('、'));
       const next=F.solve({...z.p,busy:x.busy,partial:!!(x.skipped||x.warnings.length)});
       modal('导入课表占用',
         '<p>八周内读取 '+x.count+' 个日程，合并为 '+x.busy.length+' 段忙碌时间。将替换上次导入的课表。仅保留时段，已完成记录不变。</p>'+
         (next.p.partial?'<p class="error">有 '+x.skipped+' 项未能完整识别。'+h(x.warnings.join('、'))+'。请对照原日历人工调整。</p><label class="check"><input type="checkbox" required>我会自行核对未解析的日程</label>':'')+
         '<p class="note">预计可安排 '+next.assigned+' 次，还缺 '+next.short+' 次。</p>','应用课表',()=>update(next,'已扣除课表占用'));
     }
   }catch(err){reportError(err);}
 };
 $('ics').onclick=()=>modal('导出待复习日历',
   '<p>将导出 '+z.assigned+' 段复习，默认标题统一为“复习时段”。不导出考试、未排下或已完成的内容。</p>'+
   '<label class="check"><input type="checkbox" id="include">事件中写明课程、章节、考试日期和复习轮次</label>'+
   '<label class="field">提醒<select id="alarm"><option value="">不加提醒</option><option value="5">提前 5 分钟</option><option value="10">提前 10 分钟</option><option value="30">提前 30 分钟</option></select></label>'+
   '<p class="note">时间按北京时区生成。建议导入单独的复习日历。每次下载会生成新的事件编号，重排后请先移除旧安排，以免重复。</p>',
   '下载 ICS',()=>download('复习日历-'+z.p.start+'.ics',O.calendar(z,$('include').checked,$('alarm').value===''?undefined:+$('alarm').value),'text/calendar;charset=utf-8'));
 $('text').onclick=()=>download('复习清单-'+z.p.start+'.txt',O.report(z));
 $('print').onclick=()=>window.print();
 $('help').onclick=()=>modal('如何安排复习',
   '<p>新建计划，按课程逐行添加章节。考试日可在起点后的八周内，每章设 1 至 8 次，最多 30 章。点章节可单独编辑，点“同科章节”可沿用考试日。</p>'+
   '<p>设每周可用时段，或从选课拼图导入 ICS 课表。只解析部分日历格式和时区。单日设置优先于每周模板，课表忙碌时间总会扣除。每日的休息时间仅约束日内相邻复习。</p>'+
   '<p>同章一天最多一次。先尽量排满，再优先安排靠前的轮次与优先级较高的章节，尽量分散复习并平衡日负荷。每次默认用相同的学习时长。考试当天不安排该科。</p>'+
   '<p>按顺序点“已学完”。某天无法学一章，可在该章上点“这天跳过”。打开计划时不会按系统时间自动删减任务，请补记完成进度，再从今天重排。</p>'+
   '<p class="note">页面只在当前标签中处理，无自动保存。进度 JSON、清单和打印件包含个人安排，分享前请检查。复习建议不预测记忆程度和考试分数。</p>');
 paint();
})();
