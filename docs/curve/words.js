'use strict';
const CurveLabels=(()=>{
 const {$,icon}=Kit;
 let en=new URL(location.href).searchParams.get('lang')==='en';
 const t=(zh,eng)=>en?eng:zh;
 const language=document.createElement('button');language.id='language';language.className='link';
 document.querySelector('header nav').prepend(language);
 const staticText=[...document.querySelectorAll('[data-en]')].map(n=>[n,n.textContent,n.dataset.en]);
 function translate(){
   document.documentElement.lang=t('zh-CN','en');
   for(const [el,a,b] of staticText)el.textContent=t(a,b);
   language.textContent=t('English','中文');language.lang=t('en','zh-CN');
   document.title=document.querySelector('h1').textContent+' · CampusKit';
   document.querySelector('.crumb').textContent=t('续跑曲线','Training Curves');
   $('help').innerHTML=icon('info')+t('使用说明','Help');
   const foot=document.querySelector('footer');
   foot.querySelector('span').lastChild.textContent=t('数据在本机处理','Processed on this device');
   foot.querySelector('a').textContent=t('离线下载','Download offline');
   foot.querySelector('a:nth-of-type(2)').textContent=t('反馈问题','Feedback');
   $('done').setAttribute('aria-label',t('关闭','Close'));
   $('scope').setAttribute('aria-label',t('核对范围','Metrics in table'));
   $('filter').setAttribute('aria-label',t('去留依据','Decision filter'));
   $('tag').setAttribute('aria-label',t('选择指标','Select a metric'));
   $('percent').setAttribute('aria-label',t('以百分比显示小数','Show fractions as percentages'));
   $('plot').setAttribute('aria-label',t('曲线。按左右键逐步查看','Curve. Use left and right arrows to inspect steps.'));
   $('prev').setAttribute('aria-label',t('上一个步数','Previous step'));
   $('next').setAttribute('aria-label',t('下一个步数','Next step'));
 }
 function toggle(){
   en=!en;const url=new URL(location.href);
   if(en)url.searchParams.set('lang','en');else url.searchParams.delete('lang');
   try{history.replaceState(null,'',url.href);}catch{}
   translate();
 }
 const reason=(r,short=false)=>{
   const target=typeof r.by==='number'?r.by+1:r.by;
   return ({
     keep:t('保留','Kept'),skip:t('整段未用','Segment off'),ask:t('等待确认','Pending'),
     prefix:t('续跑前缀','Before cut'),invalid:t('非有限值','Not finite'),
     tail:short?t('旧尾段','Old tail'):t('由第 '+target+' 段替换','Replaced by segment '+target),
     same:t('同值重复','Same value'),conflict:t('同一步有多个值','Unresolved'),
     first:t('取先出现的值','First kept'),last:t('取后出现的值','Last kept'),
     picked:t('已另选值','Manual pick')
   })[r.reason];
 };
 const mode=k=>({
   mix:t('并列合入','Combine'),
   ask:t('待确认','Review'),
   from:t('从 T 开始替换','Replace from T'),
   after:t('保留 T 后续跑','Resume after T'),
   skip:t('忽略这段','Exclude segment')
 })[k];
 const explanation=(k,at)=>({
   ask:t('后面的曲线暂不包含这段。请按实验记录选择接法。','This segment stays out of the result until you choose a rule.'),
   mix:t('保留之前所有步数，加上本段的记录。适合同一次训练分开记录的不同指标。','Keep the earlier points and add this segment. Use this for separate metrics from the same run.'),
   from:t('所有指标都从第 '+at+' 步起改用这段。之前各段只保留小于 '+at+' 的步数。','All metrics switch at step '+at+'. Earlier segments keep only steps below '+at+'.'),
   after:t('保留之前各段至第 '+at+' 步。本段只接上大于 '+at+' 的记录。','Keep earlier segments through step '+at+'. Take only later steps from this segment.'),
   skip:t('整段不计入结果，仍会留在核对表中。','Omit the whole segment. Its records remain in the audit table.')
 })[k];
 function message(e){
   const dict={
    files:t('一次选择 1 至 12 个日志。','Select 1–12 logs.'),
    size:t('请检查是否为空文件。每个事件文件最多 64 MiB，文本 24 MiB，合计 96 MiB。','Check for an empty file. Limits are 64 MiB per event file, 24 MiB per text file and 96 MiB in total.'),
    limit:t('最多 20 万个标量、180 种指标，指标名累计不超过 900 万字符。','Use at most 200,000 scalars, 180 metrics and 9 million characters in metric names.'),
    parts:t('最多 72 段。若反复倒退，请先确认日志是否混入不同实验。','Limit of 72 segments. Frequent step resets may indicate unrelated runs.'),
    short:t('首条事件记录不完整。请拷贝写入完成的文件。','Incomplete first event. Copy a completed file.'),
    crc:t('事件校验未通过。请重新复制原文件，检查格式。','Event checksum failed. Check the format and copy the file again.'),
    length:t('事件长度超出范围。','Unsupported event length.'),
    proto:t('事件内容无法解析。','Invalid event content.'),
    number:t('指标值须为数字。缺测可留空。','Use numeric values. Leave unmeasured cells blank.'),
    step:t('必须有 step 列，步数和 T 须为 0 至 10¹² 的整数。','A step field is required. Steps and T must be integers from 0 through 10¹².'),
    shift:t('偏移后步数必须在 0 至 10¹² 之间。','Shifted steps must fall between 0 and 10¹².'),
    tag:t('指标名须为 1 至 128 个字符，不能含控制符。','Metric names must be 1–128 characters without controls.'),
    time:t('时间列须为非负数字。','Times must be non-negative numbers.'),
    columns:t('表头和每行列数须一致，最多 256 列。','Use a consistent column count, at most 256.'),
    csv:t('请检查 CSV 引号和单元格长度。','Check CSV quotes and cell length.'),
    header:t('需有 step 或 global_step 和指标列，表头不能重复。','Include step or global_step and metrics with unique headers.'),
    long:t('长表只使用 step、tag、value 和可选的 wall_time。','Long tables use step, tag, value and optional wall_time.'),
    json:t('请使用含 log_history 的对象、记录数组，或每行一个 JSON 对象。','Use a log_history object, an array of records or one JSON object per line.'),
    mlflow:t('只接受 MLflow 三列文件，每行依次为时间戳（毫秒）、值、步数。','Only three-column MLflow files are supported. Each line needs timestamp (ms), value and step.'),
    utf8:t('请导入 UTF-8 文本或原始 TensorBoard 事件。','Use UTF-8 text or a TensorBoard event file.'),
    empty:t('没有找到可读的标量。请检查文件和列名。','No readable scalars. Check the file and column names.'),
    split:t('从本段第二条原记录起选一个存在的记录号。','Choose an existing record after the first in this segment.'),
    alias:t('一次只能给单一指标的片段改名。','Rename only a single-metric segment.'),
    recipe:t('方案不完整或格式不匹配。','Invalid or incomplete recipe.'),
    match:t('文件内容或顺序不一致。请按原顺序载入同一批日志。','File contents or order changed. Open the original logs in the same order.'),
    review:t('请先完成核对，再导出。','Complete the review before exporting.'),
    range:t('起点和终点须在指标范围内，起点不能大于终点。','Choose a valid range within this metric.'),
    secure:t('请用现代浏览器在 HTTPS 或本地文件中打开。','Open via HTTPS or a local file in a modern browser.')
   };
   return (e?.source?t('文件 ','File ')+e.source+' · ':'')+(e?.at?t('记录 ','Record ')+e.at+' · ':'')+
     (dict[e?.kind]||t('未完成。请检查日志、方案和浏览器可用内存。','Could not finish. Check logs, recipe and available memory.'));
 }
 translate();
 return {t,toggle,reason,mode,explanation,message};
})();
