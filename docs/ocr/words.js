'use strict';
const ScanWords=(()=>{
 const {$,icon}=Kit;
 let en=new URL(location.href).searchParams.get('lang')==='en';
 const t=(zh,english)=>en?english:zh;
 const modes={
   block:['单栏正文','Single block'],dual:['双栏，先左后右','Two columns, left first'],
   auto:['自动排版','Automatic layout'],sparse:['零散文字','Scattered text'],line:['框选一行','Selected line'],
   'chi_sim+eng':['简体中文和英文','Chinese + English'],eng:['英文','English'],chi_sim:['简体中文','Simplified Chinese']
 };
 const error={
   count:['一次选 1 至 20 个文件，最多含 4 份 PDF。','Select 1–20 files, including up to 4 PDFs.'],
   total:['总文件大小不能超过 64 MiB。','Use up to 64 MiB in total.'],
   size:['请选择非空文件，每张图片不超过 24 MiB，每个 PDF 不超过 48 MiB。','Use nonempty files up to 24 MiB per image and 48 MiB per PDF.'],
   format:['请选 PDF 或静态 JPEG、PNG、WebP 图片。单张图片不超过 6400 万像素。','Choose a PDF or a still JPEG, PNG or WebP image up to 64 megapixels.'],
   pdf:['PDF 页面读取失败，请核对原件。','Could not read this PDF. Check your source.'],
   password:['暂不支持有打开密码的 PDF。','Password-protected PDFs are not supported.'],
   pages:['原件合计最多 200 页。','Use up to 200 source pages in total.'],
   dimensions:['页面太大、太窄或太小，请先另存为普通页面。','Unusual page size or aspect ratio. Try exporting a standard page.'],
   compat:['请使用支持 WebAssembly SIMD 和解压流的现代浏览器。','Use a recent browser with WebAssembly SIMD and DecompressionStream.'],
   engine:['本地识别引擎运行失败。请试用较新的浏览器，或只选一页重试。','Local OCR failed. Try a recent browser or scan just one page.'],
   timeout:['单次识别超时，请缩小框选范围或分栏处理。','Recognition timed out. Try a smaller selection or split the columns.'],
   image:['绘制失败，请检查文件或分批处理。','Could not render this file. Check the source or try a smaller batch.'],
   turn:['微调角度应在 −5° 至 5° 之间。','Set the fine rotation between −5° and 5°.'],
   layout:['请检查分栏方式和分割位置。','Check the layout and divider.'],
   box:['选区过小。请拖一个更大的框，或选「整页」。','Selection too small. Draw a larger rectangle or use Full page.'],
   range:['请用连续编号输入页码，如 1-3,5。每段从小到大，不能超出材料范围。','Use page numbers like 1-3,5. Use ascending ranges within the open files.'],
   batch:['一次最多识别 40 页，可以分批继续。','Scan up to 40 pages per batch. Additional batches can follow.'],
   overwrite:['所选页里有已校对的文字或摘录。确认覆盖后才能重扫。','Some pages have edits or clips. Confirm replacement before rescanning.'],
   query:['搜索词过长，请缩短。','Please use a shorter search term.'],
   tooMany:['识别出的内容过长，请缩小范围。','Too much text. Select a smaller region.'],
   none:['请先识别至少一页。','Scan at least one page first.'],
   glyphs:['不同字符太多，请分批导出。','Too many different characters. Export fewer pages.'],
   geometry:['输出位置与原图不符，已停止保存。','The source dimensions changed. Export stopped.'],
   sizeOut:['PDF 过大，请分批导出。','The output is too large. Export fewer pages.'],
   verify:['文字层复查失败。请核对原文，也可改存 TXT。','Could not verify the text layer. Check the source or save as TXT.'],
   empty:['请填写文字，或明确选「删除识别行」。','Enter some text or select Remove line.'],
   cancel:['已停止','Stopped']
 };
 const reason=e=>t(...(Object.hasOwn(error,e?.code)?error[e.code]:error.image));
 const label=k=>t(...modes[k]);
 const heading=()=>{
   for(const el of document.querySelectorAll('[data-en]')){
     if(el.dataset.zh===undefined)el.dataset.zh=el.textContent;
     el.textContent=t(el.dataset.zh,el.dataset.en);
   }
   const names={before:['上一处','Previous match'],after:['下一处','Next match'],prev:['上一页','Previous page'],
     next:['下一页','Next page'],jump:['材料编号','Page number'],zoom:['切换缩放','Zoom'],close:['关闭','Close'],
     earlier:['上一组','Previous group'],later:['下一组','Next group'],query:['搜索关键词','Search for a phrase']};
   for(const [key,text] of Object.entries(names))$(key).setAttribute('aria-label',t(...text));
   $('language').textContent=t('English','中文');$('language').lang=t('en','zh-CN');
   $('query').placeholder=t('在已识别页里找词','Search scanned pages');
   $('help').innerHTML=icon('info')+t('使用说明','Guide');
   document.documentElement.lang=t('zh-CN','en');
   document.title=$('name').textContent+' · CampusKit';
   document.querySelector('.crumb').textContent=$('name').textContent;
   document.querySelector('footer>span').innerHTML=icon('lock',15)+t('数据在本机处理','Processed on this device');
   const links=document.querySelectorAll('footer a');links[0].textContent=t('离线下载','Offline files');links[1].textContent=t('反馈问题','Feedback');
 };
 function toggle(){
   en=!en;const url=new URL(location.href);
   if(en)url.searchParams.set('lang','en');else url.searchParams.delete('lang');
   try{history.replaceState(null,'',url);}catch{}
   heading();
 }
 const guide=()=>[
   t('示例是两张图片。打开时在浏览器里实际识别下半部分的正文。点一个命中看原图，再点「校对」逐行修改。分数低的行会进入「待核」，分数高也可能认错。','The sample consists of two images. Your browser reads the paragraphs below each diagram on opening. Select a match, then Edit to check a line. Review lists lower scores. High scores can also be wrong.'),
   t('可打开或拖入 PDF 和静态 JPEG、PNG、WebP。合计不超过 20 个文件、64 MiB、200 页，含至多 4 个 PDF。每份 PDF 最多 48 MiB，每张图片最多 24 MiB、6400 万像素。每次可识别 40 页，停止会保留已经完成的页。','Open or drop PDFs and still JPEG, PNG or WebP images. Up to 20 files, 64 MiB and 200 pages in total, with up to 4 PDFs. Each PDF may be up to 48 MiB. Each image may be up to 24 MiB and 64 MP. Run up to 40 pages per batch. Stopping keeps completed pages.'),
   t('识别设置里可以圈选正文或单行。双栏先把分割线放在栏间的空白，标题跨栏时请先框选正文。微调角度和选区会用于你填写的所有页，请先试一页。重新识别会替换所选页的文字、摘录和校对结果。','In Scan settings, select a region or one line. Place a two-column divider in the gap. Exclude spanning headings. Angle and region apply to every chosen page. Try one first. Rescanning replaces text, clips and edits for those pages.'),
   t('搜索忽略大小写、部分全半角差异与空格，可以跨同一栏的相邻行。四个字符起可容许一次增、删、替换。纯数字保持精确匹配。未命中不表示原文没有。','Search ignores case, spaces and some width differences. Adjacent lines in a column can match. For four or more characters you can allow one insertion, deletion or substitution. Digits-only queries stay exact. No hits does not imply absence.'),
   t('主要适合浅底横排的中英文印刷体。手写、公式、表格、竖排、阴影和小字容易出错。PDF 批注、交互表单和超大图像可能无法显示。请对照原件。此工具不解读图意，不保证阅读顺序或无障碍合规。','Best with printed horizontal Chinese or English on light paper. Handwriting, formulas, tables, vertical text, shadows and small type can fail. PDF annotations, forms and very large images may not display. Compare against the source. Diagrams are not interpreted. Reading order and accessibility are not guaranteed.'),
   t('保存的 PDF 会重新绘制整张图，即使只框了一行。校对只改可搜文字层，不改图，不能用于脱敏。原文件不变。离开前先导出，搜索词、材料和摘录不写入网址。','The PDF redraws the entire image even for a one-line selection. Edits change searchable text only. This is not a redaction tool. Your source stays unchanged. Export before leaving. Searches, files and clips stay out of the URL.')
 ].map(s=>'<p>'+s+'</p>').join('');
 return {t,label,guide,heading,toggle,reason,get en(){return en;}};
})();
