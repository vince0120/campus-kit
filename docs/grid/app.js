'use strict';
(()=>{
 const {$,h,icon,toast,randomId}=Kit,W=GridWords,G=GridDetector,M=GridModel,F=ScanFiles,R=AuditRules;
 const {t,button:btn,hint,reason,weekday,periods}=W;
 const s={canvas:null,demo:false,cards:[],scale:null,settings:null,i:0,tab:0,dirty:false,zoom:1,hide:false,
   reminder:'',starts:{},week:1,lang:W.en?'eng':'chi_sim'};
 let task=null,engine=null,drawing='',drag=null,cleanup=null;
 const active=()=>s.cards[s.i];
 const invalid=()=>{s.dirty=true;};
 const context={s,active,choose,invalid,dialog,close,notice,refresh,render,step,add,dispose:f=>{cleanup=f;}};
 const review=context.review=GridReview(context),dates=context.dates=GridDates(context);
 function notice(msg){
   const el=$($('box').open?'notice':'error');
   el.hidden=!msg;el.textContent=msg;
   if(msg)el.scrollIntoView({block:'nearest'});
 }
 function clearPane(){
   cleanup?.();cleanup=null;$('pane').oninput=null;$('pane').replaceChildren();
 }
 function close(){
   if($('box').open)$('box').close();
   clearPane();
 }
 function dialog(title,body,cls=''){
   clearPane();$('boxTitle').textContent=title;$('notice').hidden=true;
   $('pane').innerHTML=body;$('box').className=cls;$('box').showModal();$('box').scrollTop=0;
 }
 $('box').addEventListener('cancel',clearPane);
 $('close').onclick=close;
 $('help').onclick=()=>dialog(t('使用说明','Guide'),W.guide(),'wide');
 function guard(fn){
   return async e=>{
     if(task)return;
     notice('');
     try{await fn(e);}catch(err){notice(reason(err));}
   };
 }
 function markStep(){
   const kept=s.cards.filter(c=>!c.ignore),verified=kept.filter(c=>c.checked).length;
   const labels=[t('核对课块','Review'),t('学校作息','Schedule'),t('预览导出','Calendar')];
   const tips=[verified+' / '+kept.length,s.settings.confirmed?t('已确认','Set'):t('待确认','Check'),
     s.settings.mode==='one'?t('单周','One week'):t('学期','Term')];
   $('steps').innerHTML=labels.map((v,i)=>'<button data-do="step" data-value="'+i+'" '+(s.tab===i?'aria-current="step"':'')+'>'+
     '<i>'+(i===0&&kept.length&&verified===kept.length||i===1&&s.settings.confirmed?'✓':(i+1))+'</i><strong>'+v+
     '</strong><small>'+tips[i]+'</small></button>').join('');
   $('allCards').textContent=t('课程清单','List')+' · '+s.cards.length+' ↗';
 }
 const rect=b=>'left:'+100*b.x+'%;top:'+100*b.y+'%;width:'+100*b.w+'%;height:'+100*b.h+'%';
 function overlay(){
   $('shotTitle').textContent=s.demo?t('原图 · 第 3 周','Image · Week 3'):t('原图','Screenshot');
   $('targets').hidden=s.hide;
   const repeats=new Map();
   $('targets').innerHTML=s.cards.map((c,i)=>{
     if(!c.box)return '';
     const b=c.box,style=rect(b),count=repeats.get(style)||0;
     repeats.set(style,count+1);
     const on=s.tab===0&&i===s.i;
     const text=[i+1,c.title,weekday(c.day),periods(c),review.status(c)].join(' ');
     return '<button class="target '+(c.ignore?'skip':c.checked?'ok':'pending')+(on?' selected':'')+
       '" style="'+style+';--copy:'+Math.min(2,count)+'" data-do="choose" data-value="'+i+
       '" aria-label="'+h(text)+'" aria-pressed="'+on+'"><span>'+(c.ignore?'−':c.checked?'✓':i+1)+'</span></button>';
   }).join('');
   $('plain').textContent=s.hide?t('显示编号','Show marks'):t('隐藏编号','Hide marks');
   $('plain').setAttribute('aria-pressed',String(s.hide));
   $('map').disabled=!active()?.box||!!active()?.ignore;
   $('zoom').textContent=s.zoom+'×';$('mat').style.setProperty('--scale',s.zoom);
   $('paper').style.setProperty('--aspect',s.canvas.width/s.canvas.height);
   $('addBox').className=drawing?'soft':'';
   $('addBox').textContent=drawing?t('取消框选','Cancel'):t('＋ 框一门','+ Draw box');
   $('drawing').hidden=!drawing;
   $('drawing').textContent=(drawing==='replace'?t('重框会保留已填信息，更新图像和识别行。','Redraw keeps your fields and updates the source. '):'')+
     t('拖框选中一门课。','Draw around one class.');
   $('paper').classList.toggle('drawing',!!drawing);
 }
 function center(){
   const v=$('surface'),el=$('targets').querySelector('.selected');
   if(!el||s.zoom===1)return;
   requestAnimationFrame(()=>{
     if(!el.isConnected)return;
     const p=v.getBoundingClientRect(),a=el.getBoundingClientRect();
     v.scrollTop+=a.top-p.top-(p.height-a.height)/2;
     v.scrollLeft+=a.left-p.left-(p.width-a.width)/2;
   });
 }
 function refresh(){
   if(!s.canvas)return;
   markStep();overlay();
 }
 function render(){
   if(!s.canvas)return;
   $('demo').hidden=!s.demo;$('desk').hidden=false;
   $('desk').setAttribute('data-view',s.tab);
   refresh();
   if(s.tab===0)review.form();else if(s.tab===1)dates.setup();else dates.preview();
 }
 function resetDrawing(){
   drawing='';drag=null;$('rubber').hidden=true;
 }
 function step(n,jump=true){
   resetDrawing();s.tab=n;render();
   if(jump&&matchMedia('(max-width:860px)').matches)$('panel').scrollIntoView({block:'start'});
 }
 function choose(i,jump=true){
   if(i<0||i>=s.cards.length)i=0;
   s.i=i;s.hide=false;step(0,jump);center();
 }
 function add(c){
   R.check(s.cards.length<M.MAX,'limit');s.cards.push(c);invalid();choose(s.cards.length-1);
 }
 function empty(box=null){
   const guess=box&&s.scale?G.locate(box,s.scale):{day:null,first:null,last:null,loose:true};
   return {id:randomId(),box,lines:[],alternative:'',title:'',room:'',when:'',weeks:'',fixed:false,checked:false,ignore:false,...guess};
 }
 function manual(){
   close();add(empty());$('title').focus();
 }
 function progress(msg,i=0,n=0){
   $('status').textContent=msg+(n?' · '+i+' / '+n:'');
   if(n){$('progress').max=n;$('progress').value=i;}
   else $('progress').removeAttribute('value');
 }
 async function work(fn){
   if(task)return;
   close();notice('');task=new AbortController();
   $('desk').inert=$('actions').inert=true;$('help').disabled=true;
   $('busy').hidden=false;$('busy').scrollIntoView({block:'nearest'});
   $('desk').setAttribute('aria-busy','true');
   try{await fn(task.signal);}
   catch(err){
     if(task.signal.aborted||err?.code==='cancel')toast(t('已停止，保留已读结果。','Stopped. Completed readings kept.'));
     else notice(reason(err));
   }finally{
     engine?.close();engine=null;task=null;
     $('desk').inert=$('actions').inert=false;$('help').disabled=false;$('busy').hidden=true;
     resetDrawing();render();$('desk').setAttribute('aria-busy','false');
   }
 }
 $('stop').onclick=()=>{task?.abort();engine?.close();};
 async function readAll(cards,signal,keepFields=false){
   if(!cards.length||s.lang==='off')return;
   engine=ScanEngine.start();
   const candidates=[];
   for(const [i,c] of cards.entries()){
     F.active(signal);
     progress(t('正在读取课程','Reading class cards'),i+1,cards.length);
     const lines=await GridRead.read(s.canvas,c.box,engine,s.lang);
     F.active(signal);
     const value=M.suggest(lines);
     c.lines=lines;c.extra=value.extra;c.alternative='';c.checked=false;
     if(!keepFields){
       c.title=value.title;c.room=value.room;c.weeks=value.range;c.fixed=!!value.when;c.when=value.when;
     }
     if(s.lang!=='eng'&&/[\da-z]/i.test(c.room))candidates.push(c);
   }
   // Offer a separate Latin-alphabet reading for alphanumeric rooms.
   // Never overwrite a room that a student has already read or edited.
   for(const [i,c] of candidates.entries()){
     F.active(signal);
     progress(t('复查教室号','Rechecking rooms'),i+1,candidates.length);
     const alt=await GridRead.alternative(s.canvas,c.box,engine,c.lines,c.room);
     F.active(signal);
     if(alt)c.alternative=alt;
   }
 }
 async function open(file=null){
   await work(async signal=>{
     progress(t('正在找课块','Finding class cards'));
     let canvas;
     if(!file)canvas=GridSample.make(W.en);
     else{
       R.check(file.size>0&&file.size<=24*1024*1024,'size');
       let meta;
       try{meta=PhotoFields.parse(await file.arrayBuffer(),true);}catch{throw {code:'format'};}
       canvas=(await F.original({file,meta},0,signal)).canvas;
     }
     F.active(signal);
     let boxes,seed;
     try{
       const w=canvas.width,h=canvas.height;
       R.check(w>=100&&h>=90,'dimensions');
       const pixels=canvas.getContext('2d').getImageData(0,0,w,h);
       boxes=G.boxes(pixels.data,w,h);
       seed=G.infer(boxes,pixels.data,w,h);
     }catch(e){F.free(canvas);throw e;}
     F.free(s.canvas);s.canvas=canvas;
     canvas.setAttribute('aria-label',t('源课表截图','Original timetable image'));
     $('original').replaceChildren(canvas);
     Object.assign(s,{demo:!file,dirty:false,scale:seed?.scale||null,i:0,tab:0,hide:false,zoom:1,week:1,starts:{},
       reminder:'',cards:[],settings:dates.defaults(!file)});
     if(!file)s.lang=W.en?'eng':'chi_sim';
     s.cards=boxes.map(empty);
     $('desk').hidden=true;$('surface').scrollTop=$('surface').scrollLeft=0;
     await readAll(s.cards,signal);
   });
 }

 function requestOpen(file=null){
   if(!s.dirty)return open(file);
   dialog(t('更换课表','Replace timetable'),
     '<p>'+t('换图会清除本页的课程和校对结果。','Replacing the image clears the current classes and edits.')+'</p>'+
     '<div class="actions"><button id="replace" class="primary">'+t('确认更换','Replace')+'</button>'+btn('close',t('先返回','Go back'))+'</div>');
   $('replace').onclick=()=>open(file);
 }
 function ask(files){
   if(files.length!==1){notice(reason({code:'files'}));return;}
   requestOpen(files[0]);
 }
 function scanOptions(){
   const entries=s.cards.filter(c=>c.box&&!c.checked&&!c.ignore);
   const names={eng:'English',chi_sim:t('简体中文','Simplified Chinese'),'chi_sim+eng':t('中英混合','Chinese + English'),off:t('不识字，只找课块','Find boxes only')};
   dialog(t('识别设置','Recognition'),
     W.select('ocrLang',t('图片文字语言','Text on the image'),Object.keys(names),s.lang,k=>names[k])+
     hint(t('保存后用于下一张截图和手动框选。示例会使用界面语言。','Use this for the next image or drawn box. Examples use the interface language.'))+
     '<div class="actions"><button class="primary" id="applyLang">'+t('保存设置','Save setting')+'</button></div>'+
     (entries.length?'<p class="note">'+t('也可以重新识别当前 '+entries.length+' 个待核课块。它们的文字和周次将按新结果填写，请先保留需要的改动。','Reread '+entries.length+' pending cards. This replaces their fields and weeks. Save any edits first.')+'</p>'+
       '<label><input id="rescanAck" type="checkbox"> '+t('我已保留需要的内容','I have saved the changes I need')+'</label><button id="runAgain">'+t('重读待核课块','Reread pending cards')+'</button>':''));
   $('applyLang').onclick=()=>{s.lang=$('ocrLang').value;close();};
   if(entries.length){
     const sync=()=>{$('runAgain').disabled=!$('rescanAck').checked||$('ocrLang').value==='off';};
     $('ocrLang').onchange=$('rescanAck').onchange=sync;sync();
     $('runAgain').onclick=()=>{
       s.lang=$('ocrLang').value;invalid();s.tab=0;s.i=s.cards.indexOf(entries[0]);
       work(signal=>readAll(entries,signal));
     };
   }
 }
 function startDraw(type){
   if(drawing){resetDrawing();overlay();return;}
   if(type==='new')R.check(s.cards.length<M.MAX,'limit');
   drawing=type;s.hide=false;overlay();
   $('surface').scrollIntoView({block:'nearest'});
 }
 const paper=$('paper');
 function relative(e){
   const b=paper.getBoundingClientRect();
   const unit=x=>Math.max(0,Math.min(1,x));
   return {x:unit((e.clientX-b.left)/b.width),y:unit((e.clientY-b.top)/b.height)};
 }
 function drawn(e){
   const {x,y}=relative(e),a=drag.point;
   return {x:Math.min(x,a.x),y:Math.min(y,a.y),w:Math.abs(x-a.x),h:Math.abs(y-a.y)};
 }
 paper.onpointerdown=e=>{
   if(!drawing||e.button!==0||drag||task)return;
   e.preventDefault();paper.setPointerCapture(e.pointerId);drag={id:e.pointerId,point:relative(e)};
 };
 paper.onpointermove=e=>{
   if(e.pointerId!==drag?.id)return;
   $('rubber').style.cssText=rect(drawn(e));$('rubber').hidden=false;
 };
 paper.onpointerup=guard(async e=>{
   if(e.pointerId!==drag?.id)return;
   const b=drawn(e);drag=null;$('rubber').hidden=true;
   R.check(b.w*s.canvas.width>=20&&b.h*s.canvas.height>=14,'small');
   const replace=drawing==='replace',c=replace?active():empty(b);
   resetDrawing();
   if(replace){c.box=b;c.lines=[];c.checked=false;c.alternative='';c.loose=true;invalid();}
   else add(c);
   await work(signal=>readAll([c],signal,replace));
   choose(s.cards.indexOf(c));
 });
 paper.onlostpointercapture=paper.onpointercancel=e=>{
   if(e.pointerId===drag?.id){drag=null;$('rubber').hidden=true;}
 };
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&drawing){resetDrawing();overlay();}});
 $('plain').onclick=guard(()=>{s.hide=!s.hide;overlay();});
 $('zoom').onclick=guard(()=>{s.zoom=s.zoom===1?1.7:s.zoom===1.7?2.6:1;overlay();center();});
 $('map').onclick=guard(()=>{resetDrawing();overlay();review.align();});
 $('addBox').onclick=guard(()=>startDraw('new'));
 $('allCards').onclick=guard(()=>{resetDrawing();overlay();review.roster();});
 $('manual').onclick=guard(manual);
 $('rescan').onclick=guard(scanOptions);
 $('language').onclick=guard(()=>{
   const same=s.lang===(W.en?'eng':'chi_sim');W.toggle();
   if(same)s.lang=W.en?'eng':'chi_sim';
   render();
 });
 $('sample').onclick=guard(()=>requestOpen());
 $('choose').onclick=()=>{$('file').value='';$('file').click();};
 $('file').onchange=guard(()=>{const files=Array.from($('file').files);if(files.length)ask(files);});
 document.addEventListener('dragover',e=>e.preventDefault());
 document.addEventListener('drop',e=>{
   e.preventDefault();if(task||$('box').open)return;
   const files=Array.from(e.dataTransfer.files);if(files.length)ask(files);
 });
 document.addEventListener('click',e=>{
   const el=e.target.closest('button[data-do]');
   if(!el||el.disabled||task||!el.isConnected)return;
   const {do:key,value}=el.dataset;
   if(['applyMap','generate','resetBells'].includes(key))return;
   guard(()=>{
     switch(key){
       case 'close':close();break;
       case 'step':step(Number(value));break;
       case 'manual':manual();break;
       case 'draw':startDraw('new');break;
       case 'redraw':startDraw('replace');break;
       default:review.actions(key,value);dates.actions(key,value);
     }
   })();
 });
 W.heading();open();
})();
