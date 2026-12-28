'use strict';
const MaskWords=(()=>{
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
   document.title=t('遮住再想','Recall Sheet')+' · CampusKit';
   document.querySelector('.crumb').textContent=t('遮住再想','Recall Sheet');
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
 const lines={
  size:['文件应在 48 MiB 以内，且不能是空文件。','Choose a non-empty file up to 48 MiB.'],
  pages:['一次最多 240 页。请先按章节拆分。','Split the notes into sections of up to 240 pages.'],
  picture:['请选择普通 PDF 或静态 JPEG、PNG、WebP。图片最长边不超过 12,288 像素，最多 3,600 万像素。','Choose a readable PDF or static JPEG, PNG or WebP up to 36 MP, with neither edge over 12,288 px.'],
  ratio:['页面过窄或尺寸异常。请换一份截图。','This page is very narrow or has unusual dimensions. Try an image of the relevant area.'],
  limit:['每份最多 600 条标记、2,400 个框。请分章节练习。','Use up to 600 marks and 2,400 boxes per file. Split the notes into chapters.'],
  sheetLimit:['打印文件太大。一次最多 80 页、60 MiB 图片，试试只练本页。','Print up to 80 pages with 60 MiB of images. Try the current page only.'],
  format:['遮挡文件不完整或格式不对。请读取本工具保存的 JSON。','This file has an invalid format. Open a JSON file saved by Recall Sheet.'],
  source:['这份遮挡不属于当前资料。请先打开保存时用的原文件，内容改动过也会导致校验失败。','These masks belong to a different file. Open the exact source used when saving, without edits.'],
  save:['当前环境不能校验原文件，请通过 HTTPS 或离线版打开。','To check the original file, open the HTTPS site or offline version.'],
  tiny:['框太小，请放大后重新拖画。','Zoom in and draw a slightly larger box.'],
  export:['导出失败，请试试只导出这一页。','Export failed. Try a single page.'],
  password:['这份 PDF 需要密码，当前无法读取。请使用你有权阅读且未加密的副本。','Password-protected PDF. Use an unencrypted copy you are allowed to read.'],
  type:['请一次打开一份 PDF 或一张静态图片。','Drop one PDF or image at a time.'],
  decode:['无法读取。请检查文件，或改用页面截图。','Could not read this file. Check the file or try a screenshot of the page.'],
  render:['无法显示该页。试试其他页，或重新打开资料。','Could not display this page. Try another page or reopen your file.'],
  noquiz:['请先画框，或选择要遮住的颜色。','Draw a box or choose a highlight color first.'],
  saved:['已载入遮挡。请核对位置，再开始练习。','Masks loaded. Check their positions before starting.']
 };
 const message=k=>t(...(lines[k]||lines.decode));
 const help=()=>[
  ['打开资料','Start with your notes',
   '选择一份 PDF，工具会读取标准高亮批注。颜色已烘进扫描图、荧光笔笔迹、下划线和便签不会自动出题。也可以打开 JPEG、PNG 或 WebP，最多 48 MiB。',
   'Choose one PDF with standard Highlight annotations. Scanned colors, marker strokes, underlining and sticky notes do not turn into prompts automatically. You can also open a JPEG, PNG or WebP up to 48 MiB.'],
  ['核对位置','Check the masks',
   '按颜色筛选高亮，没勾选的内容会正常显示。每条高亮是一题，重叠的题合并揭开。向外扩框按每个框在页面上宽高占比的较小值计算。倾斜文字按外接矩形处理，请留意周围的提示是否也被盖住。',
   'Choose the colors to cover. Unchecked colors stay visible. Each highlight forms a prompt. Overlapping masks reveal together. Padding uses the smaller of the box’s two page fractions. Check tilted text and any context covered by the rectangles.'],
  ['手动画框','Draw a mask',
   '在空白处按住拖动。拖已有框移动，拖角点改大小。选中一个框后可以把下一框并入同题。点击「移动纸张」可在放大后滑动纸张。选中后让纸张获得焦点，方向键移动，Shift 配合方向键调整右下角，Delete 删框，Ctrl 或 ⌘ 加 Z 撤销。',
   'Drag over an unmarked area, move a box or resize a corner. Link the next box to an existing one to test two areas together. Choose Pan to scroll a zoomed page. With a box selected and the sheet focused, arrows move, Shift + arrows resize the bottom right, Delete removes a box and Ctrl or ⌘ + Z undoes changes.'],
  ['自己先答','Recall first',
   '先想答案，再点深绿色区域或按空格揭开。按 1 标为没记住，按 2 标为记住了。一轮结束后可只练错题，其余选中的答案仍会遮住。进入编辑会显示原内容。',
   'Think before tapping the dark box or pressing Space. Use 1 for Again or 2 for Got it. Retry just the missed prompts while keeping other selected answers hidden. Editing shows the original content.'],
  ['带走练习','Keep a copy',
   '保存的 JSON 只含原文件校验值、页数、框、颜色和扩框设置，恢复时需要完全相同的原文件。只记本次操作，刷新后进度会清空。练习卷和答案按图像另存，忽略 PDF 批注层。请检查任何输出后再分享，这里不能用来做隐私打码。',
   'The JSON keeps a source digest, page count, positions, colors and padding. You need the exact original to restore it. Progress clears on reload. Practice and answer PDFs rasterize the source with PDF annotations off. Review exports before sharing. Do not rely on these masks for redaction.']
 ].map(([a,b,c,d])=>'<div class="group"><h3>'+h(t(a,b))+'</h3><p>'+h(t(c,d))+'</p></div>').join('');
 $('save').insertAdjacentHTML('afterbegin',icon('download'));
 $('choose').insertAdjacentHTML('afterbegin',icon('upload'));
 $('prev').innerHTML=icon('left');$('next').innerHTML=icon('right');
 translate();
 return {t,change,message,help,get en(){return en;}};
})();
