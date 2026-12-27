'use strict';
const BoardLanguage=(()=>{
 const {$,icon}=Kit;
 let english=new URL(location.href).searchParams.get('lang')==='en';
 const tr=(cn,en)=>english?en:cn;
 const words={
   reset:['重置 / 示例','Reset / demo'],upload:['添加照片','Add photos'],export:['导出笔记','Export'],
   prev:['往前','Earlier'],next:['往后','Later'],delete:['移除','Remove'],corners:['校正四角','Corners'],mask:['框出遮挡','Exclude'],
   resultName:['板书笔记','Board notes'],merged:['合成','Result'],origin:['来源','Sources'],diff:['差异','Compare'],
   ratioLabel:['板面比例','Aspect ratio'],modeLabel:['笔记外观','Style'],undo:['撤销','Undo'],redo:['重做','Redo'],
   zoom:['放大核对','Inspect'],dropTitle:['添加同一块板书的照片','Open photos of the same board'],
   dropTip:['最多 6 张。可点按钮、粘贴或把文件拖到页面上。','Up to six images. Click, paste or drop files here.'],
   demo:['示例','Demo'],help:['使用说明','Help'],close:['关闭','Close'],
   photo:['照片','Photo'],off:['缺图','Gap'],ready:['已确认','Checked'],review:['核对四角','Check corners'],
   confirm:['确认四角','Confirm'],auto:['试找板框','Find edges'],full:['整张','Full frame'],rotate:['旋转','Rotate'],
   clear:['清空遮挡','Clear exclusions'],cancel:['取消','Cancel'],replace:['重新开始','Start over'],
   original:['原色','Original'],white:['白板增清','Whiteboard'],chalk:['黑板转白底','Chalk to paper']
 };
 const t=k=>tr(...words[k]);
 const messages={
   count:['一次最多 6 张，请移除多余的照片。','Up to 6 photos. Remove some images and try again.'],
   size:['请换用尺寸合适的照片或缩小选区。','Check the image size or choose a smaller area.'],
   image:['请用 24 MiB 以内的静态 JPEG、PNG 或 WebP，最多 3600 万像素。','Use still JPEG, PNG or WebP photos up to 24 MiB and 36 megapixels each.'],
   batch:['本轮文件合计超过 96 MiB。请分次添加。','Load fewer images per batch (96 MiB maximum).'],
   memory:['照片总像素过多，请减少照片数量或先缩小。','Too many pixels. Try fewer or smaller images.'],
   corners:['四角不能交叉，请依次选左上、右上、右下和左下。','Avoid crossed corners. Choose top left, top right, bottom right and bottom left.'],
   edges:['没有把握找到四条边。请拖动四角，或先选角号再点照片。','Could not identify four edges. Drag handles or choose a corner number and tap.'],
   masks:['每张最多框 120 个区域。','Use up to 120 rectangles per photo.'],
   small:['请拖动框出整个遮挡，边缘多留一点。','Drag a rectangle around the obstruction with a little room to spare.'],
   export:['导出失败。请减少尺寸或尝试 PNG。','Could not export. Reduce the size or try PNG.'],
   blank:['没有可用的板书区域。请调整遮挡框。','No visible area remains. Check the exclusions.'],
   wait:['请先逐张确认板框。','Check and confirm each set of corners first.'],
   area:['请先检查每张照片中的遮挡和板书变化。','Check for obstructions and changes in the writing first.']
 };
 const describe=e=>tr(...(messages[e.message]||messages.image));
 const lang=()=>english;
 function header(){
   if(!$('lang'))document.querySelector('nav').insertAdjacentHTML('afterbegin','<button id="lang"></button>');
   const name=tr('板书接力','Board Merge');
   document.title=name+' · CampusKit';document.documentElement.lang=english?'en':'zh-CN';
   $('title').textContent=document.querySelector('.crumb').textContent=name;
   $('subtitle').textContent=tr('对齐同一块板书的多张照片。框出被挡住的地方，用下一张里看得见的内容补上。','Align photos of the same board. Exclude a blocked area to reveal it from another photo.');
   $('privacy').textContent=tr('仅处理有权使用的照片。请核对板书是否有改动，分享前检查人像和个人信息。刷新页面会清空本次内容。','Use photos you have permission to use. Check for changed notes, faces and personal details before sharing. Reloading clears this session.');
   $('lang').textContent=tr('EN','中文');
   const icons={upload:'upload',export:'download',prev:'left',next:'right',delete:'trash',help:'info',undo:'left',redo:'right'};
   for(const k of Object.keys(words))if($(k)&&!['close','mode','photo','ready','review','confirm','auto','clear','full','rotate'].includes(k)){
     $(k).innerHTML=(icons[k]?icon(icons[k],16):'')+t(k);
   }
   $('close').ariaLabel=t('close');$('close').innerHTML=icon('close');
   $('add').textContent=t('upload');
   $('sourceCanvas').ariaLabel=tr('原图校正和遮挡标记','Align photo and mark occlusions');
   $('output').ariaLabel=tr('合成笔记预览，点击检查来源','Board preview. Tap to check the source.');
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
 return {lang,tr,t,header,toggle,describe};
})();
