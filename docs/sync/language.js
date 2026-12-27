'use strict';
const SyncLanguage=(()=>{
 const {$,icon}=Kit;
 let en=new URL(location.href).searchParams.get('lang')==='en';
 const tr=(cn,eng)=>en?eng:cn;
 const errors={
   size:['支持 1 到 30000 句，原文不超过 300 万个字符。','Use 1–30,000 cues with up to 3 million characters.'],
   encoding:['请用 UTF-8 编码的字幕。','Please use a UTF-8 subtitle file.'],
   empty:['没找到字幕。请用 SRT 或独立的 WebVTT 文件。','No captions found. Use SRT or a standalone WebVTT file.'],
   stream:['暂不支持带外部时间映射的流式字幕。','Streaming captions with external timestamp maps are unsupported.'],
   time:['请输入秒数或分:秒.毫秒，如 01:23.400。','Use seconds or mm:ss.sss, e.g. 01:23.400.'],
   syntax:['找不到时间行。请检查编号和箭头。','Expected a timing line. Check the identifier and arrow.'],
   separator:['每条字幕间需要一个空行，正文不能包含 -->。','Separate cues with a blank line. Remove --> from the text.'],
   caption:['每句需要正文，最多 12000 字。','Each cue needs text, up to 12,000 characters.'],
   order:['结束时间须晚于开始，字幕按起点递增或持平。','End must follow start, and starts must be in order.'],
   word:['逐字时间应递增，且在这句的起止时间之间。','Inline timestamps must increase strictly inside the cue.'],
   points:['字幕序号重复、已跳过或时间无效。首句不需要分段。','Duplicate, omitted or invalid pin. The first cue cannot start a new section.'],
   sequence:['同一段内的原始时间与目标时间都要递增。请调整时间或分段。','Source and target pins must both increase inside each section. Edit the time or split the section.'],
   range:['时间越界或时长为零。请改校准点或跳过这句。','Outside 0–999 h or zero duration. Adjust a pin or skip this cue.'],
   back:['开始时间早于上一句。请检查剪切位置。','Starts before the previous cue. Check this cut.'],
   collapse:['压缩后逐字时间重合，请调整校准点。','Inline timestamps coincide. Spread out the pins.'],
   overlap:['和前面的字幕重叠','Overlaps a previous cue'],
   speed:['两点间时长变化超过 10%','Duration between pins changed by over 10%'],
   past:['超过录课时长','Extends beyond the recording'],
   unsafe:['请先解决时间错误，至少保留一句。','Resolve timing errors and keep at least one cue.'],
   convert:['这行无法安全转成纯文本。请用原格式导出。','Cannot convert this cue to plain text. Export in the original format.'],
   file:['工程格式不对，请用本工具保存的 JSON。','Open a valid Caption Sync JSON project.'],
   sheet:['请按 序号 原起点 目标时间 pin/cut/skip 填写。','Use four columns with cue number, source start, target time and pin/cut/skip.'],
   match:['原起点对不上当前字幕，未应用。','The original start does not match. No changes applied.'],
   locked:['范围里有校准点。请先移除校准点。','Remove pins inside this range before skipping it.'],
   interval:['输入从 1 开始的连续序号，如 3 到 5。','Enter a valid range of cue numbers, e.g. 3 to 5.'],
   none:['至少保留一句字幕。','Keep at least one cue.'],
   media:['浏览器无法播放该文件，请另选录音或录课。','Your browser cannot play this file. Choose another recording.'],
   long:['文件过大，请用 12 MB 以下的字幕或 24 MB 以下的工程。','Use a subtitle up to 12 MB or a project up to 24 MB.'],
   read:['读取失败。请检查文件。','Could not read this file. Check its format.']
 };
 function message(err){
   const key=typeof err==='string'?err:err.code;
   const line=err.line;
   return (line?(key==='sequence'||key==='convert'?'#'+line+' · ':tr('第 '+line+' 行 · ','Line '+line+' · ')):'')+tr(...(errors[key]||errors.read));
 }
 function label(id,cn,english){
   const text=tr(cn,english);
   $(id).setAttribute('aria-label',text);$(id).title=text;
 }
 function init(){
   document.querySelector('nav').insertAdjacentHTML('afterbegin','<button id="lang"></button>');
 }
 function header(){
   document.documentElement.lang=en?'en':'zh-CN';
   $('lang').textContent=tr('EN','中文');
   const title=tr('字幕校时','Caption Sync');
   document.title=title+' · CampusKit';document.querySelector('.crumb').textContent=title;
   $('help').innerHTML=icon('info')+tr('使用说明','Help');
   document.querySelector('footer>span').innerHTML=icon('lock',15)+tr('数据在本机处理','Processed on this device');
   const links=document.querySelectorAll('footer a');
   links[0].textContent=tr('离线下载','Offline kit');links[1].textContent=tr('反馈问题','Feedback');
   $('title').textContent=title;
   $('subtitle').textContent=tr('听到一句开头，记下播放时间。剪掉的课间休息，可以从下一句重新对齐。','Pin the first word of a cue. Start a new section after a cut in the recording.');
   $('open').innerHTML=icon('upload')+tr('打开字幕','Open captions');
   $('save').textContent=tr('保存工程','Save project');
   $('export').innerHTML=icon('download')+tr('导出字幕','Export');
   $('demo').textContent=tr('示例','Demo');
   $('attach').innerHTML=icon('plus',15)+tr('选择录课','Add media');
   $('detach').innerHTML=icon('close');
   $('offsetTitle').textContent=tr('时间偏移','Time offset');
   $('offsetHint').textContent=tr('上移为延后，断开处为新片段','Up means later. Gaps mark new sections.');
   $('sheet').textContent=tr('校准表 ↗','Point sheet ↗');
   $('prev').innerHTML=icon('left');$('next').innerHTML=icon('right');
   $('take').textContent=tr('用当前时间','Use playhead');
   $('cutLabel').textContent=tr('从这句起单独校时','Start a section here');
   $('unpin').textContent=tr('移除校准点','Unpin');
   $('before').textContent=tr('试播原版','Play original');
   $('after').textContent=tr('试播校准版','Play retimed');
   $('undo').textContent=tr('撤销','Undo');$('redo').textContent=tr('重做','Redo');
   $('search').placeholder=tr('搜字幕或 #序号','Search or #cue');
   $('close').innerHTML=icon('close',20);
   $('earlier').innerHTML=icon('left');$('later').innerHTML=icon('right');
   label('prev','上一句','Previous cue');label('next','下一句','Next cue');
   label('earlier','上一页','Previous page');label('later','下一页','Next page');
   label('back','后退 0.1 秒','Back 0.1 s');label('forward','前进 0.1 秒','Forward 0.1 s');
   label('search','搜索字幕','Search cues');label('filter','筛选','Filter');
   label('scrub','播放位置','Playhead');label('speed','播放速度','Speed');
   label('detach','移除录课','Remove recording');label('close','关闭','Close');label('attach','选择视频或录音','Select video or audio');
 }
 function change(){
   en=!en;
   const url=new URL(location.href);
   if(en)url.searchParams.set('lang','en');else url.searchParams.delete('lang');
   try{history.replaceState(null,'',url.href);}catch{}
   header();
 }
 return {init,header,tr,label,message,change};
})();
