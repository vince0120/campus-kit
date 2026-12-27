'use strict';
const ShuttleWords=(()=>{
 const {$,icon}=Kit;
 let en=new URL(location.href).searchParams.get('lang')==='en';
 const t=(cn,eng)=>en?eng:cn;
 const errors={
   name:['请检查线路名和站名。限 44 个字符，不能以 = + - @ 开头。','Check line and stop names. Use 1–44 characters. Names cannot start with = + - @.'],
   clock:['请用 24 小时制，如 07:30。多班用空格隔开。','Use 24-hour times such as 07:30, separated by spaces.'],
   date:['请检查日期，用 YYYY-MM-DD。','Check dates. Use YYYY-MM-DD.'],
   depart:['请填写发车时间。','Enter departure times.'],
   duplicateTime:['同一行出现重复发车时间。','A departure appears twice on the same row.'],
   manyTimes:['每行最多 240 班。','Limit each row to 240 departures.'],
   range:['等间隔写成 08:00-09:00/20。间隔 1–240 分钟，须整除起止间隔，不能跨日。','Use 08:00-09:00/20. An interval of 1–240 minutes must land exactly on the end time within one day.'],
   days:['运行日用 1–7 代表周一到周日，如 1-5、67 或 *。仅加开用 - 并填加开日期。','Use 1–7 for Mon–Sun. Try 1-5, 67 or *. For special dates only, enter - and fill Add.'],
   dates:['每行停开、加开各最多 80 个日期。','Limit each exception field to 80 dates.'],
   source:['请检查时刻表和来源说明，说明限单行 160 字符。','Check the table and source label. Use one line up to 160 characters.'],
   same:['上、下车站不能相同。','A line must connect two different stops.'],
   contradiction:['同一天既停开又加开，请核对。','The same date is both added and excluded.'],
   ride:['请填 1 到 300 分钟的整数车程。','Ride time must be 1–300 whole minutes.'],
   rows:['需要 1–160 行有效班次。表格原件最多 400 行。','Enter 1–160 service rows. Maximum 400 source rows.'],
   bounds:['生效日不能晚于截止日。','Start date must be on or before the end date.'],
   many:['展开后整张表最多 6,000 个发车时间。','Up to 6,000 departures after expanding intervals.'],
   stop:['请选择时刻表中的站名。','Choose stops from the timetable.'],
   tripSame:['请选择不同的上车站和下车站。','Choose two different stops.'],
   window:['出行窗口须大于 0 且不超过 24 小时。跨日请勾选次日。','Use a positive window up to 24 hours. For an overnight trip, choose next day.'],
   buffer:['请填 0–120 的整数分钟，晚到模拟为 0–45。','Use whole minutes from 0–120. The delay slider accepts 0–45.'],
   stale:['日期超出班次表有效期。请先查最新时刻。','Outside this timetable’s date range. Check for an update.'],
   duplicate:['与另一行有相同线路、车站和发车时间。请核对两行。','Overlaps another row for the same line, stops and departure. Check both rows.'],
   formula:['工作表含公式或无法读取的值。请先粘贴为值并检查。','The sheet has formulas or unreadable cells. Paste as values and check first.'],
   header:['请在前 15 行中包含表头，按模板填写六个必需字段。','Include the six required columns from the template in the first 15 rows.'],
   columns:['同一字段出现多次。只保留一列。','A field appears more than once. Keep a single column.'],
   size:['内容为空或过长。文本限 30 万字符，存档限 200 万字符。','Input is empty or too large. Up to 300k characters of table text or 2M characters of backup data.'],
   file:['请使用普通 XLSX、UTF-8 CSV / TSV 或本工具的 JSON。文件上限 8 MB。','Use a regular XLSX, UTF-8 CSV / TSV or Shuttle Planner JSON. Maximum 8 MB.'],
   backup:['这份存档有缺失或格式不符。原表未变。','Invalid or incomplete Shuttle Planner backup. Your table is unchanged.'],
   calendar:['只能为满足到达要求的原定行程设提醒。提醒限 0–120 分钟。','Choose an on-time scheduled trip. A reminder can be 0–120 minutes early.'],
   newStop:['请填写不同于原始两站的新上车站。','Pick a new boarding point distinct from both original stops.'],
   offset:['提前用负数，推迟用正数。填写 −120 到 120 之间的整数。','Enter a whole number from −120 to 120. Use a negative value for an earlier departure.'],
   pointDuration:['新车程超出 1–300 分钟。请检查方向或直接另填一行。','Ride time would fall outside 1–300 minutes. Check the sign or enter a separate row.'],
   pointDay:['调整后会跨日。请另填一行，核对运行日和例外日期。','The change crosses midnight. Create a separate row and verify service dates.']
 };
 function reason(e){
   const desc=Object.hasOwn(errors,e.code)?errors[e.code]:errors.file;
   return (e.row?t('第 '+e.row+' 行 · ','Row '+e.row+' · '):'')+t(...desc)+
     (e.data?' ('+String(e.data).slice(0,28)+')':'');
 }
 function header(){
   for(const el of document.querySelectorAll('[data-en]')){
     if(el.dataset.zh===undefined)el.dataset.zh=el.textContent;
     el.textContent=t(el.dataset.zh,el.dataset.en);
   }
   $('language').textContent=t('English','中文');$('language').lang=t('en','zh-CN');
   $('help').innerHTML=icon('info')+t('使用说明','Guide');
   for(const [id,cn,eng] of [['reverse','设置回程','Plan return'],['delay','首程晚到几分钟','First ride delay in minutes'],['close','关闭','Close'],['ticket','行程','Itinerary']]){
     $(id).setAttribute('aria-label',t(cn,eng));
     if(id==='reverse')$(id).title=t(cn,eng);
   }
   document.documentElement.lang=t('zh-CN','en');
   document.title=$('title').textContent+' · CampusKit';
   document.querySelector('.crumb').textContent=$('title').textContent;
   document.querySelector('footer>span').innerHTML=icon('lock',15)+t('数据在本机处理','Processed on this device');
   const links=document.querySelectorAll('footer a');
   links[0].textContent=t('离线下载','Offline files');links[1].textContent=t('反馈问题','Feedback');
 }
 function switchLanguage(){
   en=!en;const url=new URL(location.href);
   if(en)url.searchParams.set('lang','en');else url.searchParams.delete('lang');
   try{history.replaceState(null,'',url);}catch{}
   header();
 }
 function guide(){
   return [
     ['先看示例','Start with the sample','9 点上课，8:06 出门。到南门换车还有 4 分钟余量。拖动滑块，从晚 4 分钟变到晚 5 分钟，比较下一班和提早出门。','For a 09:00 class, leave at 08:06. Move the first ride delay from 4 to 5 minutes and compare the missed transfer with an earlier start.'],
     ['用自己的班次','Use your own times','点「换成我的表」。可以手填一条线路再添加，也能粘贴表格、导入 XLSX 或打开同学发来的班次文件。每行只写同一天、方向和车程相同的一组班次。用实际上车站的时刻。','Choose Use my timetable. Enter one row and add more, paste a table or load an XLSX or shared schedule. Each row describes one direction with one duration and service pattern. Use times at the actual boarding stop.'],
     ['注明日历例外','Check the calendar','工作日按周一至周五处理，不识别校历或调休。用停开、加开记录特殊日期。同一行的例外影响整行，若取消一班，请先把它单列。','Weekdays means Monday to Friday. Enter holidays and make-up days in Skip and Add. These dates apply to a whole row. Separate individual cancellations onto their own row.'],
     ['怎么算','How the clock works','从每班发车前减去步行和提前候车时间。换乘须满足换站步行与第二次候车。到课前要留足末段步行和预留时间。只在站名相同处换一次车，同车经过中间站请录成直达。','Subtract walking and boarding time from each departure. At the same transfer stop, allow for the connecting walk and boarding again. Include the final walk and arrival buffer. For a through service enter one direct ride.'],
     ['晚到模拟','Test a delay','只让第一辆车到站变晚。第二班仍准时，错过后尝试到达最早的替代班次。滑块不改变原定行程，不估计概率。次日选项允许跨午夜，未选时只查当天发车的班次。','Only the first arrival changes. Connecting buses run on schedule. If you miss one, the planner finds the earliest arrival still possible. The slider leaves your scheduled trip intact. Choose next day to include departures after midnight.'],
     ['离开前保存','Before closing','不自动保存。班次文件包含站名、线路、例外日期和来源，请检查后再发给同学。个人存档还包含出行设置。日历采用 UTC+8，提醒能否触发取决于日历应用。','No auto-save. A timetable file includes stops, lines, dates and source. Review it before sharing. A personal backup also includes trip settings. Times use UTC+8. Check imported alerts in your calendar app.']
   ].map(([a,b,c,d])=>'<section><h3>'+t(a,b)+'</h3><p>'+t(c,d)+'</p></section>').join('');
 }
 return {t,header,reason,switchLanguage,guide,get en(){return en;}};
})();
