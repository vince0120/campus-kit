'use strict';
const TopicWords=(()=>{
 const {$,icon}=Kit;
 let en=new URL(location.href).searchParams.get('lang')==='en';
 const t=(zh,eng)=>en?eng:zh,english=()=>en;
 const lang=document.createElement('button');lang.id='language';lang.className='link';
 document.querySelector('header nav').prepend(lang);
 const text=[...document.querySelectorAll('[data-en]')].map(n=>[n,n.textContent,n.dataset.en]);
 function translate(){
   document.documentElement.lang=t('zh-CN','en');
   for(const [n,z,e] of text)n.textContent=t(z,e);
   lang.textContent=t('English','中文');lang.lang=t('en','zh-CN');
   document.title=document.querySelector('h1').textContent+' · CampusKit';
   document.querySelector('.crumb').textContent=t('选题试分','Topic Match');
   $('help').innerHTML=icon('info')+t('使用说明','Help');
   const foot=document.querySelector('footer');
   foot.querySelector('span').lastChild.textContent=t('数据在本机处理','Processed on this device');
   foot.querySelector('a').textContent=t('离线下载','Download offline');
   foot.querySelector('a:nth-of-type(2)').textContent=t('反馈问题','Feedback');
   $('close').setAttribute('aria-label',t('关闭','Close'));
   $('search').placeholder=t('搜学生代号、题号或题名','Student, topic code or title');
   $('search').setAttribute('aria-label',$('search').placeholder);
   $('filter').setAttribute('aria-label',t('筛选名单','Filter roster'));
 }
 function change(){
   en=!en;
   const url=new URL(location.href);
   if(en)url.searchParams.set('lang','en');else url.searchParams.delete('lang');
   try{history.replaceState(null,'',url.href);}catch{}
   translate();
 }
 const label=k=>t({topics:'题目',people:'志愿',pools:'共享上限'}[k],{topics:'Topics',people:'Choices',pools:'Shared limits'}[k]);
 const rule=k=>k==='sum'?t('平均顺位优先','Lowest average'):t('末位优先','Best worst rank');
 const short=k=>k==='sum'?t('平均优先','Average'):t('末位优先','Worst rank');
 const how=k=>k==='sum'?t('分到题的人，志愿序号之和最小。','Minimize the sum of assigned ranks.'):
   t('先让最靠后的顺位尽量靠前，再降低平均顺位。','Minimize the last assigned rank, then the average.');
 const filters=()=>t({all:'全部',waiting:'候补',blank:'未填',first:'第一志愿',other:'第二及以后',flex:'有同等方案',different:'分法不同',moved:'试算有变'},
    {all:'Everyone',waiting:'Waiting',blank:'No entry',first:'First choice',other:'Other ranks',flex:'Alternatives',different:'Rule differs',moved:'Changed'});
 const rank=n=>n?t('第 '+n+' 志愿','Rank '+n):'—';
 const avg=m=>m.count?m.average.toFixed(2):'—';
 const status=(row,who)=>row.topic?rank(row.rank):who.choices.length?t('候补','Waiting'):t('未填','No entry');
 const errors={
   data:['请输入三张表的数据。','Check your input tables.'],
   seed:['复现编号须为 1 至 2147483647 的整数。','Use a seed from 1 to 2147483647.'],
   size:['检查文件大小。CSV 最多 2 MiB，XLSX 最多 24 MiB，单张表最多 60 万字符。','Limit each text table to 600,000 characters, CSV to 2 MiB and XLSX to 24 MiB.'],
   id:['代号需以字母、汉字或数字开头，其余可含 .、_、-，最多 24 个字符。','Use up to 24 letters or digits. Dot, hyphen and underscore are allowed after the first character.'],
   repeat:['代号重复。代号只差大小写也算重复。','Duplicate ID. Upper and lower case count as the same ID.'],
   title:['题名须为 1 至 64 个字符，避免公式开头、换行和特殊控制符。','Use a title of 1–64 characters without formula prefixes, line breaks or control characters.'],
   topics:['请填 1 至 250 个题目。','Enter 1–250 topics.'],
   people:['请填 1 至 400 个学生代号。','Enter 1–400 student IDs.'],
   pools:['最多 250 组共享上限。','Use at most 250 shared limits.'],
   cap:['名额或上限须为 0 至 999 的整数。填 0 可暂停。','Seats and limits must be integers from 0 to 999. Use 0 to pause.'],
   columns:['列数不对。题目表 3 或 4 列，共享上限表 2 列。','Topics need 3 or 4 columns and shared limits need 2.'],
   unknownPool:['题目的共享组未定义。请核对大小写或补上上限。','Unknown pool. Check its case or enter its shared limit.'],
   unknownTopic:['志愿中有未知题号，请先在题目表定义相同大小写的题号。','A choice does not match a topic code. Check spelling and case.'],
   ranks:['每人最多 24 档志愿。','Use up to 24 ranks per student.'],
   repeatedChoice:['同一人重复填了一个题号。','A student listed a topic twice.'],
   tier:['请连续填写志愿，并列用 = 连接。未填者只写代号。','Fill ranks in order. Join ties with =. Use just the ID for an empty ballot.'],
   links:['全班填写的题号合计不能超过 9,000 个。','Limit the class to 9,000 individual choices.'],
   csv:['请用制表符或英文逗号分列，核对引号。','Use tabs or commas and check quoted fields.'],
   sheet:['工作表含公式、合并、隐藏、错误或过长数字。请复制要使用的可见区域，粘贴为值。','This sheet contains formulas, merges, hidden data, errors or long numbers. Paste visible values instead.'],
   empty:['没有可读的数据。','No readable entries.'],
   type:['请选择 UTF-8 CSV、TSV、TXT 或普通 XLSX。','Choose UTF-8 CSV, TSV, TXT or standard XLSX.'],
   encoding:['请使用 UTF-8 文件。','Use UTF-8 text.'],
   backup:['请导入选题试分导出的 JSON。','Choose a JSON backup exported by Topic Match.'],
   updates:['请至少改动一项名额或共享上限。','Change at least one seat count or shared limit.'],
   check:['结果未通过验证，未采用本次计算。','A consistency check failed. No changes were applied.'],
   alternative:['无法在相同目标下单独实现该选择。','This choice is unavailable at the same objective values.'],
   confirm:['请先确认仅向负责人保留含志愿的明细。','Confirm that the detailed file will stay with the organizer.']
 };
 function message(err){
   const reason=errors[err?.message]||['读取或计算失败，请核对表格和文件格式。','Could not process this data. Check the table or file format.'];
   return [err?.part?label(err.part):'',err?.line?t('第 '+err.line+' 行','Row '+err.line):'',String(err?.where??'').slice(0,76),t(...reason)].filter(Boolean).join(' · ');
 }
 translate();
 return {t,english,change,label,rule,short,how,filters,rank,avg,status,message};
})();
