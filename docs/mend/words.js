'use strict';
const MendWords=(()=>{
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
   $('less').setAttribute('aria-label',t('缩小','Zoom out'));
   $('more').setAttribute('aria-label',t('放大','Zoom in'));
   $('preview').setAttribute('aria-label',t('选段试听','Listen to selection'));
   $('playback').setAttribute('aria-label',t('试听声源','Audition source'));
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
   file:['请各选一份浏览器支持的音频。','Choose two supported audio files.'],
   same:['两份文件信息相同，请选同一堂课的另一份录音。','These look like the same file. Select a second recording of the class.'],
   wave:['WAV 内容不完整或编码不支持，请换一份 PCM WAV。','Invalid WAV. Try an uncompressed PCM WAV file.'],
   pcm:['需要单声道或立体声 PCM WAV，采样率 8–96 kHz。','Use mono or stereo PCM WAV at a supported rate from 8 to 96 kHz.'],
   length:['每份 WAV 支持 0.1 秒至 3 小时。','Each WAV must be 0.1 seconds to 3 hours.'],
   size:['每份 WAV 须大于 0 且不超过 1.5 GiB。','Use a nonempty WAV under 1.5 GiB.'],
   compressed:['每份压缩录音最多 100 MiB、90 分钟。较长的录音请用 PCM WAV。','Compressed tracks must be up to 100 MiB and 90 minutes each. Try PCM WAV for longer clips.'],
   decode:['浏览器无法读取这份录音。请尝试 PCM WAV。','Browser could not decode this file. Try PCM WAV.'],
   mark:['先给出一对落在两份录音里的相同声音时间。','Mark the same sound inside both tracks.'],
   distance:['第二个时间点需比第一个晚至少 3 秒。','Choose a second mark at least 3 seconds later.'],
   speed:['两对标记推算的速度差超过 2%，请核对是否为同一句。','Rate difference exceeds 2%. Check that the two marks refer to the same sounds.'],
   overlap:['两路重叠不足 0.2 秒，请核对标记。','Less than 0.2 s of overlap. Check the marks.'],
   outside:['这一段超出了备份范围。缩短选区或调整时间。','Outside the backup. Shorten the selection or adjust the timing.'],
   level:['请检查静音和可听门槛。','Check the level limits.'],
   conflict:['和已加入的片段重合。请先在成品里编辑该段。','Overlaps a saved patch. Edit that one in Saved first.'],
   count:['最多保留 400 段。','Up to 400 patches per edit list.'],
   time:['请用秒或分:秒填写时间，最多三位小数。','Use seconds or mm:ss, up to three decimals.'],
   range:['请在主录音里选 0.1 至 60 秒，结束须晚于开始。','Select 0.1 to 60 seconds in the main track. The end must follow the start.'],
   adjust:['检查增益、微调和淡化。两端淡化之和不能长于选区。','Check gain, trim and fades. The two fades must fit in the selection.'],
   large:['超过 256 MiB。请直接存到磁盘，或先下载这一小段。','Over 256 MiB. Save directly to disk or download just the selection.'],
   protected:['请选择一个未使用的新文件名，以保留原文件。','Use a new file name to keep your originals.'],
   secure:['请使用支持 Web Crypto 的浏览器打开离线版或 HTTPS 网页。','Open the offline file or HTTPS page in a browser with Web Crypto.'],
   sheet:['请选本工具导出的 JSON 方案，最大 256 KiB。','Select a Lecture Patch JSON file up to 256 KiB.'],
   wrongSource:['这两份原录音或顺序与方案不符，当前编辑保留。','Tracks or their order differ. Current edits kept.'],
   changed:['原标记和重新推算的时间不一致，未覆盖当前方案。','Timing differs from the saved plan. Current edits kept.'],
   pending:['刚才的试听已失效，请按当前选区重新试听。','The selection changed. Listen again.'],
   cancel:['已取消。','Canceled.']
 };
 function error(e){
   return t(...(messages[e?.message]||['操作未完成。核对格式、磁盘空间和浏览器支持。','Could not finish. Check the format, disk space and browser support.']));
 }
 translate();
 return {en,t,toggle,error};
})();
