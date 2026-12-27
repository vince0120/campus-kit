'use strict';
const MixCopy=(()=>{
 const {$,icon}=Kit;
 let english=new URL(location.href).searchParams.get('lang')==='en';
 const tr=(a,b)=>english?b:a;
 const group=i=>i<0?'–':tr((i+1)+' 组','G'+(i+1));
 const round=i=>tr('第 '+(i+1)+' 轮','Round '+(i+1));
 const msgs={
   class:['名单需要 4 至 120 人。','Enter 4–120 people.'],
   name:['代号需为 1 至 24 个字符，请去除隐藏字符、换行或制表符。','Use 1–24 characters per alias. Remove tabs, line breaks and hidden controls.'],
   unique:['代号不能重复。同名时可加一个编号。','Make each alias unique. Add numbers for namesakes.'],
   groups:['至少 2 组，且全员到场时每组需为 2 至 10 人。','Choose at least 2 groups, with 2–10 people in each at full attendance.'],
   rounds:['轮数需为 1 至 16，种子为 0 至 4294967295 之间的整数。','Use 1–16 rounds and an integer seed from 0 to 4294967295.'],
   apart:['选两个不同代号，每对只添加一次，最多 600 对。','Choose two different aliases. No duplicate pairs. Maximum 600 pairs.'],
   absent:['检查缺席轮次及代号，避免重复登记。','Check the round and alias for each absence. Remove duplicates.'],
   attendance:['至少要有两人到场。','At least two people must attend.'],
   isolated:['有人可选的搭档不足。请检查出勤或分开要求。','Someone has too few possible partners. Check attendance and separation rules.'],
   conflict:['调整后会让需要分开的两人同组，已保留原方案。','This would violate a separation rule. Your current plan is unchanged.'],
   impossible:['没有符合这些分开要求的均衡分组。可调整组数或检查出勤。','No balanced grouping meets these requirements. Review group count or attendance.'],
   search:['在计算上限内没找到合法排法。可换个种子或调整组数。','Search limit reached without a valid plan. Try another seed or group count.'],
   stale:['名单或轮数已改变，请先移除下方标红的旧设置。','The roster or rounds changed. Remove the outdated entries marked below.'],
   file:['存档无效。请选择本工具保存的 JSON。','Invalid backup. Choose a JSON saved by Group Rotation.'],
   swap:['请选择本轮不同组的两位同学。','Select two people in different groups this round.'],
   repair:['直接调整会违反分开要求。可以尝试重排本轮，其他轮次不变。','A minimal change would violate a rule. You can try redrawing just this round.'],
   unknown:['操作未完成，原方案仍在。请检查输入后再试。','Could not finish. Review the inputs and try again. The current plan is unchanged.']
 };
 const explain=e=>(Number.isInteger(e.t)&&e.t>=0?round(e.t)+' · ':'')+tr(...(msgs[e.message]||msgs.unknown));
 function header(){
   document.documentElement.lang=tr('zh-CN','en');
   document.querySelectorAll('[data-en]').forEach(el=>{
     if(!el.hasAttribute('data-zh'))el.dataset.zh=el.textContent;
     el.textContent=tr(el.dataset.zh,el.dataset.en);
   });
   document.title=$('title').textContent+' · CampusKit';
   document.querySelector('.crumb').textContent=$('title').textContent;
   if(!$('lang')){
     $('help').insertAdjacentHTML('beforebegin','<button id="lang"></button>');
     for(const [el,key] of [['new','people'],['exports','download'],['show','grids']])$(el).insertAdjacentHTML('afterbegin',icon(key));
   }
   $('lang').textContent=tr('EN','中文');
   $('help').innerHTML=icon('info')+tr('使用说明','Help');
   for(const b of document.querySelectorAll('.close')){b.innerHTML=icon('close');b.ariaLabel=tr('关闭','Close');}
   $('prev').ariaLabel=$('back').ariaLabel=tr('上一轮','Previous round');
   $('next').ariaLabel=$('forward').ariaLabel=tr('下一轮','Next round');
   $('autoN').ariaLabel=tr('人数','Number of people');
   $('first').ariaLabel=tr('第一人','First person');
   $('second').ariaLabel=tr('第二人','Second person');
   $('absWho').ariaLabel=tr('缺席代号','Absent alias');
   $('absRound').ariaLabel=tr('缺席轮次','Round missed');
   $('heat').ariaLabel=tr('所有轮次搭档次数图，详细信息见逐人核对','Pair counts across all rounds. For details, open By person.');
   document.querySelector('footer>span').innerHTML=icon('lock',15)+tr('数据在本机处理','Processed on this device');
   const links=document.querySelectorAll('footer a');
   links[0].textContent=tr('离线下载','Offline kit');links[1].textContent=tr('反馈问题','Feedback');
 }
 function toggle(){
   english=!english;
   const url=new URL(location.href);
   if(english)url.searchParams.set('lang','en');else url.searchParams.delete('lang');
   try{history.replaceState(null,'',url.href);}catch{}
   header();
 }
 const help=()=>tr(
   '<ol><li>录入不重复的代号或自动编号，选组数与轮数。分开要求始终生效。登记每轮缺席后，若有人会落单，就自动减少组数。</li>'+
   '<li>每对同学第一次同组计作一个新搭档对，此后每次相遇记一次重复。搭档图按名单顺序排列，横纵交叉处代表两人的相遇次数。橙线表示本轮遇到了旧搭档。</li>'+
   '<li>点同学看个人路线和已遇搭档。再点另一组同学可预览对调，也可以登记请假。在「到课调整」中可恢复到场。所有改动先预览再确认。</li>'+
   '<li>按轮完成并锁定。重新抽取只改未完成轮次，允许增加重复。「继续减少重复」会保留已有成绩或改进它。用撤销可回到上一步，最多保留 30 步。</li>'+
   '<li>投屏只展示当轮到场人的代号与组号。打印时选择 A4 纵向、缩放 100%、无边距，关闭页眉页脚。私人 JSON 含名单、出勤和分开规则，请妥善保管。</li></ol>',
   '<ol><li>Paste one unique alias per line or generate IDs. Choose groups and rounds. Separation rules apply to every round. If attendance drops, the group count shrinks to avoid singletons.</li>'+
   '<li>Each pair adds one distinct partnership on first meeting. Every later meeting counts as one repeat. The map follows roster order on both axes. An orange underline marks someone meeting a previous partner in this round.</li>'+
   '<li>Choose an alias for their route and partners. Choose someone in another group to preview a swap. Use Attendance to mark an absence or return. Preview before applying.</li>'+
   '<li>Lock completed rounds in sequence. Reshuffling changes only future rounds and may add repeats. The improvement button keeps or improves the current score. Up to 30 edits can be undone.</li>'+
   '<li>Present shows group numbers and attending aliases for one round. Print on A4 portrait at 100%, no margins or headers. Private JSON contains the roster, attendance and separation rules. Store it privately.</li></ol>');
 return {tr,group,round,header,explain,help,toggle,en:()=>english};
})();
