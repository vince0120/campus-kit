'use strict';
const ShelfUI=(()=>{
 const {$,h,icon}=Kit,modal=$('modal');
 let english=new URL(location.href).searchParams.get('lang')==='en',cleanup=null;
 const en=()=>english,t=(zh,eng)=>english?eng:zh;
 const labels=Array.from(document.querySelectorAll('[data-en]'),el=>[el,el.textContent,el.dataset.en]);
 const lang=document.createElement('button');
 lang.id='language';lang.className='link';document.querySelector('header nav').prepend(lang);
 function language(toggle=false){
   if(toggle)english=!english;
   for(const [el,zh,eg] of labels)el.textContent=t(zh,eg);
   document.documentElement.lang=t('zh-CN','en');
   lang.textContent=t('English','中文');lang.lang=t('en','zh-CN');
   const name=document.querySelector('h1').textContent;
   document.title=name+' · CampusKit';document.querySelector('.crumb').textContent=name;
   $('help').innerHTML=icon('info')+t('使用说明','Help');
   $('close').innerHTML=icon('close');$('close').setAttribute('aria-label',t('关闭','Close'));
   const footer=document.querySelector('footer');
   footer.querySelector('span').lastChild.textContent=t('数据在本机处理','Processed on this device');
   footer.querySelector('a').textContent=t('离线下载','Download offline');
   footer.querySelector('a:nth-of-type(2)').textContent=t('反馈问题','Feedback');
   if(toggle){
     const url=new URL(location.href);
     if(english)url.searchParams.set('lang','en');else url.searchParams.delete('lang');
     try{history.replaceState(null,'',url.href);}catch{}
   }
 }
 const words={
   size:['每份 Markdown 限 256 KiB，每行最多 8192 个字符。','Use Markdown up to 256 KiB per document and 8,192 characters per line.'],
   items:['这份文档中的地址或标题过多，请选短一些的文档。','Choose a smaller file with up to 900 destinations and 2,000 anchors.'],
   encoding:['请使用 UTF-8 文件名和文档，换行为 LF 或 CRLF。','Use UTF-8 names and Markdown with LF or CRLF line endings.'],
   special:['压缩包包含符号链接或特殊文件。请改用普通文件组成的 ZIP。','This ZIP contains a symlink or special file. Use a ZIP with regular files.'],
   paths:['有两个路径重名或文件名不受支持。请检查项目目录。','A path is duplicated or unsupported. Check the project directory.'],
   many:['请选一个包含 1–9000 个文件的小项目。可忽略依赖和版本库目录后再打包。','Use 1–9,000 files. Exclude dependencies and version history when preparing a ZIP.'],
   nodoc:['没找到 Markdown 文档，请选含 README.md 的项目。','No Markdown documents. Choose a project containing a README.md.'],
   zipSize:['ZIP 最大 320 MiB。','ZIP size limit is 320 MiB.'],
   zip:['无法读取 ZIP。请用普通单卷 ZIP，检查大小、路径、重名和文件数量。','Check the ZIP format, sizes, paths, duplicate names and entry count. Use a single-volume ZIP.'],
   crc:['所选文件未通过 ZIP 校验，请重新打包。','The selected file failed its ZIP checksum. Make a new archive.'],
   compression:['请使用无密码的普通 ZIP，采用存储或 Deflate 压缩。','Use unencrypted ZIP with Store or Deflate compression.'],
   browser:['当前浏览器无法解压，请改选文件夹或换用较新的浏览器。','Unable to decompress. Try the folder picker or a current browser.'],
   tracked:['请粘贴从项目根目录得到的 Git 清单，每行一条路径，最多 18000 行、约 200 万字符。','Paste a Git list from the project root, one path per line, at most 18,000 lines and about 2 million characters.'],
   overlap:['改动会影响其他地址或章节，已停止导出。请撤回最近的修改，手动核对。','This edit may affect other links or headings. Undo a change and check it manually.'],
   preview:['仅预览普通 PNG、JPEG，大小不超过 6 MiB、长边不超过 4096 像素。','Preview requires PNG or JPEG up to 6 MiB and 4,096 pixels per side.'],
   read:['请检查项目或换一份文档重试。','Check your files or choose another document.']
 };
 const btn=(id,label,cls='',attrs='')=>'<button type="button" '+(id?'id="'+id+'" ':'')+'class="'+cls+'" '+attrs+'>'+label+'</button>';
 const row=(s,cls='row wrap')=>'<div class="'+cls+'">'+s+'</div>';
 const between=s=>row(s,'between wrap');
 const note=(s,cls='hint')=>'<p class="'+cls+'">'+s+'</p>';
 const field=(label,body)=>'<label class="field"><span>'+label+'</span>'+body+'</label>';
 const state=b=>'aria-pressed="'+!!b+'"';
 const disabled=b=>b?'disabled':'';
 const text=s=>h(String(s).replace(/[\u200b\u202a-\u202e\u2066-\u2069]/gu,' '));
 function choices(value,list){
   return list.map(([k,v])=>'<option value="'+h(k)+'" '+(k===value?'selected':'')+'>'+text(v)+'</option>').join('');
 }
 function error(e){
   if(e?.message==='cancel')return;
   const k=Object.hasOwn(words,e?.message)?e.message:'read';
   const el=$(modal.open?'problem':'error');
   const where=e?.at?t('第 '+e.at+' 行 · ','Line '+e.at+' · '):'';
   el.textContent=where+t(...words[k]);el.hidden=false;el.scrollIntoView({block:'nearest'});
 }
 function clear(){$('error').hidden=$('problem').hidden=true;}
 function ready(fn){
   return (...args)=>{
     clear();
     try{
       const p=fn(...args);
       if(p?.catch)p.catch(error);
     }catch(e){error(e);}
   };
 }
 function on(id,fn,kind='click'){if($(id))$(id)['on'+kind]=ready(fn);}
 function clean(){
   if(cleanup)cleanup();
   cleanup=null;
 }
 function show(title,body,buttons='',cls='',onClose=null){
   clear();clean();cleanup=onClose;
   modal.className=cls;
   $('title').textContent=title;$('content').innerHTML=body;
   $('bottom').innerHTML=buttons;$('bottom').hidden=!buttons;
   if(!modal.open)modal.showModal();
   modal.scrollTop=0;
 }
 function close(){clean();modal.close();}
 modal.addEventListener('close',()=>{if(!modal.open){clean();$('content').replaceChildren();$('bottom').replaceChildren();}});
 on('close',close);
 language();
 return {en,t,language,btn,row,between,note,field,state,disabled,text,choices,clear,error,ready,on,show,close};
})();
