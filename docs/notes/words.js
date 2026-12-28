'use strict';
const NotebookWords=(()=>{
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
   document.title=t('随页笔记','Slide Notes')+' · CampusKit';
   document.querySelector('.crumb').textContent=t('随页笔记','Slide Notes');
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
  browser:['请更新浏览器，需支持解压 ZIP 与本地文件校验。','Update your browser to support ZIP and local file checks.'],
  size:['课件过大。PPTX 限 300 张、320 MiB；单页文字和备注各限 64,000 字符。','PPTX up to 300 slides and 320 MiB. Up to 64,000 characters of slide text or notes per slide.'],
  slides:['没有找到可读取的幻灯片。请确认是有内容的 PPTX。','No readable slides. Check for a non-empty PPTX file.'],
  macro:['只接收无宏的 PPTX。','Use a macro-free PPTX file.'],
  notes:['有备注页的结构不完整，请另存为标准 PPTX 后重试。','A notes page is incomplete. Save as a standard PPTX first.'],
  reuse:['多张幻灯片指向同一份备注，请先在演示软件里检查。','Two slides share one notes part. Check the presentation first.'],
  pdfSize:['PDF 最多 320 页、100 MiB。请使用逐页导出的幻灯片。','PDF up to 320 pages and 100 MiB. Use one slide per PDF page.'],
  dimensions:['PDF 页面比例异常，请先检查原件。','An unusual page size was found. Check the PDF.'],
  password:['暂不支持加密文件。','Encrypted files are unsupported.'],
  pdf:['无法读取这份 PDF。请确认文件完整，并且未加密。','Cannot open this PDF. Check that it is complete and unlocked.'],
  image:['图片渲染失败。可改用文字版或更换 PDF。','Could not render a page. Use slide text or try a different PDF.'],
  memory:['图片总量过大，请分批选择幻灯片。','Too many image bytes. Choose fewer slides at once.'],
  draft:['请选用随页笔记保存的完整 JSON 草稿。','Select a complete JSON draft saved by Slide Notes.'],
  fingerprint:['草稿对应另一份课件。请先打开与保存草稿时完全相同的原文件。','Open the same original file or files used with this draft.'],
  file:['请至少选择一份 PPTX 或逐页 PDF。','Choose a PPTX or a one-slide-per-page PDF.'],
  replace:['请先保存草稿，或勾选替换当前内容。','Save a draft first or confirm replacement.'],
  none:['至少勾选一张要放进讲义的课件。','Include at least one slide in the handout.'],
  pair:['请检查页码。每个 PDF 页面最多使用一次。','Check page numbers. Each PDF page can be used once.'],
  conflict:['这个 PDF 页面已有配对。确认后才能重新分配。','Confirm reassignment of this PDF page first.'],
  review:['有配页未经确认，请先核对或改用文字版。','Review pending page matches or switch to text mode.'],
  title:['请缩短讲义标题。','Shorten the title.'],
  pages:['续行超过 900 组，请分批导出。','Over 900 rows including continuations. Export fewer slides.'],
  preview:['一次预览最多 120 组，请分批预览或直接导出 Word。','Preview up to 120 rows at once, or export directly to Word.'],
  range:['请填有效的幻灯片序号，例如 1,3,6-9。','Use valid slide numbers such as 1,3,6-9.'],
  pdfOnly:['只有 PDF 时请用图版导出 Word。','For a PDF alone, use picture mode to export Word.'],
  confirm:['请核对并确认本次输出范围。','Review and confirm the output selection.']
 };
 const reasons={
   position:['仅按页序推测','Order only'],missing:['未配图','No match'],short:['文字很少','Little text'],
   weak:['相似度低','Weak match'],duplicate:['有相似页','Similar slides'],deck:['整份课件匹配少','Few matches in deck']
 };
 const reason=key=>t(...reasons[key]);
 function message(e){
   const key=e?.code||e?.message;
   if(messages[key])return t(...messages[key]);
   if(['missing','relationships','encoding','zip','compression','crc','xml'].includes(key))
    return t('无法完整读取课件，请从演示软件另存为无密码的 PPTX。','Cannot read all parts. Save an unencrypted PPTX from a presentation editor.');
   return t('未能处理。请检查文件、备注和浏览器可用内存。','Check the files, note content and available browser memory.');
 }
 translate();
 return {t,english:()=>en,change,message,reason};
})();
