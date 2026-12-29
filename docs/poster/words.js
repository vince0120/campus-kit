'use strict';
const PosterWords=(()=>{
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
   document.title=t('海报分印','Poster Tiles')+' · CampusKit';
   document.querySelector('.crumb').textContent=t('海报分印','Poster Tiles');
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
  zone:['最多框 12 处，每处请拖出完整矩形。','Drag up to 12 complete rectangles.'],
  blocked:['当前尺寸下不能在 100 张内避开全部选区。请试试限张数或修改选区。','No protected layout fits within 100 sheets at this size. Try a sheet limit or edit the boxes.'],
  scan:['未找到可识别的新二维码，请手动框选并留出白边。','No new QR code detected. Draw a box including the quiet area.'],
  size:['源页面尺寸不在支持范围。','Unsupported page dimensions.'],
  turn:['请选择纸张方向。','Choose a paper orientation.'],
  paper:['纸张每边应在 120 到 650 毫米内。','Each custom paper side must be 120–650 mm.'],
  marks:['请核对标记选项。','Check the marks option.'],
  overlap:['重叠设为 0 至 50 毫米。','Use 0–50 mm of overlap.'],
  margin:['边距应在 0 至 100 毫米内。','Use margins of 0–100 mm.'],
  calibrate:['请填写 85 至 115 之间的实测毫米数。偏差很大请先检查打印缩放。','Enter measured lengths of 85–115 mm. Check print scaling first if the error is large.'],
  mode:['请选择有效的输出方式。','Choose an output mode.'],
  scale:['缩放范围为 0.1% 到 10000%。','Scale from 0.1% to 10000%.'],
  target:['成品宽或高的范围是 10 至 10000 毫米。','Set the finished side to 10–10000 mm.'],
  budget:['最多张数应是 1 至 100 的整数。','Use a whole number from 1 to 100.'],
  area:['可印区域太小。请减小边距或重叠，或换大纸。','The printable area is too small. Reduce margins or overlap, or choose larger paper.'],
  many:['限 100 张，成品每边 1 毫米至 10 米。请缩小成品或改用限张数。','Up to 100 sheets, sides from 1 mm to 10 m. Reduce size or use a sheet limit.'],
  selection:['至少选择一张要导出的纸。','Select at least one sheet to export.'],
  number:['页码须是文件中的正整数页号。','Enter a whole page number in this file.'],
  pdfSize:['PDF 最多 500 页、64 MiB。','Use a PDF of up to 500 pages and 64 MiB.'],
  photo:['请用静态 JPEG、PNG 或 WebP，最大 30 MiB。','Use a still JPEG, PNG or WebP up to 30 MiB.'],
  pdf:['无法完整打开此 PDF。请另存为无密码的标准 PDF。','Cannot read this PDF. Save an unencrypted standard PDF.'],
  password:['暂不支持加密 PDF。','Encrypted PDFs are unsupported.'],
  render:['无法渲染这一页，请换一页或换文件。','This page did not render. Try another page or file.'],
  pixels:['图片上限 2400 万像素，分片转图限 2200 万像素。请缩小图片或调低分辨率。','Images up to 24 MP, raster tiles up to 22 MP. Reduce the image size or resolution.'],
  vector:['原页嵌入失败，可改选逐张转图。','Cannot embed the source page. Try rendering each sheet as an image.'],
  blank:['本页没有可嵌入的页面内容。请先核对原文件。','This page has no embeddable content. Check the source.'],
  file:['请先选择 PDF 或静态图片。','Choose a PDF or a still image.'],
  shape:['长短边之比应在 60 倍内。','Use an aspect ratio no more than 60:1.'],
  output:['PDF 输出上限为 128 MiB，请降低分辨率或分批导出。','Output limit is 128 MiB. Reduce resolution or export a subset.'],
  confirm:['请先勾选并核对打印设置。','Check the box after reviewing the print settings.']
 };
 const message=e=>t(...(messages[e?.message]||['未能完成。请检查文件和浏览器可用内存。','Check your file and browser memory.']));
 translate();
 return {t,english:()=>en,change,message};
})();
