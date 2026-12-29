'use strict';
const ProofLabels=(()=>{
 const {$,icon}=Kit;
 let en=new URL(location.href).searchParams.get('lang')==='en';
 const t=(zh,eng)=>en?eng:zh;
 const language=document.createElement('button');language.id='language';language.className='link';
 document.querySelector('header nav').prepend(language);
 const staticText=[...document.querySelectorAll('[data-en]')].map(n=>[n,n.textContent,n.dataset.en]);
 function translate(){
   document.documentElement.lang=t('zh-CN','en');
   for(const [el,a,b] of staticText)el.textContent=t(a,b);
   language.textContent=t('English','中文');language.lang=t('en','zh-CN');
   document.title=document.querySelector('h1').textContent+' · CampusKit';
   document.querySelector('.crumb').textContent=t('装订预检','Binding Proof');
   $('help').innerHTML=icon('info')+t('使用说明','Help');
   const foot=document.querySelector('footer');
   foot.querySelector('span').lastChild.textContent=t('数据在本机处理','Processed on this device');
   foot.querySelector('a').textContent=t('离线下载','Download offline');
   foot.querySelector('a:nth-of-type(2)').textContent=t('反馈问题','Feedback');
   $('done').setAttribute('aria-label',t('关闭','Close'));
   $('sides').setAttribute('aria-label',t('装订方式','Binding side'));
   $('show').setAttribute('aria-label',t('筛选原页','Filter source pages'));
   $('no').placeholder=t('原页码','Page');
   $('no').setAttribute('aria-label',t('跳转到原页','Go to source page'));
   $('prev').setAttribute('aria-label',t('往前翻','Previous view'));
   $('next').setAttribute('aria-label',t('往后翻','Next view'));
 }
 function toggle(){
   en=!en;const url=new URL(location.href);
   if(en)url.searchParams.set('lang','en');else url.searchParams.delete('lang');
   try{history.replaceState(null,'',url.href);}catch{}
   translate();
 }
 const err={
   cancel:['已取消。','Cancelled.'],
   size:['单页可见边长须在 6 至 1,600 毫米之间。','Visible page edges must measure 6 to 1,600 mm.'],
   file:['请选择一份非空 PDF，大小不超过 80 MiB。','Choose a non-empty PDF of at most 80 MiB.'],
   pages:['每份 PDF 支持 1 至 360 页，请分卷处理。','Use a PDF with 1 to 360 pages.'],
   margin:['每边留白为 0 至 80 毫米，最多一位小数。','Enter 0–80 mm per margin with up to one decimal place.'],
   space:['扣去留白后，两边都至少需要 25 毫米。','Leave at least 25 mm in both directions after margins.'],
   starts:['只填文件中存在的原页，用逗号或空格分开。','Use valid source page numbers separated by spaces or commas.'],
   sync:['导出文件的页序或尺寸异常，已停止下载。','The page sequence or size did not match. Download stopped.'],
   box:['页面边界异常，请先检查原稿的裁剪框。','Unusual PDF page boundary. Check the crop box.'],
   content:['检测到页面内容丢失，已停止下载。请用源文件重新导出。','Page content appears to be missing. Export again from your source file.'],
   layered:['文件包含可切换图层。请先从原软件导出固定图层的印刷 PDF。','This PDF has optional layers. Export a print copy with fixed layers from the source application.'],
   signed:['请使用未签名、无动态表单的印刷副本。不会处理数字签名。','Use an unsigned print copy without dynamic forms. Signatures cannot be transferred.'],
   large:['输出超过 160 MiB，请减少原稿页数。','The result exceeds 160 MiB. Use a shorter document.'],
   protected:['请使用你有权处理的未加密 PDF。','Use an unencrypted PDF you have permission to process.'],
   other:['无法处理这份 PDF。请检查原稿或从源软件重新导出。','Could not process this PDF. Check the original or export a fresh copy.']
 };
 const message=e=>{
   const k=e?.name==='PasswordException'||e?.message?.includes('encrypted')?'protected':e?.reason;
   return (e?.at?t('原页 '+e.at,'Page '+e.at)+' · ':'')+t(...(err[k]||err.other));
 };
 const label=side=>({left:t('左','Left'),right:t('右','Right'),top:t('上','Top'),bottom:t('下','Bottom')})[side];
 const face=r=>r.front?t('正面','Front'):t('反面','Back');
 const sheet=r=>t('纸 '+r.sheet,'Sheet '+r.sheet);
 const page=n=>t('原页 '+n,'Page '+n);
 const total=n=>t(n+' 页',n+(n===1?' page':' pages'));
 const mode=m=>({plain:t('原页居中','Center pages'),smart:t('尽量保留字号','Keep type large'),frame:t('整页留边','Fit whole page')})[m];
 const percent=s=>(s*100).toFixed(1).replace(/\.0$/,'')+'%';
 const mm=n=>n.toFixed(1);
 translate();
 return {t,toggle,label,face,sheet,page,total,mode,mm,percent,message};
})();
