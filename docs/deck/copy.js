'use strict';
const DeckWords=(()=>{
 const {$,icon}=Kit;
 let en=new URL(location.href).searchParams.get('lang')==='en';
 const t=(zh,eng)=>en?eng:zh;
 const page=n=>t('第 '+n+' 页','Slide '+n);
 const errors={
   size:['已超过处理上限。请把演示稿拆小后重试。','A size limit was reached. Split the presentation into smaller files.'],
   browser:['当前浏览器无法解压，请改用新版 Chrome、Edge 或 Firefox。','Use an up-to-date Chrome, Edge or Firefox with raw deflate support.'],
   extension:['请选择与原链接格式相同的文件。JPG 和 JPEG 可互用。','Choose the same file format as the link. JPG and JPEG are interchangeable.'],
   mediaSize:['请选择非空素材，单个文件限 160 MiB。','Choose a non-empty media file up to 160 MiB.'],
   signature:['文件开头与预期格式不符。请找到原始素材，改后缀无效。','File header does not match. Choose the original media in its actual format.'],
   slides:['支持 1 到 300 页的演示稿。','Choose a presentation with 1–300 slides.'],
   order:['无法确定演示页顺序。请在 PowerPoint 里打开并另存一份。','Cannot determine slide order. Save a new copy in PowerPoint.'],
   restricted:['不改写含签名或宏的文档。请使用普通 PPTX 副本。','Signed or macro-enabled files are unsupported. Use a standard PPTX copy.'],
   verify:['副本复查未通过，已取消导出。请回到 PowerPoint 手动插入素材。','Verification failed. No copy was exported. Reinsert the media in PowerPoint.'],
   unsupported:['这个引用无法安全改写，请在 PowerPoint 中手动重新插入。','This reference cannot be updated here. Reinsert the media in PowerPoint.'],
   select:['请先选择要补入的文件。','Choose the media to include first.'],
   cap:['一次最多选择 120 项，按页分次生成副本。','Select up to 120 items. Work in batches for larger decks.'],
   match:['没有唯一的同名素材。请在对应行手动选择。','No unique matches. Assign files to the relevant rows.'],
   crc:['文件内容校验失败。请重新复制原件。','A checksum failed. Copy the original file again.'],
   xml:['演示稿内有无法处理的 XML，请用普通 PPTX 副本。','Unsupported XML in this presentation. Save a standard PPTX copy.'],
   pptx:['请选择一个普通、未加密的 .pptx 文件。旧版 .ppt 请先另存为 .pptx。','Choose one regular, unencrypted .pptx file. Save older .ppt files as .pptx first.']
 };
 const reason=e=>t(...(Object.hasOwn(errors,e?.code)?errors[e.code]:errors.pptx));
 function header(){
   for(const el of document.querySelectorAll('[data-en]')){
     if(el.dataset.zh===undefined)el.dataset.zh=el.textContent;
     el.textContent=t(el.dataset.zh,el.dataset.en);
   }
   $('language').textContent=t('English','中文');$('language').lang=t('en','zh-CN');
   $('help').innerHTML=icon('info')+t('使用说明','Guide');
   $('close').setAttribute('aria-label',t('关闭','Close'));
   document.documentElement.lang=t('zh-CN','en');
   document.title=$('title').textContent+' · CampusKit';
   document.querySelector('.crumb').textContent=$('title').textContent;
   document.querySelector('footer>span').innerHTML=icon('lock',15)+t('数据在本机处理','Processed on this device');
   const links=document.querySelectorAll('footer a');
   links[0].textContent=t('离线下载','Offline files');links[1].textContent=t('反馈问题','Feedback');
 }
 function toggle(){
   en=!en;
   const url=new URL(location.href);
   if(en)url.searchParams.set('lang','en');else url.searchParams.delete('lang');
   try{history.replaceState(null,'',url);}catch{}
   header();
 }
 function guide(){
   return [
     t('用自己的演示稿或下方示例。文件只在本机临时读取，不会访问里面的网址、磁盘路径或相机。刷新或换文件会清空已选素材和试播记录。',
       'Open your own slides or try the demo. Everything stays in this tab. No URL, disk path or camera is opened. Reloading or changing decks clears selections and check marks.'),
     t('只拷 PPTX 可能漏带素材。按页核对本机引用，选回有权使用的原文件。多选只匹配唯一同名项，重名、改名时逐行指定。先预览，再生成副本。未选项原样保留。',
       'Copying the PPTX alone can leave media behind. Choose originals you have permission to use. Bulk selection proposes unique filename matches. Assign duplicates or renamed files by hand. Preview and make a copy. Unselected links remain.'),
     t('支持常规幻灯片上可识别的 MP4、M4A、MP3、WAV、PNG、JPG/JPEG 外链。只检查扩展名和文件头，不转码。网址、超链接、图表、嵌入对象、带缓存的图片和特殊引用请在原软件内处理。',
       'Supported slide links include MP4, M4A, MP3, WAV, PNG and JPEG. Only file headers and extensions are checked. No transcoding. Handle URLs, hyperlinks, charts, objects, cached pictures and nonstandard links in the source application.'),
     t('生成后重新查引用和补入的字节。副本仍含原稿中的个人信息、备注和其他对象。工具不会清理隐私、检测恶意内容或验证已有媒体能否播放。只打开可信文件。',
       'We recheck references and new media bytes. The copy retains original metadata, notes and other objects. This is no privacy scrubber, malware scan or playback test. Only open files you trust.'),
     t('到教室后离线打开副本，逐页试播并勾选。另带一份 PDF 防止字体替换，再单独备份音视频。清单只含页码、状态和分类，不含文件名、路径、正文或备注原文。',
       'Disconnect in the room, test each slide and tick it off. Bring a PDF and separate media as backups. The checklist includes only numbers, states and categories. It omits filenames, paths, slide content and note text.'),
     t('仅普通、未加密、无签名的 PPTX。文件和副本各限 320 MiB、300 页、9,000 个条目。读取 XML 每项 8 MiB，合计 64 MiB。补入文件每个 160 MiB，一次 120 项。不支持旧版 PPT、ZIP64 及宏文件。',
       'Standard unsigned and unencrypted PPTX only. Up to 320 MiB, 300 slides and 9,000 entries per file, including the copy. XML read limit 8 MiB each and 64 MiB total. Up to 120 replacements at 160 MiB each. No PPT, ZIP64 or macro files.')
   ].map(v=>'<p>'+v+'</p>').join('');
 }
 return {t,page,reason,header,toggle,guide};
})();
