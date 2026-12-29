'use strict';
const QuoteUI=(()=>{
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
   docs:['每次使用 1–6 份资料。','Choose 1–6 sources.'],
   key:['请用文献代号 A–F。','Use the source IDs A–F.'],
   page:['单页文字超过 9 万字符，请拆开处理。','A page exceeds 90,000 characters. Split the source first.'],
   pages:['合计最多 500 页。请使用普通 PDF 或纯文本。','Use ordinary PDFs or plain text, at most 500 pages in total.'],
   chars:['资料太长或文字块过密，请缩小范围。','Too much text or too many fragments. Try a smaller file.'],
   total:['所有 PDF 合计最多 96 MiB。','Up to 96 MiB of PDFs in total.'],
   size:['请选择非空 PDF，每份最多 48 MiB。','Select a nonempty PDF up to 48 MiB.'],
   pdf:['无法读取这份 PDF。请检查文件是否完整、是否需要密码。','Check that this is a complete PDF that opens without a password.'],
   plain:['请粘贴正文，用单独一行 --- 分页。','Paste source text. Use a line of three dashes between pages.'],
   dimensions:['页面尺寸异常。','Unusual page size.'],
   offset:['两项都要填正整数，文件页序需要在范围内。','Enter two positive integers. Use a PDF page in range.'],
   quotes:['粘贴 1–24 行引文，每行一条。','Enter 1–24 quotes, one per line.'],
   cols:['每行一条。出处与引文之间只用一个 Tab。','Use one tab between the optional source and quote.'],
   length:['每条引文 4–460 个字符，不要夹带控制符。','Use 4–460 characters per quote without hidden controls.'],
   address:['出处请写 A 或 A:12 或 A:12-13。','Enter a locator such as A or A:12 or A:12-13.'],
   gap:['每句只支持一处 […]，两边各留至少 4 个字符。','Use one […] at most, with at least four characters on each side.'],
   unknown:['找不到这个代号，请按文献列表核对。','That letter is missing from the source list.'],
   libs:['未能载入本地 PDF 组件。检查连接或下载完整离线版。','Cannot load the PDF reader. Check your connection or use the offline HTML.'],
   read:['这一步未能完成，请检查文件和输入。','Check your files and input, then try again.']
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
