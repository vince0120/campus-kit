'use strict';
const SwapWords=(()=>{
 const {$,h,icon}=Kit;
 let en=new URL(location.href).searchParams.get('lang')==='en';
 const t=(zh,english)=>en?english:zh;
 const btn=document.createElement('button');
 btn.id='language';btn.className='link';document.querySelector('header nav').prepend(btn);
 const translations=[...document.querySelectorAll('[data-en]')].map(n=>[n,n.textContent,n.dataset.en]);
 const names=[...document.querySelectorAll('[data-aria]')].map(n=>[n,n.getAttribute('aria-label'),n.dataset.aria]);
 function translate(){
   document.documentElement.lang=t('zh-CN','en');
   for(const [el,z,e] of translations)el.textContent=t(z,e);
   for(const [el,z,e] of names)el.setAttribute('aria-label',t(z,e));
   btn.textContent=t('English','中文');btn.lang=t('en','zh-CN');
   document.title=t('换班试排','Section Swap')+' · CampusKit';
   document.querySelector('.crumb').textContent=t('换班试排','Section Swap');
   $('help').innerHTML=icon('info')+t('使用说明','Help');
   const foot=document.querySelector('footer');
   foot.querySelector('span').lastChild.textContent=t('数据在本机处理','Processed on this device');
   foot.querySelector('a').textContent=t('离线下载','Download offline');
   foot.querySelector('a:nth-of-type(2)').textContent=t('反馈问题','Feedback');
 }
 function change(){
   en=!en;
   const url=new URL(location.href);
   if(en)url.searchParams.set('lang','en');else url.searchParams.delete('lang');
   try{history.replaceState(null,'',url.href);}catch{}
   translate();
 }
 const messages={
   subjects:['按顺序写 1 到 4 个不同的课程或活动名，用逗号隔开。','Enter 1–4 distinct activity names, separated by commas.'],
   size:['请缩减输入。上限为 160 人、1,000 条课时和 1,600 条个人忙时。','Use at most 160 people, 1,000 meetings and 1,600 busy periods.'],
   people:['每人一行，至少 1 人，最多 160 人。','Use one row per person, up to 160 people.'],
   alias:['请用不超过 24 个字符的简短代号，避免特殊符号。','Use a short code up to 24 characters. Avoid special characters.'],
   csv:['无法读取表格。请检查引号，用逗号或制表符分列。','Check quotes and separate columns with commas or tabs.'],
   duplicate:['代号重复了。每人只填一行。','Duplicate code. Enter each person once.'],
   choices:['先写代号和原组合，再按顺序填 0 到 4 个志愿，中间不能留空。','Enter a code and the current combination, then up to four choices without gaps.'],
   combination:['每门课都占一格，用 / 隔开。班号不超过 24 个字符，未选用 -。','One section per activity, separated by /. Use up to 24 characters per section and - for no enrollment.'],
   registration:['只能换已选的课，所有组合的 - 位置要一致，至少选一门。','Keep - in the same positions. Include at least one enrolled activity.'],
   repeat:['志愿不能重复，也不能与原组合完全相同。','Remove duplicate choices and any identical to the current combination.'],
   columns:['检查列数。时间按星期、开始、结束、周次排列，周次可省略。','Check columns. Use day, start, end and optional weeks, in order.'],
   clock:['星期用 1 到 7，时间用 08:30 格式，在同一天结束。','Use days 1–7 and 24-hour times like 08:30. End on the same day.'],
   weeks:['请填 1 到 60 周，例如 1-16单 或 1-6 8-16。','Use weeks 1–60, such as 1-16odd or 1-6 8-16.'],
   class:['请检查课程名和班号。课程名须与上方完全一致。','Check the activity name and section. Activity names must match exactly.'],
   self:['同一班有重叠的课时，请检查星期和周次。','Overlapping meetings in one section. Check day and weeks.'],
   unknown:['代号不在志愿表里。','Unknown code in the busy times.'],
   needTimes:['填写了个人忙时，也需要提供班级课时。','Add section meetings to check personal busy times.'],
   missing:['缺少班级课时，请补全或清空两张时间表。','Missing section meetings. Complete the table or clear both time tables.'],
   draft:['请选择本工具保存的完整 JSON 草稿。','Choose a complete Section Swap JSON draft.'],
   balance:['班额或交换链未通过校验，已保留原方案。','Seat or cycle checks failed. The previous plan is intact.'],
   worker:['本机未能启动计算线程，请使用近期版本的浏览器。','Could not start a local worker. Use a recent browser.'],
   encoding:['请使用 UTF-8 编码的 CSV 或 TSV。','Use UTF-8 CSV or TSV.'],
   confirm:['请先核对并勾选说明。','Review the note and check the box first.']
 };
 const fields={requests:['志愿表','Requests'],times:['班级课时','Meetings'],blocks:['个人忙时','Busy times']};
 function message(e){
   const key=e?.message,area=fields[e?.where];
   const prefix=area?t(...area)+(e.line?t(' 第 '+e.line+' 行',' row '+e.line):'')+' · ':'';
   return prefix+(messages[key]?t(...messages[key]):t('无法处理，请核对输入或文件。','Check your input or file and try again.'))+
     (e?.detail?' ('+String(e.detail).slice(0,70)+')':'');
 }
 translate();
 return {t,change,english:()=>en,message};
})();
