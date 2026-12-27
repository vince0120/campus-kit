'use strict';
const ReceiptLanguage=(()=>{
 const {$,icon}=Kit;
 let en=new URL(location.href).searchParams.get('lang')==='en';
 const tr=(cn,english)=>en?english:cn;
 const messages={
   money:['金额用人民币元，最多 8 位整数和 2 位小数。不能为零，退款可用负数。','Use nonzero CNY amounts with up to 8 digits before the point and 2 after. Refunds can be negative.'],
   project:['工程文件格式不匹配。','Invalid Receipt Match project.'],
   limit:['一个项目最多 120 条付款与发票记录。','Use up to 120 payments and invoices per project in total.'],
   text:['请检查摘要、编号或项目名称，去掉换行并缩短内容。','Check the item, reference or project title. Remove line breaks and shorten the text.'],
   ref:['同侧凭据编号重复，请检查原件或改用不同的内部编号。','Duplicate reference on the same side. Check the originals or use distinct internal IDs.'],
   count:['每条记录最多 8 份材料。','Attach up to eight files per record.'],
   evidence:['附件格式错误或超过 20 MB。','Invalid attachment or file over 20 MB.'],
   repeat:['同一文件已在项目中。合并凭证只需附一次。','This file is already attached. Attach a combined document only once.'],
   bytes:['每个项目最多附 200 MB 原件。','Attach up to 200 MB of originals per project.'],
   group:['已确认的记录不能再次使用，请先拆组。','A confirmed row cannot be reused. Unlink its group first.'],
   balance:['两边都要有记录，且总额相等。','Choose rows on both sides with equal totals.'],
   table:['请用带表头的 CSV 或制表符表格。保留摘要、金额两列，可加编号。','Use CSV or TSV with headers item, amount and optionally reference.'],
   signature:['只接受 PDF、PNG、JPEG 或 WebP 文件。','Choose PDF, PNG, JPEG or WebP files.'],
   browser:['浏览器无法核对附件内容。请使用 HTTPS 或下载离线版。','Content checks are unavailable. Use HTTPS or the offline version.'],
   missing:['附件还未连接，请先重连。','Please reconnect the missing files first.'],
   changed:['请先核对并保存这条记录。','Review and save this record first.'],
   read:['读取失败。检查文件后再试。','Could not read this file. Check it and retry.'],
   zip:['打包失败，请减少文件数量或体积后重试。','Archive failed. Try fewer or smaller files.']
 };
 function error(e){
   const vals=messages[e.code]||messages.read;
   return tr(...vals)+(e.detail?' ('+e.detail+')':'');
 }
 const tag=status=>({
   fixed:tr('优先核对','Review first'),choice:tr('有多解','Ambiguous'),other:tr('其他等额','Alternative'),
   local:tr('仅比金额','Local only'),manual:tr('手动选择','Manual')
 })[status];
 const role=k=>({invoice:tr('发票','Invoice'),order:tr('订单','Order'),payment:tr('支付证明','Payment proof')})[k];
 const side=s=>s==='p'?tr('支付','Payment'):tr('发票','Invoice');
 const english=()=>en;
 function header(){
   if(!$('lang'))document.querySelector('nav').insertAdjacentHTML('afterbegin','<button id="lang"></button>');
   const title=tr('报销对票','Receipt Match');
   document.documentElement.lang=en?'en':'zh-CN';document.title=title+' · CampusKit';
   document.querySelector('.crumb').textContent=title;$('title').textContent=title;
   $('subtitle').textContent=tr('把垫付、发票和订单截图放在一起。核对每组金额，按报销顺序打包。','Match club payments with invoices. Group split expenses and pack the original files in order.');
   $('lang').textContent=tr('EN','中文');
   $('help').innerHTML=icon('info')+tr('使用说明','Help');
   document.querySelector('footer>span').innerHTML=icon('lock',15)+tr('数据在本机处理','Processed on this device');
   const links=document.querySelectorAll('footer a');
   links[0].textContent=tr('离线下载','Offline kit');links[1].textContent=tr('反馈问题','Feedback');
   $('open').innerHTML=icon('upload')+tr('打开项目','Open');
   $('save').textContent=tr('保存进度','Save');
   $('export').innerHTML=icon('download')+tr('导出材料','Export');
   $('demo').textContent=tr('示例','Demo');
   $('rename').innerHTML=icon('edit',15);$('rename').ariaLabel=tr('改项目名','Rename');
   $('relink').textContent=tr('重连附件','Reconnect');
   $('workTitle').textContent=tr('待核对','To match');
   $('pasteButton').textContent=tr('批量导入','Import rows');
   $('undo').textContent=tr('撤销','Undo');$('redo').textContent=tr('重做','Redo');
   $('matchTitle').textContent=tr('本次核对','Selection');
   $('clear').textContent=tr('清空选择','Clear');
   $('choices').textContent=tr('可选组合','Suggestions');
   $('how').textContent=tr('怎样匹配？','How it works');
   $('back').innerHTML=icon('left');$('next').innerHTML=icon('right');
   $('back').ariaLabel=tr('上一页','Previous');$('next').ariaLabel=tr('下一页','Next');
   $('jump').textContent=tr('看组合','Selection');
   $('fixedHelp').textContent=tr('可调换组序，点击记录补附件。改金额请先拆组。','Reorder groups or click a row to attach a file. Unlink to change an amount.');
   $('disclaimer').textContent=tr('仅按人民币金额整理，一次只核对一个活动。请对照原件复核，材料要求以本校为准。','For organizing a single event in CNY. Check the originals and your own school’s requirements.');
   $('close').innerHTML=icon('close');$('close').ariaLabel=tr('关闭','Close');
 }
 function change(){
   en=!en;const url=new URL(location.href);
   if(en)url.searchParams.set('lang','en');else url.searchParams.delete('lang');
   try{history.replaceState(null,'',url.href);}catch{}
   header();
 }
 return {tr,english,error,change,header,tag,role,side};
})();
