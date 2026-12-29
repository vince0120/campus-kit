'use strict';
const LineWords=(()=>{
 const {$,icon}=Kit;
 let english=new URL(location.href).searchParams.get('lang')==='en';
 const en=()=>english,t=(zh,eng)=>english?eng:zh;
 const button=document.createElement('button');button.className='link';button.id='language';
 document.querySelector('header nav').prepend(button);
 const labels=Array.from(document.querySelectorAll('[data-en]'),el=>[el,el.textContent,el.dataset.en]);
 function translate(){
   for(const [el,zh,eg] of labels)el.textContent=t(zh,eg);
   document.documentElement.lang=t('zh-CN','en');button.textContent=t('English','中文');button.lang=t('en','zh-CN');
   const name=document.querySelector('h1').textContent;
   document.title=name+' · CampusKit';document.querySelector('.crumb').textContent=name;
   $('help').innerHTML=icon('info')+t('使用说明','Help');
   $('close').innerHTML=icon('close');$('close').setAttribute('aria-label',t('关闭','Close'));
   const aria={format:['导出版宽','Figure width'],mode:['布局','Layout'],prev:['前一个位置','Previous x'],next:['后一个位置','Next x'],scrub:['按横轴查数','Read a value by x']};
   for(const [id,pair] of Object.entries(aria))$(id).setAttribute('aria-label',t(...pair));
   const footer=document.querySelector('footer');
   footer.querySelector('span').lastChild.textContent=t('数据在本机处理','Processed on this device');
   footer.querySelector('a').textContent=t('离线下载','Download offline');
   footer.querySelector('a:nth-of-type(2)').textContent=t('反馈问题','Feedback');
 }
 function toggle(){
   english=!english;translate();
   const url=new URL(location.href);
   if(english)url.searchParams.set('lang','en');else url.searchParams.delete('lang');
   try{history.replaceState(null,'',url.href);}catch{}
 }
 const messages={
   runs:['同时选择 2 至 12 份表格，合计不超过 12 MiB。','Select 2–12 tables, at most 12 MiB combined.'],
   steps:['每份表都要有相同的步数列名，例如 step 或 epoch。','Use one common step column name such as step or epoch in every file.'],
   common:['没找到所有文件都有的同名指标。请先核对列名或 tag。','No common metric name. Check column names or tags.'],
   aliases:['每个实验都需要不同的名称。','Use a distinct label for each run.'],
   emptyRun:['有实验在该指标下全部缺测。请选择其他指标。','At least one run lacks any value for this metric. Try another metric.'],
   size:['请用 12 MiB 以内、最多五万行的 UTF-8 表格。','Use UTF-8, up to 12 MiB and 50,000 rows.'],
   empty:['需要一行列名和至少一条记录。','Include a header and at least one record.'],
   csv:['检查引号、分隔符及单元格长度。','Check quotes, separator and field length.'],
   header:['请提供至少两个不同的列名，每个不超过 88 个字符。','Use at least two distinct column names of at most 88 characters.'],
   columns:['列数最多 128，总格数最多 160 万。','Up to 128 columns and 1.6 million cells.'],
   width:['这一行与表头列数不一致。','Row width differs from the header.'],
   name:['序列名称不能为空，最多 88 个字符。','A series needs a name of up to 88 characters.'],
   number:['请输入数字，去掉千位分隔符或文字单位。','Expected a number. Remove grouping separators and unit labels.'],
   units:['同一图的数值须统一用百分号或统一不用。','Use percent signs consistently for all values or none.'],
   date:['请用真实的 YYYY-MM-DD 日期。','Use valid dates in YYYY-MM-DD form.'],
   mixX:['横轴不能混用日期和数字。','Pick numeric x values or dates, not both.'],
   group:['请检查分组列。','Check the group column.'],
   groups:['分组太多，单次导入最多 160 个名称，选 1 至 12 条绘图。','Up to 160 series in the source. Select 1 to 12 to plot.'],
   series:['请选择 1 至 12 条曲线。','Choose 1 to 12 lines.'],
   columnsMap:['请为横轴、序列名和数值选不同列。','Use different columns for x, name and value.'],
   duplicate:['同一条线有重复横坐标，请先核对或分组。','Duplicate x in a line. Check the observations or group them first.'],
   points:['选入的记录最多 30,000 个，含空值。','Select at most 30,000 observations including blanks.'],
   axis:['需要至少两个不同的横坐标。','Include at least two distinct x values.'],
   noValues:['选中的序列都没有数值。','No values in the selected series.'],
   precision:['数值间隔相对量级太小，请减去共同基准后重试。','The differences are tiny relative to the values. Subtract a common baseline.'],
   tooWide:['纵轴数字占用空间太多，请换宽版或统一换算单位。','Tick labels need more space. Try a wider layout or rescale the unit.'],
   title:['检查标题和轴名，最多 80 个字符。','Check title and axis names, up to 80 characters each.'],
   height:['图太高。请缩短标签，减少序列或改用宽版。','Too tall. Shorten labels, select fewer series or use a wider format.'],
   fit:['请尝试更宽的版面或较短的文字。','Try a wider layout or shorter text.'],
   project:['工程无效。请使用本工具导出的 JSON。','Invalid project. Use a JSON file from this tool.'],
   pixels:['图像太大，请改用矢量 SVG。','Raster image too large. Use SVG instead.']
 };
 function error(e){
   const msg=messages[e?.kind||e?.message]||['无法读取。请核对数据和选项。','Could not read the data. Check your input and options.'];
   return (e?.at?t('第 '+e.at+' 行 · ','Line '+e.at+' · '):'')+t(...msg);
 }
 translate();
 return {en,t,toggle,error};
})();
