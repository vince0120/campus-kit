'use strict';
const PowerWords=(()=>{
 const {$,icon}=Kit;
 let english=new URL(location.href).searchParams.get('lang')==='en';
 const en=()=>english,t=(zh,eng)=>english?eng:zh;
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
   const foot=document.querySelector('footer');
   foot.querySelector('span').lastChild.textContent=t('数据在本机处理','Processed on this device');
   foot.querySelector('a').textContent=t('离线下载','Download offline');
   foot.querySelector('a:nth-of-type(2)').textContent=t('反馈问题','Feedback');
 }
 function toggle(){
   english=!english;
   const url=new URL(location.href);
   if(english)url.searchParams.set('lang','en');else url.searchParams.delete('lang');
   try{history.replaceState(null,'',url.href);}catch{}
   translate();
 }
 const messages={
   format:['请使用「宿舍电账」保存的 JSON。','Choose a Dorm Power JSON backup.'],
   date:['请核对日期，年份范围为 1900–2199。','Check the dates. Use a year from 1900 to 2199.'],
   days:['结束日在开始日之后，最多 366 晚。','End after the first day. Maximum 366 nights.'],
   outside:['请核对起止日和账期，结束日当天不计入。','Check dates against the billing period. The end day is excluded.'],
   amount:['金额填 0–999999.99 元，最多两位小数。每块表的期初加充值也在此范围。','Use ¥0–999999.99 with up to two decimal places, including total funds per meter.'],
   positive:['金额必须大于零。','Enter an amount above zero.'],
   pasteSize:['请分批粘贴，每次最多 65536 个字符。','Paste up to 65536 characters per batch.'],
   columns:['请按示例粘贴完整的列，去掉标题行。','Paste complete rows without headings. Follow the example.'],
   pasteDate:['日期请填年、月、日，例如 2026-09-05。','Use year, month, day. Example 2026-09-05.'],
   payer:['找不到对应的室友，请核对昵称。','No matching roommate. Check the nickname.'],
   twice:['同一人当天已有相同金额的充值。若确实有两笔，第二笔请单独输入。','Same amount, payer and day as another top-up. If both are real, add the second one manually.'],
   transferLimit:['已转金额合计最多 999999999.99 元，最多两位小数。','Use up to two decimal places. Total past transfers cannot exceed ¥999999999.99.'],
   kwh:['请输入剩余付费度数，最多 4 位小数。','Enter remaining paid kWh with up to 4 decimals.'],
   rate:['请输入自己的有效单价，最多 6 位小数，且大于 0。','Enter a positive verified unit price with up to 6 decimals.'],
   people:['填写 2–12 位室友。','Enter 2–12 roommates.'],
   name:['名字请填 1–18 个字符，不含控制字符。','Use 1–18 characters without control codes.'],
   duplicate:['有重名，请改用不同的称呼。','Please use distinct names.'],
   stay:['入住记录与账期不匹配。','Stay dates do not match the period.'],
   member:['请选择不同且有效的室友。','Select valid, distinct roommates.'],
   point:['这个日期已经有读数，可以修改原记录。','Edit the existing reading for this date.'],
   meters:['每份账本支持一至两块电表。','Use one or two meters per book.'],
   many:['每块表最多 500 笔充值，账本最多 500 笔已转记录。','Allow up to 500 top-ups per meter and 500 past transfers.'],
   owners:['确认由谁接手余额。实际退给一人时只选那个人。','Check who keeps the balance. For a refund choose only its recipient.'],
   linked:['有余额、充值或已转记录关联这位室友。可先改入住日期，保留原账。','This roommate has credit or payments. Edit their stay instead.'],
   stale:['账本已更新，请重新核对待转金额。','The balances changed. Check the amount again.'],
   unsettled:['先处理提醒并核对该期转账，结清后再结转。','Resolve remaining issues and settle transfers before carrying credit forward.'],
   split:['请至少勾选一位室友来平分期初余额。','Choose at least one person to split the opening credit.'],
   mismatch:['每人期初余额之和与总额不符，请重新分配。','Individual opening credits must add up to the opening total.'],
   clear:['清空所有余额和记录后才能删除这块表。','Clear balances and entries before removing a meter.'],
   blocked:['先核对读数和余额去向，再导出结算。','Reconcile readings and remaining credit before exporting.'],
   size:['请选择小于 512 KiB 的 JSON 文件。','Choose a JSON file smaller than 512 KiB.']
 };
 function error(e){
   const prefix=e?.row?t('第 '+e.row+' 行 · ','Row '+e.row+' · '):'';
   return prefix+t(...(messages[e?.message]||['无法完成，请核对输入和账本格式。','Could not complete. Check the values and format.']));
 }
 translate();
 return {t,en,toggle,error};
})();
