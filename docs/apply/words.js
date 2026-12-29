'use strict';
const ApplyText=(()=>{
 const {$,icon}=Kit;
 let en=new URL(location.href).searchParams.get('lang')==='en';
 const t=(a,b)=>en?b:a;
 const language=document.createElement('button');language.id='language';language.className='link';
 document.querySelector('header nav').prepend(language);
 const staticText=[...document.querySelectorAll('[data-en]')].map(n=>[n,n.textContent,n.dataset.en]);
 function translate(){
   document.documentElement.lang=t('zh-CN','en');
   for(const [el,a,b] of staticText)el.textContent=t(a,b);
   language.textContent=t('English','中文');language.lang=t('en','zh-CN');
   document.title=document.querySelector('h1').textContent+' · CampusKit';
   document.querySelector('.crumb').textContent=document.querySelector('h1').textContent;
   const foot=document.querySelector('footer');
   foot.querySelector('span').lastChild.textContent=t('数据在本机处理','Processed on this device');
   foot.querySelector('a').textContent=t('离线下载','Download offline');
   foot.querySelector('a:nth-of-type(2)').textContent=t('反馈问题','Feedback');
   for(const [id,label] of [['done',t('关闭','Close')],['prev',t('上一封','Previous email')],['next',t('下一封','Next email')]]){
     $(id).title=label;$(id).setAttribute('aria-label',label);
   }
   $('search').placeholder=t('搜公司、岗位或编号','Company, role or application ID');
   $('search').setAttribute('aria-label',$('search').placeholder);
   $('help').innerHTML=icon('info',16)+t('使用说明','Help');
   $('privacy').innerHTML=icon('lock',15)+t('无需登录邮箱。待核对的回信仅在本页保留，关页前请保存投递记录。','No account access. Unfiled messages stay in this tab. Save your application log before closing.');
 }
 function toggle(){
   en=!en;const url=new URL(location.href);
   if(en)url.searchParams.set('lang','en');else url.searchParams.delete('lang');
   try{history.replaceState(null,'',url.href);}catch{}
   translate();
 }
 const name=k=>({
   applied:t('已投递','Applied'),test:t('笔试','Assessment'),interview:t('面试','Interview'),offer:t('收到录用','Offer'),
   accepted:t('已接受','Accepted'),rejected:t('未通过','Rejected'),withdrawn:t('已撤回','Withdrawn'),note:t('仅记一笔','Note only')
 })[k];
 const key=k=>({
   thread:t('同一邮件线程','Reply thread'),company:t('公司','Company'),code:t('申请编号','Application ID'),role:t('岗位','Role')
 })[k];
 const reason=k=>({
   many:t('多份投递都符合，请查原信','Several applications fit. Check the original.'),
   weak:t('线索不足，暂不推荐岗位','Too little evidence for a suggestion.'),
   review:t('转发、截断或邮件头异常，请核对原信','Forwarded, truncated or unusual headers. Check the original.'),
   conflict:t('线索指向不同的投递','Evidence points to different applications.'),
   multiple:t('同时提到多个名称或编号','Multiple names or IDs appear together.'),
   closed:t('这个岗位已有最终结果','The matching application is closed.'),
   unknown:t('找不到对应的申请编号','Application ID missing from the log.'),
   reused:t('同一邮件标识出现了不同版本','Different messages share a Message-ID.'),
   duplicate:t('已记过相同的邮件','Already filed this exact message.')
 })[k];
 const err=e=>({
   format:t('请检查存档字段，当前内容未改动','Check the backup format. Nothing changed.'),
   full:t('最多 250 份投递、2500 条记录和 1000 项待办','Limit of 250 roles, 2,500 records and 1,000 tasks.'),
   name:t('请填写公司和岗位','Enter a company and role.'),
   code:t('申请编号需 3 至 40 位，以英数字开头和结尾，中间可用 . _ / -','Use 3–40 letters or digits. Dots, underscores, slashes and hyphens may go inside.'),
   date:t('请填写有效日期','Enter a valid date.'),
   time:t('请填写本地日期和时间','Enter the local date and time.'),
   task:t('请填写待办内容','Enter a task.'),
   copy:t('同一公司的编号重复，或同岗位都没有编号。可以用不同的岗位名称区分批次。','Duplicate ID or unnamed round at the same company. Give each round a distinct role label.'),
   early:t('记录早于投递日，请先核对日期','Record predates the application. Check both dates.'),
   duplicate:t('完全相同的文件已记录','This exact file has already been filed.')
 })[e.message]||t('无法读取，请检查输入','Check your input.');
 translate();
 return {t,toggle,name,key,reason,err};
})();
