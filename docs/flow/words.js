'use strict';
const FlowLabels=(()=>{
 const {$,icon}=Kit;
 let en=new URL(location.href).searchParams.get('lang')==='en';
 const t=(zh,eng)=>en?eng:zh;
 const language=document.createElement('button');language.id='language';language.className='link';
 document.querySelector('header nav').prepend(language);
 const fixed=[...document.querySelectorAll('[data-en]')].map(n=>[n,n.textContent,n.dataset.en]);
 const ruler=key=>({x:t('分栏线','Divider'),top:t('正文开始','Body starts'),bottom:t('正文结束','Body ends')})[key];
 function translate(){
   document.documentElement.lang=t('zh-CN','en');
   for(const [el,a,b] of fixed)el.textContent=t(a,b);
   language.textContent=t('English','中文');language.lang=t('en','zh-CN');
   document.title=document.querySelector('h1').textContent+' · CampusKit';
   document.querySelector('.crumb').textContent=document.querySelector('h1').textContent;
   $('help').innerHTML=icon('info')+t('使用说明','Help');
   const foot=document.querySelector('footer');
   foot.querySelector('span').lastChild.textContent=t('数据在本机处理','Processed on this device');
   foot.querySelector('a').textContent=t('离线下载','Download offline');
   foot.querySelector('a:nth-of-type(2)').textContent=t('反馈问题','Feedback');
   $('privacy').innerHTML=icon('lock',15)+t('在本机对照 PDF 文字层，不预测招聘系统的筛选结果。','Local text-layer check. Hiring systems can read the same document differently.');
   const titles={
     done:t('关闭','Close'),prev:t('上一页','Previous page'),next:t('下一页','Next page'),
     minus:t('上一行','Previous line'),plus:t('下一行','Next line'),step:t('阅读位置','Reading position'),
     columns:t('版式与先后','Column order'),gX:ruler('x'),gTop:ruler('top'),gBottom:ruler('bottom'),
     caseA:t('示例 A','Example A'),caseB:t('示例 B','Example B'),pdf:t('原页预览','Original page preview')
   };
   for(const [id,s] of Object.entries(titles)){
     $(id).setAttribute('aria-label',s);$(id).title=s;
   }
   $('columns').innerHTML=[['one',t('单栏','One column')],['left',t('先左栏，后右栏','Left first')],['right',t('先右栏，后左栏','Right first')]]
     .map(([v,s])=>'<option value="'+v+'">'+s+'</option>').join('');
 }
 function toggle(){
   en=!en;const url=new URL(location.href);
   if(en)url.searchParams.set('lang','en');else url.searchParams.delete('lang');
   try{history.replaceState(null,'',url.href);}catch{}
   translate();
 }
 function error(e){
   return ({
     size:t('页面尺寸超出预览范围','Unsupported page dimensions.'),
     parser:t('PDF 组件尚未下载成功。请重试或使用离线版。','Could not load the PDF reader. Retry or use the offline edition.'),
     file:t('请选择 25 MiB 以内的 PDF。','Choose a PDF up to 25 MiB.'),
     pages:t('一次可读 1 至 20 页，请先选取需要的页面。','Please select a PDF of 1–20 pages.'),
     limit:t('这份文件的文字太密，请先拆分页面。','This document is too dense. Try fewer or simpler pages.'),
     divider:t('请检查分栏位置和正文范围。','Check the divider and body limits.'),
     paste:t('请粘贴不超过 125000 个字符的文字。','Paste at most 125,000 characters.'),
     PasswordException:t('请在本机打开未锁定的副本。','Open an unlocked copy on this device.')
   })[e.name==='PasswordException'?e.name:e.message]||t('无法读取这份 PDF，请检查文件。','Could not read this PDF. Check the file.');
 }
 const heading=mode=>({file:t('文件顺序','File order'),visual:t('逐行读','By row'),column:t('按栏整理','By column')})[mode];
 const status=m=>m.jump?t('回跳','Jump back'):({
   miss:t('未整行找到','Not found'),repeat:t('出现多次','Repeated'),overlap:t('重叠','Overlap'),blank:t('空白','Blank'),ok:t('唯一','Unique')
 })[m.kind];
 translate();
 return {t,toggle,ruler,error,heading,status};
})();
