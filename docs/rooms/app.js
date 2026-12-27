'use strict';
(()=>{
 const {$,h,icon,date,CST,DAY,download,toast}=Kit;
 const R=StudyRoutes,B=RoomRecords,S=RoomSample,T=RoomWords,X=ExamSheet;
 const {fmt,joined,check}=R;
 const {word,tr,minutes,changes,why}=T;
 let state,cfg,plans,budget=1,active=0,epoch=0;
 const history=[];
 const dialog=$('modal');
 const hint=msg=>'<p class="hint">'+msg+'</p>';
 const note=msg=>'<p class="note">'+msg+'</p>';
 const btn=(id,msg,cls='',disabled=false)=>'<button type="button" id="'+id+'" class="'+cls+'"'+(disabled?' disabled':'')+'>'+msg+'</button>';
 const act=(name,msg,cls='',disabled=false)=>'<button type="button" data-act="'+name+'" class="'+cls+'"'+(disabled?' disabled':'')+'>'+msg+'</button>';
 const prompt=(id,label,value,attrs='')=>'<label class="field">'+label+'<input id="'+id+'" '+attrs+' value="'+h(value)+'"></label>';
 const numeric=(id,label,value,min,max)=>prompt(id,label+' ('+min+'–'+max+')',value,'type="number" min="'+min+'" max="'+max+'" step="1"');
 const box=(id,txt,on=false)=>'<label class="check row"><input type="checkbox" id="'+id+'"'+(on?' checked':'')+'><span>'+txt+'</span></label>';
 const selectFile=(id,label,accept)=>'<label class="btn soft choose">'+icon('upload')+label+'<input id="'+id+'" type="file" accept="'+accept+'"></label>';
 const raw=()=>state.data;
 const fresh=()=>({...S.defaults(),date:date()});
 const sample=()=>({data:S.demo(T.en()),demo:true,custom:false});
 const option=()=>plans[budget];
 function modal(title,content,buttons='',css=''){
   epoch++;
   $('dlgTitle').textContent=title;$('content').innerHTML=content;$('buttons').innerHTML=buttons;
   $('error').hidden=true;dialog.className=css;
   if(!dialog.open)dialog.showModal();
   dialog.scrollTop=0;
 }
 function close(){
   epoch++;
   if(dialog.open)dialog.close();
   $('content').replaceChildren();$('buttons').replaceChildren();
 }
 $('close').onclick=close;
 dialog.addEventListener('cancel',e=>{e.preventDefault();close();});
 function alertUser(e){
   const msg=dialog.open?$('error'):$('notice');
   msg.hidden=false;msg.textContent=T.reason(e);
   msg.scrollIntoView({block:'nearest'});
 }
 const safe=fn=>async(...args)=>{
   const gen=epoch;
   $('error').hidden=true;$('notice').hidden=true;
   try{await fn(...args);}catch(e){if(gen===epoch)alertUser(e);}
 };
 function apply(next,idx=0,policy='update'){
   const candidate=R.prepare(next.data);
   const choices=R.solve(candidate);
   if(policy==='update'&&state){
     history.push({state,active,budget});
     if(history.length>10)history.shift();
   }
   if(policy==='new'){history.length=0;budget=next.budget??1;}
   state=next;cfg=candidate;plans=choices;active=Math.max(0,Math.min(cfg.rooms.length-1,idx));
   close();render();
 }
 const update=(data,idx=active)=>apply({...state,data,custom:true},idx);
 function undo(){
   const last=history.pop();if(!last)return;
   budget=last.budget;apply(last.state,last.active,'undo');
 }
 function legend(label,value,name){
   return '<span class="miniStat"><i class="'+name+'"></i>'+label+' <b>'+value+'</b></span>';
 }
 function itinerary(){
   const plan=option();
   const left=cfg.pin?cfg.pin.name:cfg.from||tr('起点','Start');
   const right=cfg.to||tr('结束','Finish');
   $('window').innerHTML='<small>'+cfg.date+' · UTC+8</small><b>'+fmt(cfg.start)+' '+h(left)+' <span>→</span> '+fmt(cfg.end)+' '+h(right)+' ↗</b>';
   $('window').ariaLabel=word('timing')+' '+$('window').innerText;
   $('kind').value=cfg.kind;$('power').checked=cfg.power;
   $('undo').hidden=!history.length;$('demo').hidden=!state.demo;
   $('budget').innerHTML=plans.map((p,i)=>'<button aria-pressed="'+(budget===i)+'" data-budget="'+i+'">'+
     '<span>'+changes(i)+'</span><b>'+(p?minutes(p.minutes):'—')+'</b></button>').join('');
   if(!plan){
     const text=!cfg.rooms.length?tr('先添加一间允许自习的教室。','Add a room with confirmed access and free time.'):
       cfg.pin?tr('锁定的第一间无法满足现有条件。可以解除锁定或核实出发时刻。','The pinned room does not fit. Release it or check the start time.'):
       tr('在这个换场上限下，没有能按时到达的路线。检查步行时间、可用时段或每段最低学习时长。','No feasible route with this limit. Check walking times, access windows and minimum study length.');
     $('route').innerHTML='<div class="emptyRoute"><b>'+tr('暂时排不下','No route yet')+'</b><p>'+text+'</p><div class="actions">'+
       (cfg.pin?act('unpin',tr('解除锁定','Release start'),'soft'):'')+
       act('timing',tr('调整时间','Adjust time'))+act('add',word('add'),'primary')+'</div></div>';return;
   }
   const gain=plan.minutes-(plans[0]?.minutes||0);
   const gainText=plans[0]&&gain?tr('比留在一处多 '+gain+' 分钟','Gain '+gain+' min over one room'):
     plans[0]?tr('全程留在一处','One stop is enough'):tr('单间无法满足条件','No single room fits');
   const sum=cfg.end-cfg.start;
   const items=[['study',plan.minutes],['walk',plan.walk],['pack',plan.packing],['wait',plan.wait],['slack',plan.slack]];
   const total='<div class="total"><div class="row wrap"><h2><b>'+plan.minutes+'</b> '+tr('分钟自习','min of study')+'</h2>'+
     '<span class="gain">'+gainText+'</span></div>'+
     '<div class="meter" aria-hidden="true">'+items.map(([n,t])=>'<i class="'+n+'" style="width:'+(100*t/sum)+'%"></i>').join('')+'</div>'+
     '<div class="parts">'+items.filter(([,t])=>t).map(([n,t])=>legend(word(n),t,n)).join('')+'</div>'+
     '<div class="timeFacts">'+tr('共 ','Total ')+minutes(sum)+' · '+tr('实际换 '+(plan.stops.length-1)+' 次',(plan.stops.length-1)+(plan.stops.length===2?' move':' moves'))+'</div></div>';
   const stops=plan.stops.map((s,i)=>{
     const leg='<small>'+tr('步行 ','Walk ')+minutes(s.leg)+(s.wait?' · '+tr('等待 ','Wait ')+minutes(s.wait):'')+'</small>';
     return '<button data-stop="'+i+'" class="stop" aria-pressed="'+(s.index===active)+'">'+
       '<span class="pathIdx">'+(i+1)+'</span><span class="where"><b>'+h(s.name)+'</b>'+leg+'</span>'+
       '<span class="span"><b>'+fmt(s.start)+'–'+fmt(s.end)+'</b><small>'+tr('收拾后 ','Leave by ')+fmt(s.leave)+(T.en()?'':' 离开')+'</small></span></button>';
   }).join('');
   const destination='<div class="arrive"><span aria-hidden="true">✓</span><div>'+tr('步行 ','Walk ')+minutes(plan.finalLeg)+
     ' · <b>'+fmt(plan.arrival)+' '+(cfg.to?tr('到达 ','at ')+h(cfg.to):tr('完成','finish'))+'</b> · '+tr('还剩 ','Spare ')+minutes(plan.slack)+'</div></div>';
   $('route').innerHTML=total+'<div class="stops">'+stops+destination+'</div>';
 }
 function chart(){
   const interval=cfg.end-cfg.start;
   const tabs=interval>=8?4:1;
   $('axis').innerHTML='<span></span><div class="ticks">'+Array.from({length:tabs+1},(_,i)=>'<span>'+fmt(cfg.start+Math.round(i*interval/tabs))+'</span>').join('')+'</div>';
   $('amount').textContent=tr(cfg.rooms.length+' 间',cfg.rooms.length+' rooms');
   const seg=(a,b,k)=>{
     a=Math.max(a,cfg.start);b=Math.min(b,cfg.end);
     if(a>=b)return '';
     return '<i class="'+k+'" style="left:'+100*(a-cfg.start)/interval+'%;width:'+100*(b-a)/interval+'%"></i>';
   };
   $('rows').innerHTML=cfg.rooms.map(r=>{
     const used=option()?.stops.filter(s=>s.index===r.index)||[];
     const title=used.length?word('selected'):r.why?why(r.why):joined(r.available);
     const marks=r.available.map(([a,b])=>seg(a,b,'available')).join('')+
       r.busy.map(([a,b])=>seg(a,b,'blocked')).join('')+used.map(e=>seg(e.start,e.end,'chosen')).join('');
     return '<button class="roomRow'+(r.why?' dim':'')+'" aria-pressed="'+(active===r.index)+'" data-room="'+r.index+'" title="'+h(title)+'">'+
       '<span class="roomName"><b>'+h(r.name)+'</b><small>'+h(r.area)+(r.skip?' · '+word('excluded'):'')+'</small></span>'+
       '<span class="track" aria-hidden="true">'+marks+'</span><span class="sr-only">'+h(title)+'</span></button>';
   }).join('')||hint(tr('录入今天可用的教室，或粘贴空闲表。','Enter rooms or paste an availability table.'));
   $('hint').textContent=tr('点一行核实可用时间和用途。空白按未知处理。','Select a row to inspect times and permitted use. Blanks mean unknown.');
 }
 function details(){
   const r=cfg.rooms[active];
   if(!r){$('detail').innerHTML='<h2>'+word('add')+'</h2>'+hint(tr('只列学校允许使用的地点。','List only spaces you may use.'))+act('add',word('add'),'primary');return;}
   const row=(label,content)=>'<div class="fact"><small>'+label+'</small><span>'+content+'</span></div>';
   const slots=option()?.stops.filter(s=>s.index===r.index)||[];
   const order=slots.map(s=>'<div class="leave"><div><small>'+tr('开始收拾','Pack at')+'</small><b>'+fmt(s.end)+'</b></div><span>→</span><div><small>'+
     tr('离开教室','Leave at')+'</small><b>'+fmt(s.leave)+'</b></div><div><small>'+tr('时段结束','Free until')+'</small><b>'+fmt(s.close)+'</b></div></div>').join('');
   let backup='';
   if(slots.length&&!cfg.pin){
     const other=R.solve(cfg,budget+1,r.id)[budget];
     backup=hint(other?tr('这间满了？按原起点改走 ','If full, from the original start try ')+
       h(other.stops.map(s=>s.name).join(' → '))+tr('，能学 ',' · ')+minutes(other.minutes)+tr('。','.') :
       tr('排除这间后，原条件下没有备选。','No alternative from the original start without this room.'));
   }
   const observation=r.skip?word('excluded'):r.observed===null?word('seat'):tr('仅记录 ','Seat seen at ')+fmt(r.observed)+(T.en()?'':' 曾见空座');
   const label='<div class="between"><h2>'+h(r.name)+'</h2>'+act('edit',word('edit')+' ↗','link')+'</div>'+
     '<div class="entryMeta"><span>'+h(r.area)+'</span><span>'+word(r.kind)+'</span>'+(r.power?'<span>'+tr('有电源','Power')+'</span>':'')+
     (cfg.pin===r?'<span>'+tr('起点已锁','Pinned')+'</span>':'')+'</div>';
   const facts='<div class="facts">'+row(word('open'),joined(r.open)||'—')+row(word('free'),joined(r.free)||'—')+
     (r.busy.length?row(word('busy'),joined(r.busy)):'')+row(tr('现场信息','On site'),observation)+'</div>';
   const controls='<div class="actions">'+(cfg.pin===r?act('unpin',tr('解除锁定','Release start'),'primary'):
     act('seat',word('now'),'primary',!!r.why))+act('skip',r.skip?tr('恢复使用','Include again'):word('full'),'soft')+'</div>';
   $('detail').innerHTML=label+(order||note(r.why?why(r.why):tr('可用时段不一定能在行程中排下，请对照步行和到课时间。','Check whether walking and arrival times fit these windows.')))+
     facts+backup+controls+act('back',tr('↑ 教室时段','↑ Room windows'),'link mobile');
 }
 function render(){
   itinerary();chart();details();
   $('notice').hidden=true;
 }

 const val=id=>$(id).value.trim();
 const num=id=>val(id)===''?NaN:Number(val(id));
 function timing(interval=null){
   const d=raw();
   const names=[...new Set(cfg.zones)];
   const choices='<datalist id="areas">'+names.map(v=>'<option value="'+h(v)+'"></option>').join('')+'</datalist>';
   const at=(id,value)=>prompt(id,word(id),value,'maxlength="48" list="areas"');
   modal(word('timing'),(interval?note(tr('已填入课间空档。请手动确认两节课所在的楼栋。','The gap is filled in. Check the two buildings.')):'')+
     choices+'<div class="tri">'+prompt('date',word('date'),d.date,'type="date"')+
     prompt('start',word('start'),interval?fmt(interval[0]):d.start,'maxlength="5" placeholder="08:00"')+
     prompt('end',word('end'),interval?fmt(interval[1]):d.end,'maxlength="5" placeholder="17:00"')+'</div>'+
     '<div id="rollover" class="stack" hidden>'+note(tr('换日期会清空教室时段和现场标记。只保留楼栋、教室名和用途等信息。','A new date clears hours and observations. Room names, buildings and features remain.'))+
     box('carry',tr('我已逐间核实新日期，保留已填的开放、空闲和临时占用时段。','I verified these hours, free periods and closures for the new date. Keep them.'))+'</div>'+
     '<div class="pair">'+at('from',d.from)+at('to',d.to)+'</div>'+
     hint(tr('留空时忽略这一端的步行。选择同一楼栋时按楼内步行时长计算。调整时段将解除第一间锁定。','Leave a building blank to omit walking at that end. Matching buildings use the internal walking time. Changing the gap releases a pinned room.'))+
     '<h3>'+tr('按分钟设置','Times in minutes')+'</h3>'+
     '<div class="pair">'+numeric('min',tr('每段至少学习','Minimum study per stop'),d.min,1,360)+
     numeric('pack',tr('每次收拾','Pack each time'),d.pack,0,60)+numeric('reserve',tr('提前腾出教室','Vacate early'),d.reserve,0,60)+
     numeric('early',tr('提前到下一站','Arrive early'),d.early,0,120)+numeric('local',tr('同楼步行','Same building'),d.local,0,90)+
     numeric('walk',tr('跨楼默认步行','Other buildings'),d.walk??'',0,240)+'</div>'+
     hint(tr('步行时间是估计值，请按校园实况修改。跨楼默认值留空时，只走下面列明的跨楼路线。','Use your own direct walking estimates. If the default is blank, only listed building pairs are linked.'))+
     '<label class="field">'+tr('楼栋一 | 楼栋二 | 双向分钟数，填 x 禁止通行','Building | Building | Minutes both ways, or x to block')+
     '<textarea id="times" maxlength="12000" rows="3" placeholder="North | East | 10">'+h(d.times)+'</textarea></label>',
     btn('apply',word('apply'),'primary'),'wide');
   $('date').onchange=()=>{$('rollover').hidden=val('date')===d.date;$('carry').checked=false;};
   $('apply').onclick=safe(()=>{
     const revised=B.withDate(d,val('date'),$('carry').checked);
     const next={...revised,start:val('start'),end:val('end'),from:val('from'),to:val('to'),
       min:num('min'),pack:num('pack'),reserve:num('reserve'),early:num('early'),local:num('local'),
       walk:val('walk')===''?null:num('walk'),times:val('times')};
     if(['from','start','end','to'].some(k=>next[k]!==d[k]))next.pin='';
     update(next);
   });
 }
 function calendar(){
   const d=raw();
   modal(word('day'),hint(tr('按当天 UTC+8 读取忙碌时段，只列出相邻日程间的空档。不保存活动名称、地点或日历文件。','Read busy time for this date at UTC+8. Only gaps between events are listed. No titles, locations or calendar file are saved.'))+
     '<div class="actions"><b>'+h(d.date)+'</b>'+btn('otherDay',tr('更改日期','Change date'),'link')+'</div>'+
     '<div class="actions">'+selectFile('calendar',tr('选择课程日历','Choose a course calendar'),'.ics')+'</div>'+
     '<div id="gapResults" class="stack"></div>'+
     hint(tr('从「选课拼图」或「课表查漏」导出完整课表也能使用。只在当前日期计算，请核对临时调课。','You can use an ICS from Course Planner or Timetable Audit. Check for temporary changes.')),
     btn('manual',tr('手动填写时段','Set times manually'),'soft'));
   $('otherDay').onclick=$('manual').onclick=()=>timing();
   const gen=epoch;let serial=0;
   $('calendar').onchange=safe(async e=>{
     const f=e.target.files[0],id=++serial;
     $('gapResults').replaceChildren();
     if(!f)return;
     check(/\.ics$/i.test(f.name)&&f.size<=3145728,'calendar');
     const text=X.decode(new Uint8Array(await f.arrayBuffer()));
     if(gen!==epoch||serial!==id)return;
     const {between,occupied}=B.gaps(text,d.date);
     $('gapResults').innerHTML=(occupied.length?hint(tr('忙碌 ','Busy ')+joined(occupied)):'')+
       (between.length?'<div class="actions">'+between.map(([a,b],i)=>'<button data-gap="'+i+'">'+fmt(a)+'–'+fmt(b)+' · '+minutes(b-a)+'</button>').join('')+'</div>':
       note(tr('当天没有两段分开的日程。请手动设置自习时段。','No gap between separate events on this date. Set a study period manually.')));
     $('gapResults').onclick=e=>{
       const target=e.target.closest('[data-gap]');
       if(target)timing(between[+target.dataset.gap]);
     };
   });
 }
 const areaList=()=>'<datalist id="areas">'+cfg.zones.map(n=>'<option value="'+h(n)+'"></option>').join('')+'</datalist>';
 const dateField=d=>prompt('date',word('date'),d,'type="date"');
 function roomEditor(add=false){
   const startFresh=add&&state.demo;
   const data=startFresh?fresh():raw();
   const old=add?S.fields('','','','','quiet',false):data.rooms[active];
   if(!old)return;
   const field=(k,v,example)=>prompt(k,word(k),v,'maxlength="1080" placeholder="'+example+'"');
   modal(add?word('add'):tr('编辑教室','Edit room'),
     (startFresh?note(tr('用第一间教室新建清单，示例教室不会带入。请按实际情况设置出发和结束时间。','This starts a new list without demo rooms. Check your study time and walking estimates.'))+
       '<div class="tri">'+dateField(data.date)+prompt('start',word('start'),data.start)+prompt('end',word('end'),data.end)+'</div>':
       hint(h(data.date)+' · '+tr('仅这一天的安排','One day only')))+
     (startFresh?'':areaList())+
     '<div class="pair">'+prompt('name',word('name'),old.name,'maxlength="64" placeholder="E 201"')+
     prompt('area',word('area'),old.area,'maxlength="48" list="areas"')+'</div>'+
     '<div class="pair"><label class="field">'+tr('允许用途','Permitted use')+'<select id="use">'+['quiet','talk','both'].map(v=>'<option value="'+v+'"'+(old.kind===v?' selected':'')+'>'+word(v)+'</option>').join('')+
     '</select></label>'+box('hasPower',word('power'),old.power)+'</div>'+
     hint(tr('分别填写允许使用时间和查询到的空闲时间。只取两者重叠的部分。用逗号分段，填 ? 表示未知。全天开放可填 *。','Enter both access hours and free times. Only overlaps count. Separate ranges with commas, ? for unknown, * for all day.'))+
     field('open',old.open,'08:00-22:00')+field('free',old.free,'08:00-10:00, 12:30-17:00')+
     field('busy',old.busy,'14:00-15:00')+
     '<div class="pair">'+prompt('seen',word('seen'),old.seen,'maxlength="5" placeholder="14:05"')+box('skip',tr('本次暂不使用','Exclude for now'),old.skip)+'</div>',
     (add?'':btn('delete',word('remove'),'link danger'))+btn('saveRoom',word('save'),'primary'),'wide');
   if(!add)$('delete').onclick=safe(()=>{
     const rooms=data.rooms.filter((r,i)=>i!==active);
     update({...data,rooms,pin:cfg.pin===cfg.rooms[active]?'':data.pin},0);
     toast(tr('已从本页移除，可撤销。','Removed from this page. You can undo.'));
   });
   $('saveRoom').onclick=safe(()=>{
     const room={name:val('name'),area:val('area'),kind:val('use'),power:$('hasPower').checked,skip:$('skip').checked,
       open:val('open'),free:val('free'),busy:val('busy'),seen:val('seen')};
     const rooms=data.rooms.slice(),idx=add?rooms.length:active;
     rooms[idx]=room;
     const pin=!add&&cfg.pin===cfg.rooms[active]?(room.skip?'':room.name):data.pin;
     if(startFresh){
       apply({data:{...data,rooms,date:val('date'),start:val('start'),end:val('end'),kind:room.kind==='talk'?'talk':'quiet'},demo:false},0,'new');
       toast(tr('请在时间设置中核实起点、终点和步行用时。','Check start, destination and walking times in Timing.'));
     }else update({...data,rooms,pin},idx);
   });
 }
 function onsite(full){
   const d=raw(),r=cfg.rooms[active];
   if(full&&r.skip){
     update({...d,rooms:d.rooms.map((v,i)=>i===active?{...v,skip:false,seen:''}:v)});return;
   }
   const scheduled=option()?.stops.find(s=>s.index===active);
   const current=Math.floor(((Date.now()+CST)%DAY)/60000);
   const suggested=date()===d.date&&current>=cfg.start&&current<cfg.end?current:
     scheduled?.start??r.windows[0]?.[0]??cfg.start;
   modal(full?tr('到场发现没座','No seat on arrival'):word('now'),
     '<b>'+h(r.area+' · '+r.name)+' · '+d.date+'</b>'+
     hint(full?tr('可以从这栋楼按剩余时间重排。若还没出发，只排除这间教室即可。','Replan from this building for the time left. If you have not set out, simply exclude this room.'):
       tr('以你核实的时刻和座位作为第一站。当时不能开始学习时，请先修正时段。','Start at a seat you have checked. Pick a time when the room can be used.'))+
     prompt('arrived',tr('实际到场时间','Actual arrival time'),fmt(suggested),'maxlength="5"')+
     hint(tr('仅记录手填信息，不使用定位。','Manual entry only. No location access.')),
     (full?btn('justSkip',tr('只排除这间','Exclude only')):'')+btn('replan',tr('从这里重排','Replan from here'),'primary'));
   const roomChange=(skip,seen='')=>d.rooms.map((v,i)=>i===active?{...v,skip,seen}:v);
   if(full)$('justSkip').onclick=safe(()=>update({...d,rooms:roomChange(true),pin:cfg.pin===r?'':d.pin}));
   $('replan').onclick=safe(()=>{
     const start=fmt(R.clock(val('arrived')));
     const next={...d,start,from:r.area,pin:full?'':r.name,rooms:roomChange(full,full?'':start)};
     const prepared=R.prepare(next);
     if(!full)check(prepared.pin.windows.some(([a])=>a===prepared.start)&&!prepared.pin.why,'now');
     update(next);
   });
 }

 function saveText(file,text,type){download('study-stops-'+file,text,type);}
 const saveBackup=()=>saveText('day.json',B.backup(raw(),budget,state.demo),'application/json');
 const tsvType='text/tab-separated-values;charset=utf-8';
 function load(){
   const defaultData=state.demo?fresh():{...raw(),pin:''};
   const template=B.tsv(S.demo(T.en()).rooms,T.en());
   const grid=T.en()?'Room\tBuilding\tAllowed\tUse\tPower\t13:00-14:20\t14:20-16:00\t16:00-17:30\nW 201\tWest\t08:00-22:00\tQuiet\tYes\tFree\tBusy\t?\nW 303\tWest\t08:00-20:00\tBoth\t?\t?\tFree\tFree':
     '教室\t楼栋\t允许自习\t用途\t电源\t13:00-14:20\t14:20-16:00\t16:00-17:30\nW 201\t西楼\t08:00-22:00\t安静\t有\t空闲\t占用\t?\nW 303\t西楼\t08:00-20:00\t均可\t?\t?\t空闲\t空闲';
   let data=null,serial=0,example=false;
   modal(tr('录入空教室','Enter rooms'),(state.demo?'':hint(tr('确认导入会替换当天清单和现场标记。要保留当前版本，请先用「带走路线」保存存档。','Import replaces the current list and observations. Use Export to save a backup first.')))+
     '<div class="actions">'+btn('manualRoom',tr('手动加一间','Add one room'),'soft')+selectFile('tableFile',tr('选择表格 / 存档','Table or backup'),'.xlsx,.csv,.tsv,.txt,.json')+'</div>'+
     hint(tr('选择 XLSX 工作表、UTF-8 CSV、TSV 或本工具的 JSON。每间教室一行。只用当天的开放安排和空闲时段。','Choose XLSX, UTF-8 CSV, TSV or a Study Stops JSON. One room per row. Use one day of access and availability data.'))+
     '<details class="fold" id="pasteBox"><summary>'+tr('粘贴当天空闲表 · 下载模板','Paste availability or get templates')+'</summary>'+
     hint(tr('明细表须有教室、楼栋、允许自习、当天空闲、用途。可另填电源和临时占用。网格表用时间段作列名，格内填「空闲」「占用」或「?」。校方未确认可自习时，允许自习列留空。','Use Room, Building, Allowed, Free, Use with optional Power and Blocked. For grids, use time range columns filled with Free, Busy or ?. Leave Allowed blank if access is unconfirmed.'))+
     '<textarea id="paste" rows="5" maxlength="1000000" aria-label="'+tr('粘贴空闲表','Availability table')+'" placeholder="'+h(grid)+'"></textarea>'+
     '<div class="actions">'+btn('previewText',tr('读取粘贴内容','Preview table'),'soft')+btn('fillGrid',tr('试填时间网格','Try example grid'),'link')+'</div>'+
     '<div class="actions">'+btn('listTemplate',tr('明细模板 TSV','List TSV'),'link')+btn('gridTemplate',tr('网格模板 TSV','Grid TSV'),'link')+'</div></details>'+
     '<div id="sheetInfo"></div><div id="preview" class="stack" aria-live="polite"></div>'+
     '<div id="manualTimes" class="stack"><div class="tri">'+dateField(defaultData.date)+
     prompt('start',word('start'),defaultData.start)+prompt('end',word('end'),defaultData.end)+'</div>'+
     '<div class="pair">'+prompt('from',word('from'),defaultData.from,'maxlength="48" list="inputAreas"')+
     prompt('to',word('to'),defaultData.to,'maxlength="48" list="inputAreas"')+'</div>'+
     hint(tr('请核对日期。起终点楼栋留空则不计算该段步行。导入后点「时间设置」修改步行时长。','Confirm the date. Blank endpoints omit walking at that end. Adjust estimates in Timing after import.'))+'</div>',
     btn('applySource',tr('确认导入','Use these rooms'),'primary',true),'wide');
   const gen=epoch;
   $('manualRoom').onclick=()=>roomEditor(true);
   $('listTemplate').onclick=()=>saveText('list.tsv',template,tsvType);
   $('gridTemplate').onclick=()=>saveText('grid.tsv','\ufeff'+grid,tsvType);
   function invalidate(clear=true){
     if(example){
       for(const k of ['from','to'])if($(k).value===tr('西楼','West'))$(k).value=defaultData[k];
     }
     ++serial;data=null;example=false;$('preview').replaceChildren();
     if(clear)$('sheetInfo').replaceChildren();
     $('manualTimes').hidden=false;$('applySource').disabled=true;
   }
   function preview(report){
     data=report;
     const rooms=report.rooms;
     $('manualTimes').hidden=!!report.backup;
     const areaNames=[...new Set(rooms.map(r=>r.area))];
     const warnings=[];
     if(report.settings?.demo)warnings.push(tr('示例存档','Demo backup'));
     if(report.backup)warnings.push(report.backup.date+' · '+report.backup.start+'–'+report.backup.end);
     if(report.extra?.length)warnings.push(tr('未用到的列 ','Unused columns ')+report.extra.join(', '));
     if(report.notes?.hidden||report.notes?.hiddenCols||report.notes?.formulas)warnings.push(tr('含隐藏数据或公式缓存，请核对。','Includes hidden data or cached formulas. Verify first.'));
     if(report.head)warnings.push(tr('只读本表第 '+report.head+' 行表头之后的内容。','Using one sheet after header row '+report.head+'.'));
     const unknown=rooms.filter(r=>!R.ranges(r.open).length||!R.ranges(r.free).length).length;
     $('preview').innerHTML='<datalist id="inputAreas">'+areaNames.map(a=>'<option value="'+h(a)+'"></option>').join('')+'</datalist>'+
       '<b>'+tr('共 '+rooms.length+' 间，'+unknown+' 间缺少开放或空闲依据',rooms.length+' rooms, '+unknown+' without confirmed hours or free time')+'</b>'+
       hint(warnings.join(' · '))+'<div class="samples">'+rooms.slice(0,4).map(r=>'<p>'+h(r.area+' · '+r.name+' · '+(r.free||'—'))+'</p>').join('')+'</div>';
     $('applySource').disabled=false;
   }
   $('paste').oninput=()=>{invalidate();$('tableFile').value='';};
   const parse=()=>{invalidate();$('tableFile').value='';preview(B.fromText($('paste').value));};
   $('previewText').onclick=safe(parse);
   $('fillGrid').onclick=safe(()=>{
     $('paste').value=grid;parse();example=true;
     $('from').value=$('to').value=T.en()?'West':'西楼';
   });
   $('tableFile').onchange=safe(async e=>{
     invalidate();$('paste').value='';$('pasteBox').open=false;
     const f=e.target.files[0],seq=serial;
     if(!f)return;
     if(/\.xlsx$/i.test(f.name)){
       const wb=await X.workbook(f);
       if(gen!==epoch||serial!==seq)return;
       const first=Math.max(0,wb.sheets.findIndex(s=>!s.hidden));
       $('sheetInfo').innerHTML='<label class="field">'+tr('仅使用所选工作表','Use only this worksheet')+
         '<select id="sheet">'+wb.sheets.map((s,i)=>'<option value="'+i+'"'+(i===first?' selected':'')+'>'+h(s.name)+(s.hidden?tr('（隐藏）',' (hidden)'):'')+'</option>').join('')+'</select></label>';
       const selectSheet=async()=>{
         invalidate(false);const id=serial;
         const rawTable=await wb.read(+$('sheet').value);
         if(gen===epoch&&serial===id)preview(B.parse(rawTable));
       };
       $('sheet').onchange=safe(selectSheet);return selectSheet();
     }
     const backup=/\.json$/i.test(f.name);
     check(backup||/\.(tsv|csv|txt)$/i.test(f.name),'file');
     check(f.size<=(backup?1500000:1048576),'size');
     const s=X.decode(new Uint8Array(await f.arrayBuffer())).replace(/^\ufeff/,'');
     if(gen!==epoch||serial!==seq)return;
     if(backup){
       const value=B.restore(s);preview({rooms:value.data.rooms,backup:value.data,settings:value});
     }else preview(B.fromText(s));
   });
   $('applySource').onclick=safe(()=>{
     check(data,'pick');
     const values=data.backup||{...defaultData,date:val('date'),start:val('start'),end:val('end'),from:val('from'),to:val('to'),rooms:data.rooms};
     apply({data:values,demo:data.settings?.demo??example,custom:true,budget:data.settings?.budget},0,'new');
   });
 }
 function exports(){
   const p=option();
   modal(word('export'),(p?'<canvas id="card" aria-label="'+tr('路线图预览','Route preview')+'"></canvas>'+
     hint(tr('图和文字包含所选日期、教室和时间。二维码只指向自习接力。发给同学前，请先检查图上内容。','Images and text contain rooms, date and times. The QR opens only Study Stops. Check the preview before sharing.'))+
     '<div class="actions">'+btn('png',tr('保存路线图','Save PNG'),'primary')+btn('copy',tr('复制文字','Copy text'),'soft')+'</div>'+
     '<hr class="rule"><div class="actions"><label class="row">'+tr('结束前提醒','Alert before end')+
     '<select id="alert">'+[0,3,5,10].map(n=>'<option value="'+n+'"'+(n===5?' selected':'')+'>'+(n?minutes(n):tr('关闭','Off'))+'</option>').join('')+'</select></label>'+
     btn('ics',tr('导出日历 ICS','Export ICS'))+'</div>'+
     hint(tr('每段自习一个日程。提醒最早在该段开始时触发，是否生效取决于日历软件。导出不会预约教室。','One event per study stop. Alarm support varies by app. Alerts never precede the start. This does not make a booking.'))+'<hr class="rule">':'')+
     '<div class="actions">'+btn('json',word('backup')+' · JSON','soft')+(cfg.rooms.length?btn('tsv',tr('空闲表 TSV','Room list TSV')):'')+'</div>'+
     hint(tr('存档包括日期、教室时段、步行估计与现场标记，请妥善保管。TSV 仅含教室基础信息和时段，省略现场标记和行程。','Keep backups private. They include rooms, times, walking estimates and observation data. TSV leaves out observations and trip settings.')),
     btn('finish',word('done'),'link'),'exportBox');
   $('finish').onclick=close;$('json').onclick=safe(saveBackup);
   if($('tsv'))$('tsv').onclick=()=>saveText('rooms.tsv',B.tsv(raw().rooms,T.en()),tsvType);
   if(!p)return;
   RoomCard.draw(cfg,p,$('card'),T.en(),state.demo);
   $('png').onclick=safe(async()=>{
     const file=await new Promise(resolve=>$('card').toBlob(resolve,'image/png'));
     if(file)download('study-stops-'+cfg.date+'.png',file,'image/png');
   });
   $('copy').onclick=safe(()=>{
     const txt=RoomCard.copy(cfg,p,T.en(),state.demo);close();return Kit.copy(txt,tr('已复制路线文字','Route copied'));
   });
   $('ics').onclick=safe(()=>saveText('plan.ics',B.ics(cfg,p,+$('alert').value,T.en()),'text/calendar;charset=utf-8'));
 }

 function reset(){
   modal(tr('重置自习路线','Reset study stops'),hint(tr(
     '新建或载入示例都会清除本页的教室、现场标记和撤销历史。可以先保存本地存档。',
     'Starting over or loading the demo clears rooms, observations and undo history. You can save a local backup first.')),
     btn('keep',word('backup'),'link')+btn('sample',tr('载入示例','Load demo'))+btn('clear',tr('新建空白','Start fresh'),'primary'));
   $('keep').onclick=safe(saveBackup);
   $('clear').onclick=safe(()=>apply({data:fresh(),demo:false},0,'new'));
   $('sample').onclick=safe(()=>apply(sample(),0,'new'));
 }
 T.header();
 $('lang').onclick=()=>{
   T.toggle();
   if(state.demo&&!state.custom)apply(sample(),active,'lang');
   else render();
 };
 $('reset').onclick=reset;
 $('help').onclick=()=>modal(tr('自习接力使用说明','Using Study Stops'),T.help());
 $('window').onclick=$('settings').onclick=()=>timing();
 $('gaps').onclick=calendar;$('load').onclick=load;
 $('export').onclick=safe(exports);
 $('add').onclick=()=>roomEditor(true);
 $('undo').onclick=undo;
 $('power').onchange=$('kind').onchange=safe(()=>update({...raw(),power:$('power').checked,kind:$('kind').value}));
 const actions={
   unpin:()=>update({...raw(),pin:''}),
   timing:()=>timing(),add:()=>roomEditor(true),edit:()=>roomEditor(),
   seat:()=>onsite(false),skip:()=>onsite(true),
   back:()=>{
     const row=document.querySelector('.roomRow[aria-pressed="true"]');
     row?.focus({preventScroll:true});
     row?.scrollIntoView({block:'center'});
   }
 };
 document.querySelector('main').addEventListener('click',safe(event=>{
   const node=event.target.closest('[data-act],[data-budget],[data-stop],[data-room]');
   if(!node)return;
   const {act:command,budget:choice,stop,room}=node.dataset;
   if(command)return actions[command]();
   if(choice!==undefined){
     budget=+choice;
     active=option()?.stops[0]?.index??active;
     render();
     document.querySelector('[data-budget="'+budget+'"]').focus({preventScroll:true});
     return;
   }
   active=room!==undefined?+room:option().stops[+stop].index;
   render();
   const small=matchMedia('(max-width:860px)').matches;
   const detail=$('detail');
   if(small||room===undefined){
     detail.focus({preventScroll:true});
     detail.scrollIntoView({block:small?'start':'nearest'});
   }else document.querySelector('[data-room="'+active+'"]').focus({preventScroll:true});
 }));
 apply(sample(),0,'new');
})();
