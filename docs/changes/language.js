'use strict';
const ExamLanguage=(()=>{
 const {$,icon}=Kit;
 let en=new URL(location.href).searchParams.get('lang')==='en';
 const tr=(cn,eg)=>en?eg:cn;
 const lang=()=>en;
 const titles={
   changed:['有改动','Changed'],added:['新增','Added'],removed:['移除','Removed'],same:['未变','Same'],review:['待核对','Review'],diff:['需查看','Updates'],
   missing:['匹配列有空白','Missing key'],repeated:['相同标识出现多次','Duplicate keys'],cell:['公式无缓存或单元格报错','Missing formula result or cell error'],
   key:['配对依据','Match key'],check:['核对变化','Compare'],skip:['不比较','Ignore'],
   x:['原表','Original'],y:['新表','Revised']
 };
 const t=k=>tr(...titles[k]);
 const messages={
   encoding:['请将文本另存为 UTF-8 格式。','Save text files as UTF-8.'],
   zip:['请用未加密的标准 XLSX 工作簿，旧版 XLS 请先另存或复制表格。','Use a standard unencrypted XLSX workbook. Save old XLS as XLSX or paste the cells.'],
   big:['超出读取上限。请只复制需要的列和场次。','Input exceeds the size limit. Paste just the rows and columns needed.'],
   part:['表格结构不受支持，请在表格软件中复制需要的区域。','Unsupported workbook layout. Copy and paste the relevant range.'],
   browser:['这个浏览器不支持本地解压，请复制粘贴表格。','This browser cannot unpack the workbook. Paste the table instead.'],
   serial:['日期序号无法转换，请确认原始日期。','Invalid date serial. Check the original date.'],
   csv:['引号没有配对或分隔符有误。','Check quoted fields and delimiters.'],
   header:['请选择包含列名的表头，后面至少留一条数据。','Pick a header followed by at least one data row.'],
   columns:['至少需要两列。请连同表头复制表格内容。','At least two columns are required. Copy the table with its headers.'],
   key:['请把能标识场次的列设为「配对依据」。','Choose a stable Match key, such as course ID or section.'],
   check:['请至少选择一列「核对变化」。','Choose at least one field to Compare.'],
   map:['请给启用的每一列指定新表中的对应列。','Map each enabled field to a column on the revised sheet.'],
   reuse:['同一列不能重复对应，请检查列设置。','Each revised column can be mapped only once.'],
   decision:['手动选择不完整或这两行不能配对。','Select at least one eligible row from the same review group.'],
   missing:['请先选择另一张表，示例和自己的表格不会混合。','Choose the other table. Your files are kept separate from the demo.'],
   read:['打不开这份文件。请复制需要的区域再粘贴。','Unable to read this file. Copy and paste the relevant cells.']
 };
 function describe(e){
   const msg=messages[e.code]||messages.read;
   return tr(...msg)+(e.where?' · '+tr('第 '+e.where+' 行','Row '+e.where):'');
 }
 function notes(n){
   const flags=[];
   if(n.filled)flags.push(tr(n.filled+' 格沿用纵向合并值',n.filled+' inherited values'));
   if(n.hidden||n.hiddenCols)flags.push(tr('含隐藏行或列','includes hidden rows or columns'));
   if(n.formulas)flags.push(tr(n.formulas+' 格公式仅读缓存',n.formulas+' cached formulas only'));
   if(n.unread)flags.push(tr(n.unread+' 格错误或无结果',n.unread+' unreadable cells'));
   if(n.large)flags.push(tr('长数字需核对精度','verify long numeric IDs'));
   return flags.join(tr('，',', '));
 }
 function header(){
   if(!$('lang'))document.querySelector('nav').insertAdjacentHTML('afterbegin','<button id="lang"></button>');
   const name=tr('考表找改动','Exam Changes');
   $('title').textContent=name;document.title=name+' · CampusKit';
   document.documentElement.lang=en?'en':'zh-CN';document.querySelector('.crumb').textContent=name;
   $('lang').textContent=tr('EN','中文');
   $('help').innerHTML=icon('info')+tr('使用说明','Help');
   document.querySelector('footer>span').innerHTML=icon('lock',15)+tr('数据在本机处理','Processed on this device');
   const links=document.querySelectorAll('footer a');
   links[0].textContent=tr('离线下载','Offline kit');links[1].textContent=tr('反馈问题','Feedback');
   $('subtitle').textContent=tr('新表换了顺序也能比。按课程和班级对齐，找出时间、教室和场次的变化。','Compare schedules by course and section, even if rows move. Check new times, rooms and exams.');
   $('reset').textContent=tr('重置 / 示例','Reset / demo');
   $('export').innerHTML=icon('download')+tr('导出变化','Export');
   $('settings').innerHTML=icon('edit')+tr('核对列设置','Map columns');
   $('swap').innerHTML='<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M3 8h18l-4-4M21 16H3l4 4"/></svg>';
   $('swap').title=tr('交换原表和新表','Swap original and revised');$('swap').ariaLabel=$('swap').title;
   $('resultTitle').textContent=tr('变化清单','Schedule updates');
   $('find').placeholder=tr('搜课程、班级或教室','Course, section or room');$('find').ariaLabel=$('find').placeholder;
   $('columns').innerHTML='<span>'+tr('课程与场次','Exam')+'</span><div class="cols"><span>'+tr('变化字段','Field')+'</span><span>'+tr('原安排','Before')+'</span><i></i><span>'+tr('新安排','After')+'</span></div><span>'+tr('查原行','Source')+'</span>';
   $('all').textContent=tr('清除筛选','Clear filters');
   $('footnote').textContent=tr('只比较已选的列。请回到学校最新发布的考表或教务系统核实最终安排。','Only mapped columns are compared. Verify final details with the official schedule.');
   $('prev').textContent=tr('上一页','Previous');$('next').textContent=tr('下一页','Next');
   $('close').innerHTML=icon('close');$('close').ariaLabel=tr('关闭','Close');
 }
 function change(){
   en=!en;
   const url=new URL(location.href);
   if(en)url.searchParams.set('lang','en');else url.searchParams.delete('lang');
   try{history.replaceState(null,'',url.href);}catch{}
   header();
 }
 return {tr,t,lang,describe,notes,header,change};
})();
