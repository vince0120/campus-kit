'use strict';
const GridDates=ctx=>{
 const {$,h,icon,download,toast}=Kit,W=GridWords,M=GridModel,R=AuditRules;
 const {t,weekday,periods,stamp,nclasses,reason,button:btn,field,input,select,options,hint}=W;
 const {s,invalid,refresh,render,step,dialog,close,notice}=ctx;
 const commonZones=['Asia/Shanghai','Asia/Hong_Kong','Asia/Taipei','Asia/Singapore','Asia/Tokyo','Europe/London','Europe/Paris',
   'Australia/Sydney','America/New_York','America/Chicago','America/Denver','America/Los_Angeles','Pacific/Auckland','UTC'];
 const local=Intl.DateTimeFormat().resolvedOptions().timeZone;
 const zones=[...new Set([local,...commonZones,...(Intl.supportedValuesOf?.('timeZone')||[])])];
 function defaults(demo=false){
   return {mode:'one',start:demo?'2027-03-15':'',weeks:16,even:false,bells:GridSample.bells.join('\n'),
     moves:'',confirmed:false,zone:demo||!W.en?'Asia/Shanghai':local};
 }
 function mode(next){
   if(s.settings.mode===next)return;
   const cfg=s.settings;
   const old=cfg.mode;s.starts[old]=cfg.start;
   cfg.start=s.starts[next]??(s.demo?(next==='one'?'2027-03-15':'2027-03-01'):'');
   cfg.mode=next;cfg.confirmed=false;invalid();
   for(const c of s.cards)if(!c.ignore)c.checked=false;
 }
 function bulk(){
   const list=s.cards.flatMap((c,i)=>c.ignore?[]:['<label><input type="checkbox" value="'+i+'" '+(!c.weeks?'checked':'')+
     '><span>'+h(c.title||t('未命名','Untitled'))+' · '+weekday(c.day)+' '+h(periods(c))+'</span><small>'+h(c.weeks||'—')+'</small></label>']);
   dialog(t('批量填周次','Apply weeks to several classes'),
      hint(t('只选上课周次相同的课程。已填的周次会被替换，所选课需要重新核对。','Choose classes that share these weeks. Replaces existing weeks and resets the selected reviews.'))+
      '<div class="actions tight">'+btn('weeksAll',t('全选','All'),'link')+btn('weeksNone',t('清空选择','None'),'link')+'</div>'+
      '<div id="batchList">'+list.join('')+'</div>'+
      field('batchWeeks',t('上课周次','Teaching weeks'),input('batchWeeks','','maxlength="256" placeholder="1-8,10"'))+
      '<div class="actions tight">'+[['1-'+s.settings.weeks,t('每周','Weekly')],['odd',t('单周','Odd')],['even',t('双周','Even')]].map(([v,a])=>btn('quickWeeks',a,'soft',v)).join('')+'</div>'+
      '<p id="batchSummary" class="hint"></p><div class="actions">'+btn('writeWeeks',t('填写所选课','Apply to selected'),'primary')+btn('close',t('取消','Cancel'))+'</div>','wide');
   $('batchWeeks').oninput=()=>{
     try{
       const v=R.weekList($('batchWeeks').value,s.settings.weeks,s.settings.even);
       $('batchSummary').textContent=t('实际教学周 ','Included weeks ')+v.join(', ');
     }catch(e){$('batchSummary').textContent=reason(e);}
   };
 }
 function apply(){
   const raw=$('batchWeeks').value.trim();
   R.weekList(raw,s.settings.weeks,s.settings.even);
   const ids=[...document.querySelectorAll('#batchList input:checked')].map(v=>Number(v.value));
   R.check(ids.length,'select');
   for(const i of ids){s.cards[i].weeks=raw;s.cards[i].checked=false;}
   close();invalid();render();toast(t('已填写 '+ids.length+' 门。','Applied to '+ids.length+' classes.'));
 }
 function validation(tz=false){
   if(tz)M.zoneConverter(s.settings.zone);
   return M.term(s.settings);
 }
 function update(){
   const cfg=s.settings;
   const res=$('dateHint');
   res.textContent='';res.className='hint';
   try{
     const range=validation();
     const end=Kit.date(range.stop-Kit.DAY);
     res.textContent=cfg.start+' – '+end+'  ·  '+t('每天 '+range.bells.length+' 节','Daily periods '+range.bells.length);
   }catch(e){res.textContent=reason(e);res.className='hint bad';}
 }
 function setup(){
   const cfg=s.settings,term=cfg.mode==='term';
   const missing=term?s.cards.filter(c=>!c.ignore&&!c.weeks.trim()).length:0;
   const acts=['one','term'].map((v,i)=>btn('mode',i?t('整学期','Whole term'):t('只导这一周','One week'),v===cfg.mode?'chosen':'',v)).join('');
   const dates=field('start',term?t('第一周周一','First Monday'):t('截图这周的周一','Monday in screenshot'),input('start',cfg.start,'type="date" min="1900-01-01" max="2199-12-31"'));
   const parity=term?'<label><input type="checkbox" id="even" '+(cfg.even?'checked':'')+'> '+t('校历第一周按双周算','Week 1 counts as even')+'</label>':'';
   const bells='<details class="setting" id="bellPanel" '+(!cfg.confirmed?'open':'')+'><summary>'+t('核对节次作息','Check bell times')+'</summary>'+
     hint(t('默认时间是示例。每行一节，逐节核对。单独填钟点的课不跟随这里。','Default times are examples. Check one period per line. Own-time classes keep their times.'))+
     '<div class="bellEdit"><div aria-hidden="true" id="indices"></div>'+
     '<textarea id="bells" rows="5" wrap="off" maxlength="2000" spellcheck="false" aria-label="'+t('节次时刻表','Period times')+'">'+h(cfg.bells)+'</textarea></div>'+
     '<div class="actions tight">'+btn('readBells',t('识别作息栏','Read from image'),'soft')+
     btn('template',t('按课长生成','Generate times'),'link')+btn('resetBells',t('恢复示例','Reset example'),'link')+'</div></details>';
   const changes='<details id="movePanel" class="setting" '+(cfg.moves?'open':'')+'><summary>'+t('停课和调课','Cancellations and moves')+'</summary>'+
     hint(t('每行一条。第二栏写「休」会停课。可选填课名、节次、教室，未写课名就移动当天所有课。按原日期一次生效。','One per line. Use off to cancel. Course, periods and room are optional. Omit the title to change the entire day. Applied once to original dates.'))+
     '<textarea id="moves" rows="3" maxlength="8000" aria-label="'+t('调课规则','Schedule changes')+'" placeholder="'+
       (cfg.start?cfg.start:'2027-03-15')+' | off&#10;'+t('2027-03-16 | 2027-03-20 | 数据结构 | 3-4 | E301','2027-03-16 | 2027-03-20 | Algorithms | 3-4 | E301')+'">'+h(cfg.moves)+'</textarea></details>';
   $('panel').innerHTML='<h2>'+t('学校作息','Campus schedule')+'</h2><div id="prefs">'+
     '<div class="seg">'+acts+'</div>'+
     hint(term?t('请核对开学日期，按实际周次填每门课。切换范围会重置课程确认。','Check the first Monday and set each course’s weeks. Switching scope resets class checks.'):
       t('只按星期推一次日期，避免把一张周课表重复整个学期。','One date per entry, even if a card mentions more weeks.'))+
     '<div class="'+(term?'dateAndWeeks':'single')+'">'+dates+
       (term?field('count',t('教学周数','Weeks'),input('count',cfg.weeks,'type="number" min="1" max="32"')):'')+'</div>'+
     (term?'<div class="between wrap">'+parity+btn('bulk',t('批填周次','Set weeks'),'soft')+'</div>'+
       (missing?hint(t('还有 '+missing+' 门未填周次。',missing+' still need weeks.')):''):'')+
     '<p id="dateHint" class="hint"></p>'+
     field('zone',t('学校所在时区','Campus time zone'),input('zone',cfg.zone,'list="zones" maxlength="80" autocomplete="off"'))+
     '<datalist id="zones">'+options(zones,null)+'</datalist>'+bells+changes+
     '<div class="actions">'+btn('setTime',t('确认作息和日期','Confirm dates and times'),'primary')+btn('review',t('返回课表','Review'),'link')+'</div></div>';
   update();
   const mark=()=>{
     Object.assign(cfg,{confirmed:false,start:$('start').value,weeks:term?($('count').valueAsNumber||0):cfg.weeks,
       zone:$('zone').value.trim(),bells:$('bells').value,moves:$('moves').value,even:!!$('even')?.checked});
     invalid();notice('');update();refresh();
     const n=cfg.bells.split('\n').length;
     $('indices').textContent=Array.from({length:n},(_,i)=>i+1).join('\n');
     $('indices').scrollTop=$('bells').scrollTop;
   };
   $('prefs').oninput=mark;
   $('indices').textContent=Array.from({length:cfg.bells.split('\n').length},(_,i)=>i+1).join('\n');
   $('bells').onscroll=()=>{$('indices').scrollTop=$('bells').scrollTop;};
   $('prefs').querySelector('[data-do=resetBells]').onclick=()=>{$('bells').value=GridSample.bells.join('\n');mark();};
 }
 function template(){
   dialog(t('按课长生成作息','Generate bell times'),hint(t('每行填开始时间、连续节数、每节分钟、课间分钟。上午和下午分开写，晚课另起一行。','Each line has a start, period count, minutes per period and break. Put morning, afternoon and evening on separate lines.'))+
     '<textarea id="runs" rows="4" maxlength="500" aria-label="'+t('连续节段','Period blocks')+'">08:00 4 45 10\n14:00 4 45 10\n19:00 3 45 10</textarea>'+
     '<div id="timesPreview"></div>'+btn('generate',t('替换时刻表','Use these times'),'primary'));
   const compute=()=>{
     const rows=[];
     for(const [i,row] of $('runs').value.trim().split(/\r?\n/).entries()){
       const m=row.trim().match(/^([01]?\d|2[0-3]):([0-5]\d)[ ,，]+(\d{1,2})[ ,，]+(\d{1,3})[ ,，]+(\d{1,3})$/);
       R.check(m&&+m[3]>=1&&+m[3]<=30&&+m[4]>=1,'bells',i+1);
       let cur=Number(m[1])*60+Number(m[2]);
       for(let k=0;k<Number(m[3]);k++){
         const stop=cur+Number(m[4]);
         R.check(stop<=1440&&rows.length<30,'bells',i+1);
         rows.push(Kit.time(cur)+'-'+Kit.time(stop));cur=stop+Number(m[5]);
       }
     }
     R.bells(rows.join('\n'));return rows;
   };
   $('runs').oninput=()=>{
     try{$('timesPreview').textContent=compute().map((v,i)=>i+1+' · '+v).join('\n');}
     catch(e){$('timesPreview').textContent=reason(e);}
   };
   $('runs').oninput();
   $('pane').querySelector('[data-do=generate]').onclick=()=>{
     try{const values=compute();close();$('bells').value=values.join('\n');$('prefs').oninput();}
     catch(e){notice(reason(e));}
   };
 }

 function preview(){
   const cfg=s.settings,notes=[];
   let res;
   try{validation(true);res=M.schedule(s.cards,cfg);}
   catch(e){notes.push('<div class="noticeLine">'+h(reason(e))+btn('setup',t('去设置','Set dates'),'link')+'</div>');}
   if(res){
     if(!cfg.confirmed)notes.push('<div class="noticeLine">'+reason({code:'settings'})+btn('setup',t('去确认','Check times'),'link')+'</div>');
     const n=res.errors.size+res.pending.length;
     if(n){
       const id=res.errors.size?[...res.errors.keys()][0]:res.pending[0],i=s.cards.findIndex(c=>c.id===id);
       notes.push('<div class="noticeLine">'+t('还有 '+n+' 门待核对。',n+' classes to review.')+
         btn('choose',t('去核对','Check now'),'link',i)+'</div>');
     }
     if(res.unmatched.length)notes.push('<div class="noticeLine">'+reason({code:'unmatched'})+' '+res.unmatched.map(v=>v.line).join(', ')+btn('setup',t('改调课','Edit changes'),'link')+'</div>');
     if(!res.events.length)notes.push(hint(reason({code:'none'})));
   }
   const events=res?.events||[],conflicts=res?.clashes.count||0;
   const disabled=!!notes.length;
   const skipped=s.cards.filter(c=>c.ignore).length;
   const weekOf=e=>Math.floor((e.start-res.cfg.first)/(7*Kit.DAY))+1;
   s.week=Math.max(1,Math.min(s.week||1,res?.cfg.weeks||1));
   const one=cfg.mode==='one';
   const weekNav=one?'':'<div class="between" id="navWeek">'+btn('weekPrev','‹')+
     '<select id="weekList" aria-label="'+t('查看教学周','Teaching week')+'">'+
     options(Array.from({length:res?.cfg.weeks||1},(_,i)=>i+1),s.week,v=>t('第 '+v+' 周','Week '+v)+(res?' · '+Kit.addDay(cfg.start,(v-1)*7):''))+
     '</select>'+btn('weekNext','›')+'</div>';
   const rows=events.filter(e=>one||weekOf(e)===s.week);
   const dayLine=e=>'<b>'+h(weekday(Kit.weekday(Kit.date(e.start))||7))+' '+Kit.date(e.start).slice(5)+'</b> '+h(R.label(e));
   const list=rows.map(e=>{
     const idx=s.cards.findIndex(v=>v.id===e.source);
     return '<button class="occasion" data-do="choose" data-value="'+idx+'">'+
       '<span class="when">'+dayLine(e)+'</span><span class="what"><strong>'+h(e.title)+'</strong><small>'+h(e.location)+'</small></span>'+
       '<span>'+(e.original?'<em>'+t('调课','Moved')+'</em>':'')+'›</span></button>';
   }).join('');
   const overlap=conflicts?'<details class="warning" open><summary>'+t(conflicts+' 对时间重叠',conflicts+' overlaps')+'</summary><div class="pairs">'+
     res.clashes.rows.map(([a,b])=>'<p>'+h(stamp(a.start))+'<br>'+h(a.title)+' '+h(R.label(a))+' / '+h(b.title)+' '+h(R.label(b))+'</p>').join('')+
     '</div>'+hint(t('最多显示 160 对。请回课表更正。','Showing up to 160 pairs. Edit the cards to fix conflicts.'))+
     '<label><input type="checkbox" id="allow"> '+t('已核对，确实需要同时保留','I checked these and want to keep both')+'</label></details>':'';
   const changes=res?.changes.length?'<details class="setting"><summary>'+t('查看停调课 · ','View changes · ')+res.changes.length+'</summary><div class="pairs">'+res.changes.map(({before,after})=>
       '<p>'+h(before.title)+' · '+dayLine(before)+' → '+(after?dayLine(after)+' '+h(after.location):t('停课','Off'))+'</p>').join('')+'</div></details>':'';
   $('panel').innerHTML='<div class="between wrap"><h2>'+t('日期预览','Calendar preview')+'</h2>'+
     '<span class="tag">'+(disabled?t('待核草稿','Draft'):t('可导出','Reviewed'))+'</span></div>'+
     '<div class="summaryLine"><strong>'+nclasses(events.length)+'</strong><span>'+h(cfg.zone)+' '+(skipped?t(' · 略过 '+skipped+' 条',' · '+skipped+' skipped'):'')+'</span></div>'+
     (notes.length?'<div class="noticeStack">'+notes.join('')+'</div>':'')+
     overlap+changes+weekNav+
     '<div class="agenda">'+(list||hint(t('这周没有排入的课。','No entries for this week.')))+'</div>'+
     '<div class="between wrap"><label for="reminder">'+t('课前提醒','Reminder')+'</label><select id="reminder">'+options(['',0,5,10,15,30,60],s.reminder,v=>v===''?t('不添加','None'):v===0?t('开始时','At start'):v+t(' 分钟前',' min before'))+'</select></div>'+
     '<div class="actions exports">'+btn('ics',icon('download')+t('导出日历 ICS','Save ICS'),'primary')+
       btn('csv',t('规则 CSV','Rules CSV'),'soft')+'</div>'+
       hint(t('ICS 覆盖所选全部日期，含调课。CSV 是调课前的课表规则。建议导入单独的课程日历，重复导入可能重复显示。','ICS includes all weeks and changes. CSV is the original set of rules before moves. Use a separate calendar. Importing again can make duplicates.'));
   const buttons=document.querySelectorAll('#panel .exports button');
   const allow=$('allow');
   const check=()=>{for(const b of buttons)b.disabled=disabled||!!allow&&!allow.checked;};
   if(allow)allow.onchange=check;
   check();
   if($('weekList')){
     const nav=$('navWeek').querySelectorAll('button');
     nav[0].disabled=s.week<=1;nav[1].disabled=s.week>=(res?.cfg.weeks||1);
     nav[0].setAttribute('aria-label',t('上周','Previous week'));nav[1].setAttribute('aria-label',t('下周','Next week'));
     $('weekList').onchange=()=>{s.week=Number($('weekList').value);preview();};
   }
   $('reminder').onchange=()=>{s.reminder=$('reminder').value===''?'':Number($('reminder').value);};
 }
 function save(which){
   validation(true);
   const cfg=s.settings,res=M.schedule(s.cards,cfg),accept=!!$('allow')?.checked;
   M.ready(res,cfg,accept);
   if(which==='ics'){
     const data=M.calendar(res,cfg,{accept,reminder:s.reminder===''?null:s.reminder});
     download('CampusKit-'+cfg.start+'.ics',data,'text/calendar;charset=utf-8');
     toast(t('已生成日历文件，导入前请再核对一次。','Calendar saved. Verify before importing.'));
   }else download('CampusKit-rules.csv',M.csv(res,cfg,W.en),'text/csv;charset=utf-8');
 }
 function actions(key,value){
   switch(key){
     case 'mode':mode(value);render();break;
     case 'template':template();break;
     case 'readBells':ctx.dispose(GridBellPanel(ctx));break;
     case 'bulk':R.check(Number.isInteger(s.settings.weeks)&&s.settings.weeks>0&&s.settings.weeks<=32,'count');bulk();break;
     case 'weeksAll':case 'weeksNone':for(const b of $('batchList').querySelectorAll('input'))b.checked=key==='weeksAll';break;
     case 'quickWeeks':$('batchWeeks').value=value;$('batchWeeks').oninput();break;
     case 'writeWeeks':apply();break;
     case 'setTime':{
       validation(true);
       const res=M.schedule(s.cards,s.settings);
       s.settings.confirmed=true;invalid();
       const id=res.errors.size?[...res.errors.keys()][0]:res.pending[0];
       if(id){ctx.choose(s.cards.findIndex(c=>c.id===id));toast(t('请继续核对课程。','Review the remaining classes.'));}
       else step(2);
       break;
     }
     case 'setup':step(1);break;
     case 'review':step(0);break;
     case 'weekNext':s.week++;preview();break;
     case 'weekPrev':s.week--;preview();break;
     case 'ics':case 'csv':save(key);break;
   }
 }
 return {defaults,setup,preview,mode,bulk,actions};
};
