'use strict';
const PlotText=(()=>{
 const {$,icon}=Kit;
 let english=new URL(location.href).searchParams.get('lang')==='en';
 const tr=(a,b)=>english?b:a;
 const messages={
  corners:['按左上、右上、右下、左下顺序选同一个网格矩形的四角。请拉开角点，避免交叉。','Mark a wide grid rectangle starting at top left and going clockwise. Avoid crossed edges.'],
  axis:['每轴填两个不同的有限数值，可用 1e-3。请检查刻度范围和有效位数。','Each axis needs two distinct finite values, for example 1e-3 and 1. Check the scale and precision.'],
  log:['对数轴的两端都必须大于零。请填原图刻度值。','Both ends of a logarithmic axis must be positive. Use values printed on the plot.'],
  point:['请选择图片内的位置。','Choose a position inside the image.'],
  outside:['点超出标定区域。请点在网格内，或扩大标定区域。','Pick inside the calibrated area or expand the grid.'],
  side:['端点要在中心点的对应一侧。上端指画面上方，下端指画面下方。','Pick the correct side of the center. Top and bottom refer to the image.'],
  tipOutside:['误差棒末端超出纵轴范围。请扩大标定范围。','The tip is outside the Y range. Extend the calibration first.'],
  range:['验点的坐标必须位于标定范围内。','Use known coordinates inside the grid for checks.'],
  mismatch:['图片指纹或尺寸不符。请先打开记录对应的原图。','The file ID or dimensions differ. Open the exact original first.'],
  file:['记录格式或内容无效。原记录已保留。','Invalid record. Your current work was kept.'],
  image:['请选择 24 MiB 以内的静态 JPEG、PNG 或 WebP，短边至少 32 像素。','Choose a still JPEG, PNG or WebP up to 24 MiB and at least 32 pixels on each side.'],
  hash:['此环境不能核对文件指纹。请用 HTTPS 网页或直接打开离线 HTML。','Image identity is unavailable. Use the HTTPS site or open the offline HTML.'],
  trace:['取样数为 3 至 201，颜色容差为 0 至 120，线宽上限为 1 至 80 像素，均填整数。','Enter whole numbers. Samples 3–201, tolerance 0–120, maximum width 1–80 px.'],
  limit:['每图最多记录 1,000 个点。请减少取样数。','Up to 1,000 points per figure. Request fewer samples.'],
  checkLimit:['最多保留 8 个独立验点。可先移除旧验点。','Up to eight independent check points. Remove an old one to continue.'],
  series:['请先填一组简短的系列名。','Enter a short series label first.'],
  save:['保存失败，请检查浏览器下载权限或更换小一点的图片。','Could not save. Check download permissions or use a smaller image.']
 };
 function explain(e){return tr(...(messages[e?.message]||messages.file));}
 function header(){
   document.documentElement.lang=tr('zh-CN','en');
   document.querySelectorAll('[data-en]').forEach(el=>{
     if(!el.hasAttribute('data-zh'))el.dataset.zh=el.textContent;
     el.textContent=tr(el.dataset.zh,el.dataset.en);
   });
   const title=$('title').textContent;
   document.title=title+' · CampusKit';
   document.querySelector('.crumb').textContent=title;
   if(!$('lang')){
     $('help').insertAdjacentHTML('beforebegin','<button id="lang"></button>');
     $('open').insertAdjacentHTML('afterbegin',icon('upload'));
     $('export').insertAdjacentHTML('afterbegin',icon('download'));
   }
   $('lang').textContent=tr('EN','中文');
   $('help').innerHTML=icon('info')+tr('使用说明','Help');
   $('close').innerHTML=icon('close');$('close').ariaLabel=tr('关闭','Close');
   $('pic').ariaLabel=tr('图表，按方向键微调，回车确认光标处','Chart. Nudge using arrows. Press Enter at the cursor.');
   $('out').ariaLabel=tr('缩小','Zoom out');$('in').ariaLabel=tr('放大','Zoom in');$('fit').ariaLabel=tr('显示全图','Fit image');
   document.querySelectorAll('[data-dir]').forEach((el,i)=>el.ariaLabel=tr(['左移','右移','上移','下移'][i],'Move '+el.dataset.dir));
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
 return {tr,explain,header,toggle};
})();
