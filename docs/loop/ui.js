'use strict';
const LoopUI=(()=>{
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
   title:['标题请写 1–42 个字符。','Use 1–42 characters for the title.'],
   q:['题目请写 1–180 个字符。','Use 1–180 characters for the question.'],
   a:['答案请写 1–36 个字符。','Use 1–36 characters for the answer.'],
   why:['解析最多 220 个字符。','Keep the explanation within 220 characters.'],
   control:['请去掉隐藏字符、换行或控制符。','Remove hidden characters, line breaks or controls.'],
   format:['请用本工具保存的 JSON 题组。','Choose a set saved as JSON by this tool.'],
   order:['路线有重复或缺号。请重新导入。','Duplicate or missing stops. Import a complete route.'],
   cols:['每行需要 2 或 3 列，用 Tab 分隔。','Use two or three tab-separated columns per row.'],
   count:['请给出 3–24 道题，不含表头。','Use 3–24 questions without a header.'],
   limit:['输入过长。每次最多 65,536 个字符。','Use up to 65,536 characters at a time.'],
   size:['请选择一份不超过 128 KiB 的 JSON。','Select a JSON file up to 128 KiB.'],
   repeatQuestion:['题目重复。请改写其中一道。','Duplicate question. Edit one of the two.'],
   repeatAnswer:['答案重复。请换题或把单位写清。','Duplicate answer. Change the question or clarify the unit.'],
   duplicate:['两站用了同一条答案。先检查抄写和缺条。','Two stops share one answer. Check the strips and your transcription.'],
   unknown:['这一条不在当前答案中，请核对文字和题组。','Unknown strip. Check its spelling and the active set.'],
   labels:['请按站号顺序，每站填写一行答案。','Enter one answer per stop in number order.'],
   start:['起点超出当前站号范围。','Choose a valid starting stop.'],
   groups:['组数请填 1–48 的整数。','Use a whole number of groups from 1 to 48.'],
   round:['轮次请用 1–9999 的整数。','Use an integer round from 1 to 9999.'],
   preset:['自编题组只支持保存到本机。','Only local saves are available for custom sets.'],
   fit:['内容放不下。请缩短该题、解析或标题，再试一次。','Text did not fit. Shorten the question, explanation or title and try again.'],
   trace:['请按顺序写站号，用空格、逗号或箭头分隔。','Enter stop numbers separated by spaces, commas or arrows.'],
   export:['保存失败。请检查剩余空间后再试。','Cannot save. Check free space and try again.'],
   read:['请检查输入，或重新打开离线版。','Check the input or reopen the offline file.']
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
   const where=e?.at?[e.first,e.at].filter(Boolean).join(' / ')+' · ':'';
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
