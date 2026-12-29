'use strict';
const CopyUI=(()=>{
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
   limit:['清单最大 16 MiB。请分文件夹核对。','Lists can be up to 16 MiB. Try one subfolder at a time.'],
   format:['请用本工具的 JSON 或 UTF-8 的 SHA256SUMS 清单。','Use a Copy Check JSON file or UTF-8 SHA256SUMS list.'],
   empty:['没有读到文件。请检查是否选到了空文件夹或空清单。','No files found. Check for an empty folder or list.'],
   sumLine:['清单每行需要 64 位 SHA-256、两个空格和相对路径。','Use a 64-digit SHA-256 value, two spaces and a relative path per line.'],
   path:['仅支持相对路径。用 / 分隔，去掉 ..、控制字符或反斜杠。每条最多 1,500 个字符、64 层。','Use relative paths with / and no .., controls or backslashes. Max 1,500 characters and 64 levels.'],
   many:['每边最多 20,000 个文件。请按子目录核对。','Up to 20,000 files per side. Try one subfolder at a time.'],
   long:['所有路径合计最多 300 万字符。请分批核对。','Use up to 3 million path characters per side. Compare smaller sets.'],
   length:['大小字段异常。请重新生成清单。','Invalid file size. Please recreate the list.'],
   folder:['未读到一致的相对路径。请只选一个顶层文件夹，或改用多选文件。','Relative paths are unavailable. Choose one top folder or use Files instead.'],
   duplicate:['有重复路径。多选文件会忽略目录，请改选文件夹或核对清单。','Duplicate path. Files mode drops folders. Select a folder or check the list.'],
   nested:['同一路径同时是文件和目录。请检查清单。','A path is both a file and a folder in this list. Check the entries.'],
   digest:['文件摘要不完整，请重新生成清单。','Missing or invalid SHA-256. Please recreate the list.'],
   conflict:['相同摘要对应了不同大小，请检查清单来源并重扫。','Different sizes for the same digest. Check both lists and rescan.'],
   partial:['有文件未读到。请先保存 JSON 记录。','Some files could not be read. Save JSON to keep the record.'],
   none:['请勾选要放入补拷包的路径。','Select the missing paths you want.'],
   selection:['补拷包只允许可读且无路径风险的缺失项。','Only readable, missing paths without warnings can go in this ZIP.'],
   source:['请在 A 重新选择原始文件。清单不含原件。','Reselect original files on A. Lists do not contain the files.'],
   zipSize:['一次最多 2,000 项、256 MiB。请分批勾选。','Choose a smaller set. Up to 2,000 files and 256 MiB per ZIP.'],
   zip:['无法打包。请检查路径兼容性及可用空间。','Unable to pack. Check paths and available space.'],
   changed:['原文件有变动或已不可读。没有生成补拷包，请重新选择 A。','Source bytes changed or became unreadable. No ZIP made. Select A again.'],
   read:['读取失败。请确认文件仍然可用。','Could not read that file. Check that it is still available.']
 };
 const btn=(id,label,cls='',attrs='')=>'<button type="button" '+(id?'id="'+id+'" ':'')+'class="'+cls+'" '+attrs+'>'+label+'</button>';
 const row=(s,cls='row wrap')=>'<div class="'+cls+'">'+s+'</div>';
 const between=s=>row(s,'between wrap');
 const note=(s,cls='hint')=>'<p class="'+cls+'">'+s+'</p>';
 const field=(label,body)=>'<label class="field"><span>'+label+'</span>'+body+'</label>';
 const state=b=>'aria-pressed="'+!!b+'"';
 const disabled=b=>b?'disabled':'';
 const text=s=>h(CopyList.visible(s));
 function choices(value,list){
   return list.map(([k,v])=>'<option value="'+h(k)+'" '+(k===value?'selected':'')+'>'+text(v)+'</option>').join('');
 }
 function error(e){
   if(e?.message==='cancel')return;
   const k=Object.hasOwn(words,e?.message)?e.message:'read';
   const el=$(modal.open?'problem':'error');
   el.textContent=(e.at?t('第 '+e.at+' 项 · ','Entry '+e.at+' · '):'')+t(...words[k]);el.hidden=false;el.scrollIntoView({block:'nearest'});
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
 function size(n){
   if(n===null)return t('大小未知','Size unknown');
   let i=0;while(n>=1024&&i<5){n/=1024;i++;}
   return (i?Number(n.toFixed(2)):n)+' '+['B','KiB','MiB','GiB','TiB','PiB'][i];
 }
 const path=value=>'<bdi class="path">'+text(value)+'</bdi>';
 const files=n=>t(n+' 个文件',n+(n===1?' file':' files'));
 return {en,t,language,path,size,files,btn,row,between,note,field,state,disabled,text,choices,clear,error,ready,on,show,close};
})();
