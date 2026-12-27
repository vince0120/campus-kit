'use strict';
(()=>{
 const {$,h,icon,midnight,date,pad,DAY,download,toast}=Kit;
 const R=AuditRules,X=ExamSheet,S=AuditSheet,A=AuditCompare,D=AuditSample,P=AuditProject;
 const T=AuditCopy,{tr,word,explain,short,stamp,count,week}=T;
 const btn=(id,label,cls='',disabled=false)=>'<button type="button" '+(id?'id="'+id+'" ':'')+'class="'+cls+'"'+(disabled?' disabled':'')+'>'+label+'</button>';
 const action=(key,label,cls='',disabled=false)=>'<button type="button" data-do="'+key+'" class="'+cls+'"'+(disabled?' disabled':'')+'>'+label+'</button>';
 const prompt=(name,text,attr='')=>'<label class="field">'+name+'<input '+attr+' value="'+h(text)+'"></label>';
 const area=(name,text,id,attributes='')=>'<label class="field">'+name+'<textarea id="'+id+'" '+attributes+'>'+h(text)+'</textarea></label>';
 const hint=text=>'<p class="hint">'+text+'</p>';
 const tag=(msg,k='')=>'<span class="badge '+k+'">'+msg+'</span>';
 const filePicker=(id,label,accept)=>'<label class="btn soft file">'+icon('upload')+label+'<input type="file" id="'+id+'" accept="'+accept+'"></label>';
 const texts={ics:'text/calendar;charset=utf-8',csv:'text/csv;charset=utf-8',tsv:'text/tab-separated-values;charset=utf-8',json:'application/json'};
 const saveText=(name,body)=>download('timetable-'+name,body,texts[name.split('.').at(-1)]);
 const box=$('modal');
 let state,x,screen='issues',byWeek=0,selected='',page=0,visible=[],modalEpoch=0;
 const picked=new Set(),pageSize=9;
 const cursors=new Map();
 const isChange=r=>!['same','plan'].includes(r.kind);
 const changed=r=>['title','room','time','moved'].includes(r.kind);
 const flags=r=>r.flag&&!(r.kind==='same'&&r.r?.duplicate&&!r.l?.duplicate&&r.l?.clash===undefined);
 const issue=r=>isChange(r)||flags(r);
 const sample=()=>{
   const d=D.demo(T.en());
   return {source:d.source,input:d.input,cal:d.cal,name:'Campus.tsv',targetName:'Mobile.ics',edits:new Map(),demo:true};
 };
 function open(title,content,buttons='',style=''){
   ++modalEpoch;
   $('content').oninput=null;
   $('dlgTitle').textContent=title;$('content').innerHTML=content;$('buttons').innerHTML=buttons;
   $('error').hidden=true;box.className=style;
   if(!box.open)box.showModal();
   box.scrollTop=0;
 }
 function close(){
   ++modalEpoch;
   if(box.open)box.close();
   $('content').replaceChildren();$('buttons').replaceChildren();
 }
 $('close').onclick=close;
 box.addEventListener('cancel',e=>{e.preventDefault();close();});
 function alertUser(e){
   const target=box.open?$('error'):$('notice');
   target.textContent=explain(e);target.hidden=false;
   target.scrollIntoView({block:'nearest'});
 }
 function safe(fn){
   return async(...args)=>{
     const id=modalEpoch;
     $('error').hidden=true;$('notice').hidden=true;
     try{await fn(...args);}catch(e){if(id===modalEpoch)alertUser(e);}
   };
 }
 function apply(next,focus=''){
   const data=A.analyze(next.source,next.cal,next.input,next.edits);
   state=next;x=data;
   picked.clear();byWeek=0;$('find').value='';page=0;selected='';
   screen=focus?'sources':data.raw.pending?'sources':data.loaded&&data.rows.some(issue)?'issues':'all';
   if(focus){selected=focus;cursors.set('focus',focus);}
   close();paint();
 }
 function inputTag(label,name,n,side){
   return '<span class="fileIcon '+side+'">'+icon('grids',19)+'</span><span class="fileLabel"><small>'+label+
     '</small><b>'+h(name)+'</b></span><span class="tot">'+n+'</span>';
 }
 function warnings(){
   const list=[];
   const partial=(data,side)=>{
     const lost=[];
     if(data.skipped)lost.push(tr('无法展开 ','Unsupported ')+data.skipped);
     if(data.excluded)lost.push(tr('全天或跨日 ','All-day or overnight ')+data.excluded);
     if(data.missingName)lost.push(tr('无标题 ','Untitled ')+data.missingName);
     if(data.warnings)lost.push(tr('解析警告 ','Warnings ')+data.warnings);
     if(lost.length)list.push(side+' · '+lost.join(' · '));
   };
   partial(x.raw,word('first'));partial(x.other,word('second'));
   if(x.raw.pending)list.push(action('sources',tr('原表有 '+x.raw.pending+' 条待核对 →','Review '+x.raw.pending+' source entries →'),'link'));
   if(x.raw.ignored)list.push(action('sources',tr('已手动忽略 '+x.raw.ignored+' 条','Manually ignored '+x.raw.ignored),'link'));
   const notes=state.source.notes;
   if(notes?.formulas||notes?.hidden||notes?.hiddenCols||notes?.large)list.push(tr('已读隐藏内容或公式缓存，请核对原表和长编号。','Verify hidden data, cached formulas and long numbers against the sheet.'));
   if(x.unmatched.length)list.push(action('settings',tr('调课没有对应课程，检查第 ','Change with no class. Check line ')+x.unmatched.map(r=>r.line).join(', '),'link'));
   if(x.unused.length)list.push(action('settings',tr('未用到的课名对应 ','Unused name mappings ')+x.unused.length,'link'));
   if(!x.expected.length)list.push(tr('本学期未读到有效课程，请检查开学日、表头和周数。','No classes in range. Check the start date, headers and term length.'));
   if(x.loaded&&!x.actual.length)list.push(tr('日历在该学期没有可用记录。请检查日期和文件，不能据此批量补课。','No usable calendar entries in range. Verify dates before attempting repairs.'));
   if(x.partialSource||x.partialOther)list.push(tr('当前对照不完整，暂停导出补充日历。','Partial results. Repair export disabled.'));
   $('warnings').hidden=!list.length;
   $('warnings').innerHTML=list.map(v=>'<div>'+v+'</div>').join('');
 }
 function bar(){
   const chosen=$('weeks').scrollLeft;
   const weeks=Array.from({length:x.cfg.weeks},(_,i)=>({n:i+1,a:0,b:0,d:0}));
   for(const e of x.expected)weeks[Math.floor((e.start-x.cfg.first)/(7*DAY))].a++;
   for(const e of x.actual)weeks[Math.floor((e.start-x.cfg.first)/(7*DAY))].b++;
   for(const row of x.rows)if(issue(row))weeks[row.week-1].d++;
   const maximum=Math.max(1,...weeks.flatMap(w=>[w.a,w.b]));
   const bar=(n,k)=>'<i class="'+k+'" style="height:'+Math.round(100*n/maximum)+'%"></i>';
   $('key').innerHTML='<span class="withDot">'+word('first')+'</span>'+(x.loaded?'<span class="withDot blue">'+word('second')+'</span>':'')+
     '<span class="withDot orange">'+tr('需核对','Check')+'</span>'+btn('allWeeks',tr('全部周','All weeks'),byWeek?'link':'soft');
   $('weeks').innerHTML=weeks.map(({n,a,b,d})=>{
     const label=week(n)+' · '+short(date(x.cfg.first+(n-1)*7*DAY))+' · '+word('first')+' '+a+
       (x.loaded?' · '+word('second')+' '+b:'')+' · '+word('review')+' '+d;
     return '<button title="'+label+'" aria-label="'+label+'" aria-pressed="'+(byWeek===n)+'" data-week="'+n+'">'+
       '<span class="bars">'+bar(a,'a')+(x.loaded?bar(b,'b'):'')+'</span>'+
       '<span class="wLabel">'+tr(n+' 周','W'+n)+(d?'<b>'+d+'</b>':'')+'</span></button>';
   }).join('');
   $('weeks').scrollLeft=chosen;
 }
 function paint(){
   $('demo').hidden=!state.demo;
   $('demo').textContent=state.demo&&state.custom?tr('示例课表','Sample timetable'):tr('示例','Demo');
   $('sub').textContent=state.demo&&!state.custom&&x.actual.length===28&&x.expected.length===28&&x.counts.missing&&x.counts.extra?
     tr('两边都是 28 次课，日历里却少了一节。点开差异，找到漏掉的那次课。','Both lists have 28 classes. One is still missing. Follow the dates back to the source.'):
     tr('核对周次、时间和教室。查看每次课来自哪一行，只补确定漏掉的课。','Check weeks, times and rooms. Trace classes to the source and add only verified gaps.');
   $('reset').textContent=tr('重置示例','Reset demo');
   if(!state.demo)$('reset').textContent=tr('清空','Clear');
   $('official').innerHTML=inputTag(word('first'),state.name,count(x.expected.length),'a');
   $('actual').innerHTML=inputTag(word('second'),x.loaded?state.targetName:tr('选择 .ics 日历','Choose an .ics file'),x.loaded?count(x.actual.length):'＋','b');
   $('settings').innerHTML='<span>'+word('settings')+' ↗</span><small>'+x.cfg.start+' · '+tr(x.cfg.weeks+' 周',x.cfg.weeks+' weeks')+' · UTC+8</small>';
   $('save').querySelector('span').textContent=word('save')+(picked.size?' ('+picked.size+')':'');
   bar();warnings();renderList();
 }

 function filterName(k,n){
   return '<button data-filter="'+k+'" class="'+(screen===k?'primary':'')+'" aria-pressed="'+(screen===k)+'">'+word(k)+' <span>'+n+'</span></button>';
 }
 const clip=s=>s.length>88?s.slice(0,86)+'…':s;
 const subject=e=>h(e.title||tr('无标题','Untitled'));
 const rowTag=r=>{
   const duplicate=r.r?.duplicate||r.l?.duplicate;
   if(duplicate&&(r.kind==='same'||r.kind==='extra'))return tag(word('duplicate'),'warn');
   if(r.kind==='same'&&r.flag||r.kind==='plan'&&r.flag)return tag(word('conflict'),'warn');
   return tag(word(r.kind),['same','plan'].includes(r.kind)?'':r.kind==='missing'?'miss':r.kind==='extra'?'extra':'warn');
 };
 const noteTag=s=>s.problem?tag(word('review'),'warn'):s.ignored?tag(word('ignored'),'neutral'):tag(s.edited?word('fixed'):word('parsed'));
 function summaryText(r){
   const e=r.l||r.r;
   if(r.kind==='room')return h((e.location||'—')+' → '+(r.r.location||'—'));
   if(r.kind==='moved')return stamp(r.r.date)+' → '+stamp(e.date);
   if(r.kind==='time')return R.label(e)+' / '+R.label(r.r);
   if(r.kind==='title')return h(e.title+' / '+r.r.title);
   return R.label(e)+(e.location?' · '+h(e.location):'');
 }
 function renderList(){
   const src=screen==='sources';
   const term=R.key($('find').value);
   const match=e=>e&&R.key(e.title+' '+e.location+' '+e.date+' '+short(e.date)+' '+e.source+' '+R.label(e)).includes(term);
   const subset=x.rows.filter(r=>(!byWeek||byWeek===r.week)&&(!term||match(r.l)||match(r.r)));
   const filters={issues:subset.filter(issue),missing:subset.filter(r=>r.kind==='missing'),
     changed:subset.filter(changed),extra:subset.filter(r=>r.kind==='extra'),all:subset};
   const entries=(x.raw.list||[]).filter(e=>!term||R.key(e.id+' '+e.raw+' '+e.fields.map(f=>f.title+' '+f.room).join(' ')).includes(term));
   if(x.raw.list)filters.sources=entries;
   const title=src?tr('逐条核对原表','Check source entries'):(byWeek?week(byWeek)+' · ':'')+(x.loaded?tr('课表与日历','Comparison'):tr('上课清单','Class list'));
   $('listTitle').textContent=title;
   $('filters').innerHTML=Object.keys(filters).filter(k=>x.loaded||['all','sources'].includes(k)||k==='issues'&&filters.issues.length).map(k=>filterName(k,filters[k].length)).join('');
   const data=filters[screen]||[];
   const n=filters.all.length-filters.missing.length-filters.extra.length;
   $('logic').hidden=src||!x.loaded;
   $('logic').textContent=tr('两边配对的 '+n+' 次各占一行。另有 '+filters.missing.length+' 次仅在课表，'+filters.extra.length+' 次仅在日历。',
     n+' paired · '+filters.missing.length+' timetable only · '+filters.extra.length+' calendar only. Each pair shares a row.');
   if(screen==='issues')data.sort((a,b)=>(a.kind==='missing'?0:1)-(b.kind==='missing'?0:1));
   if(src)data.sort((a,b)=>Number(!!b.problem)-Number(!!a.problem));
   visible=data;
   const ident=r=>src?r.id:'e'+r.id;
   const index=data.findIndex(r=>ident(r)===selected);
   if(cursors.has('focus')){
     page=Math.max(0,Math.floor(index/pageSize));cursors.delete('focus');
   }
   const pages=Math.ceil(data.length/pageSize);
   page=Math.max(0,Math.min(pages-1,page));
   const start=page*pageSize,part=data.slice(start,start+pageSize);
   const active=part.find(r=>ident(r)===selected)||part[0];
   selected=active?ident(active):'';
   $('list').innerHTML=part.map((r,i)=>{
     const e=r.l||r.r;
     const line=src?'<span class="when"><b>'+h(r.id)+'</b><small>'+count(r.events.length)+'</small></span>'+
       '<span class="subject"><b>'+h(r.fields[0].title||clip(r.raw))+'</b><small>'+h(r.problem?explain(r.problem):clip(r.raw.replace(/\s+/g,' ')))+'</small></span>'+noteTag(r):
       '<span class="when"><b>'+stamp(e.date)+'</b><small>'+week(r.week)+'</small></span>'+
       '<span class="subject"><b>'+(picked.has(r.id)?'✓ ':'')+subject(e)+'</b><small>'+summaryText(r)+'</small></span>'+rowTag(r);
     return '<button class="record" aria-pressed="'+(r===active)+'" data-row="'+(start+i)+'">'+line+'<span aria-hidden="true">›</span></button>';
   }).join('')||'<div class="empty">'+hint(term?tr('没有匹配的记录。','No matching records.'):x.partialSource||x.partialOther?
     tr('已读取的部分没有这类记录，请检查未处理的内容。','No matching rows in the readable portion. Review incomplete data.'):
     tr('这个范围内没有这类记录。','No entries in this range.'))+action('resetFilter',tr('查看全部','Show all'),'soft')+'</div>';
   $('pages').innerHTML=(src?hint(tr('原表涵盖整个学期。','Source spans the full term.')):'')+(pages>1?
     '<div class="row">'+action('prev',tr('上一页','Back'),'',page===0)+'<span>'+pad(page+1)+' / '+pages+'</span>'+action('next',tr('下一页','Next'),'',page+1>=pages)+'</div>':'');
   $('pages').hidden=!$('pages').innerHTML;
   $('detail').innerHTML=active?(src?sourcePanel(active):eventPanel(active)):emptyDetail();
 }
 function emptyDetail(){
   return '<h2>'+word('settings')+'</h2>'+hint(x.cfg.start+' – '+date(x.cfg.stop-DAY))+
     hint(tr('检查学期范围，或者换一个筛选条件。','Check the term or try another filter.'))+action('settings',word('settings'),'soft');
 }
 function sourceCard(s,compact=false){
   const raw='<div class="raw"><div class="between"><b>'+tr('原表 ','Source ')+h(s.id)+'</b>'+
     (s.axis?'<small>'+tr('节次 ','Period ')+h(s.axis)+'</small>':noteTag(s))+'</div><pre>'+h(s.raw)+'</pre></div>';
   const inherited=s.inherited?.length?hint(tr('沿用竖向合并的列 ','Inherited merged columns ')+h(s.inherited.join(', '))):'';
   const explanation=s.problem?'<p class="error">'+h(explain({code:s.problem,where:s.where}))+'</p>':'';
   const detail=s.rows.map((row,i)=>{
     const active=s.events.filter(e=>e.title===row.title&&e.location===row.location&&
       (e.start-midnight(date(e.start)))/60000===row.from&&row.weeks.includes(e.week)&&
       (Kit.weekday(date(e.start))||7)===row.weekday);
     return '<div class="traced">'+(s.rows.length>1?'<b>'+h(row.title)+'</b>':'')+
       hint(h(s.fields[i].weeks)+' → '+tr('教学周 ','Weeks ')+row.weeks.join(', '))+
       '<div class="dots">'+Array.from({length:x.cfg.weeks},(_,k)=>{
         const w=k+1;
         return '<span class="'+(row.weeks.includes(w)?'on':'')+'">'+w+'</span>';
       }).join('')+'</div>'+
       (compact?'':hint(Kit.time(row.from)+'–'+Kit.time(row.to)+' · '+h(row.location||'—')+'<br>'+tr('调课前 ','Before changes ')+[...new Set(active.map(e=>short(date(e.start))))].join(' / ')))+'</div>';
   }).join('');
   return raw+inherited+explanation+detail;
 }
 function sourcePanel(s){
   const moved=x.changed.filter(m=>m.before.source===s.id);
   return '<div class="between"><h2>'+tr('来源核对','Check entry')+'</h2>'+noteTag(s)+'</div>'+
     sourceCard(s)+moved.map(m=>hint(stamp(date(m.before.start))+' → '+(m.after?stamp(date(m.after.start))+' '+R.label(m.after):tr('停课','Cancelled')))).join('')+
     '<div class="actions">'+action('edit',tr('修订这一格','Edit entry'),'primary')+
     (s.ignored?'':action('ignore',tr('忽略这一格','Ignore'),'link danger'))+
     (s.edited?action('restore',tr('恢复原始内容','Restore original'),'link'):'')+'</div>'+
     (s.ignored?hint(tr('这一条没有计入课表。','This item is excluded.')):'');
 }
 function eventTile(label,e,style){
   return '<div class="eventTile '+style+'"><b>'+label+'</b>'+(e?
     '<strong>'+subject(e)+'</strong><span>'+stamp(e.date)+' · '+R.label(e)+'</span><span>'+h(e.location||tr('未写教室','No room'))+'</span>':
     '<span>'+tr('未找到对应记录','No matching entry')+'</span>')+'</div>';
 }
 function eventPanel(r){
   const s=x.raw.list?.find(s=>s.id===r.l?.source);
   const instructions={
     missing:tr('对照学校原表和临时调课通知。确认日历确实漏了这节课，再添加。','Check the original timetable and announcements before adding this class.'),
     extra:tr('核对是否为额外活动或旧课。工具不会替你删除日程。','Check whether this is a personal event or an outdated class. Nothing is deleted.'),
     room:tr('请根据教务通知在现有日历中核对教室。','Verify the room before editing your calendar.'),
     time:tr('当天只剩这一对同名课程。请核对起止时间和地点。','One remaining pair shares a date and title. Check both times and rooms.'),
     moved:tr('日历仍保留调课前的时段。确认后请在原日历手动修改。','The calendar still uses the old time. Check the move and edit the original event.'),
     title:tr('同一时间只剩这两条，课名不同。是同一门课时，可在学期设置里指定课名对应。','Different titles share a time. If they refer to the same class, set a title mapping.'),
     plan:tr('添加期内的课程日历，查看漏课、重课和改期。','Add your course calendar to check gaps, duplicates and changes.'),
     same:tr('这两条的时间、课名和教室在当前规则下相符。','Times, titles and rooms agree under the current rules.')
   };
   const trouble=[r.l,r.r].map((e,j)=>{
     if(!e||e.clash===undefined)return '';
     const other=(j?x.actual:x.expected).find(item=>item.seq===e.clash);
     return (j?word('second'):word('first'))+' · '+(e.duplicate?word('duplicate'):word('conflict'))+' · '+subject(other)+' '+R.label(other);
   }).filter(Boolean);
   if(r.collision)trouble.push(tr('现有日程重叠 ','Calendar overlaps ')+subject(r.collision)+' '+R.label(r.collision));
   const names=r.r&&x.names.get(R.key(r.r.title))?hint(tr('已使用手动课名对应。','Manual name mapping in use.')):'';
   const pick=r.safe&&!x.patchBlocked?action('pick',word(picked.has(r.id)?'remove':'add'),picked.has(r.id)?'soft':'primary'):'';
   const original=r.l?.original?hint(tr('由 ','Moved from ')+stamp(date(r.l.original.start))+' · '+R.label(r.l.original)+(T.en()?'':' 调入')):'';
   return '<div class="between wrap"><h2>'+tr('逐次对照','Class details')+'</h2>'+rowTag(r)+'</div>'+
     '<div class="sideBySide">'+eventTile(word('first'),r.l,'a')+(x.loaded?eventTile(word('second'),r.r,'b'):'')+'</div>'+
     original+names+(trouble.length?'<p class="error">'+trouble.join('<br>')+'</p>':'')+hint(instructions[r.kind])+
     (s?sourceCard(s,true):hint(h([r.l?.source,r.r?.source].filter(Boolean).join(' / '))))+
     '<div class="actions">'+pick+(s?action('edit',tr('修订原表','Edit entry'),'link'):'')+
     (!x.loaded?action('calendar',tr('对照日历','Add calendar'),'soft'):'')+(r.kind==='title'?action('settings',word('settings'),'soft'):'')+'</div>'+
     (picked.size?'<div class="between pickLine"><b>'+tr('待补 ','Selected ')+count(picked.size)+'</b>'+action('save',tr('导出 →','Export →'),'link')+'</div>':'')+
     action('backList',tr('↑ 返回列表','↑ Back to list'),'link compactOnly');
 }

 function termFields(input,compact=false){
   const {weeks,start,even,bells,moves,alias}=input;
   return '<div class="termfields">'+prompt(tr('第 1 周周一','Week 1 Monday'),start,'type="date" id="start"')+
     prompt(tr('教学周','Weeks'),weeks,'type="number" min="1" max="32" step="1" id="length"')+
     '<label class="field">'+tr('第 1 周算作','Week 1 is')+'<select id="parity"><option value="odd">'+tr('单周','Odd')+'</option>'+
     '<option value="even"'+(even?' selected':'')+'>'+tr('双周','Even')+'</option></select></label></div>'+
     '<details class="fold"'+(compact?'':' open')+'><summary>'+tr('节次时刻表 · 请按学校作息核对','Bell schedule · verify campus times')+'</summary>'+
     area(tr('每节一行，第 1 行代表第 1 节。直接写时刻的课不受影响。','One line per period from 1. Clock times stay unchanged.'),bells,'bells','rows="5" maxlength="2000" spellcheck="false"')+'</details>'+
     '<details class="fold"'+(moves?' open':'')+'><summary>'+tr('调休、停课和补课','Moves and cancellations')+'</summary>'+
     hint(tr('每行用竖线分隔，填原日期、目标日期或「休」，再选填课名、新时段和新教室。课名留空会影响当天全部课程，目标日原有课程保留。每行都按原表处理，不连锁移动。','Separate original date, target date or off, optional title, new time and new room with |. Blank title affects all classes that day. Existing classes on the target day stay. Moves use the original schedule.'))+
     area(tr('原日期 | 目标 | 课名 | 时间 | 教室','From | To | Course | Time | Room'),moves,'moves','rows="3" maxlength="8000" placeholder="2027-03-04 | off&#10;2027-03-16 | 2027-03-20&#10;2027-03-29 | 2027-03-29 | Lab | 3-4 | A301"')+'</details>'+
     '<details class="fold"'+(alias?' open':'')+'><summary>'+tr('同一门课的不同名称','Equivalent course names')+'</summary>'+
     hint(tr('仅在你确定是同一门课时使用。每行填日历中的完整名称、竖线和课表名称，整学期生效。','Use only for the same course. Enter the calendar title, a vertical bar and the timetable title. Applies to the entire term.'))+
     area(tr('日历课名 | 课表课名','Calendar title | Timetable title'),alias,'alias','rows="2" maxlength="8000" placeholder="MATH 101 | Calculus"')+'</details>';
 }
 const readSettings=()=>({start:$('start').value,weeks:Number($('length').value),even:$('parity').value==='even',
   bells:$('bells').value,moves:$('moves').value,alias:$('alias').value});
 const changesNotice=()=>picked.size?'<div class="note">'+tr('重新计算会清空本次勾选的补课项。','Recalculating clears the selected repair items.')+'</div>':'';
 function settings(){
   open(word('settings'),changesNotice()+hint(tr('本学期按北京时间 UTC+8 逐日展开。确认学校的周次与作息后再对照。','Term dates use fixed UTC+8. Check the week numbering and period times.'))+
     termFields(state.input)+'<div id="movePreview"></div>',btn('showMoves',tr('预览调课','Preview moves'))+btn('update',tr('重新核对','Recalculate'),'primary'),'medium');
   $('showMoves').onclick=safe(()=>{
     const d=A.analyze(state.source,state.cal,readSettings(),state.edits);
     const n=d.expected.filter(v=>v.clash!==undefined).length;
     $('movePreview').innerHTML=hint(tr('涉及 ','Affected ')+count(d.changed.length)+' · '+word('conflict')+' '+count(n))+
       d.unmatched.map(v=>'<p class="error">'+tr('未匹配调课行 ','No class for line ')+v.line+'</p>').join('')+
       '<div class="miniLog">'+d.changed.map(v=>'<p>'+subject(v.before)+' · '+stamp(date(v.before.start))+' → '+
         (v.after?stamp(date(v.after.start))+' '+R.label(v.after)+' '+h(v.after.location):tr('停课','Off'))+'</p>').join('')+'</div>';
     $('movePreview').scrollIntoView({block:'nearest'});
   });
   $('content').oninput=()=>{if($('movePreview'))$('movePreview').replaceChildren();};
   $('update').onclick=safe(()=>apply({...state,input:readSettings(),custom:true}));
 }
 function defaults(){
   const t=date(),y=Number(t.slice(0,4)),m=Number(t.slice(5,7));
   const first=m===1?(y-1)+'-09-01':m<=7?y+'-03-01':y+'-09-01';
   const start=Kit.addDay(first,-((Kit.weekday(first)+6)%7));
   return {start,weeks:18,even:false,bells:D.bells,moves:'',alias:''};
 }
 const readText=async(file,mb)=>{
   R.check(file.size<=mb*1048576,'big');
   return X.decode(new Uint8Array(await file.arrayBuffer())).replace(/^\uFEFF/,'');
 };
 async function readICS(file){
   R.check(/\.ics$/i.test(file.name),'icsOnly');
   const text=await readText(file,3);
   R.check(/^BEGIN:VCALENDAR\s*$/im.test(text)&&/^END:VCALENDAR\s*$/im.test(text),'calendar');
   return text;
 }
 function chooseCalendar(){
   open(word('second'),changesNotice()+
     (state.demo?'<p class="note">'+tr('正在使用示例课表。若你有自己的课表，请先导入。','You are comparing with the sample timetable. Import your own timetable first if available.')+'</p>':'')+
     hint(tr('请从日历软件导出课程日历，只在本机选择一个 .ics。若下载的是 ZIP，请先解压。系统日历不会被直接修改。','Export the course calendar and choose one .ics file. Extract any ZIP first. Your system calendar will not be modified.'))+
     '<div class="actions">'+filePicker('calendarFile',tr('选择日历','Choose calendar'),'.ics')+btn('sourceFromCal',word('load'))+'</div><div id="choice" class="hint"></div>'+
     hint(tr('日历若包含其他活动，也会出现在「仅日历」中。只对比所选学期，当前时区为 UTC+8。','Other calendar entries may appear as extras. Only events in this term are checked, at UTC+8.')),
     (x.loaded?btn('removeCalendar',tr('移除日历','Detach calendar'),'link danger'):'')+btn('acceptCalendar',tr('开始对照','Compare'),'primary',true));
   $('sourceFromCal').onclick=load;
   let ticket=0,value=null;
   $('calendarFile').onchange=safe(async e=>{
     const f=e.target.files[0],seq=++ticket,epoch=modalEpoch;
     $('acceptCalendar').disabled=true;$('choice').textContent='';
     if(!f)return;
     const text=await readICS(f);
     if(epoch!==modalEpoch||seq!==ticket)return;
     const preview=A.calendar(text,x.cfg);
     $('choice').textContent=f.name+' · '+count(preview.events.length);
     value={cal:text,targetName:f.name};$('acceptCalendar').disabled=false;
   });
   $('acceptCalendar').onclick=safe(()=>apply({...state,...value,custom:true,demo:state.demo}));
   if($('removeCalendar'))$('removeCalendar').onclick=safe(()=>apply({...state,cal:null,targetName:'',custom:true}));
 }
 function templateButtons(){
   return '<div class="actions">'+btn('listTemplate',tr('明细 TSV','List TSV'),'link')+btn('gridTemplate',tr('周表 TSV','Grid TSV'),'link')+
     btn('calTemplate',tr('示例 ICS','Demo ICS'),'link')+'</div>';
 }
 function templates(){
   const d=()=>D.demo(T.en());
   $('listTemplate').onclick=()=>saveText('list.tsv','\ufeff'+d().tsv);
   $('gridTemplate').onclick=()=>saveText('grid.tsv','\ufeff'+D.grid(T.en()));
   $('calTemplate').onclick=()=>saveText('mobile.ics',d().cal);
 }
 function load(){
   const init=state.demo?defaults():{...state.input,moves:'',alias:''};
   let ticket=0,data,book,name='',secondary=null,secondaryTicket=0,busy=false,fixture=false;
   open(word('load'),(state.demo?'':hint(tr('确认后将替换当前课表和日历。新表不会沿用之前的调课和课名对应。','Applying replaces both inputs. Previous moves and title mappings will be cleared.')))+
     '<div class="actions">'+filePicker('sheetFile',tr('选择学校课表','Choose timetable'),'.xlsx,.csv,.tsv,.txt,.ics,.json')+
     '<small>XLSX · TSV · CSV · ICS · JSON</small></div>'+
     '<details class="fold" id="pasteBox"><summary>'+tr('从 Excel 粘贴或下载模板','Paste cells or get templates')+'</summary>'+
     hint(tr('明细表每行一条课，表头用课程名称、星期、节次（或时间）、周次、教室。周视图首列填节次，列名写星期。每格用「课名|周次|教室」，多门课用分号分开。','For lists use Course, Day, Periods or Time, Weeks, Room. Grids start with periods and weekday headers. Put Course|Weeks|Room in each cell, separating classes with semicolons.'))+
     area(tr('连表头一起粘贴','Paste with headers'),'','paste','maxlength="4000000" rows="4" placeholder="Course&#9;Day&#9;Time&#9;Weeks&#9;Room"')+
     '<div class="actions">'+btn('useText',tr('读取粘贴内容','Read pasted data'),'soft')+btn('loadGrid',tr('填入周表示例','Try grid example'),'link')+'</div>'+
     templateButtons()+'</details>'+
     '<div id="preview" class="stack" aria-live="polite"></div>'+
     '<div id="setup" class="stack"><p class="hint">'+tr('下方日期和节次为示例值，请按校历核对。固定使用 UTC+8。','Verify these example dates and period times against your school calendar. Fixed UTC+8.')+'</p>'+
     termFields(init,true)+'</div>'+
     '<div class="actions">'+filePicker('otherFile',tr('另选现有日历（可选）','Add calendar (optional)'),'.ics')+
     '<span id="otherInfo" class="hint"></span>'+btn('removeOther',tr('移除','Remove'),'link')+'</div>'+
     hint(tr('XLSX 只读取所选工作表，公式只使用缓存。旧版 .xls 请先另存为 .xlsx。JSON 存档可恢复表格修订和学期设置，需重新选择日历。','One XLSX sheet and cached formula values only. Convert .xls to .xlsx first. A JSON backup restores sheet edits and term settings. Select calendars again.')),
     btn('use',tr('确认并核对','Apply and check'),'primary',true),'medium');
   const epoch=modalEpoch;
   const fresh=seq=>seq===ticket&&epoch===modalEpoch;
   function ready(){
     $('use').disabled=!data||busy;
     $('removeOther').hidden=!secondary&&!busy;
   }
   function invalidate(){
     ++ticket;data=null;$('setup').hidden=false;$('preview').replaceChildren();ready();
     if(fixture){
       fixture=false;
       $('setup').innerHTML='<p class="hint">'+tr('请核对开学日和作息，时区为 UTC+8。','Verify dates and times in UTC+8.')+'</p>'+termFields(init,true);
       if(secondary?.demo)$('removeOther').click();
     }
   }
   function preview(source,restored=null){
     data={source,restored};
     const region=$('structure')||$('preview');
     if(source.ics!==undefined){
       region.innerHTML='<p class="note">'+h(name)+' · ICS</p>';
     }else{
       region.innerHTML='<p class="hint">'+h(name)+' · '+(restored?tr('存档 · ','Backup · '):'')+
         (source.type==='grid'?tr('周视图','Grid'):tr('明细表','List'))+
         tr(' · 表头在第 '+source.header+' 行。共 '+source.entries.length+' 条，请确认选择。',' · Header line '+source.header+'. Check '+source.entries.length+' entries.')+'</p>'+
         '<div class="miniLog">'+source.entries.slice(0,3).map(e=>'<p><b>'+h(e.id)+'</b>　'+h(clip(e.raw.replace(/\s+/g,' ')))+'</p>').join('')+'</div>';
     }
     $('setup').hidden=!!restored;
     if(restored)region.innerHTML+=hint(restored.input.start+' · '+restored.input.weeks+tr(' 周',' weeks'));
     ready();
   }

   function tableView(raw){
     const region=$('tableFields')||$('preview');
     const headers=S.headers(raw);
     R.check(headers.length,'header');
     region.innerHTML='<label class="field">'+tr('选择表头，表头之前的行不纳入对照','Choose header. Earlier rows are excluded.')+
       '<select id="heading">'+headers.slice(0,80).map(v=>'<option value="'+v.index+'">'+v.line+' · '+h(v.label)+'</option>').join('')+
       '</select></label><div class="stack" id="structure"></div>';
     const choose=()=>{
       data=null;ready();$('structure').replaceChildren();
       preview(S.records(raw,Number($('heading').value)));
     };
     $('heading').onchange=safe(choose);choose();
   }
   function bookView(){
     const first=Math.max(0,book.sheets.findIndex(s=>!s.hidden));
     $('preview').innerHTML='<label class="field">'+tr('工作表 · 仅此一张','Worksheet · only this sheet')+
       '<select id="sheet">'+book.sheets.map((s,i)=>'<option value="'+i+'"'+(i===first?' selected':'')+'>'+
       h(s.name)+(s.hidden?tr('（隐藏）',' (hidden)'):'')+'</option>').join('')+'</select></label><div class="stack" id="tableFields"></div>';
     const selectSheet=async()=>{
       const seq=++ticket;data=null;ready();
       $('tableFields').textContent=tr('正在读取…','Reading…');
       try{
         const raw=await book.read(Number($('sheet').value));
         if(!fresh(seq))return;
         $('tableFields').replaceChildren();tableView(raw);
       }catch(e){if(fresh(seq)){$('tableFields').replaceChildren();throw e;}}
     };
     $('sheet').onchange=safe(selectSheet);
     return selectSheet();
   }
   $('sheetFile').onchange=safe(async e=>{
     invalidate();
     const seq=ticket,f=e.target.files[0];
     $('paste').value='';$('pasteBox').open=false;
     if(!f)return;
     name=f.name;
     try{
       if(/\.xlsx$/i.test(name)){
         const wb=await X.workbook(f);
         if(!fresh(seq))return;
         book=wb;return bookView();
       }
       if(/\.json$/i.test(name)){
         const restore=P.restore(await readText(f,12));
         if(fresh(seq)){name=restore.name;preview(restore.source,restore);}
         return;
       }
       if(/\.ics$/i.test(name)){
         const ics=await readICS(f);
         if(fresh(seq))preview({ics});
         return;
       }
       R.check(/\.(csv|tsv|txt)$/i.test(name),'file');
       const raw=X.delimited(await readText(f,4),/\.csv$/i.test(name)?',':'');
       if(fresh(seq))tableView(raw);
     }catch(e){if(fresh(seq))throw e;}
   });
   const parsePaste=()=>{
     invalidate();
     $('sheetFile').value='';
     name=tr('粘贴的课表','Pasted table');
     const value=$('paste').value;
     if(/^BEGIN:VCALENDAR\s*$/im.test(value))preview({ics:value});else tableView(X.delimited(value));
   };
   $('paste').oninput=()=>{invalidate();$('sheetFile').value='';};
   $('useText').onclick=safe(parsePaste);
   $('loadGrid').onclick=safe(()=>{
     $('paste').value=D.grid(T.en());parsePaste();
     $('setup').innerHTML=termFields(D.demo(T.en()).input,true);
     fixture=true;
     if(!secondary&&!busy){
       secondary={cal:D.demo(T.en()).cal,targetName:'Mobile.ics',demo:true};
       ++secondaryTicket;$('otherFile').value='';$('otherInfo').textContent=secondary.targetName;ready();
     }
   });
   $('otherFile').onchange=safe(async e=>{
     const seq=++secondaryTicket,f=e.target.files[0];
     secondary=null;busy=!!f;$('otherInfo').textContent='';ready();
     if(!f)return;
     try{
       const cal=await readICS(f);
       if(epoch!==modalEpoch||seq!==secondaryTicket)return;
       secondary={cal,targetName:f.name};$('otherInfo').textContent=f.name;
     }finally{
       if(epoch===modalEpoch&&seq===secondaryTicket){busy=false;ready();}
     }
   });
   $('removeOther').onclick=()=>{++secondaryTicket;busy=false;secondary=null;$('otherInfo').textContent='';$('otherFile').value='';ready();};
   $('use').onclick=safe(()=>{
     R.check(data&&!busy,'update');
     const next=data.restored||{name,source:data.source,edits:new Map(),input:readSettings(),demo:false};
     apply({...next,cal:secondary?.cal??null,targetName:secondary?.targetName||'',demo:fixture,custom:fixture});
   });
   templates();ready();
 }
 function editEntry(item){
   let fields=item.fields.map(v=>({...v}));
   const render=()=>{
     $('editRows').innerHTML=fields.map((f,i)=>'<section class="courseRow">'+
       '<div class="between"><b>'+tr('课程 ','Course ')+(i+1)+'</b>'+
       (fields.length>1?'<button type="button" class="link danger" data-cut="'+i+'">'+tr('移除','Remove')+'</button>':'')+'</div>'+
       '<div class="editFields">'+[
         ['title',tr('课名','Course'),128],['room',tr('教室（可空）','Room (optional)'),128],
         ['day',tr('星期','Day'),16],['when',tr('节次或时刻','Period or time'),48],['weeks',tr('教学周','Weeks'),256]
       ].map(([k,l,max])=>prompt(l,f[k],'data-field="'+k+'" maxlength="'+max+'"')).join('')+'</div></section>').join('');
     $('addRow').disabled=fields.length>=16;
   };
   const sync=()=>{fields=Array.from($('editRows').children,g=>Object.fromEntries([...g.querySelectorAll('[data-field]')].map(el=>[el.dataset.field,el.value])));};
   open(tr('修订原表 ','Edit entry ')+item.id,changesNotice()+'<pre class="original">'+h(item.raw)+'</pre>'+
     hint(tr('星期填 1–7，节次填 1-2 或 08:00-09:40。周次可填 1-4(单),6 或 每周。多门课请分开填写。','Use 1–7 for the day, 1-2 or 08:00-09:40 for time, and 1-4 (odd),6 or all for weeks. Use a separate row per class.'))+
     '<div id="editRows" class="stack"></div>'+btn('addRow',tr('＋ 增加一门课','＋ Add class'),'soft'),
     (item.edited?btn('undoEdit',tr('恢复原始内容','Restore original'),'link'):'')+btn('saveEdit',tr('保存并核对','Save and check'),'primary'),'medium');
   render();
   $('addRow').onclick=()=>{sync();fields.push(S.blank(fields.at(-1).day,fields.at(-1).when));render();$('editRows').lastElementChild.querySelector('input').focus();};
   $('editRows').onclick=e=>{
     const cut=e.target.closest('[data-cut]');
     if(cut&&fields.length>1){sync();fields.splice(Number(cut.dataset.cut),1);render();}
   };
   const finish=entry=>{
     const edits=new Map(state.edits);
     if(entry)edits.set(item.id,entry);else edits.delete(item.id);
     apply({...state,edits,custom:true},item.id);
   };
   if($('undoEdit'))$('undoEdit').onclick=safe(()=>finish(null));
   $('saveEdit').onclick=safe(()=>{
     sync();
     for(const [i,f] of fields.entries()){
       try{R.rule(f,x.cfg);}catch(e){e.where=tr('第 '+(i+1)+' 条','Entry '+(i+1))+(e.where?' · '+e.where:'');throw e;}
     }
     finish({fields});
   });
 }

 function exportDialog(){
   const choice=x.rows.filter(r=>picked.has(r.id));
   const report=btn('csv',tr('全部对照 CSV','Comparison CSV'))+
     (state.source.entries?btn('json',tr('保存表格修订 JSON','Sheet backup JSON')):'');
   const patch=choice.length?'<div class="miniLog">'+choice.map(r=>'<p>'+stamp(r.l.date)+' · '+R.label(r.l)+' · '+subject(r.l)+'</p>').join('')+'</div>':
     hint(tr('在「仅课表」的详情中逐次加入已核实的课。如果该时段已有活动，先在原日历处理。','Select verified gaps from Missing. Resolve any overlapping events in the original calendar first.'));
   const packed=choice.length&&!x.patchBlocked;
   open(word('save'),'<div class="actions">'+report+'</div>'+
     hint(tr('CSV 含全部已展开的课和日历条目，不含未解析或已忽略的原格。JSON 仅用于表格，保留原格文字、手动修订、学期设置与课名对应，不保存日历文件。请妥善保管。','CSV includes expanded entries, excluding unread or ignored cells. A sheet JSON keeps extracted text, corrections, settings and title mappings. The calendar files are omitted. Store privately.'))+
     (x.raw.pending||x.partialSource||x.partialOther?'<p class="error">'+tr('对照尚不完整，请先核实提示。','Review incomplete inputs before importing.')+'</p>':'')+
     '<hr class="rule"><div class="stack exportBlock"><h3>'+tr('只补已核实的课','Add verified gaps only')+' · '+choice.length+'</h3>'+patch+
     (x.patchBlocked?hint(tr('需要完整的原表和有课程记录的可对照日历。','Requires complete sources and a calendar with classes for this term.')):'')+
     btn('patch',tr('导出补充日历','Export repair ICS'),'primary',!packed)+'</div>'+
     '<div class="stack exportBlock"><h3>'+tr('在新日历里重新开始','Start a new calendar')+'</h3>'+
     hint(x.unfit?tr('先修订原表，解决时间重叠、未识别或重复的记录。','Resolve any unparsed rows, duplicates or overlaps first.'):
       tr('完整日历只按学校课表和调课设置生成，每次课一个事件。请导入新建的空白日历。','Full export uses the timetable and date changes. Each class is a separate event. Import into a new empty calendar.'))+
     btn('whole',tr('导出完整课表 ','Full ICS · ')+count(x.expected.length),'',x.unfit)+'</div>'+
     '<label class="approval"><input type="checkbox" id="approve"><span>'+tr('我已核对开学日期、节次时刻、时区和选中的课程。重复导入可能产生副本。','I checked the start date, periods, time zone and selected classes. Repeating an import can create duplicates.')+'</span></label>',
     btn('finish',tr('完成','Done'),'link'),'medium');
   $('csv').onclick=safe(()=>saveText('check.csv',A.report(x,T.report())));
   if($('json'))$('json').onclick=safe(()=>saveText('sheet.json',P.backup(state)));
   const doExport=selected=>safe(()=>{
     R.check($('approve').checked,'confirm');
     saveText(selected?'add.ics':'full.ics',A.exportICS(x,selected?picked:null));
     if(selected)picked.clear();
     close();paint();toast(tr('日历文件已生成，尚未写入系统日历。','ICS created. Your system calendar is unchanged.'));
   });
   $('patch').onclick=doExport(true);$('whole').onclick=doExport(false);$('finish').onclick=close;
 }
 const current=()=>visible.find(r=>(screen==='sources'?r.id:'e'+r.id)===selected);
 function filter(k){
   screen=k;if(k==='sources')byWeek=0;
   page=0;selected='';bar();renderList();
 }
 function jumpList(){
   if(matchMedia('(max-width:860px)').matches)document.querySelector('.differences').scrollIntoView({block:'start'});
 }
 function selectSource(){
   const row=current();
   return screen==='sources'?row:x.raw.list.find(v=>v.id===row.l.source);
 }
 const actions={
   sources:()=>{$('find').value='';filter('sources');jumpList();},
   settings,calendar:chooseCalendar,save:exportDialog,
   resetFilter:()=>{byWeek=0;$('find').value='';filter('all');},
   prev:()=>{page--;renderList();jumpList();},
   next:()=>{page++;renderList();jumpList();},
   backList:jumpList,
   edit:()=>editEntry(selectSource()),
   pick:()=>{
     const r=current();
     R.check(r.safe&&!x.patchBlocked,'blocked');
     if(picked.has(r.id))picked.delete(r.id);else picked.add(r.id);
     paint();toast(tr('待补 '+picked.size+' 次。导出清单可下载 ICS。',picked.size+' selected. Open Export to get the ICS.'));
   },
   ignore:()=>{
     const s=selectSource();
     open(tr('忽略 ','Ignore ')+s.id,changesNotice()+'<pre class="original">'+h(s.raw)+'</pre>'+
       hint(tr('此条将从对照和导出中移除。可以在原表中恢复。','Exclude this entry from comparison and export. Restore it in Source.')),
       btn('approveIgnore',tr('确认忽略','Ignore entry'),'primary'));
     $('approveIgnore').onclick=safe(()=>{
       const edits=new Map(state.edits);edits.set(s.id,{ignored:true});
       apply({...state,edits,custom:true},s.id);
     });
   },
   restore:()=>{
     const s=selectSource(),edits=new Map(state.edits);edits.delete(s.id);
     apply({...state,edits,custom:true},s.id);
   }
 };
 document.querySelector('main').addEventListener('click',safe(e=>{
   const button=e.target.closest('button');if(!button)return;
   const {row,week,do:task,filter:mode}=button.dataset;
   if(mode){filter(mode);return;}
   if(week||button.id==='allWeeks'){
     byWeek=week&&byWeek!==+week?+week:0;
     if(screen==='sources'||byWeek||screen==='all')screen='all';
     filter(screen);jumpList();return;
   }
   if(row!==undefined){
     selected=screen==='sources'?visible[+row].id:'e'+visible[+row].id;renderList();
     const mobile=matchMedia('(max-width:860px)').matches;
     if(mobile){$('detail').focus({preventScroll:true});$('detail').scrollIntoView({block:'start'});}
     else $('list').querySelector('[aria-pressed=true]')?.focus({preventScroll:true});
     return;
   }
   if(task&&Object.hasOwn(actions,task))return actions[task]();
 }));
 $('find').oninput=()=>{page=0;selected='';renderList();};
 $('reset').onclick=()=>{
   if(state.demo&&!state.custom&&!picked.size){apply(sample());return;}
   open(tr('清空并返回示例','Clear and return to demo'),hint(tr('会清空此页导入的文件、手动修订和已选项。原文件和已经下载的文件不受影响。','Clear imported data, edits and selected classes from this page. Original files and downloads are untouched.')),
     (state.source.entries?btn('keep',tr('先保存表格修订','Save sheet backup')):'')+btn('clear',tr('清空并返回示例','Clear and reset'),'primary'));
   if($('keep'))$('keep').onclick=safe(()=>saveText('sheet.json',P.backup(state)));
   $('clear').onclick=safe(()=>apply(sample()));
 };
 $('load').onclick=load;$('official').onclick=load;$('actual').onclick=chooseCalendar;
 $('settings').onclick=settings;$('save').onclick=exportDialog;
 $('help').onclick=()=>{
   open(tr('使用说明','How to compare'),T.help()+templateButtons(),btn('done',tr('知道了','Done'),'primary'),'medium help');
   templates();$('done').onclick=close;
 };
 T.header();
 $('lang').onclick=()=>{
   T.toggle();
   if(state.demo&&!state.custom&&!picked.size)apply(sample());else paint();
 };
 apply(sample());
})();
