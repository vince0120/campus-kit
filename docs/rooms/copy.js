'use strict';
const RoomWords=(()=>{
 let english=new URL(location.href).searchParams.get('lang')==='en';
 const {icon,$}=Kit;
 const tr=(a,b)=>english?b:a;
 const terms={
   start:['从几点出发','Leave at'],end:['下一节课 / 截止','Next class / finish'],from:['出发楼栋','Start building'],to:['下一站楼栋','End building'],
   date:['使用日期','Date'],limit:['换教室上限','Room change limit'],name:['教室名称','Room name'],area:['楼栋','Building'],
   quiet:['安静自习','Quiet study'],talk:['小组讨论','Discussion'],both:['两种均可','Both uses'],power:['确认有电源','Power verified'],
   open:['允许自习时段','Allowed hours'],free:['已查到的空闲时段','Reported free times'],busy:['临时停用 / 占用','Closures or bookings'],
   seen:['现场见到空座的时间','Seat observed at'],pack:['收拾','Packing'],walk:['步行','Walking'],
   wait:['等待','Waiting'],slack:['到站余量','Time to spare'],study:['自习','Study'],apply:['重新规划','Plan route'],
   today:['今天','Today'],edit:['编辑','Edit'],cancel:['取消','Cancel'],remove:['移除','Remove'],done:['完成','Done'],save:['保存','Save'],
   excluded:['暂不使用','Excluded'],seat:['座位未核实','Seat unknown'],selected:['在路线上','On route'],usable:['可选时段','Eligible'],
   timing:['时段与步行设置','Time and travel'],day:['学期课表空档','Calendar gaps'],
   backup:['保存本地存档','Back up locally'],export:['带走路线','Take your route'],add:['增加教室','Add a room'],
   change:['换一次','One change'],none:['留在一处','Stay put'],now:['我已坐在这里','Start here'],full:['现场没座','No seats here']
 };
 const reasons={
   skip:['已标记暂不使用','Marked as unavailable'],mode:['不符合当前用途','Different use'],outlet:['未确认有电源','No confirmed power'],
   closed:['未确认开放或已关闭','Closed or hours unknown'],unknown:['空闲情况未知','No confirmed free time'],
   separate:['空闲与开放时间不重合','No overlap between access and availability'],
   occupied:['候选时间均被占用','All candidate periods blocked'],
   short:['在选定时段内扣除余量后过短','No long enough window in range']
 };
 const messages={
   name:['请给教室填写名称和楼栋，分别限 64 和 48 字。','Enter a room and building of up to 64 and 48 characters respectively.'],
   clock:['请用 08:00 这样的时刻，24:00 只可作为结束时间。','Use times such as 08:00. Only an end time can be 24:00.'],
   span:['每段写为 08:00-09:40，多个时段用逗号分开，不能跨日。','Use 08:00-09:40 and commas between ranges. No overnight intervals.'],
   ranges:['每项最多填 32 个时段。','Use up to 32 time ranges per field.'],
   duration:['结束时刻应晚于出发时刻，且在同一天。','Set a later finish on the same day.'],
   date:['请填写有效日期。','Enter a valid date.'],
   numbers:['请在标明的范围内填整数分钟。','Enter whole minutes within the stated limits.'],
   walks:['步行时间每行填两个不同楼栋和 0–240 分钟，无法通行写 x。','Use two different buildings and 0–240 minutes per line, or x for no route.'],
   duplicateWalk:['一对楼栋只填一次，反向用时相同。','List a building pair once. Walking times are symmetric.'],
   zones:['包括起终点，最多支持 18 个不同楼栋。','Use at most 18 buildings including start and end.'],
   rooms:['请提供 1–160 间教室，表头前最多 39 行。','Use 1–160 rooms and at most 39 rows before the header.'],
   duplicate:['教室名不能重复。楼栋不同请把楼号也写进名称。','Use unique room names. Add the building identifier if needed.'],
   options:['请核实用途、电源和现场状态。','Check the use, power and observation fields.'],
   pin:['起点教室不在列表里。','Starting room missing.'],
   now:['指定的出发时刻不在该室可用时段。请先核对数据。','The selected start is outside this room’s usable window.'],
   stops:['换教室上限为 0 到 3 次。','Allow 0 to 3 changes.'],
   cell:['未识别的单元格。请用空闲、占用或问号。','Use Free, Busy or ? in the grid.'],
   kind:['用途填安静、讨论或均可。','Use Quiet, Talk or Both.'],
   power:['电源栏用有、无或问号。','Use Yes, No or ? for power.'],
   header:['请检查教室、楼栋、允许自习、当天空闲和用途这五列。也可用多个时间段列代替当天空闲。','Include Room, Building, Allowed, Free and Use. Time interval columns can replace Free.'],
   repeat:['发现重复列名。','Duplicate column name.'],
   mixed:['每张表只用一种方式表示空闲。请在当天空闲列和时间网格间选一种。','Use either a Free column or an interval grid.'],
   overlap:['网格表头的时间段不能重叠。','Times in grid headers must not overlap.'],
   formula:['原表含错误或没有缓存的公式，请先复制为值。','Cell error or uncached formula. Paste values instead.'],
   merges:['请先展开合并区域，每间教室占一行。','Unmerge cells and use one row per room.'],
   size:['请缩小文件。XLSX 限 24 MiB，日历 3 MiB，文本 1 MiB。','Limits are 24 MiB for XLSX, 3 MiB for ICS, 1 MiB for text.'],
   calendar:['选择完整的课程日历 .ics 文件，最多 3 MiB。','Choose a complete .ics course calendar up to 3 MiB.'],
   partial:['有日历记录无法识别，不能用它推断空档，请手动设置。','Incomplete calendar. Set the gap manually to avoid false availability.'],
   backup:['不能读取这份自习接力存档。','Could not load this Study Stops backup.'],
   selection:['请先选择一条可行路线。','Choose a feasible plan first.'],
   file:['请选择 XLSX、UTF-8 CSV、TSV、TXT 或本工具的 JSON 存档。','Choose XLSX, UTF-8 CSV, TSV, TXT or a Study Stops JSON backup.'],
   table:['无法读取表格。请检查分隔符、编码、表头和说明行。','Could not read the sheet. Check headers, encoding and separators.'],
   zip:['无法读取此文件。请将旧版 XLS 另存为 XLSX，或粘贴表格。','Convert older XLS files to XLSX or paste the table.'],
   sheet:['读取失败。请只保留需要的教室和时段，另存为 XLSX 或 UTF-8 TSV。','Cannot read this sheet. Save the relevant rows as XLSX or UTF-8 TSV.'],
   day:['日期已改变。请重新核实可用时段。','Date changed. Check all times again.'],
   pick:['请先读取表格。','Preview a table first.']
 };
 const word=k=>tr(...terms[k]);
 const why=k=>tr(...reasons[k]);
 const minutes=n=>tr(n+' 分钟',n+' min');
 const changes=n=>n===0?word('none'):tr('最多换 '+n+' 次','Up to '+n+(n===1?' move':' moves'));
 const reason=e=>{
   const code=e?.code||e;
   const choices=Object.hasOwn(messages,code)?messages[code]:['big','browser','part','encoding','serial','csv'].includes(code)?messages.sheet:messages.table;
   return tr(...choices)+(e?.where?' · '+String(e.where).slice(0,90):'');
 };
 function header(){
   if(!$('lang')){
     $('help').insertAdjacentHTML('beforebegin','<button id="lang"></button>');
     $('load').insertAdjacentHTML('afterbegin',icon('upload'));
     $('export').insertAdjacentHTML('afterbegin',icon('download'));
   }
   document.documentElement.lang=tr('zh-CN','en');
   document.title=tr('自习接力','Study Stops')+' · CampusKit';
   for(const el of document.querySelectorAll('[data-en]')){
     el.dataset.zh??=el.textContent;
     el.textContent=tr(el.dataset.zh,el.dataset.en);
   }
   document.querySelector('.crumb').textContent=$('title').textContent;
   $('lang').textContent=tr('EN','中文');$('help').innerHTML=icon('info')+tr('使用说明','Help');
   $('kind').ariaLabel=tr('自习用途','Use of space');
   $('close').innerHTML=icon('close');$('close').ariaLabel=tr('关闭','Close');
   document.querySelector('footer>span').innerHTML=icon('lock',15)+tr('数据在本机处理','Processed on this device');
   const links=document.querySelectorAll('footer a');
   links[0].textContent=tr('离线下载','Offline kit');links[1].textContent=tr('反馈问题','Feedback');
 }
 function toggle(){
   english=!english;
   const url=new URL(location.href);
   if(english)url.searchParams.set('lang','en');else url.searchParams.delete('lang');
   try{history.replaceState(null,'',url.href);}catch{}
   header();
 }
 function help(){
   return tr(
     '<ol><li>先向学校核对当天哪些教室允许自习、哪些时段没有排课。两种条件同时满足才会参与计算。空白和问号都代表没有依据，不能直接当成空闲。云端查询、座位预约和自动定位均未接入。</li>'+
     '<li>设定出发和下一节课时间、楼栋和步行分钟数。可以从单独导出的课程日历选两节课之间的空档。日历只按 UTC+8 读取忙碌区间，不读取实时校务数据。</li>'+
     '<li>每段至少达到设定时长。收拾后离开必须早于可用时段结束或预留足够清场时间。最后还须走到下一站，并留出到课余量。楼栋间时间按直接步行用时填写。</li>'+
     '<li>选择换教室上限，比较净自习时长。相同时先选停靠少的路线，再选步行短、到站早的路线。中间如需离开再返回同一间，也算一次换场。</li>'+
     '<li>点一间教室可看具体时刻。现场没座时排除这间，再按实际起点和剩余时间重排。到场核实后可锁定第一间。现场情况随时变化，空座记录只是个人观察。</li>'+
     '<li>导出的图片和文字含日期、教室。二维码只打开工具。提醒依赖日历软件支持。备份含完整路线设置和空闲数据，请自行保管。</li></ol>',
     '<ol><li>Check your school’s access rules and free times for one day. Both must be known. Blank cells and question marks never imply free time. There is no live seat feed, booking service or location access.</li>'+
     '<li>Set the gap, buildings and direct walking times. Optional ICS import reads busy intervals only, at UTC+8.</li>'+
     '<li>Each stop must meet your minimum study length. Packing must finish before closure with room for your exit buffer. Leave enough time to walk to the final building and arrive early.</li>'+
     '<li>Compare limits on room changes. Ties prefer fewer stops, less walking and earlier arrival, in that order. Leaving and returning counts as a change.</li>'+
     '<li>Mark a full room unavailable and replan the remaining time, or lock a verified seat as your starting point. Observations can become outdated.</li>'+
     '<li>Day cards and text include rooms and times. QR codes contain only the tool link. Check calendar alarm support. Backups include your input and settings. Keep them private.</li></ol>');
 }
 return {tr,word,why,minutes,changes,reason,header,toggle,help,en:()=>english};
})();
