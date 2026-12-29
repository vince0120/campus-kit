'use strict';
const MendUI=(()=>{
 const {$,h,toast}=Kit,{t,error}=MendWords;
 const modal=$('modal'),busy=$('busy');
 const btn=(id,label,cls='',attrs='')=>'<button type="button" '+(id?'id="'+id+'" ':'')+'class="'+cls+'" '+attrs+'>'+label+'</button>';
 const row=(content,cls='row wrap')=>'<div class="'+cls+'">'+content+'</div>';
 const between=body=>row(body,'between wrap');
 const note=(body,cls='hint')=>'<p class="'+cls+'">'+body+'</p>';
 const field=(name,body)=>'<label class="field"><span>'+name+'</span>'+body+'</label>';
 const input=(id,value,more='')=>'<input id="'+id+'" autocomplete="off" value="'+h(value)+'" '+more+'>';
 const check=(id,name,checked=false)=>'<label class="agree"><input type="checkbox" id="'+id+'" '+(checked?'checked':'')+'><span>'+name+'</span></label>';
 const seconds=ms=>(ms/1000).toFixed(3).replace(/\.?0+$/,'')+' s';
 const signed=v=>v>0?'+'+v:String(v).replace('-','−');
 const state=b=>'aria-pressed="'+!!b+'"';
 const enable=b=>b?'':'disabled';
 const revoke=el=>{
   if(!el)return;
   const url=el.getAttribute('src');
   if(!url)return;
   el.pause();el.removeAttribute('src');el.load();
   URL.revokeObjectURL(url);
 };
 let op;
 function bad(e){
   if(e?.name==='AbortError'||e?.message==='cancel')return;
   const target=$(modal.open?'problem':'error');
   target.hidden=false;target.textContent=error(e);
   target.scrollIntoView({block:'nearest'});
 }
 function clear(){$('problem').hidden=$('error').hidden=true;}
 function ready(fn){
   return (...args)=>{
     clear();
     try{
       const ret=fn(...args);
       if(ret?.catch)ret.catch(bad);
     }catch(e){bad(e);}
   };
 }
 function on(id,fn,kind='click'){if($(id))$(id)['on'+kind]=ready(fn);}
 function show(title,content,actions=''){
   clear();
   $('preview').pause();
   revoke($('probe'));
   $('title').textContent=title;
   $('content').innerHTML=content;
   $('bottom').innerHTML=actions;$('bottom').hidden=!actions;
   if(!modal.open)modal.showModal();
   modal.scrollTop=0;
 }
 modal.addEventListener('close',()=>{if(!modal.open)revoke($('probe'));});
 on('close',()=>modal.close());
 function cancel(){op?.abort();}
 busy.oncancel=e=>{e.preventDefault();cancel();};
 on('cancel',cancel);
 async function task(label,run){
   if(op)return;
   op=new AbortController();
   const {signal}=op;
   $('status').textContent=label;$('progress').removeAttribute('value');
   busy.showModal();
   const progress=v=>{$('progress').value=v;};
   try{const result=await run(signal,progress);if(!signal.aborted)return result;}
   catch(e){if(!signal.aborted)throw e;toast(t('已取消','Canceled'));}
   finally{op=null;busy.close();}
 }
 function play(el,blob){
   revoke(el);
   el.src=URL.createObjectURL(blob);
   el.play().catch(()=>{if(el.paused&&el.src.startsWith('blob:'))toast(t('点播放器继续试听','Press play to listen'));});
 }
 return {btn,row,between,note,field,input,check,seconds,signed,state,enable,revoke,bad,ready,on,show,task,play};
})();
