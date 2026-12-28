'use strict';
const LabWords=(()=>{
 const {$,icon}=Kit;
 let english=new URL(location.href).searchParams.get('lang')==='en';
 const t=(zh,en)=>english?en:zh;
 const en=()=>english;
 const reasons={
   file:['请选择本工具保存的完整 JSON，文件上限 256 KiB。','Choose an intact Lab Circuit JSON file up to 256 KiB.'],
   settings:['填入整数。1–48 组、1–16 站、1–24 轮，每站常规容量为 1–48 组。','Use whole numbers. Set 1–48 teams, 1–16 stations, 1–24 rounds and 1–48 teams per station.'],
   time:['检查开始时间。每轮 1–180 分钟，换站 0–60 分钟，均为整数。','Check the start time. Use 1–180 whole minutes per round and 0–60 for transitions.'],
   midnight:['结束时间超过当日午夜。请提早开始或缩短时长。','The end time falls after midnight. Start earlier or shorten the session.'],
   name:['名称应在 28 字以内，不含控制字符。','Use at most 28 characters without control characters.'],
   groups:['每组一行，名称不能空缺或重复。也可以全部留空只用编号。','Use one distinct label per team. Leave the list empty for numbered teams.'],
   prefix:['请先解锁已完成的轮次，再改动之前的安排。','Unlock completed rounds before editing the past.'],
   cap:['这一轮可安排 0–48 组。0 表示停用。','Choose 0–48 teams. Zero closes the station for this round.'],
   rounds:['最多安排 24 轮。','Use up to 24 rounds.'],
   route:['班表链接不完整或格式有误。请重新扫码或向老师要完整链接。','Incomplete or invalid route link. Scan again or request the full link.'],
   internal:['结果未通过复查，已阻止使用。请调整设置后再试。','Schedule check failed. Change settings and try again.']
 };
 const reason=e=>t(...(Object.hasOwn(reasons,e?.code)?reasons[e.code]:reasons.file));
 function header(){
   for(const el of document.querySelectorAll('[data-en]')){
     if(el.dataset.zh===undefined)el.dataset.zh=el.textContent;
     el.textContent=t(el.dataset.zh,el.dataset.en);
   }
   $('language').textContent=t('English','中文');$('language').lang=t('en','zh-CN');
   $('close').setAttribute('aria-label',t('关闭','Close'));
   $('help').innerHTML=icon('info')+t('使用说明','Guide');
   document.documentElement.lang=t('zh-CN','en');
   document.title=$('title').textContent+' · CampusKit';
   document.querySelector('.crumb').textContent=$('title').textContent;
   document.querySelector('footer>span').innerHTML=icon('lock',15)+t('数据在本机处理','Processed on this device');
   const links=document.querySelectorAll('footer a');
   links[0].textContent=t('离线下载','Offline files');links[1].textContent=t('反馈问题','Feedback');
 }
 function toggle(){
   english=!english;
   const url=new URL(location.href);
   if(english)url.searchParams.set('lang','en');else url.searchParams.delete('lang');
   try{history.replaceState(null,'',url);}catch{}
   header();
 }
 function guide(){
   return [
    t('试试示例。6 组要走完 4 站。第 2 轮 A 站停用，其他三站正好各接待 2 组。模拟 B 站少一个位置，看看为什么其他轮次再多的空位也帮不上忙。',
      'In the example six teams visit four stations. A is closed in round 2, so the other stations need two spaces each. Take away one space at B to see why spare capacity at another time cannot help.'),
    t('按小组看去向，按工位看谁来。组号和轮次可以直接点开。常规容量指一轮能接待的组数。若一组要独占一台仪器，就填可同时使用的台数。独立班级可以按需要修改站名和时长。',
      'Switch between team routes and station rosters. Select a team or round to expand. Set capacity in whole teams per round. If each team needs a rig, enter the number of rigs simultaneously available.'),
    t('所有组都在场，每个工位都必须做一次，顺序不限。默认排法在能完成的前提下尽量降低最忙一轮的组数。它不安排个人请假、先修顺序、不等时任务、房间共用人员或单台设备的换场限制。',
      'All teams attend, each visits every station once, in any order. A fresh plan minimizes the busiest round. Individual absences, prerequisites, unequal tasks, shared staff and rig-specific transitions are outside this model.'),
    t('开课后先锁定已完成的轮次，再修改未来的容量。已完成的路线保持不变，后续路线可能整体重排。复杂的锁定条件下，若达到搜索上限，会明确标出尚未确定，不能据此判断无解。',
      'After class starts, freeze the completed rounds before editing future capacity. Only the frozen part is guaranteed to stay unchanged. When a search hits the work limit, feasibility remains unknown.'),
    t('班表二维码含所有组的编号、路线和时间，省略自定义名称。打开地址需要联网。它是发送时的快照，重排后要重新发。请用工位字母和班表号核对。短编号只用于区分版本。',
      'The QR includes numbers, routes and times for the whole class. Custom labels stay out. Opening the link needs a connection. It is a snapshot. Share again after replanning. Compare the station letters and short version code.'),
    t('存取方案使用本地 JSON。名称会出现在保存文件、打印表、投屏和导出内容中，请用代号。页面不自动保存，刷新前请下载。','A local JSON file can restore the plan. Names appear in files, prints, the projector and exports. Use aliases. Save before refreshing, since there is no automatic storage.')
   ].map(x=>'<p>'+x+'</p>').join('');
 }
 return {t,en,reason,header,toggle,guide};
})();
