'use strict';
const SwingWords=(()=>{
 const {$,icon}=Kit;
 let en=new URL(location.href).searchParams.get('lang')==='en';
 const t=(zh,eng)=>en?eng:zh;
 const button=document.createElement('button');button.id='language';button.className='link';
 document.querySelector('header nav').prepend(button);
 const texts=[...document.querySelectorAll('[data-en]')].map(e=>[e,e.textContent,e.dataset.en]);
 function translate(){
   for(const [e,zh,eng] of texts)e.textContent=t(zh,eng);
   document.documentElement.lang=t('zh-CN','en');
   button.lang=t('en','zh-CN');button.textContent=t('English','中文');
   document.title=document.querySelector('h1').textContent+' · CampusKit';
   document.querySelector('.crumb').textContent=document.querySelector('h1').textContent;
   $('help').innerHTML=icon('info')+t('使用说明','Help');
   $('done').innerHTML=icon('close');
   $('done').setAttribute('aria-label',t('关闭','Close'));
   $('reset').innerHTML='<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 4v6h6M4 10a8.4 8.4 0 1 1 .9 6"/></svg>';
   $('reset').title=t('回到起点','Back to start');$('reset').setAttribute('aria-label',$('reset').title);
   $('cursor').setAttribute('aria-label',t('移动时间线','Move the time cursor'));
   const foot=document.querySelector('footer');
   foot.querySelector('span').lastChild.textContent=t('数据在本机处理','Processed on this device');
   foot.querySelector('a').textContent=t('离线下载','Download offline');
   foot.querySelector('a:nth-of-type(2)').textContent=t('反馈问题','Feedback');
   $('privacy').textContent=t('仅读取选定表格，不访问设备传感器。不自动保存，刷新前请导出。','Reads the selected table only. No sensor access. Export results before refreshing.');
   $('left').textContent=t('出发点','Start');$('right').textContent=t('另一端','Far end');
 }
 function toggle(){
   en=!en;
   const url=new URL(location.href);if(en)url.searchParams.set('lang','en');else url.searchParams.delete('lang');
   try{history.replaceState(null,'',url.href);}catch{}
   translate();
 }
 function reason(key){
   return ({few:t('采样点太少','Too few samples'),short:t('间隔偏短','Too short'),long:t('间隔偏长','Too long'),
     kept:t('已计入','Included'),manual:t('手动剔除','Excluded by hand')})[key]||'';
 }
 function error(e){
   const s=({
     size:t('每次请选一份 16 MiB 以内、最多 16 万行、180 万格的 CSV 或 TSV。','Choose one CSV or TSV up to 16 MiB, 160,000 records and 1.8 million cells.'),
     width:t('一行最多 48 列，长度需小于 8192 个字符。','Limit each row to 48 columns and fewer than 8,192 characters.'),
     encoding:t('请先解压或另存为 UTF-8 的 CSV，再打开其中的读数表。','Extract the archive or save the sensor sheet as a UTF-8 CSV first.'),
     quote:t('请检查引号，单元格内不能换行。','Check the quotes. A cell cannot span lines.'),
     format:t('需要用逗号、分号或 Tab 分隔的时间列和数值列。','Separate time and values with commas, semicolons or tabs.'),
     columns:t('列数与首行不同，请核对分隔符。','Column count differs from the first row. Check the separator.'),
     data:t('至少需要两列数字和三行读数。','Supply at least two numeric columns and three readings.'),
     source:t('请选择不同的时间列和信号列。','Choose separate time and signal columns.'),
     compare:t('B 需要选另一列、A 的绝对值或关闭。','Use a different column for B, choose |A| or disable B.'),
     time:t('时间缺失或不是数字。请核对时间列。','Missing or nonnumeric time. Check the selected column.'),
     order:t('时间重复或倒退。请检查单位，把不同次实验分开。','Duplicate or decreasing time. Check the unit and split separate runs.'),
     unit:t('时间跨度异常，请检查单位。','Unexpected time range. Check the unit.'),
     range:t('请在记录内选择起止时间，至少保留三个有效点。','Select a range inside the record with at least three valid points.'),
     file:t('请使用 .csv、.tsv 或 .txt。若导出为 ZIP，先解压找到读数表。','Use a .csv, .tsv or .txt file. Extract ZIP files first.')
   })[e.message]||t('无法读取，请核对数据。','Could not read the data.');
   return (e.row?t('第 '+e.row+' 行 · ','Row '+e.row+' · '):'')+s;
 }
 translate();
 return {t,reason,toggle,error};
})();
