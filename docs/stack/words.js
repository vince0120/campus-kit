'use strict';
const StackWords=(()=>{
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
   document.title=t('口袋卡包','Flashcard Pack')+' · CampusKit';
   document.querySelector('.crumb').textContent=t('口袋卡包','Flashcard Pack');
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
 const lines={
   draft:['请用本工具保存的完整 ZIP 草稿。草稿不超过 96 MiB，文字记录不超过 14 MiB。','Open a complete draft ZIP from Flashcard Pack. Up to 96 MiB including 14 MiB of text records.'],
   name:['请填一个专用牌组名，避免 Default、冒号、引号、尖括号、方括号、花括号或 &。','Choose a distinct deck name. Avoid Default, colons, quotes, brackets, braces, <, > and &.'],
   front:['请补上题面或题图。','Add a prompt or front image.'],
   back:['请补上答案或答案图。','Add an answer or back image.'],
   id:['只有图片的题面需要题号。','Image-only prompts need an ID.'],
   frontImage:['题图未匹配，请补图或移除引用。','Missing front picture. Attach it or clear the reference.'],
   backImage:['答案图未匹配，请补图或移除引用。','Missing back picture. Attach it or clear the reference.'],
   tag:['标签用空格分开，可用文字、数字、_ . + # / - 和层级符 ::。每个最多 80 字，一题最多 40 个。','Separate tags with spaces. Use letters, digits, _ . + # / - or :: for levels. Up to 40 tags of 80 characters each.'],
   long:['单个字段限 12,000 字，请检查文本。','Check the text. Up to 12,000 characters per field.'],
   longId:['题号限 128 字。','IDs can contain up to 128 characters.'],
   dupId:['题号重复，请改成不同的题号或跳过重复项。','Duplicate ID. Edit the IDs or skip duplicates.'],
   dupFront:['相同题面没有题号，请分别编号或跳过重复项。','Identical prompts need separate IDs. Add them or skip duplicates.'],
   cell:['读取了单元格内的图片，请核对。','Check the picture stored in this cell.'],
   anchor:['配图按左上角归行，请核对位置和图片全貌。','Matched by the top left corner. Check the row and entire image.'],
   spans:['这张图跨行，请确认题目或改选配图。','This image spans rows. Check the match or reassign it.'],
   altered:['图片被裁剪、变形或隐藏，未提取原图。请补上需要的截图。','A picture is cropped, transformed or hidden. Supply a screenshot of the intended area.'],
   linked:['无法使用链接或特殊图片，请手动补图。','Linked or unsupported picture. Attach a local image.'],
   many:['同一面有多个图片来源，请手动选择。','Several pictures on one side. Choose one manually.'],
   twins:['有多个同名文件，请手动选图。','Duplicate filenames. Choose the image manually.'],
   formula:['有公式，只能读取上次保存的值。请核对。','Formula detected. Check the last saved value.'],
   unread:['错误值或没有缓存的公式已留空，请补填或确认。','An error or formula without a saved value was left blank. Correct or confirm it.'],
   picture:['图片读取失败。请用 JPEG、PNG 或静态 WebP，单张 ≤ 14 MiB、3,600 万像素。','Unreadable picture. Use JPEG, PNG or still WebP, up to 14 MiB and 36 MP each.'],
   encoding:['请把表格另存为 UTF-8 CSV 或 TSV。','Save the file as UTF-8 CSV or TSV.'],
   csv:['请检查引号是否成对、分隔符是否正确。','Check quotation marks and the column separator.'],
   directive:['仅支持回听卡的两行说明。请使用普通纯文本表格。','Only Replay directives are supported. Use a plain text table.'],
   empty:['没有可用数据，请检查可见行、表头和所选列。','No data found. Check visible rows, headers and selected columns.'],
   mapping:['请分别指定题面和答案（文字或配图），同一列只选一次。','Assign both sides with text or images. Use each column once.'],
   columns:['请检查表格的可见列。','Check the visible columns in this table.'],
   big:['XLSX 上限 24 MiB，单个内部文件上限 14 MiB，最多 120 列。文本上限 400 万字。','XLSX up to 24 MiB, each part up to 14 MiB, 120 columns. Text up to 4 million characters.'],
   rows:['一批最多 2,000 张卡。','Use up to 2,000 cards per deck.'],
   size:['请分批处理。上限为 240 万字、1,900 张图片、处理后 80 MiB 图片。','Split into smaller batches. Up to 2.4 million characters and 1,900 images totaling 80 MiB after processing.'],
   hidden:['请使用有可见工作表的 XLSX。','Choose a workbook with a visible worksheet.'],
   drawings:['画图对象或图片关系不支持，请另存为普通表格并手动补图。','Unsupported drawing layout. Save a plain table and add pictures manually.'],
   source:['遮挡记录与原文件不符。请用保存时的同一份文件。','This layout belongs to a different file. Use the unchanged original.'],
   format:['请选「遮住再想」保存的 JSON。','Choose the JSON saved by Recall Sheet.'],
   maskCount:['一次导入 1 至 120 道遮挡题。请先在原工具分组。','Import 1 to 120 prompts at a time. Split a larger set in Recall Sheet.'],
   digest:['请通过 HTTPS 或离线 HTML 打开。','Open the HTTPS site or the offline HTML.'],
   export:['导出失败。请尝试用新版浏览器，或分小批导出。','Could not export. Try a recent browser or a smaller deck.'],
   badFile:['请用 .xlsx、.csv 或 .tsv 文件，或直接粘贴。','Choose .xlsx, .csv or .tsv, or paste the table.'],
   choose:['需要原资料和遮挡 JSON 两个文件。','Choose the original and the JSON file.'],
   read:['无法读取。请检查格式，或另存为不加密的标准文件。','Could not read this file. Check the format or save an unencrypted copy.']
 };
 const msg=(code,fallback='read')=>t(...(Object.hasOwn(lines,code)?lines[code]:lines[fallback]));
 const namesByKey={
   front:['题面','Prompt'],back:['答案','Answer'],id:['题号','ID'],
   source:['出处','Source'],tags:['标签','Tags'],frontImage:['题图','Front image'],backImage:['答案图','Back image']
 };
 const title=k=>t(...namesByKey[k]);
 const identity=()=>t('同一牌组名下按题号匹配旧卡。没填题号就按题面匹配。改名、换题号或改写无编号题面可能新增卡。','Same deck name and ID match earlier cards. With no ID the prompt is the key. Changing the key or deck name may create copies.');
 function help(){
   return '<p>'+t('导入带题面和答案的表格，或新建一张卡。每张卡的两面各能配一张图。点图放大，在编辑页补图、换图或改文字。','Import a table with prompts and answers or create a card. Each side can have one image. Tap to zoom. Use Edit to attach pictures and change text.')+'</p>'+
    '<p>'+t('表格支持 XLSX 单元格内图片和浮动图片、UTF-8 CSV 和 TSV。隐藏行列自动跳过，公式只取缓存。文本按字面显示。请先检查跨行图片、公式、日期和长编号。','Use .xlsx with in-cell or floating images, UTF-8 CSV or TSV. Hidden rows and columns are skipped. Review saved formula results, dates, long IDs and image placement. Text is literal.')+'</p>'+
    '<p>'+t('可导入回听卡的 TSV，或「遮住再想」的原资料和 JSON。图片会重绘为 JPEG，遮挡卡包含所在整页。请检查截图、姓名和未遮挡的区域，再决定是否分享。','You can use a Replay TSV, or pair a Recall Sheet source with its JSON. Images become JPEGs. Masked cards include the entire page. Review all visible information before sharing.')+'</p>'+
    '<h3>'+t('导入 Anki','Import into Anki')+'</h3><p>'+t('点导出 .apkg。在 Anki 桌面版选「文件 → 导入」并选择下载的文件。先用临时配置试导或备份收藏，再更新已有牌组。','Save the .apkg file. In Anki Desktop use File → Import and select it. Try a temporary profile or back up your collection before updating existing decks.')+'</p>'+
    '<div class="note">'+identity()+' '+t('是否覆盖取决于导入选项与修改时间。源表删行不会删除 Anki 的旧卡。此包不含复习记录。','Update settings and modification time control replacements. Removing a row does not delete the old card. Packages include no study history.')+'</div>'+
    '<a href="https://docs.ankiweb.net/importing/packaged-decks.html" target="_blank" rel="noopener noreferrer">'+t('Anki 官方导入说明','Anki import manual')+' ↗</a>';
 }
 return {t,change,translate,msg,title,help,identity,get en(){return en;}};
})();
