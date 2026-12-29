'use strict';
const HoursWords=(()=>{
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
   $('search').placeholder=t('查号码','Ticket #');$('search').setAttribute('aria-label',t('查找号码','Find a ticket'));
   $('tabs').setAttribute('aria-label',t('按状态筛选','Filter by status'));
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
   end:['整场时长填 1 到 720 分钟。','Use a whole duration from 1 to 720 minutes.'],
   pace:['每轮填 1 到 60 分钟。','Use 1 to 60 whole minutes per turn.'],
   slow:['较慢时长应在常规时长到 60 分钟之间。','The longer turn must be at least the usual duration and at most 60 minutes.'],
   cap:['合讲人数填 1 到 4 人。','A turn can include 1 to 4 tickets.'],
   topic:['题目标签最多 24 个字符。不要填姓名、学号或完整题解。','Use a topic of up to 24 characters. Avoid names, student IDs or full solutions.'],
   consent:['同意合讲时需要填写题目标签。','Enter a topic for a ticket that opts into a group.'],
   eta:['请填写未来的返回时间，或留空等本人回来。','Enter a future return time or leave it blank.'],
   desk:['请检查桌数和当前桌的状态。最多 4 桌。','Check the desk status. Up to four desks per session.'],
   people:['这场已达 200 个号码，请先导出记录。','This session has 200 tickets. Save the records first.'],
   actions:['操作记录已满，先保存记录，再新开一场。','The event log is full. Save your records and open a new session.'],
   number:['本场可用号码已用完。请先保存记录。','No unused numbers remain. Save your records first.'],
   person:['找不到这个状态的号码，请检查队列。','Check the ticket and its current status.'],
   line:['队首已变化，请重新确认这轮的号码。','The next tickets changed. Please check them again.'],
   duplicate:['这个号已经在排队或答疑中。','This ticket is already in the queue or in a call.'],
   closed:['已停止取号。请检查结束时间和取号开关。','Intake is closed. Check the closing time and intake switch.'],
   time:['剩余时间不足一轮。需要继续请先调整时长。','A full turn no longer fits. Adjust the duration to continue.'],
   clock:['时间不能倒退。请检查系统时间或备份。','Time cannot move backwards. Check the clock or backup.'],
   backup:['未读取到有效的候场备份，当前记录保留。','Invalid backup. Your current session was kept.'],
   undo:['已经没有可撤销的操作。','There are no more actions to undo.']
 };
 function error(e){
   return t(...(messages[e?.reason]||['请检查输入和当前状态。','Check the inputs and session state.']));
 }
 translate();
 return {en,t,toggle,error};
})();
