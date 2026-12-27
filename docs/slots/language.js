'use strict';
const SlotLanguage=(()=>{
 const {$,icon}=Kit;
 let en=new URL(location.href).searchParams.get('lang')==='en';
 const english=()=>en;
 const tr=(cn,eg)=>en?eg:cn;
 const words={
   first:['首选','Preferred'],also:['可去','Available'],no:['不行','No'],locked:['已确认','Confirmed'],pending:['待安排','Waiting'],
   all:['全部','All'],person:['报名代号','Applicant ID'],slots:['面试场次','Time slots'],slot:['场次','Slot'],people:['报名名单','Applicants'],
   seats:['名额','Seats'],panel:['面试组','Panel'],room:['地点','Room'],apply:['应用','Apply'],cancel:['取消','Cancel'],
   time:['时间','Time'],new:['新建排期','New schedule'],add:['加一人','Add ID'],help:['使用说明','Help'],
   demo:['示例','Demo'],invite:['邀请选时','Invite'],replies:['收回执','Replies'],preview:['预览排期','Preview plan'],
   available:['可选时段','Availability'],plan:['面试安排','Schedule'],close:['关闭','Close']
 };
 const t=k=>tr(...words[k]);
 const messages={
   input:['请确认排期数据完整。','Check the schedule data.'],
   slots:['需要 1–80 个场次。','Use 1–80 slots.'],
   people:['最多可排 400 人。','Use at most 400 IDs.'],
   links:['所有人的时段选择合计最多 24,000 项。','At most 24,000 time choices in total.'],
   id:['代号限 1–20 个字母、汉字、数字、下划线或短横线，首位为字母、汉字或数字。','Use 1–20 letters, digits, underscores or hyphens. Start with a letter or digit.'],
   slot:['请核对场次内容。','Check slot details.'],
   time:['请填写同一天的起止时间，使用 HH:MM，结束须晚于开始。','Use HH:MM. End after the start on the same day.'],
   date:['日期无效，请用 YYYY-MM-DD。','Use a valid date in YYYY-MM-DD format.'],
   room:['地点限 1–48 个字符。','Enter a room of 1–48 characters.'],
   panel:['面试组限 20 字以内的代号，或留空。','Use a short ID for the panel, or leave blank.'],
   cap:['名额为 0–200 的整数，0 表示暂停。','Use 0–200 seats per slot. Zero pauses it.'],
   duplicate:['代号重复。大小写不能区分两个人或场次。','Duplicate ID. Case alone cannot distinguish IDs.'],
   sameRoom:['同一地点有时间重叠的场次。','Two active slots overlap in the same room.'],
   samePanel:['同一个面试组不能同时出席两场。','Overlapping slots for the same panel.'],
   seed:['排序编号应为 1–999999 的整数。','Use a tie-break seed from 1 to 999999.'],
   choices:['时段重复或不存在，请核对场次代号和大小写。','Unknown or repeated slot. Check the ID and its case.'],
   locks:['确认名单格式不正确。','Invalid list of confirmed appointments.'],
   lock:['新名单会改变已确认的安排。请先在个人详情里解除确认。','This would break a confirmed assignment. Unlock it first.'],
   lockCap:['该场名额少于已确认人数。','Fewer seats than confirmed applicants.'],
   prior:['原排期格式有误。','Invalid previous schedule.'],
   noGain:['给这场加座无法增加安排人数。','One extra seat here would not seat another applicant.'],
   timeRow:['请按表头填写每场的 6 或 7 列。','Use six or seven columns per row as shown.'],
   table:['请输入带列名的表格，检查分隔符和成对引号。','Paste a table with headers. Check delimiters and quotes.'],
   rowID:['请检查这一行的报名代号。','Check the applicant ID on this row.'],
   member:['找不到该代号。','Unknown ID.'],
   personRow:['请核对这一行的列数。','Check the number of fields in this row.'],
   matrix:['矩阵第一列为代号，后续列使用不重复的场次代号。','List one applicant ID column, then unique slot IDs as headings.'],
   mark:['可填 1 首选、2 可去、0 不行或留空。','Use 1 for preferred, 2 for available, 0 or blank for unavailable.'],
   series:['检查时长、间隔和场数，当天最后一场需在午夜前结束。','Check duration, break and number of slots. Finish before midnight.'],
   stale:['已有同学选了这个场次。请保留原时间地点，名额改为 0 可暂停，另开新场后再收意向。','This slot already has responses. Keep its time and room, set seats to 0 to pause and collect new responses for a replacement.'],
   large:['内容过长。请缩小排期范围。','This schedule is too large.'],
   ticket:['邀请或回执不完整，请重新复制。','Copy the entire invitation or reply code.'],
   noOpen:['没有开放的场次。','No active slots.'],
   emptyReply:['至少勾选一个能参加的时段。如都不行，请联系组织者。','Choose at least one possible time or contact the organizer if none works.'],
   closed:['该时段已关闭、变动或不在本排期。请核对邀请。','This time is closed, changed or missing. Check the invitation.'],
   backup:['排期存档无效或安排和规则不符。','Invalid backup or inconsistent schedule.'],
   offset:['请输入 -12:00 到 +14:00 之间的时差。','Use a UTC offset from -12:00 to +14:00.'],
   invariant:['请重新核对排期后再试。','Double-check the schedule and try again.']
 };
 function explain(e){
   const m=messages[e?.code]||messages.input;
   return tr(...m)+(e?.where?' · '+String(e.where).slice(0,65):'');
 }
 function header(){
   if(!$('lang'))document.querySelector('nav').insertAdjacentHTML('afterbegin','<button id="lang"></button>');
   $('lang').textContent=tr('EN','中文');
   document.documentElement.lang=en?'en':'zh-CN';
   const title=tr('面试排期','Interview Planner');document.title=title+' · CampusKit';
   document.querySelector('.crumb').textContent=$('title').textContent=title;
   $('help').innerHTML=icon('info')+t('help');
   document.querySelector('footer>span').innerHTML=icon('lock',15)+tr('数据在本机处理','Processed on this device');
   const links=document.querySelectorAll('footer a');
   links[0].textContent=tr('离线下载','Offline kit');links[1].textContent=tr('反馈问题','Feedback');
   $('close').innerHTML=icon('close');$('close').ariaLabel=t('close');
   $('subtitle').textContent=tr('收集每个人能来的时段，排好社团面试。有人没排上时，看看哪一场加座最管用。','Match applicants to available times. See where an extra seat would help.');
   $('demo').textContent=t('demo');$('start').textContent=tr('新建 / 示例','New / demo');
   $('files').innerHTML=icon('upload',16)+tr('存档','Backup');
   $('export').innerHTML=icon('download',16)+tr('导出安排','Export');
   $('undo').innerHTML=icon('left',15)+tr('撤销','Undo');
   $('replan').innerHTML=icon('edit',15)+tr('重排','Replan');
   $('scheduleTitle').textContent=t('plan');
   $('who').textContent=t('people');$('add').innerHTML=icon('plus',15)+t('add');
   $('find').ariaLabel=$('find').placeholder=tr('按代号查找','Find by ID');
   $('prev').textContent=tr('上一页','Previous');$('next').textContent=tr('下一页','Next');
   $('foot').textContent=tr('点击代号查看个人安排、确认时段或修改意向。','Select an ID to confirm a time, edit availability or copy a notice.');
   $('caution').textContent=tr('时间按面试地点当地时间填写。请用代号代替个人信息，排期只用于预约，不评价申请人。刷新前请下载存档。','Use local time at the interview site. Use aliases and save a backup before reloading. Appointments do not rank applicants.');
 }
 function toggle(){
   en=!en;
   const u=new URL(location.href);
   if(en)u.searchParams.set('lang','en');else u.searchParams.delete('lang');
   try{history.replaceState(null,'',u.href);}catch{}
   header();
 }
 return {en:english,tr,t,header,toggle,explain};
})();
