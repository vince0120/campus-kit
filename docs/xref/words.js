'use strict';
const XrefWords=(()=>{
 const {$,icon}=Kit;
 let en=new URL(location.href).searchParams.get('lang')==='en';
 const t=(zh,e)=>en?e:zh,english=()=>en;
 const lang=document.createElement('button');lang.id='language';lang.className='link';
 document.querySelector('header nav').prepend(lang);
 const text=[...document.querySelectorAll('[data-en]')].map(node=>[node,node.textContent,node.dataset.en]);
 function translate(){
   document.documentElement.lang=t('zh-CN','en');
   for(const [node,z,e] of text)node.textContent=t(z,e);
   $('language').textContent=t('English','中文');lang.lang=t('en','zh-CN');
   document.title=document.querySelector('h1').textContent+' · CampusKit';
   document.querySelector('.crumb').textContent=t('找回引用','Reference Rescue');
   $('help').innerHTML=icon('info')+t('使用说明','Help');
   const foot=document.querySelector('footer');
   foot.querySelector('span').lastChild.textContent=t('数据在本机处理','Processed on this device');
   foot.querySelector('a').textContent=t('离线下载','Download offline');
   foot.querySelector('a:nth-of-type(2)').textContent=t('反馈问题','Feedback');
   $('close').setAttribute('aria-label',t('关闭','Close'));
   $('search').placeholder=t('搜索正文、书签或域','Text, bookmark or field');
   $('search').setAttribute('aria-label',$('search').placeholder);
   $('types').setAttribute('aria-label',t('引用类型','Reference type'));
 }
 function change(){
   en=!en;
   const url=new URL(location.href);
   if(en)url.searchParams.set('lang','en');else url.searchParams.delete('lang');
   try{history.replaceState(null,'',url.href);}catch{}
   translate();
 }
 const reasons={
  missing:['找不到书签','Missing bookmark','保存的文字可能还在，域或链接已经找不到它引用的书签。','The stored wording can survive after the referenced bookmark is lost.'],
  outside:['范围有限','Partial coverage','未在已读内容中找到目标。另有嵌入内容、备用分支或跳过的部分，请在 Word 中核实。','No target appeared in the scanned text. Check alternate, embedded or omitted content in Word.'],
  special:['特殊跳转','Special link','特殊跳转名可能用于导航。请在 Word 里点开确认。','This name may be used for navigation. Follow the link in Word to check.'],
  error:['显示错误','Stored error','书签还在，保存的域结果却含报错文字。更新域并复查来源。','The target exists but the saved result contains an error. Update the field and verify the source.'],
  changed:['文字不一致','Text differs','已存的域结果和书签文字不一致。先更新域，再核对图表编号和标题。','The stored result differs from the bookmark text. Update the field, then check the caption and number.'],
  refresh:['需要更新','Update field','缺少已存结果，或文档将这个域标成需要更新。','The result is absent or the field is marked for updating.'],
  literal:['报错文字','Error text','这里出现了报错文字，可能已粘贴为普通文本。确认上下文，必要时重新插入交叉引用。','An error message may have been pasted as text. Check its context and reinsert the cross-reference if needed.'],
  pair:['书签不完整','Broken range','书签开头和结尾无法配对。请在 Word 中重新选择正确范围。','The range cannot be paired. Select the intended content again in Word.'],
  duplicate:['书签重名','Duplicate name','这个名称指向多个范围，不能唯一定位。','More than one range has this name. Check each location.'],
  locked:['域已锁定','Locked field','锁定的域可能是有意保留旧值。请咨询作者后再调整。','The stored value may be locked on purpose. Check with the author.'],
  syntax:['域不完整','Incomplete field','无法可靠读出完整的域代码。请在 Word 中切换域代码检查。','The instruction could not be read reliably. Inspect its code in Word.'],
  variable:['动态名称','Variable name','文档含有使用此名称的 SET 或 ASK 域。请在 Word 中核实它的值。','A SET or ASK field also uses this name. Check its value in Word.'],
  computed:['嵌套域','Nested field','目标或结果属于嵌套指令。这里不执行域计算。','This field participates in a nested expression. No instructions are evaluated here.'],
  emptyTarget:['目标无文字','No target text','目标可能是插入点、图片或空范围。请在 Word 中检查所选内容。','The range may be empty or point to an object. Inspect the selection in Word.'],
  exists:['目标存在','Target found','找到了唯一且完整的书签。请核对内容是否符合文意。','One complete bookmark was found. Check that it matches the intended meaning.']
 };
 const labels=[['目标缺失','Missing'],['需核对','Check'],['目标存在','Found']];
 const detail=(id,desc=false)=>{const a=reasons[id]||reasons.syntax;return t(...a.slice(desc?2:0));};
 const level=i=>t(...labels[i]);
 const flags={
  signed:['数字签名','digital signature'],protected:['文档保护','document protection'],
  tracked:['有修订或正在跟踪','tracked changes'],fields:['域结构需核对','field structure'],
  complex:['非标准书签范围','complex ranges'],pairs:['书签范围冲突','ambiguous bookmarks'],
  alternate:['备用内容分支','alternate content'],partial:['未读部分','skipped parts'],
  embedded:['嵌入对象或子文档','embedded content']
 };
 const structural={
  empty:['缺少域指令','Missing field instruction'],unclosed:['域没有闭合','Unclosed field'],
  code:['游离的域代码','Orphan instruction'],end:['多余的结束标记','Unpaired field end'],
  pair:['书签配对异常','Bookmark range problem'],separator:['域分隔符异常','Unexpected separator'],
  orphan:['孤立的书签结束标记','Orphan bookmark end']
 };
 const flag=k=>t(...(flags[k]||flags.complex));
 const warn=k=>t(...(structural[k]||structural.pair));
 const parts={
  body:['正文','Body'],footnote:['脚注','Footnote'],endnote:['尾注','Endnote'],
  header:['页眉','Header'],footer:['页脚','Footer']
 };
 function where(st,p){
   return t(...parts[st.kind])+(st.number!=null?' '+st.number:'')+
     (st.box?t(' 文本框 ',' text box ')+st.box:'')+t(' · 第 '+(p+1)+' 段',' · ¶'+(p+1));
 }
 const errors={
  type:['请选择普通 Word 文档（.docx）。不支持 .doc、宏文档或模板。','Choose a standard .docx document. Legacy .doc, macros and templates are unsupported.'],
  size:['文件超出限制。每份 DOCX 至多 128 MiB，正文 XML 至多 16 MiB。','Limit exceeded. Up to 128 MiB per DOCX and 16 MiB for the main XML.'],
  limit:['文档结构过大或嵌套过深。请在 Word 中分章节检查。','Too many document elements or nesting levels. Check smaller sections in Word.'],
  zip:['无法打开压缩包。请确认文件未加密、未损坏。','Cannot read the package. Check that the file is intact and unencrypted.'],
  compression:['此压缩或加密格式不支持。','Unsupported compression or encryption.'],
  encoding:['文档内部需使用 UTF-8 XML。','The internal XML must use UTF-8.'],
  xml:['文档的 XML 不完整或使用了不支持的声明。','The XML is incomplete or uses an unsupported declaration.'],
  missing:['缺少必要的文档部件。','A required document part is missing.'],
  crc:['部件校验未通过，请重新获取原件。','A part failed verification. Obtain the original again.'],
  relations:['文档关系表不完整。','The relationship table is incomplete.'],
  browser:['需要支持本机解压的新浏览器。','Use a modern browser with local ZIP decompression.'],
  file:['请先选择当前稿。','Choose a current draft first.'],
  prior:['请先选择旧稿。','Choose an older draft first.'],
  choose:['选择无效或数量超过 500。请复查目标。','Invalid choice or more than 500 names. Review the targets.'],
  readonly:['这份文件只能生成清单。','Only the checklist can be exported for this document.'],
  confirm:['请先核对并勾选确认。','Review the choices and check the box first.'],
  markup:['书签的 XML 写法不支持无损插入。本次未生成副本。','The XML markup cannot be patched without reformatting. No copy created.'],
  verify:['复查未通过，本次未生成副本。请按清单在 Word 中处理。','Verification failed. No copy created. Use the checklist in Word.']
 };
 const message=e=>t(...(errors[e?.code||e?.message]||['未完成操作，请检查文件和可用内存。','Could not finish. Check the file and available memory.']));
 translate();
 return {t,english,change,level,detail,flag,warn,where,message};
})();
