'use strict';
const SplitWords=(()=>{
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
   $('pages').setAttribute('aria-label',t('查看步骤','Steps'));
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
   restore:['方案格式、总数或条件不匹配，当前方案保留。','The plan, counts or settings do not match. Current plan kept.'],
   mappingMismatch:['选择的列或来源文字处理方式和保存时不同。先核对字段。','Columns or key normalization changed. Check the mapping first.'],
   sourceMismatch:['原表内容或分隔符不同，请使用保存方案时的原始清单。','Source text or separator differs. Use the exact original table.'],
   destination:['这条记录与重新计算的方案不一致，未覆盖当前方案。','This record differs from the recomputed plan. Current plan kept.'],
   size:['请使用不超过 12 MiB、5 万条记录的 UTF-8 表格。','Use a UTF-8 table up to 12 MiB and 50,000 records.'],
   columns:['每行最多 128 列，整表最多 160 万个单元格。','Limit the table to 128 columns and 1.6 million cells.'],
   empty:['需要一行表头和至少一条记录。','Include a header and one or more data rows.'],
   header:['至少两列，表头须非空、互不重复且不超过 88 个字符。检查分隔符。','Use at least two unique nonempty headers up to 88 characters. Check the separator.'],
   delimiter:['请选择逗号、分号或制表符。','Choose comma, semicolon or tab.'],
   width:['与表头列数不一致。应有 ','Column count differs. Expected '],
   csv:['检查引号、分隔符及单元格长度，单元格最多 8192 字符。','Check quotes and delimiters. A cell can contain up to 8192 characters.'],
   mapping:['每个字段只能用一次。请检查列名。','Use different columns for each field.'],
   keys:['勾选 1 至 4 个关联字段。请勿用类别作为关联依据。','Select 1–4 grouping keys. Do not use the class label as a group.'],
   missing:['关联字段全部为空。至少补上一个来源编号。','All grouping fields are blank. Supply at least one source key.'],
   duplicate:['样本编号重复。另一处在第 ','Duplicate sample ID, also on line '],
   key:['请使用单行来源编号，每项最多 240 字符。','Use a single-line source key up to 240 characters.'],
   id:['每行要有独立样本编号，最多 240 字符。','Each row needs a unique sample ID up to 240 characters.'],
   label:['训练和验证行都需要单个类别，最多 120 字符。','One class per training or validation row, up to 120 characters.'],
   classes:['可选的类别列最多包含 120 类。也可以选择不按类别平衡。','Use up to 120 classes or skip the label column.'],
   side:['划分列请填 train、val 或 test。也接受训练、验证、测试。','Use train, val or test for the split.'],
   encoding:['未能读取 UTF-8 文本。请先另存为 UTF-8 CSV。','Could not read UTF-8 text. Save a UTF-8 CSV first.'],
   target:['请填 1 到 50 的整数作为目标验证百分比。','Use a whole target percentage from 1 to 50.'],
   pin:['原测试集和它的关联行不能重新指定去向。','Test rows and their related records cannot be reassigned.'],
   noPlan:['没有合适方案，请检查关联列或取消固定。','No usable plan. Check the group columns or clear pins.'],
   review:['先核对被隔离的关联行。','Review the held rows before exporting.'],
   crypto:['当前浏览器不能生成文件校验值。可用 HTTPS 或新版浏览器打开。','File hashing is unavailable. Open the HTTPS version or a modern browser.'],
   original:['请先确认这份表没有预先指定的测试集。','Confirm that there is no designated test set first.'],
   plan:['交叉核对未通过，已停止导出。','The cross-check failed. Export was stopped.']
 };
 function error(e){
   const prefix=e?.at?t('第 '+e.at+' 行 · ','Line '+e.at+' · '):'';
   const suffix=e?.kind==='duplicate'?e.extra+t(' 行。','.') : e?.kind==='width'?e.extra+t(' 列。',' columns.'):'';
   return prefix+t(...(messages[e?.kind]||['请检查表格和选项。','Check the table and options.']))+suffix;
 }
 translate();
 return {en,t,toggle,error};
})();
