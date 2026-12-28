'use strict';
const SpreadWords=(()=>{
 const {$,icon}=Kit;
 let english=new URL(location.href).searchParams.get('lang')==='en';
 const t=(zh,en)=>english?en:zh;
 const labels={
   whole:['保留整张','Keep whole'],both:['左右拆开','Split in two'],left:['只留左','Left only'],right:['只留右','Right only'],skip:['跳过','Skip'],
   portrait:['竖页或接近方形，默认保留整张。','Portrait or nearly square. Keeping the full page.'],
   binding:['找到竖向书脊。拖动分割线可以微调。','Binding detected. Drag the line to fine-tune.'],
   book:['检测到书脊和深色边框。可在裁边里预览建议范围。','Binding on a dark backdrop. Preview a suggested crop in Crop border.'],
   gap:['页间有留白。请确认这不是一张双栏讲义。','A quiet gap was found. Check for a two-column page.'],
   dark:['页面较暗，请确认是封面、插图还是跨页。','Dark scan. Check for a cover, illustration or spread.'],
   blank:['看不到足够内容。请核对原件是否空白。','Little content detected. Check whether the source is blank.'],
   narrow:['预览过窄，请手动核对。','Narrow preview. Check this page manually.'],
   uncertain:['未找到稳定的分界，暂时保留整张。','No reliable seam. Keeping the full page for now.'],
   backdrop:['识别出深色背景，分界仍需手动确认。','Dark margin detected. Check the split manually.'],
   manual:['已手动确认。仍可拖动分割线或更改处理方式。','Reviewed. Adjust the cut or change the page mode.']
 };
 const errors={
   file:['无法打开，请选一份完整、可正常查看的 PDF。','Choose one complete, readable PDF.'],
   password:['这份 PDF 有打开密码，暂不支持。','Password-protected PDFs are not supported.'],
   size:['文件须非空且不超过 48 MiB。','Use a nonempty file up to 48 MiB.'],
   pages:['支持 1 到 240 张原始 PDF 页面。','Use 1 to 240 source pages.'],
   dimensions:['页面尺寸超出范围，请先检查原文件。','Page size out of range. Check the source.'],
   vector:['无法保留这份文件的原内容。请核对预览，改用图像版。','Cannot reuse the original contents. Check the preview and try image mode.'],
   cut:['分割位置应在 15%–85% 之间，并在裁剪框两侧各留至少原宽的 4%。','Choose a cut from 15% to 85% and leave at least 4% of the full width on both sides within the crop.'],
   trim:['每条边都应填非负百分比。至少保留原宽和原高的 18%。','Use nonnegative margins and retain at least 18% of the original width and height.'],
   range:['用原件页码输入范围，如 2-5,8。页码应从小到大且不超过原件。','Use original page numbers such as 2-5,8. Keep each range ascending and within the file.'],
   image:['无法生成图像。请缩小页数或检查原件。','Image export failed. Try fewer pages or check the input.'],
   output:['输出过大。请分批处理或切换导出方式。','Output too large. Use fewer pages or change the export mode.'],
   none:['没有可输出的页。请至少保留一张。','Keep at least one page.'],
   verify:['导出复查失败，未下载文件。请换一种方式再试。','Output check failed. No download was started. Try the other mode.'],
   cancel:['已取消','Stopped']
 };
 const label=k=>t(...labels[k]);
 const reason=e=>t(...(Object.hasOwn(errors,e?.code)?errors[e.code]:errors.file));
 function header(){
   for(const el of document.querySelectorAll('[data-en]')){
     if(el.dataset.zh===undefined)el.dataset.zh=el.textContent;
     el.textContent=t(el.dataset.zh,el.dataset.en);
   }
   const names={ccw:['向左转 90°','Rotate left 90°'],cw:['向右转 90°','Rotate right 90°'],
     split:['分割线','Split line'],percent:['分割百分比','Cut in percent'],prev:['上一张','Previous sheet'],
     next:['下一张','Next sheet'],close:['关闭','Close'],exit:['结束阅读','Close reader'],back:['上一页','Previous page'],
     ahead:['下一页','Next page'],jump:['阅读页码','Reading page'],zoom:['切换放大倍数','Cycle zoom']};
   for(const [id,pair] of Object.entries(names))$(id).setAttribute('aria-label',t(...pair));
   $('language').textContent=t('English','中文');$('language').lang=t('en','zh-CN');
   $('help').innerHTML=icon('info')+t('使用说明','Guide');
   document.documentElement.lang=t('zh-CN','en');
   document.title=$('title').textContent+' · CampusKit';
   document.querySelector('.crumb').textContent=$('title').textContent;
   document.querySelector('footer>span').innerHTML=icon('lock',15)+t('数据在本机处理','Processed on this device');
   const links=document.querySelectorAll('footer a');
   links[0].textContent=t('离线下载','Offline files');links[1].textContent=t('反馈问题','Feedback');
 }
 function toggle(){
   english=!english;
   const url=new URL(location.href);
   if(english)url.searchParams.set('lang','en');else url.searchParams.delete('lang');
   try{history.replaceState(null,'',url);}catch{}
   header();
 }
 const guide=()=>[
   t('用示例试试。第 2 张书脊在中线右侧，拖竖线或按方向键微调。第 4 张是整幅长图，可以点「保留整张」。单页阅读可按左右键翻页，原倍数时也可划动。','Try sheet 2. Its binding is right of center. Drag the line or use arrow keys. Keep sheet 4 as one panorama. Read with arrow keys or swipe at 1×.'),
   t('打开或拖入 PDF。文件仅在本机处理，最多 48 MiB、240 张。不支持有打开密码的文件。超大图像、损坏字体、表单、图层和批注可能显示不全，请先和原件对照。','Open or drop one PDF, up to 48 MiB and 240 sheets. Processing stays local. Passwords are unsupported. Compare with the original, especially large scans, damaged fonts, forms, layers and annotations.'),
   t('每张分别看。书脊、留白和纸张边缘是线索。双栏排版、斜书脊和跨页插图都可能误判。待确认页默认保留整张，可手动改。遇到横倒的扫描先旋转，旋转会重算当前张并重置裁边。','Check each sheet. Gutters and gaps are hints. Two-column text, curved spines and large drawings can mislead the detector. Uncertain sheets stay whole. Rotating one sheet reanalyzes it and resets its crop.'),
   t('裁边按整张原图的百分比计算。批量操作用原件页码。右页在前只改变每一对的顺序。导出的页码表记录新旧页对应关系，原件不变。','Margins are percentages of the full sheet. Use source page numbers for batch changes. Right-first reverses each pair only. The page map links new pages to originals.'),
   t('原内容版裁显示范围，可能保留看不到的另一半和隐藏文字。图像版重新绘制可见部分，不保留可搜索文字。请勿将裁边当成脱敏。此工具不提供 OCR、弯曲矫正或批注迁移。离开页面前请导出。','Original mode clips visibility. Hidden text or the opposite half may remain. Image mode recreates visible pixels and drops searchable text. Cropping is not redaction. No OCR, dewarping or annotation transfer. Export before leaving.')
 ].map(s=>'<p>'+s+'</p>').join('');
 return {t,label,reason,header,toggle,guide};
})();
