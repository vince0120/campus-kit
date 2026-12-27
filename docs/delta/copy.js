'use strict';
const DeltaCopy=(()=>{
 const {$,icon}=Kit;
 let english=new URL(location.href).searchParams.get('lang')==='en';
 const tr=(a,b)=>english?b:a;
 const word=key=>tr(...({
   old:['仅旧版','Old only'],new:['仅新版','New only'],changed:['有差异','Changed'],same:['采样一致','Same sample'],
   review:['待核对','Review'],confirmed:['已确认','Confirmed'],duplicate:['相同副本','Duplicates'],
   cross:['顺序交叉','Reordered'],all:['全部','All'],needs:['待核对','Review'],single:['单侧页','Unpaired'],
   oldPage:['旧页','Old'],newPage:['新页','New']
 })[key]);
 const messages={
  browser:['需要支持本地 PDF 处理的新版浏览器。','Use an up-to-date browser with local PDF support.'],
  count:['每份 PDF 需要 1 至 240 页。','Choose a PDF with 1–240 pages.'],
  size:['每份需为有效 PDF，最多 40 MiB。','Choose a nonempty PDF up to 40 MiB.'],
  dimensions:['页面尺寸不受支持。','Page dimensions are unsupported.'],
  different:['存档与当前两份 PDF 不一致。请按原先顺序打开完全相同的文件。','Reopen both original files in the saved order before restoring.'],
  record:['这不是有效的课件对照存档。','Invalid Slide Changes backup.'],
  notes:['笔记格式无效或太长。至多 1,000 条、共 5,000 处页码，每条 800 字以内。','Use at most 1,000 notes, 5,000 references total and 800 characters per field.'],
  range:['页码超出范围或格式不正确。页码从 1 开始，示例为 2, 5-8。','Invalid page range. Count from 1, as in 2, 5-8.'],
  locks:['该页已有人工决定，请先在原记录撤销确认。','That page is locked. Release its confirmed pairing first.'],
  empty:['没有找到可用的页码。','No usable page references.'],
  folio:['请选择「讲义页签」导出的原始 Markdown 文件。','Select a Markdown file exported by Lecture Index.'],
  wrongSource:['页数与旧版不同。请核对索引中选择的文件。','Page count differs from the old version. Check the selected volume.'],
  patch:['请选取 1 至 60 页，单次补印的图片数据最多 64 MiB。','Select 1–60 pages, up to 64 MiB of image data per export.'],
  unstable:['这次渲染与读取时不同，请重新载入文件并检查原页。','This render differs from the initial scan. Reload the files and inspect the original.'],
  PasswordException:['不支持受密码保护的 PDF。','Password-protected PDFs are unsupported.'],
  file:['读取失败，请检查文件后重试。','Could not read this file. Check the file and retry.'],
  render:['无法显示这一页。请检查文件，重新读取后再操作。','Cannot render this page. Check the PDF and try loading again.'],
  unknown:['本次操作未完成。请检查 PDF 与浏览器可用内存后再试。','Could not finish. Check the PDFs and available browser memory.']
 };
 function explain(e){
   const msg=Object.hasOwn(messages,e?.message)?messages[e.message]:messages[e?.name]||messages.unknown;
   const where=e?.file===0?tr('旧版','Old'):e?.file===1?tr('新版','New'):'';
   return (where?where+' · ':'')+(e?.page?tr('第 '+e.page+' 页','Page '+e.page)+' · ':'')+
     (e?.line?tr('第 '+e.line+' 行','Line '+e.line)+' · ':'')+tr(...msg);
 }
 function header(){
   document.documentElement.lang=tr('zh-CN','en');
   document.querySelectorAll('[data-en]').forEach(el=>{
     if(!el.hasAttribute('data-zh'))el.dataset.zh=el.textContent;
     el.textContent=tr(el.dataset.zh,el.dataset.en);
   });
   document.title=$('title').textContent+' · CampusKit';
   document.querySelector('.crumb').textContent=$('title').textContent;
   if(!$('lang')){
     $('help').insertAdjacentHTML('beforebegin','<button id="lang"></button>');
     $('open').insertAdjacentHTML('afterbegin',icon('upload'));
     $('save').insertAdjacentHTML('afterbegin',icon('download'));
   }
   $('lang').textContent=tr('EN','中文');
   $('help').innerHTML=icon('info')+tr('使用说明','Help');
   for(const b of document.querySelectorAll('.close')){b.innerHTML=icon('close');b.ariaLabel=tr('关闭','Close');}
   $('side').ariaLabel=tr('从哪一版查页','Choose a version');
   $('page').ariaLabel=$('page').placeholder=tr('页码','Page');
   $('prev').ariaLabel=tr('上一项','Previous entry');$('next').ariaLabel=tr('下一项','Next entry');
   $('prior').ariaLabel=tr('上一处','Previous change');$('following').ariaLabel=tr('下一处','Next change');
   $('overlay').ariaLabel=tr('新旧页叠色图','Difference overlay');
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
 const help=()=>tr(
   '<ol><li>选择两版 PDF，左边旧版，右边新版。请先核对文件顺序。按物理页码查找，封面也算一页。</li>'+
   '<li>工具在本机结合页面图像与文字，建议一对一的对应关系。某页已换位置可以保留原内容。顺序交叉表示有其他页从它前面换到后面，或反过来。多页合并或拆分需另做笔记。</li>'+
   '<li>同尺寸、同采样画面、同提取文字才会标「采样一致」。长边 1080 像素可能看不到细微改动。遇到扫描件、复杂字体、超大图片、图层、可填写项或批注，请打开原件复核。无 OCR。</li>'+
   '<li>并排时橙框圈出变化。点「放大改动」逐处看，或叠色查看整页。阈值只控制高亮，不能改变分页匹配和笔记。文字视图依赖 PDF 文字层，最多逐页看前 450 行。</li>'+
   '<li>确认对应后，页码可用于笔记。空白、重复或有差异的页请人工核对。改配将重算其余未确认的建议，已确认的页会保留。存档只包含原文件指纹、人工决定和录入的笔记，请妥善保管。</li>'+
   '<li>补印 PDF 转成图片，原页的链接、文字层与批注不保留。也可复制页码，在原件中打印。建议先抽查页面。</li></ol>',
   '<ol><li>Choose old and updated PDFs in that order. Physical page numbers start at 1, including any cover.</li>'+
   '<li>Text and images suggest one-to-one matches. Reordered pairs cross other matches. A move alone need not mean a content edit. Check merges and splits manually.</li>'+
   '<li>Same sample compares size, extracted text and the rendered page at 1080 px on the long edge. Fine changes can disappear. Check the originals, particularly for scans, fonts, very large images, layers, forms or annotations. No OCR.</li>'+
   '<li>Orange boxes locate changes. Zoom into them or try the overlay. The threshold adjusts highlighting only. Text relies on a readable text layer and compares up to 450 lines.</li>'+
   '<li>Confirm page links to use them for notes. Review blank, repeated or changed pages. Editing recomputes other unlocked suggestions. Backups contain file fingerprints, manual decisions and notes. Store them privately.</li>'+
   '<li>The reprint PDF is rasterized without text layers, links or annotations. Alternatively copy the page ranges and print from your original. Check your output.</li></ol>');
 return {tr,word,explain,header,toggle,help,en:()=>english};
})();
