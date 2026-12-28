'use strict';
const ParallelWords=(()=>{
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
   document.title=t('双语对读','Parallel Captions')+' · CampusKit';
   document.querySelector('.crumb').textContent=t('双语对读','Parallel Captions');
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
 const errs={
  replace:['请先保存草稿，或勾选确认替换。','Save a draft first or confirm replacement.'],
  paper:['一次打印最多 600 组，请先用星标选出重点。','Print up to 600 groups. Star a smaller set first.'],
  size:['每轨限 6,000 条、260 万字符，草稿限 1,400 万字符。合成字幕限 300 万字符。','Up to 6,000 cues and 2.6 million characters per track, 14 million per draft and 3 million per combined subtitle file.'],
  encoding:['请用 UTF-8 编码的文本文件。','Use a UTF-8 text file.'],
  syntax:['请检查字幕的时间行和空行。两条字幕之间要空一行。','Check the time lines and leave a blank line between cues.'],
  separator:['字幕头、每条字幕之间需要空行。','Leave a blank line after the header and between cues.'],
  stream:['请用完整的 VTT，暂不接收流媒体片段。','Use a complete WebVTT file without a streaming time map.'],
  word:['行内时间点需要递增，且在原句起止时间之内。','Inline timestamps must increase within the cue.'],
  order:['请检查字幕是否按开始时间排序。','Sort cues by their start times.'],
  time:['检查结束时间，应大于开始时间。可填秒或 00:02.500。','End times must be later than starts. Enter seconds or 00:02.500.'],
  caption:['单条原始字幕过长或没有内容。','An input cue is too long or empty.'],
  empty:['请分别放入两份已有字幕。','Provide two existing subtitle files.'],
  text:['请填好每句文字，每条限 4,000 个字符。','Fill each cue with up to 4,000 characters.'],
  points:['核对原句序号，最多 20 个锚点。额外平移可填正负 3,600 秒以内的数。','Check cue numbers. Use up to 20 anchors and a shift within ±3,600 seconds.'],
  sequence:['两列时间应同步递增，相邻两点之间的速度比需在 0.5 到 2 之间。','Both timelines must increase with a relative rate between 0.5 and 2.'],
  range:['调整后有负数、零时长或超出 999 小时的字幕。请修改锚点或平移量。','Some adjusted cues are negative, empty or beyond 999 hours. Check anchors and shift.'],
  dense:['时间点太密或两轨条数相差过大。请分段处理。','Too many simultaneous cues or very uneven lengths. Try smaller sections.'],
  split:['两组都要有原句，可以只留一边。','Leave at least one cue in each group, on either side.'],
  long:['句组太长，请先拆小。手动合并每轨最多 24 条。','Split long groups first. Join at most 24 cues per track.'],
  review:['请先补全空句，并逐组确认建议的结束时间。','Fill empty cues and confirm each proposed end time first.'],
  both:['没有可以做成闪卡的双语句组。','No two-sided groups available for flashcards.'],
  stack:['卡片超过 2,000 张或 400 万字符。请先用星标选出重点。','Over 2,000 cards or 4 million characters. Star a smaller selection.'],
  project:['请打开由双语对读保存的完整 JSON 草稿。','Open a complete JSON draft saved by Parallel Captions.'],
  none:['请先把要导出的句组标星。','Star at least one group to export.'],
  file:['文件无法读取，请重新选择。','Cannot read this file. Choose it again.']
 };
 function message(e){
   const pair=errs[e?.code||e?.message]||['无法应用。请检查输入和原句范围。','Cannot apply these changes. Verify the input and cue numbers.'];
   return (e.side||'')+(e.line?t('第 '+e.line+' 行 · ','Line '+e.line+' · '):'')+t(...pair);
 }
 const flags={
  single:['只有一边','One side only'],drift:['时间偏差大','Time mismatch'],number:['数字不同','Different numbers'],
  repair:['建议结束时间','Proposed end'],blank:['缺少文字','Empty text'],denseText:['句组较长','Long group'],overlap:['播放区间重叠','Overlapping groups']
 };
 const flag=code=>t(...flags[code]);
 translate();
 return {t,change,flag,message,english:()=>en};
})();
