'use strict';
const LineUI=(()=>{
 const {$,h}=Kit,{error}=LineWords,modal=$('modal');
 const btn=(id,label,cls='',attrs='')=>'<button type="button" '+(id?'id="'+id+'" ':'')+'class="'+cls+'" '+attrs+'>'+label+'</button>';
 const row=(s,cls='row wrap')=>'<div class="'+cls+'">'+s+'</div>';
 const between=s=>row(s,'between wrap');
 const tag=s=>'<b class="tag">'+s+'</b>';
 const note=(body,cls='hint')=>'<p class="'+cls+'">'+body+'</p>';
 const field=(name,body)=>'<label class="field"><span>'+name+'</span>'+body+'</label>';
 const input=(id,value,max=80)=>'<input id="'+id+'" autocomplete="off" value="'+h(value)+'" maxlength="'+max+'">';
 const select=(id,value,list)=>'<select id="'+id+'">'+list.map(([k,v])=>
   '<option value="'+h(k)+'" '+(value===k?'selected':'')+'>'+h(v)+'</option>').join('')+'</select>';
 const state=b=>'aria-pressed="'+!!b+'"';
 const enable=b=>b?'':'disabled';
 function bad(e){
   const el=$(modal.open?'problem':'error');
   el.hidden=false;el.textContent=error(e);
   el.scrollIntoView({block:'nearest'});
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
 function show(title,content,actions='',cls=''){
   clear();modal.className=cls;
   $('title').textContent=title;
   $('content').innerHTML=content;
   $('bottom').innerHTML=actions;$('bottom').hidden=!actions;
   if(!modal.open)modal.showModal();
   modal.scrollTop=0;
 }
 on('close',()=>modal.close());
 return {btn,row,between,tag,note,field,input,select,state,enable,on,show,ready};
})();
