'use strict';
const NoticeUI=(()=>{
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
   $('tabs').setAttribute('aria-label',t('显示范围','Show rows'));
   $('tag').setAttribute('aria-label',t('按内容筛选','Filter by content'));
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
   limit:['每版最多 12 万字符。请选取通知正文，去掉导航等无关内容。','Keep each version under 120,000 characters. Try selecting only the announcement.'],
   rows:['每版最多 900 个非空段落。可关闭按句拆分或截取一部分。','Limit each side to 900 nonempty rows. Turn off sentence splitting or use an excerpt.'],
   both:['请分别放入原版和新版。只有一份时可以先把它存成文本。','Add both versions to compare. You can save a single copy for later.'],
   encoded:['读不到纯文本。请另存为 UTF-8，或直接粘贴文字。','Cannot read this text. Save it as UTF-8 or paste the text.'],
   format:['请用 TXT、MD 或 HTML。Word 或 PDF 可直接复制正文，附件本身可到「核对附件」比较。','Use TXT, MD or HTML. Copy text from a Word file or PDF. Use Check files to compare the files themselves.'],
   html:['网页过大或层级太深。请只复制通知正文，或改用纯文本。','The page is too large or too deeply nested. Select less text or use plain text.'],
   empty:['没有读到正文。请检查文件或复制的范围。','No text found. Check the file or selection.'],
   pair:['请选择至少一行。','Choose at least one row.'],
   memo:['行动提醒限 280 字。','Use up to 280 characters per action.'],
   project:['核对记录不完整。请用本工具导出的原始 JSON。','Cannot read this comparison. Use an original Notice Diff JSON file.'],
   large:['记录过大，请减少内容再保存。','Use a shorter announcement before saving.'],
   files:['请在两侧各选一份附件。','Select one file on each side.'],
   huge:['相同大小的附件每份限 256 MiB。','Files of equal size can be compared up to 256 MiB each.'],
   truncated:['读取时文件长度发生变化，请重新选择。','The file length changed during reading. Select both files again.'],
   read:['读取失败。请确认文件仍然可用。','Could not read that file. Check that it is still available.']
 };
 const btn=(id,label,cls='',attrs='')=>'<button type="button" '+(id?'id="'+id+'" ':'')+'class="'+cls+'" '+attrs+'>'+label+'</button>';
 const row=(s,cls='row wrap')=>'<div class="'+cls+'">'+s+'</div>';
 const between=s=>row(s,'between wrap');
 const note=(s,cls='hint')=>'<p class="'+cls+'">'+s+'</p>';
 const field=(label,body)=>'<label class="field"><span>'+label+'</span>'+body+'</label>';
 const state=b=>'aria-pressed="'+!!b+'"';
 const disabled=b=>b?'disabled':'';
 const text=s=>h(NoticeRead.visible(s));
 function choices(value,list){
   return list.map(([k,v])=>'<option value="'+h(k)+'" '+(k===value?'selected':'')+'>'+text(v)+'</option>').join('');
 }
 function error(e){
   if(e?.message==='cancel')return;
   const k=Object.hasOwn(words,e?.message)?e.message:'read';
   const el=$(modal.open?'problem':'error');
   el.textContent=t(...words[k]);el.hidden=false;el.scrollIntoView({block:'nearest'});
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
