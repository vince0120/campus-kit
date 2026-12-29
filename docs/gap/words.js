'use strict';
const GapWords=(()=>{
 const {$,icon}=Kit;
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
   document.title=t('跳过停顿','Pause Skipper')+' · CampusKit';
   document.querySelector('.crumb').textContent=t('跳过停顿','Pause Skipper');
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
  editSize:['记录太大，暂时无法保存。请先单独保存字幕和笔记，减少内容后再试。','Edits are too large to restore. Save captions and notes separately and try with less text.'],
  pcm:['支持常见采样率的单声道和双声道 PCM WAV。请转成标准 WAV 再试。','Use a mono or stereo PCM WAV at a standard sample rate.'],
  wave:['WAV 头、长度或声道信息不完整。','The WAV header, length or channel information is incomplete.'],
  size:['请选一个有效文件。PCM WAV 不能超过 1.5 GiB。','Select a valid file. The PCM WAV limit is 1.5 GiB.'],
  compressed:['压缩录音最多 100 MiB、90 分钟，需要有明确的时长。长录音请转成 PCM WAV。','Compressed audio needs a known duration, up to 100 MiB and 90 min. Convert longer recordings to PCM WAV.'],
  length:['录音至少 0.1 秒，WAV 最长 3 小时。','Use at least 0.1 seconds and at most three hours for WAV.'],
  decode:['浏览器无法解码这段音频。请换成标准 WAV。','This browser cannot decode the audio. Try a PCM WAV.'],
  file:['请选择 WAV 或浏览器支持的音频文件。','Choose a WAV or a browser-supported audio file.'],
  level:['音频采样中出现无效数值。','Some samples have invalid levels.'],
  threshold:['阈值应为 −78 到 −18 dBFS。','Choose a threshold between −78 and −18 dBFS.'],
  minimum:['最短停顿需比保留时间多至少 0.1 秒。','The pause must exceed the time left by at least 0.1 s.'],
  notes:['笔记上限 2,000 条、20 万字，请选择 UTF-8 文本。','Use UTF-8, at most 2,000 notes and 200,000 characters.'],
  marker:['用 [分:秒] 开头，时间应在录音内，单条至多 300 字。','Start each note with [mm:ss] inside the recording. Up to 300 characters each.'],
  longCue:['字幕时间超出音频，请检查是否配错文件或先校时。','A caption ends after the audio. Check the files or sync captions first.'],
  subtitle:['请核对 SRT 或 WebVTT 的时间和空行，使用 UTF-8，最多 3 万条、300 万字符。','Check the timestamps and blank lines of the UTF-8 SRT or WebVTT. Up to 30,000 cues and 3 million characters.'],
  time:['请输入有效的分:秒或总秒数，时间需在所选版本内。','Enter mm:ss or seconds within this version.'],
  project:['无法读取编辑记录。请使用本工具导出的 JSON。','Open a JSON edit file saved by this tool.'],
  identity:['录音长度或波形不符。请先打开保存记录时的原录音。','The duration or waveform differs. Open the same original recording first.'],
  decision:['切点发生变化，不能安全恢复这些选择。','The pause boundaries changed. Decisions could not be restored safely.'],
  secure:['当前浏览器不支持核对波形。请使用新版浏览器或 HTTPS 版。','Waveform matching needs a modern browser or the HTTPS version.'],
  large:['这份 WAV 超过 384 MiB。请用支持直接写入文件的桌面浏览器，或先缩短原录音。','This WAV is over 384 MiB. Choose a desktop browser with direct file saving, or shorten the input.'],
  play:['无法开始播放，请检查音频设备后重新点播放。','Playback failed. Check your output device and press Play again.'],
  confirm:['请先确认已试听并保留原件。','Check the box after listening and keeping the original.'],
  textSize:['文件太大或编码有误，请选择较小的 UTF-8 文件。','The text is too large or has invalid encoding. Use a smaller UTF-8 file.'],
  protected:['另存时请选择新的文件名，以免覆盖原录音。','Save under a different name to preserve the original recording.']
 };
 function message(e){
   const row=e?.line?t('第 '+e.line+' 行 · ','Line '+e.line+' · '):'';
   return row+t(...(messages[e?.message]||['操作未完成，请检查文件和可用内存。','Could not finish. Check the file and available memory.']));
 }
 translate();
 return {t,english:()=>en,change,message};
})();
