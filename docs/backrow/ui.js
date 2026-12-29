'use strict';
const RowUI=(()=>{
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
   size:['每次请选择一份非空 PDF 或图片，至多 64 MiB。','Select one nonempty PDF or image, up to 64 MiB.'],
   pages:['请用普通 PDF，每份最多 200 页。','Use a standard PDF of up to 200 pages.'],
   image:['请用静态 JPEG、PNG、WebP，至多 3,600 万像素，最长边 12,288 像素。','Use a static JPEG, PNG or WebP up to 36 MP and 12,288 pixels per side.'],
   pdf:['读不到此 PDF，请试试从放映软件重新导出的普通副本。','Cannot open this PDF. Try a normal PDF exported from your slide editor.'],
   dimensions:['页面尺寸异常。请用普通幻灯片或截图。','Unusual dimensions. Try an ordinary slide or screenshot.'],
   dense:['一份最多读取 12 万段文字，请先拆分课件。','Up to 120,000 text runs per file. Please split the deck.'],
   render:['此页无法绘制。请换一页，或将该页另存为截图。','Cannot draw this page. Try another page or a screenshot.'],
   libs:['PDF 组件未能加载，请检查连接或使用离线版。','PDF libraries unavailable. Check the connection or use the offline file.'],
   output:['生成失败。请检查内存和保存空间，或减少选框。','Export failed. Check available memory and disk space or select fewer areas.'],
   areas:['一份讲解稿最多存 20 个选框。可先导出，再移除部分选框。','Save up to 20 areas. Export and remove some to continue.'],
   exportSize:['讲解稿超过 64 MiB。请分批导出。','The export exceeds 64 MiB. Try smaller batches.'],
   box:['请让选框保持在页面内，每边至少占原页的 1.25%。','Keep the box inside the page, with width and height at least 1.25%.'],
   rule:['请让两端刻度都显示在屏幕上，或先取消校准。','Both ends of the ruler need to fit. Try landscape or leave calibration unchecked.'],
   format:['请检查各项数值是否在范围内。','Check the values against the indicated ranges.'],
   read:['无法完成这一步。请检查文件和输入。','Cannot complete this step. Check the file and inputs.']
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
 const fmt=(n,d=1)=>String(Number(n.toFixed(d)));
 const percent=(x,d=1)=>fmt(x*100,d)+'%';
 const metres=x=>fmt(x,2)+t(' 米',' m');
 return {en,t,language,fmt,percent,metres,btn,row,between,note,field,state,disabled,text,choices,clear,error,ready,on,show,close};
})();
