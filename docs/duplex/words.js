'use strict';
const SheetWords=(()=>{
 const {$,icon}=Kit;
 let english=new URL(location.href).searchParams.get('lang')==='en';
 const en=()=>english,t=(zh,eng)=>english?eng:zh;
 const button=document.createElement('button');button.className='link';button.id='language';
 document.querySelector('header nav').prepend(button);
 const texts=Array.from(document.querySelectorAll('[data-en]'),e=>[e,e.textContent,e.dataset.en]);
 function translate(){
   for(const [e,zh,eng] of texts)e.textContent=t(zh,eng);
   document.documentElement.lang=t('zh-CN','en');button.textContent=t('English','中文');button.lang=t('en','zh-CN');
   const name=document.querySelector('h1').textContent;
   document.title=name+' · CampusKit';document.querySelector('.crumb').textContent=name;
   $('help').innerHTML=icon('info')+t('使用说明','Help');
   $('close').innerHTML=icon('close');$('close').setAttribute('aria-label',t('关闭','Close'));
   $('load').insertAdjacentHTML('afterbegin',icon('upload',16));
   $('export').insertAdjacentHTML('afterbegin',icon('download',16));
   const footer=document.querySelector('footer');
   footer.querySelector('span').lastChild.textContent=t('数据在本机处理','Processed on this device');
   footer.querySelector('a').textContent=t('离线下载','Download offline');
   footer.querySelector('a:nth-of-type(2)').textContent=t('反馈问题','Feedback');
 }
 function toggle(){
   english=!english;translate();
   const url=new URL(location.href);
   if(english)url.searchParams.set('lang','en');else url.searchParams.delete('lang');
   try{history.replaceState(null,'',url.href);}catch{}
 }
 const messages={
   file:['单个 PDF 不超过 55 MiB，所有原件合计不超过 90 MiB。','Use up to 55 MiB per PDF and 90 MiB across source files.'],
   source:['请检查页数。每摞最多 120 面，含补扫最多 264 面。','Check the page count. Up to 120 faces per stack, 264 scans including replacements.'],
   count:['请清点原纸，输入 1 到 120 之间的整数。','Count the physical sheets. Enter a whole number from 1 to 120.'],
   image:['使用静态 JPEG、PNG 或 WebP。每张最多 30 MiB、3200 万像素，长边不超过 12288 像素。','Choose a still JPEG, PNG or WebP. Each image can be up to 30 MiB, 32 megapixels and 12288 px on the long side.'],
   pdf:['无法读取这份 PDF，请检查文件是否完整。','Cannot open the PDF. Check that the file is complete.'],
   size:['页面尺寸超出范围，长宽应在 9 至 4000 pt。','Both page dimensions must be between 9 and 4000 pt.'],
   cancel:['已取消，当前配页保持不变。','Canceled. The current match is unchanged.'],
   lib:['PDF 组件加载失败。请重试，或下载离线单文件。','Could not load PDF tools. Retry or use the standalone HTML.'],
   locked:['不支持加密或有密码的 PDF。','Encrypted or password-protected PDFs are unsupported.'],
   signed:['不重排有签名信息的 PDF，避免损坏签名。','Cannot rearrange a signed PDF without affecting signatures.'],
   markup:['检测到批注、笔迹或表单，已停止。请选择内容已固定在页面上的普通 PDF，先确认笔迹都还在。','Annotations, pen marks or forms detected. Choose a plain PDF with all writing already on the pages. Check the writing first.'],
   layers:['检测到可选图层。请使用普通扫描 PDF。','Optional content layers detected. Use an ordinary scan.'],
   mismatch:['导出复查时发现页面数量、尺寸、方向或内容有变化，未保存。请检查原件。','Page count, dimensions, rotation or visible content changed during verification. No file saved. Check the source.'],
   large:['导出超过 140 MiB，请按更小的批次处理。','Output exceeds 140 MiB. Try smaller batches.'],
   slot:['请核对纸张序号，或先清除超出范围的空位处理。','Check sheet numbers. Clear any gap decisions outside the new range.'],
   collision:['这个位置已指定空白或补扫。请先清除该位置的决定。','A blank, skip or rescan occupies that slot. Clear it first.'],
   cross:['这些定位与扫描顺序冲突，或中间放不下剩余扫描件。请检查倒序和纸张序号。','These anchors conflict with the order or leave too little room. Check stack order and sheet numbers.'],
   entries:['按当前显示顺序，每面一个编号。不清楚的填问号。','Use one entry per scan in display order. Put a question mark for an unknown.'],
   numbers:['请填整数，或用问号表示未知。','Use whole numbers or a question mark for unknowns.'],
   parity:['面号不匹配。正面用奇数，背面用偶数，第一页从 1 开始。','Use odd numbers for fronts and even numbers for backs, starting at 1.'],
   incomplete:['还有未核实的缺面，或没有可提交的扫描件。','Resolve all missing faces and keep at least one scan.'],
   single:['补扫请一次选择一张图片或一页 PDF。','Add one photo or one single-page PDF per missing side.'],
   both:['请选择正面和背面的文件。只有正面时可勾选「背面全部空白」。','Choose both front and back files. With fronts only, confirm all backs are blank.'],
   cut:['请填写实际扫到的正面数量，背面至少要留一面。','Enter the number of front scans and leave at least one scan for the back stack.'],
   accept:['请先逐张核对，勾选确认后再导出。','Review the sheets and tick the confirmation before exporting.'],
   again:['没有可以替换的空位。要纠正某张误扫，请先把它暂放一旁。','No open slot. Set an incorrect scan aside first.'],
   noMove:['请选择这摞中的位置。','Choose a position in this stack.'],
   setup:['先选好原纸和扫描文件。','Choose your source files first.'],
   render:['此设备无法渲染当前页面，试试更小的批次。','This device could not render the page. Try a smaller batch.']
 };
 const side=i=>i?t('背面','Backs'):t('正面','Fronts');
 function error(e){
   const k=e.reason||e.message;
   const at=e.at?t('第 '+e.at+' 项 · ','Item '+e.at+' · '):'';
   const prefix=(Number.isInteger(e.side)?side(e.side)+' · ':'')+at;
   if(k==='tooMany')return prefix+t('多出 '+e.extra+' 面。导入时可留空张数，先把多扫的页面暂放一旁，再改纸张数。已有补白时也可先撤销占位。',
     'Extra scans · '+e.extra+'. Leave the count blank on import, set extras aside and then edit the count. Clear any unneeded blank positions.');
   return prefix+t(...(messages[k]||['无法完成。请核对输入或换一份普通扫描文件。','Could not complete. Check the inputs or use an ordinary scan.']));
 }
 translate();
 return {en,t,toggle,side,error};
})();
