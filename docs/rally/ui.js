'use strict';
const RallyUI=(()=>{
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
  state:['这份记录不完整或内容不一致。请选择本工具导出的备份。','This history is incomplete or inconsistent. Choose a saved Doubles Queue file.'],
  capacity:['一次活动最多 48 人，请至少添加一人。','Add at least one player. Up to 48 people per session.'],
  roster:['请缩短名单，每行一人。','Use a shorter list, one player per line.'],
  name:['每人用 1–18 个字符的昵称或代号，不能有隐藏控制符。','Use a nickname or code of 1–18 characters without hidden controls.'],
  duplicate:['昵称有重名，请加上编号区分。','Names must be unique. Try adding a number.'],
  level:['昵称后可用一个 Tab 加上 1、2 或 3，或只填昵称。','Use a name alone or add one tab followed by 1, 2 or 3.'],
  courts:['活动支持 1–6 块场地。','Use 1–6 courts.'],
  occupied:['场地已停用或正在比赛。','This court is closed or already active.'],
  empty:['这块场地还没有开场。','There is no active game here.'],
  live:['请在比赛结束时为场上的人选择休息。','Select a break for an active player when the game ends.'],
  team:['候场顺序发生了变化，请重选搭配。','The queue changed. Choose a lineup again.'],
  score:['比分可以都不填，或两边都填 0–99 的整数。','Leave both scores blank or enter two whole numbers from 0 to 99.'],
  time:['请核对时间。单次活动最长 7 天。','Check the clock. A session can run for seven days.'],
  actions:['已经记录了 1200 次操作。请导出记录，另开一场。','At most 1,200 actions per session. Save a copy and start a new session.'],
  changed:['本机备份已被其他页面修改。请先下载当前 JSON，再刷新核对。','The local copy changed in another tab. Save the current JSON before reloading to review.'],
  storage:['浏览器未允许保存，请下载 JSON 备份。','Browser storage is unavailable. Save a JSON backup.'],
  read:['操作没有完成，请检查输入或备份文件。','Check your input or backup and try again.']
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
   const where=e?.line?t('第 '+e.line+' 行 · ','Line '+e.line+' · '):'';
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
