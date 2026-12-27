'use strict';
const AuditCopy=(()=>{
 let english=new URL(location.href).searchParams.get('lang')==='en';
 const {icon,$}=Kit;
 const tr=(a,b)=>english?b:a;
 const texts={
   all:['全部','All'],issues:['差异','Changes'],missing:['仅课表','Missing'],extra:['仅日历','Extra'],
   changed:['有变动','Changed'],sources:['原表','Source'],plan:['已排课','Planned'],same:['一致','Matched'],
   time:['时间不同','Time differs'],room:['教室不同','Room differs'],title:['课名不同','Name differs'],moved:['已调课','Rescheduled'],
   conflict:['时间重叠','Overlap'],duplicate:['重复','Duplicate'],ignored:['已忽略','Ignored'],fixed:['已修订','Edited'],
   review:['待核对','Review'],parsed:['已展开','Parsed'],first:['学校课表','Timetable'],second:['现有日历','Calendar'],
   load:['导入课表','Open timetable'],settings:['学期设置','Term settings'],save:['导出清单','Export'],
   template:['下载模板','Templates'],add:['加入补录清单','Add to repair list'],remove:['从补录清单移除','Remove from list']
 };
 const messages={
   field:['课名须有内容，课名和教室各限 128 字，不能换行。','Enter a title. Keep each title and room on one line, up to 128 characters.'],
   weeks:['周次写成 1-4(单),6、1-16、双周或每周。每一段分别标单双周。','Use 1-4 (odd),6 or 1-16 or even or all. Mark each interval separately.'],
   weekRange:['周次倒置或超出学期范围，请检查教学周数。','Weeks are reversed or outside this term. Check its length.'],
   weekRepeat:['同一行重复指定了教学周。','A teaching week appears twice in one entry.'],
   weekEmpty:['有一段周次按单双周筛选后为空。','A week interval is empty after filtering for odd or even weeks.'],
   weekday:['请填写周一至周日或数字 1 到 7。','Enter Monday to Sunday or 1 to 7.'],
   time:['用节次 1-2 或时刻 08:00-09:40，结束时间须晚于开始时间。','Use periods 1-2 or times 08:00-09:40. End after the start.'],
   bells:['每行填一个节次的起止时刻，例如 08:00-08:45。最多 30 行。','One interval per line such as 08:00-08:45. At most 30 periods.'],
   bellOrder:['各节时刻请从早到晚填写，不可重叠。','List periods in order without overlap.'],
   noBell:['节次没有对应的时刻，请修改上课时间表。','No times for this period. Edit the bell schedule.'],
   start:['请选择第 1 周的周一，学期应在 2200 年前结束。','Choose the Monday of week 1. The term must end before 2200.'],
   count:['教学周数限 1 到 32 周。','Use 1 to 32 teaching weeks.'],
   moveDate:['请填写本学期内的日期，例如 2027-03-18。','Enter a date in this term such as 2027-03-18.'],
   moves:['请检查调课行。原日期和目标日期必填，停课只填原日期、休和可选课名。','Check the change. Supply two dates or the source date and off with an optional course name.'],
   moveRepeat:['原日期和课程已调过一次。整日调课不能与同日单门调课叠加。','Duplicate change. Do not combine a full-day move with another move for that day.'],
   alias:['每行填 日历课名 | 课表课名。每个日历课名只能对应一个课表课名。','Use Calendar title | Timetable title once per calendar title.'],
   split:['一格可能含多门课，请逐条补充。每格最多 16 条。','Check for several courses in this cell. Add up to 16 entries.'],
   parse:['无法确定课名、周次或时间，请对照原格填写。','Could not separate the course, weeks and period. Check the original cell.'],
   periodDiff:['有两处节次信息，请核对起止时间。','Two time fields were found. Check the period.'],
   merge:['合并区域跨列或不能确定连续节次。请确认覆盖的星期和时段。','Merged cells span columns or unclear periods. Check days and times.'],
   outside:['这格在星期列外。请检查是否为课程，备注可忽略。','Outside weekday columns. Check for course details or ignore notes.'],
   unread:['原表含错误或没有缓存的公式。请对照学校课表填写。','Spreadsheet error or missing formula value. Check the timetable.'],
   header:['找不到表头。明细表应有课程、星期、节次或起止时间、周次。周视图请用星期作列名。可下载模板查看。','Missing headers. Use Course, Day, Periods or Time, Weeks, or a grid with weekday headers. See templates.'],
   repeat:['表头含重复字段或星期，请先合并或重命名。','A header or weekday repeats. Combine or rename columns first.'],
   columns:['没有足够的课程列，请检查分隔符。','Not enough columns. Check the separator.'],
   empty:['没有可对照的记录，请检查表头。','No data entries. Check the header row.'],
   calendar:['日历不完整、格式有误或超过 3 MiB。请导出单独的课程日历。','Invalid calendar or over 3 MiB. Export a separate course calendar.'],
   many:['请只保留当学期课表。最多 1,100 行、600 条原表记录、每条 5,000 字及每份 3,500 次课。','Keep one term. Up to 1,100 lines, 600 entries of 5,000 characters each and 3,500 occurrences per side.'],
   blocked:['目前不能生成这份日历，请先核对待处理项和重叠时间。','Check unresolved rows, incomplete calendars and overlaps before exporting.'],
   encoding:['请把文本另存为 UTF-8。','Save text files as UTF-8.'],
   csv:['引号或分隔符有误，多行单元格请用双引号包围。','Check separators. Enclose multiline cells in double quotes.'],
   big:['文件过大。XLSX 最大 24 MiB，文本最大 4 MiB，日历最大 3 MiB。','Too large. Maximum 24 MiB for XLSX, 4 MiB for text, 3 MiB for calendars.'],
   part:['无法读取此工作表。请另存一份 XLSX 或复制单元格。','Cannot read worksheet. Save another XLSX or paste the cells.'],
   zip:['无法解压 XLSX。请先转换旧版 XLS、移除加密或粘贴表格。','Cannot open XLSX. Convert XLS, save an unencrypted copy or paste cells.'],
   browser:['此浏览器无法解压 XLSX，请粘贴或用 CSV。','This browser cannot decompress XLSX. Paste or use CSV.'],
   serial:['无法识别 Excel 日期，请改为文本。','Unknown Excel date. Convert it to text.'],
   file:['选择一个 XLSX、UTF-8 CSV、TSV、TXT 或 ICS 文件。','Choose an XLSX, UTF-8 CSV, TSV, TXT or ICS file.'],
   icsOnly:['请选择 .ics 日历，从日历软件导出的 ZIP 请先解压。','Select an .ics file. Extract any calendar ZIP first.'],
   update:['先点击「读取粘贴内容」查看结构。','Use Read pasted data first.'],
   confirm:['请先勾选核对项。','Check the confirmation box first.'],
   backup:['无法打开这份存档，请确认是课表查漏导出的 JSON。','Cannot open this file. Use a Timetable Audit JSON backup.']
 };
 function explain(e){
   const text=messages[e?.code||e]||['读取失败，请检查内容。','Could not read input.'];
   return tr(...text)+(e?.where?' · '+String(e.where).slice(0,42):'');
 }
 const word=k=>tr(...texts[k]);
 const short=d=>Number(d.slice(5,7))+'/'+Number(d.slice(-2));
 const week=n=>tr('第 '+n+' 周','Week '+n);
 const day=d=>tr('周'+'日一二三四五六'[Kit.weekday(d)],['Sun','Mon','Tue','Wed','Thu','Fri','Sat'][Kit.weekday(d)]);
 const stamp=d=>short(d)+' '+day(d);
 const count=n=>tr(n+' 次',n+(n===1?' class':' classes'));
 function header(){
   if(!$('lang')){
     $('help').insertAdjacentHTML('beforebegin','<button id="lang"></button>');
     $('load').insertAdjacentHTML('afterbegin',icon('upload'));
     $('save').insertAdjacentHTML('afterbegin',icon('download'));
   }
   document.documentElement.lang=tr('zh-CN','en');
   document.title=tr('课表查漏','Timetable Audit')+' · CampusKit';
   for(const e of document.querySelectorAll('[data-en]')){
     e.dataset.zh??=e.textContent;
     e.textContent=tr(e.dataset.zh,e.dataset.en);
   }
   document.querySelector('.crumb').textContent=$('title').textContent;
   $('lang').textContent=tr('EN','中文');
   $('help').innerHTML=icon('info')+tr('使用说明','Help');
   $('close').innerHTML=icon('close');$('close').ariaLabel=tr('关闭','Close');
   $('find').ariaLabel=$('find').placeholder=tr('课名、教室、日期…','Course, room, date…');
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

 function report(){
   const fields=tr(['状态','重叠或重复','课表日期','课表时间','课表课名','课表地点','课表来源','日历日期','日历时间','日历课名','日历地点','日历来源','调课前'],
     ['Result','Overlap or duplicate','Expected date','Time','Course','Room','Timetable source','Calendar date','Time','Course','Room','Calendar source','Before move']);
   return {...Object.fromEntries(Object.keys(texts).map(k=>[k,word(k)])),fields,warn:tr('是','Yes')};
 }
 const help=()=>tr(
   '<ol><li>导入学校课表，指定第 1 周周一、单双周规则和每节课的时刻。完全在本机运行。<b>两边都用 UTC+8</b>，请确认与学校一致。</li>'+
   '<li>课表可以用明细、周视图或单独的 ICS。切换到「原表」检查每一条已展开的日期和无法识别的内容。按导入预览选择表头，只读一个工作表和表头之后的内容。</li>'+
   '<li>日历软件中导出对应学期的课程日历，解压后选 .ics 文件。课程以外的活动也会列为「仅日历」。不读取账号，不直接修改日历。</li>'+
   '<li>先消耗时间、课名和教室相同的记录，再按同时间同课名、调课前原记录、当天同课名、同一时段的顺序提示可能的差异。每一步必须双方都只剩一条。课名与地点忽略大小写、兼容字符和空格宽度。没有模糊匹配。</li>'+
   '<li>只选确定遗漏的课来生成补充日历。时间和地点变动须在原日历核实和修改。完整日历用于新建的空白日历。重复导入同一份文件可能新增副本。</li>'+
   '<li>支持当天结束的定时课程、常见日 / 周重复、单次改期、排除日期和额外日期。浮动时间按 UTC+8 解读。跳过取消的课程。其他时区、跨日、全天及复杂重复请对照原文件。每次课均单独导出，不保留提醒、参与人和原重复规则。</li></ol>',
   '<ol><li>Choose a timetable. Set week 1, odd/even convention and bell times. Both sides use <b>fixed UTC+8</b>. Check that this fits your campus.</li>'+
   '<li>Start with a list, weekly grid or ICS. Inspect the Source tab for expanded and unresolved records. Only one worksheet and rows after the chosen header are included.</li>'+
   '<li>Export the course calendar for your term. Extract the .ics file first. Personal events will also appear as extras. No account access or direct calendar edits.</li>'+
   '<li>Matching consumes identical events first. Then it checks equal time and title, the original of a moved class, the same title on the same day and finally the same time. Only unique candidates on both sides are paired at each step. Titles and rooms ignore case, compatibility characters and whitespace width.</li>'+
   '<li>Only add verified omissions. Correct room and time changes in your original calendar. Use a new empty calendar for a full import. Repeated imports may create duplicates.</li>'+
   '<li>Timed classes must end by midnight. Common daily and weekly recurrence, exceptions and extra dates are supported. Floating times are UTC+8. Cancelled events are omitted. Check all-day events, other zones, overnight events and complex recurrence separately. Exports use individual occurrences without alarms, attendees or recurrence rules.</li></ol>');
 return {tr,word,explain,day,week,stamp,short,count,header,toggle,report,help,en:()=>english};
})();
