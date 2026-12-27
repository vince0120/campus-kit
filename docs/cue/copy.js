'use strict';
const CueWords=(()=>{
 const {icon,$}=Kit;
 let english=new URL(location.href).searchParams.get('lang')==='en';
 const tr=(a,b)=>english?b:a;
 const errors={
   empty:['请选择一份 PDF 和一段录屏。','Select a PDF and a recording.'],
   pdf:['请选择 48 MiB 以内的 PDF 课件。','Select a PDF up to 48 MiB.'],
   pages:['支持 1 到 240 页讲义。','Use a deck with 1–240 pages.'],
   shape:['页幅过窄或高度异常，请先裁切课件。','Unsupported page dimensions. Crop the deck first.'],
   read:['PDF 打开或渲染失败，请使用未加密的标准 PDF。','Could not render the PDF. Try an unencrypted standard PDF.'],
   preview:['预览图过大，试试分段处理讲义。','Slide previews are too large. Split your PDF.'],
   movie:['请使用 6 GiB 以内的本地视频，例如 MP4 或 WebM。','Use a local video such as MP4 or WebM up to 6 GiB.'],
   codec:['浏览器未能解码录屏。试试支持该编码的浏览器或更换本地视频。','This browser cannot decode the recording. Try another video or browser.'],
   duration:['仅支持 1 秒到 8 小时、时长已确定的视频。','Select a video with a known duration between 1 second and 8 hours.'],
   size:['分辨率超出限制。请使用不超过 3400 万像素的画面。','Use a resolution up to 34 megapixels.'],
   timeout:['读取视频超时，请重试或换一种编码。','Seeking timed out. Retry or use a different video encoding.'],
   resize:['画面尺寸中途变化，请分段导入。','Frame size changed. Split the recording.'],
   seek:['视频定位失败，请检查能否在浏览器中拖动进度。','Could not seek accurately. Check playback in this browser.'],
   box:['请框出幻灯片区域，宽和高至少为画面的十分之一。','Select the slide region. Width and height must be at least 10% of the source.'],
   interval:['抽样次数过多，请增加时间间隔。','Too many samples. Use a longer interval.'],
   many:['画面切换过多。请重新框选稳定的放映区或分段处理。','Too many changes. Select a stable presentation area or split the video.'],
   caption:['字幕读取失败。请用 3 MB 内带时间的 UTF-8 SRT、VTT 或 TXT。','Use a UTF-8 SRT, VTT or timestamped TXT file up to 3 MB.'],
   index:['索引无效，请选用本工具保存的完整 JSON。','Invalid index. Use an intact Slide Finder JSON.'],
   mismatch:['录屏或课件与索引不符。请选当时使用的原文件。','Source mismatch. Select the original recording and PDF.'],
   digest:['当前浏览器不支持文件核对，请使用新版浏览器并从离线 HTML 或 HTTPS 打开。','File verification needs a modern browser and the offline HTML or HTTPS.'],
   note:['备注限 240 个字符，不能包含控制符。合并前请缩短过长的备注。','Notes allow up to 240 characters without controls. Shorten long notes before merging.'],
   time:['请检查时刻，格式如 02:31.500。前后片段都要保留时长。','Check the time, e.g. 02:31.500. Each adjacent segment must retain a positive duration.'],
   page:['请填写这份 PDF 中有效的页码。','Enter a valid number in this PDF.'],
   pending:['请先保存备注与改页决定，再进行时间调整。','Save your note and page decision before adjusting time.'],
   edit:['无法进行此项调整。','Change unavailable.'],
   failed:['处理失败，原有索引仍可用。请检查文件或重试。','Could not process these files. Check the inputs or retry.'],
   demo:['未能打开无声 WebM 示例。可以直接导入自己的课件与视频。','The silent WebM demo could not open. You can still load your own files.']
 };
 const status={
   match:['画面匹配','Visual match'],gap:['未匹配','No match'],review:['待确认','To review'],
   board:['课件外','Outside deck'],assigned:['手动指定','Manual']
 };
 const phases={
   pdf:['读取课件','Rendering slides'],scan:['对照录屏','Scanning recording'],refine:['细查切换时刻','Refining transitions'],
   hash:['核对源文件','Checking source files'],wait:['打开本地文件','Opening files']
 };
 const name=k=>tr(...status[k]);
 const phase=k=>tr(...phases[k]);
 const reason=e=>tr(...(Object.hasOwn(errors,e?.code)?errors[e.code]:errors.failed))+(e?.where?' · '+e.where:'');
 const page=n=>tr('第 '+n+' 页','Slide '+n);
 function header(){
   if(!$('lang')){
     $('help').insertAdjacentHTML('beforebegin','<button id="lang"></button>');
     $('open').insertAdjacentHTML('afterbegin',icon('upload'));
     $('export').insertAdjacentHTML('afterbegin',icon('download'));
   }
   document.documentElement.lang=tr('zh-CN','en');
   document.title=tr('课件定位','Slide Finder')+' · CampusKit';
   for(const el of document.querySelectorAll('[data-en]')){
     el.dataset.zh??=el.textContent;
     el.textContent=tr(el.dataset.zh,el.dataset.en);
   }
   document.querySelector('.crumb').textContent=$('title').textContent;
   $('lang').textContent=tr('EN','中文');$('help').innerHTML=icon('info')+tr('使用说明','Help');
   $('close').innerHTML=icon('close');$('close').ariaLabel=tr('关闭','Close');
   $('search').placeholder=tr('搜页码、课件文字、字幕或备注','Search slides, captions or notes');
   $('search').ariaLabel=$('search').placeholder;
   $('speed').ariaLabel=tr('播放倍速','Playback speed');
   $('filter').ariaLabel=tr('筛选片段','Filter segments');
   $('bar').ariaLabel=tr('切换到各片段','Jump to a segment');
   document.querySelector('footer>span').innerHTML=icon('lock',15)+tr('数据在本机处理','Processed on this device');
   const links=document.querySelectorAll('footer a');
   links[0].textContent=tr('离线下载','Offline kit');links[1].textContent=tr('反馈问题','Feedback');
 }
 function toggle(){
   english=!english;
   const u=new URL(location.href);
   if(english)u.searchParams.set('lang','en');else u.searchParams.delete('lang');
   try{history.replaceState(null,'',u.href);}catch{}
   header();
 }
 const demoCues=()=>[
   [0,5000,'一秒钟内，这个余弦信号重复三次。','The cosine repeats three times in one second.'],
   [5000,11500,'每秒采样 12 次，一个周期正好有 4 个采样间隔。','12 samples per second give four intervals per cycle.'],
   [11500,18000,'降低到每秒 4 次，两个频率会留下相同的点。','At four samples per second, two waves share the same points.'],
   [18000,24000,'板书推导。以 4 Hz 采样时，3 Hz 的余弦与 1 Hz 混叠。','On the board. A 3 Hz cosine aliases to 1 Hz when sampled at 4 Hz.'],
   [24000,30000,'回到第二页，注意被圈出的波峰。','Back on slide two, notice the circled peak.'],
   [30000,36000,'对带限信号，采样率应高于最高频率的两倍。','For a band-limited signal, sample above twice its highest frequency.']
 ].map(([a,b,cn,en])=>({a,b,text:tr(cn,en)}));

 function help(){
   return tr(
     '<ol><li>试着点第 2 页的两个时刻。示例中途切到板书，再回到这页。定位只看放映画面，字幕用来搜索和回听，不参与判页。示例没有声音。</li>'+
     '<li>选 PDF 与本地视频，可另附 UTF-8 字幕。拖出显示幻灯片的区域，尽量避开聊天栏。黑边居中时可按 PDF 主比例取中间区域。勾选忽略某角时，会从比对的两边都排除该角四分之一宽、三分之一高的范围。</li>'+
     '<li>先按间隔抽样，再对标签发生变化的位置加密取样。起点用新画面的首次观测时刻估计。短于间隔的片段可能整个漏掉。滚动、斜拍、动画和课件版本差异都会造成误判。</li>'+
     '<li>点「核对片段」比较画面和候选页。并列页、很相似的连续步骤、临时演示或空白页都可能没有可靠页码。相似度是图像分数，不表示正确的概率。看不到时间戳的页也可能讲过。</li>'+
     '<li>在播放器找到真正的切换点，再打开「核对片段」。可以用播放位置移动当前段起点、把一段拆开或合并下一段。校正后检查相邻两段。字幕展示按实时时刻，导出按每句中点归到一段。</li>'+
     '<li>WebVTT 是章节轨。JSON 索引保留页码、备注和源文件校验值，恢复时需要原 PDF 和视频，字幕需重选。不会保存媒体。退出或刷新后本页内容清空。</li></ol>',
     '<ol><li>Try both timestamps for slide 2. The silent demo leaves the slides for a board and returns. Matching uses frames, not speech. Optional captions enable search.</li>'+
     '<li>Choose a PDF and a local video. Drag around the fixed presentation area. Center fit uses the most common PDF aspect. A corner mask omits one quarter of the width and one third of the height from both images.</li>'+
     '<li>We sample at intervals, then probe more closely near label changes. Each start is estimated at the first observed new state. Brief visits may be missed. Scrolling, camera angles, animations and different editions reduce reliability.</li>'+
     '<li>Use Review to compare the frame and suggestions. Similarity is an image score, not a probability. An unassigned slide might have appeared. Check similar steps, screen shares, boards and omitted pages.</li>'+
     '<li>Seek to a transition, then review the segment. Move a boundary, split, or combine with the following segment. Check both neighbors. Live captions use the playhead. Exported lines are grouped by midpoint.</li>'+
     '<li>WebVTT exports chapters. To resume, save JSON and reopen the original video and PDF. Reattach any captions. The index includes notes and checksums, with no media. Reloading clears the page.</li></ol>');
 }
 return {tr,header,toggle,reason,help,en:()=>english,name,phase,page,demoCues};
})();
