'use strict';
const GridWords=(()=>{
 const {$,icon,h}=Kit;
 let en=new URL(location.href).searchParams.get('lang')==='en';
 const t=(zh,english)=>en?english:zh;
 const weekday=n=>!n?'—':t('周'+'一二三四五六日'[n-1],['Mon','Tue','Wed','Thu','Fri','Sat','Sun'][n-1]);
 const periods=c=>c.fixed?c.when:c.first&&c.last?t('第 '+GridModel.period(c)+' 节','P'+GridModel.period(c)):'—';
 const stamp=ms=>{const s=Kit.date(ms);return s+' '+weekday(Kit.weekday(s)||7);};
 const nclasses=n=>t(n+' 次课',n+(n===1?' class':' classes'));
 const errors={
   image:['请选清楚的课表截图。图片可能损坏或过大。','Use a clear timetable screenshot. The image could be unreadable or too large.'],
   size:['仅限单张 JPEG、PNG 或静态 WebP，最多 24 MiB、6400 万像素。','Choose one JPEG, PNG or still WebP, up to 24 MiB and 64 MP.'],
   format:['图片格式或尺寸不支持，请另存为 PNG 再试。','Unsupported image or size. Try a PNG.'],
   dimensions:['截图太小、太长或太宽。请只截下课程表再试。','The screenshot is too small or too long. Try a crop of just the timetable.'],
   files:['一次只处理一张截图。','Open only one image at a time.'],
   engine:['本机识别失败，仍可以对照截图手动填写。','Local OCR failed. You can still type in each class.'],
   compat:['当前浏览器无法运行 OCR。可以手动填写。','This browser cannot run OCR. You can still type in each class.'],
   timeout:['识别超时。可以只框一门或手动填写。','Recognition timed out. Select one class or type it in.'],
   limit:['一张课表最多保留 84 个条目，含略过的课。','Use up to 84 entries, including skipped ones.'],
   small:['重新拖动，框住一门完整的课程。','Draw a larger rectangle around one class.'],
   weekday:['请选择星期。','Choose a weekday.'],
   periods:['请核对起止节次，结束节不能早于开始节。','Check the first and last period numbers.'],
   time:['时间请按 08:00-09:40 填写，当天结束。','Use a range on one day, such as 08:00-09:40.'],
   name:['请填写课程名称。','Enter a course name.'],
   field:['课名或教室太长，或含换行和特殊控制字符。','Check names and rooms for length or control characters.'],
   weeks:['请填写周次，如 1-16、1-8(单),10 或 2,5。','Enter weeks such as 1-16, 1-8(odd),10 or 2,5.'],
   weekEmpty:['这些周内没有符合单双周要求的课。','No requested odd or even weeks in this range.'],
   weekRange:['周次超出学期范围或顺序不对。','Week numbers must be in order and within the term.'],
   weekRepeat:['有周次重复。','Repeated week.'],
   count:['教学周数为 1 至 32。','Enter 1 to 32 teaching weeks.'],
   start:['请选择这周或开学第一周的星期一。','Select a Monday for this week or the first week of term.'],
   zone:['请选择有效的学校时区，例如 Asia/Shanghai。','Enter a campus time zone such as Europe/London.'],
   dst:['当地时钟在这天跳过或重复了一段时间，请核对这节课。','A clock change skips or repeats a class time on this date. Check the clock.'],
   noBell:['作息表里没有对应的节次，请先补齐。','Add the missing period to the bell schedule.'],
   bells:['作息表请按节次顺序，每行写一组时间。','Enter one clock range per line, in period order.'],
   bellOrder:['作息表时间交叉或顺序不对。','Bell times overlap or are out of order.'],
   moves:['调课格式有误。请按下方示例填写。','Use the example format for timetable changes.'],
   moveDate:['调课日期需在所选的周或学期内。','Both dates must be within this week or term.'],
   moveRepeat:['有重复的调课规则。','Overlapping timetable change rules.'],
   unmatched:['有调课规则找不到原课，请核对日期和名称。','Some changes do not match a class. Check the original date and title.'],
   unchecked:['请逐项确认或略过尚未核对的课程。','Check or skip the remaining classes first.'],
   invalid:['有课程缺少必要信息，请先补全或略过。','Some classes are incomplete. Finish or skip them first.'],
   settings:['请确认星期一日期、学校作息和时区。','Confirm the Monday, bell times and campus time zone.'],
   none:['当前没有可导出的上课记录。','No classes to export.'],
   clash:['存在时间重叠，请先核对冲突。','Review the overlapping classes before export.'],
   anchor:['请确认该课的星期和节次。','Check the weekday and periods of this class.'],
   select:['请选择要使用同一周次的课。','Choose the classes that share these weeks.'],
   box:['请核对框选的位置和尺寸。','Check the position and size of the selection.']
 };
 function reason(e){
   const v=errors[e?.code||e?.message]||[t('操作失败，请检查输入后重试。','Operation failed. Check your input and try again.')];
   return t(v[0],v[1]||v[0])+(e?.where?' · '+e.where:'');
 }
 function heading(){
   for(const el of document.querySelectorAll('[data-en]')){
     if(el.dataset.zh===undefined)el.dataset.zh=el.textContent;
     el.textContent=t(el.dataset.zh,el.dataset.en);
   }
   $('language').textContent=t('English','中文');$('language').lang=t('en','zh-CN');
   $('help').innerHTML=icon('info')+t('使用说明','Guide');
   $('close').setAttribute('aria-label',t('关闭','Close'));
   $('zoom').setAttribute('aria-label',t('切换缩放','Change zoom'));
   document.documentElement.lang=t('zh-CN','en');
   document.title=$('name').textContent+' · CampusKit';
   document.querySelector('.crumb').textContent=$('name').textContent;
   document.querySelector('footer>span').innerHTML=icon('lock',15)+t('数据在本机处理','Processed on this device');
   const links=document.querySelectorAll('footer a');links[0].textContent=t('离线下载','Offline files');links[1].textContent=t('反馈问题','Feedback');
 }
 function toggle(){
   en=!en;const url=new URL(location.href);
   if(en)url.searchParams.set('lang','en');else url.searchParams.delete('lang');
   try{history.replaceState(null,'',url);}catch{}
   heading();
 }
 const button=(action,text,cls='',value='')=>'<button type="button" class="'+cls+'" data-do="'+action+'" data-value="'+h(value)+'">'+text+'</button>';
 const field=(name,label,input,cls='')=>'<label class="field '+cls+'" for="'+name+'">'+label+input+'</label>';
 const input=(name,value='',extra='')=>'<input id="'+name+'" value="'+h(value)+'" '+extra+'>';
 const options=(list,value,show=String)=>list.map(v=>'<option value="'+h(v)+'"'+(v===value?' selected':'')+'>'+h(show(v))+'</option>').join('');
 const select=(name,label,list,value,show=String)=>field(name,label,'<select id="'+name+'">'+options(list,value,show)+'</select>');
 const hint=s=>'<p class="hint">'+s+'</p>';
 const alignFields=(prefix,c)=>'<div class="three">'+
   select(prefix+'day',t('星期','Day'),[null,1,2,3,4,5,6,7],c.day,weekday)+
   field(prefix+'first',t('开始节','First period'),input(prefix+'first',c.first||'','type="number" min="1" max="30"'))+
   field(prefix+'last',t('结束节','Last period'),input(prefix+'last',c.last||'','type="number" min="1" max="30"'))+'</div>';
 const guide=()=>[
   t('选择一张每列代表一天的周课表。最适合彩色课程块、横排中英文。尽量截全日期、星期、节次和课程。界面会实际识别示例图，数字、同色块和教室号容易看错。','Open a weekly timetable image with one day per column. Colored blocks with horizontal English or Chinese print work best. Include weekday labels and periods. The example runs real OCR. Check numbers and room codes.'),
   t('识别只在本机运行。一次一张，支持 JPEG、PNG、静态 WebP。每张不超过 24 MiB、6400 万像素、单边 12288 像素。建议使用支持 WebAssembly SIMD 的新版浏览器。','Recognition runs on this device. Open one JPEG, PNG or still WebP up to 24 MiB, 64 MP and 12,288 pixels per side. A current browser with WebAssembly SIMD is recommended.'),
   t('左边一列标记整齐时，按标记位置数节次，默认从第 1 节算起。否则按等高推算。选一门点「校准」，填实际星期和节次。午休后有偏移时，选择下午第一门，只校准这一行及下方。缺列、缺行或跨午休的课请逐项检查。','The first regular row of marks at left counts as period 1. Otherwise the tool estimates equal steps. Use Align on a class with known day and periods. After lunch, realign from the first afternoon row. Check cropped columns, missing rows and classes crossing a break.'),
   t('用「框一门」补漏，或用手动添加。黑白表、没有彩色背景的课程、同色连块、网格外的课和同一格的多门课容易漏掉。可复制条目再分别填写单双周。','Draw a box to add a missing class or add it manually. Plain tables, merged cards, off-grid entries and shared cells can be missed. Duplicate an entry to split odd and even weeks.'),
   t('默认只导出截图那一周。学期模式须填写上课周次，再确认第一周的周一、学校时区和各节上下课时间。课程可跟随统一作息或单独填钟点。调课以原日期为准，只应用一次。','The default covers one week. Term mode needs explicit week numbers. Confirm the first Monday, campus time zone and bell times. A class can use the schedule or its own clock. Moves are applied once to the original dates.'),
   t('最后核对实际日期和冲突。建议建一个新的课程日历再导入 ICS。重复导入可能重复显示。CSV 是调课前的周次规则。截图和原始识别行不会写入日历，课名和教室会。关闭网页前请先保存。','Review dates and clashes. Import the ICS into a new calendar to avoid duplicates. CSV contains the original rules before moves. Calendar entries include titles and rooms, with no screenshot or raw OCR. Export before leaving.')
 ].map(s=>'<p>'+s+'</p>').join('');
 return {t,weekday,periods,stamp,nclasses,reason,heading,toggle,button,field,input,options,select,hint,alignFields,guide,get en(){return en;}};
})();
