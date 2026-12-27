'use strict';
const BurstText=(()=>{
 const {$,icon}=Kit;
 let english=new URL(location.href).searchParams.get('lang')==='en';
 const tr=(a,b)=>english?b:a;
 const terms={
   wide:['全景','Wide'],moment:['瞬间','Moment'],detail:['细节','Detail'],group:['合影','Group'],poster:['海报','Poster'],none:['未标注','No tag'],
   pick:['入选','Pick'],picked:['已选','Picked'],aside:['暂放','Set aside'],held:['已暂放','Aside'],clear:['撤回','Reset'],open:['待看','Unmarked'],
   show:['对比','Compare'],threshold:['分组方式','Grouping'],cover:['封面','Cover'],up:['前移','Move up'],down:['后移','Move down'],cancel:['取消','Cancel'],
   selected:['入选顺序','Selection order'],next:['下一组','Next set'],prev:['上一组','Previous set'],reset:['回到中心','Recenter'],undo:['撤销','Undo'],
   target:['计划张数','Target'],filter:['筛选','Filter'],all:['全部','All'],vote:['推荐票','Votes'],respond:['汇总推荐','Add picks'],noPick:['未选组','Unpicked sets'],
   role:['用途','Role'],names:['显示文件名','Show names'],hide:['隐藏文件名','Hide names'],active:['换图位置','Replace side'],decision:['状态','Status'],
   ballot:['一起选片','Team picks'],save:['带走选片','Export'],openFiles:['导入照片','Open photos'],help:['使用说明','Help'],close:['关闭','Close'],
   restore:['恢复存档','Restore backup'],plain:['文件清单 CSV','List CSV'],zip:['入选 JPEG 压缩包','Selected JPEGs · ZIP'],json:['本地存档 JSON','Backup JSON'],
   copy:['生成离线小样','Create photo ballot'],print:['编号样张 PDF','Proof sheet PDF'],demo:['模拟连拍','Demo burst'],local:['本地照片','Local photos'],
   compare:['双图对比','Side by side'],fit:['全图','Fit'],sync:['联动中','Linked'],manual:['分开调','Unlinked'],align:['对齐细节','Match detail'],loading:['读取照片','Reading photos'],
   stage:['建立相似分组','Grouping similar shots'],packing:['生成副本','Making copies'],thumbs:['准备小样','Preparing proofs'],
   exact:['相同文件','Identical files'],narrow:['严格','Strict'],normal:['常规','Balanced'],broad:['宽松','Loose'],same:['只看完全相同','Identical only'],
   resetDemo:['重新载入示例','Load demo'],crop:['画面','View'],large:['看大图','Enlarge'],only:['单张','Single'],remove:['移除','Remove'],back:['返回','Back'],
   guide:['拖动看细节，点任一画面可定位。','Drag to pan. Tap a spot to inspect.']
 };
 const errors={
   count:['请选 1 至 144 张照片。','Choose 1 to 144 images.'],
   size:['单张照片限 32 MiB，空文件不能读取。','Use nonempty files up to 32 MiB each.'],
   total:['合计超过 560 MiB，请按场次分批。','Split this batch into at most 560 MiB.'],
   image:['无法读取这张图。请使用静态 JPEG、PNG、WebP，每张最多 3600 万像素，长边至多 12288。','Cannot read this image. Use a still JPEG, PNG or WebP, up to 36 MP and at most 12,288 pixels per side.'],
   aspect:['请先把全景照片分开，长短边比应在 12 以内。','Set panoramas aside first. Aspect ratio limit is 12 to 1.'],
   decode:['原片可能已移动或不可读，请重新导入。','The original may have moved or become unreadable. Reopen the files.'],
   fingerprint:['浏览器无法核对文件内容。请用支持 Web Crypto 的浏览器继续。','File verification is unavailable. Use a browser with Web Crypto.'],
   many:['最多入选 36 张，先移除一张或分批导出。','Pick up to 36. Remove a pick or export in batches.'],
   empty:['请先选中至少一张照片。','Pick at least one photo first.'],
   vote:['请粘贴完整的 BP1 选择短码。','Paste one complete BP1 response.'],
   duplicate:['这份回复已经计入，不再重复。','This response has already been counted.'],
   batch:['来自另一批照片。请恢复对应批次存档。','Different batch. Restore the corresponding backup.'],
   full:['每批最多汇总 100 份回复。','Up to 100 responses per batch.'],
   replace:['这份回复已有记录。请核对再替换。','This response has been counted. Check it before replacing.'],
   backup:['请选择这款工具保存的完整 JSON。','Choose an original JSON backup from this tool.'],
   different:['照片数量或内容与备份不同。请选回同一批原图，顺序可不同。','File counts or contents differ. Select the same batch of originals in any order.'],
   zip:['副本合计超过 235 MiB，请降低长边或减少张数。','Copies exceed 235 MiB. Choose a smaller size or fewer images.'],
   encode:['生成副本失败。请降低尺寸或分批处理。','Could not create a copy. Try a shorter edge or smaller batch.'],
   load:['当前浏览器暂时无法完成。请检查格式并尝试缩小批次。','The browser could not finish. Check formats or try fewer files.'],
   texture:['这个位置纹理不够。试着点一下文字或角点。','Too little detail. Try lettering or a distinctive corner.'],
   ambiguous:['附近有多个相似位置，保留原位置。','Multiple matches nearby. Position unchanged.'],
   edge:['选点靠边或移动过远。请靠近画面中间再试。','Too close to the edge or too far apart. Try nearer the center.'],
   mismatch:['两处不够相似，可切换到分开调整。','No reliable match. Try panning independently.'],
   shape:['尺寸或比例差异较大，请手动对照。','Size or aspect ratio unsuitable. Compare manually.']
 };
 const t=k=>tr(...terms[k]);
 const error=e=>tr(...(errors[e.code]||errors.load))+(e.where?' · #'+e.where:'');
 const role=k=>t(k);
 const url=()=>english?'?lang=en':'';
 const labelGroup=i=>tr('第 '+(i+1)+' 组','Set '+(i+1));
 const count=n=>tr(n+' 张',n+(n===1?' photo':' photos'));
 function header(){
   document.documentElement.lang=english?'en':'zh-CN';
   const title=tr('活动选片','Burst Desk');
   document.querySelector('.crumb').textContent=title;
   document.title=title+' · CampusKit';
   $('title').textContent=tr('从一组连拍里，挑出那一张','Pick the shot from a burst');
   $('desc').textContent=tr('左右对照细节，给社团同学发一份编号小样。只导出选中的副本。','Inspect details side by side. Share a numbered proof sheet and save selected copies.');
   $('help').innerHTML=icon('info')+t('help');
   $('lang').textContent=tr('English','中文');
   $('open').innerHTML=icon('upload')+t('openFiles');
   $('ballot').textContent=t('ballot');
   $('save').innerHTML=icon('download')+t('save');
   $('close').textContent=t('close');$('cancelWork').textContent=t('cancel');
   $('swap').textContent=tr('交换 A / B','Swap A / B');
   $('allTitle').textContent=tr('所有照片','All photos');
   $('boundary').textContent=tr('分组和局部对齐仅辅助对照。不会识别人脸、评判表情、删除或覆盖原图。关闭页面之前请保存存档。','Grouping and patch matching are for review. No face recognition, expression scoring or original file changes. Save a backup before closing.');
   $('A').setAttribute('aria-label',tr('左侧照片 A，方向键平移','Photo A, arrow keys to pan'));
   $('B').setAttribute('aria-label',tr('右侧照片 B，方向键平移','Photo B, arrow keys to pan'));
   const footer=document.querySelector('footer');
   footer.firstElementChild.innerHTML=icon('lock',15)+tr('数据在本机处理','Runs locally');
   const [download,feedback]=footer.querySelectorAll('span a');
   download.textContent=tr('离线下载','Offline');feedback.textContent=tr('反馈问题','Feedback');
 }
 function toggle(){
   english=!english;const u=new URL(location.href);u.search=english?'?lang=en':'';
   try{history.replaceState(null,'',u.href);}catch{}
   header();
 }

 function help(){
   const lines=[
     tr('导入自己有权使用的照片。按画面相似度分组，不读取拍摄时间排序。组内每一对都要过阈值。同组可能是不同瞬间，跨组也可能拍到同一场景。','Import photos you have permission to use. Each pair in a suggested set must meet the visual threshold. Similar moments may fall in different sets and vice versa. Capture time is not used.'),
     tr('选 A 或 B 决定下一次替换哪一侧。点击照片定位，拖动或用方向键平移。100% 表示一个源像素占一个 CSS 像素。不同画幅按各自的相对位置联动。','Choose A or B as the side to replace. Tap a detail, drag or use arrow keys. At 100%, one source pixel spans one CSS pixel. Linked centers use relative coordinates.'),
     tr('对齐细节以 A 的十字为中心寻找 B 的对应位置。适合小位移。大幅变焦、旋转、换机位、重复图案可能失败。关闭联动就能分开微调。预览的缩放和对齐不影响副本。','Match detail searches B for the area at the A crosshair. Small shifts work best. Large zoom, rotation, perspective changes and repeated patterns can mislead. Unlink to adjust. Preview changes never crop exports.'),
     tr('“入选”把照片加到队尾，第一张当封面。“暂放”只是一种标记。整批最多入选 36 张，可排序和标记用途。','Pick adds a photo to the end. The first pick is the cover. Set aside is only a label. Reorder and tag up to 36 selections.'),
     tr('一起选片可生成编号小样，默认排除暂放照片。每位同学勾选并把短码发回，由你逐条录入。同一页面的短码可更新。每次打开会产生新的回复标识，无法防止同一人重复投票。','Team picks makes an offline ballot. Set-aside shots are excluded by default. Reviewers return one code each. Codes from one open ballot can be updated. Reopening creates a fresh response ID. One vote per person is not enforced.'),
     tr('导出 JPEG 会重新编码，透明底转白色。照片本身的文字、人物等仍可见。JSON 只保存内容指纹、选择和回复，请在刷新前保存，再选同一批未改动的原图恢复。','JPEG copies are re-encoded with white behind transparency. People and text remain visible. Save JSON before refreshing. Reopen the unchanged originals and restore the backup. It stores fingerprints, choices and responses.')
   ];
   return '<ol>'+lines.map(s=>'<li>'+s+'</li>').join('')+'</ol>';
 }
 return {tr,t,role,labelGroup,error,count,header,toggle,help,en:()=>english};
})();
