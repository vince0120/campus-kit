'use strict';
const LinkCopy=(()=>{
 const {$,icon}=Kit;
 let english=new URL(location.href).searchParams.get('lang')==='en';
 const tr=(cn,en)=>english?en:cn;
 const msg={
   course:['课程或活动名最多 32 个字符。','Use up to 32 characters for your course or event.'],
   title:['标题需要 1 至 42 个字符。','Add a title of 1–42 characters.'],
   note:['说明最多 72 个字符，不要换行。','Use a single line of up to 72 characters for instructions.'],
   address:['请输入完整的 HTTP 或 HTTPS 网址，不含空格、换行或隐藏方向符。','Enter a full HTTP or HTTPS address without spaces, line breaks or hidden direction marks.'],
   credentials:['请移除含用户名或密码的网址。','Do not include a username or password in the address.'],
   long:['编码后网址超过 240 字节。请改用较短的公开网址。','The encoded URL exceeds 240 bytes. Use a shorter public address.'],
   count:['请保留 1 至 32 张卡片。','Keep 1–32 cards.'],
   batch:['每行粘贴一个网址，或用制表符分隔标题、网址和说明。','Paste one URL per line, or tab-separated title, URL and instructions.'],
   file:['卡组文件无效。请使用本工具保存的 JSON。','Invalid deck. Choose a JSON file from Link Cards.'],
   size:['图片尺寸超出处理范围。','Image dimensions are out of range.'],
   verify:['生成后未能按原地址读回，请调整网址再试。','The generated QR did not pass byte verification. Review the URL.'],
   fit:['文字无法清晰排下，请缩短。','Shorten the text for a readable slide.'],
   save:['导出未完成，请重试或减少卡片数量。','Could not export. Retry with fewer cards.'],
   photo:['请选择清楚的静态 JPEG、PNG 或 WebP，最多 24 MiB。','Choose a clear, still JPEG, PNG or WebP up to 24 MiB.']
 };
 const info={
   encoded:['中文等非 ASCII 字符已转为浏览器使用的网址形式。','Non-ASCII text was serialized by the browser.'],
   http:['这是 HTTP 地址，请核对地址。','Review this HTTP destination.'],
   host:['请核对解析后的主机名。','Check the normalized host.'],
   parameters:['包含查询参数或片段，分享前请检查是否有私人信息。','Includes a query or fragment. Check for private details before sharing.']
 };
 const explain=e=>tr(...(msg[e.message]||msg.save));
 const flag=k=>tr(...info[k]);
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
     $('import').insertAdjacentHTML('afterbegin',icon('upload'));
     $('export').insertAdjacentHTML('afterbegin',icon('download'));
   }
   $('lang').textContent=tr('EN','中文');
   $('help').innerHTML=icon('info')+tr('使用说明','Help');
   $('close').innerHTML=icon('close');$('close').ariaLabel=tr('关闭','Close');
   $('prev').ariaLabel=$('back').ariaLabel=tr('上一张','Previous');
   $('next').ariaLabel=$('forward').ariaLabel=tr('下一张','Next');
   $('scan').ariaLabel=tr('拖动以框选二维码','Drag a rectangle around one QR code');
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
 return {tr,flag,explain,header,toggle,en:()=>english};
})();
