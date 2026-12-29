'use strict';
(()=>{
 const {$,h,toast}=Kit,{t,en,error}=MendWords;
 const C=MendTracks,L=MendAlign,M=MendMix,P=MendProject,F=MendFiles,A=MendTime,T=CueTiming;
 const {btn,row,between,note,field,input,check,signed,seconds,state,enable,on,task,revoke,play,ready}=MendUI;
 const modal=$('modal'),audio=$('preview');
 let s,challenge=false,answer='',page='found',index=0,expanded=false,badInput=false;
 let audition=null;
 const span=p=>T.clock(p.start)+' – '+T.clock(p.end);
 const track=p=>seconds(p.end-p.start);
 const chosen=p=>s.patch?.start===p.start&&s.patch?.end===p.end;
 const one=(id,text)=>btn(id,text,'link');
 const icon='<svg width="12" height="12" aria-hidden="true" viewBox="0 0 12 12"><path d="M2 1L11 6L2 11Z" fill="currentColor"/></svg>';
 const draw=drag=>{if(s)C.paint($('waves'),{...s,drag});};
 function tick(){
   const el=$('needle');
   if(!audition||audio.ended||!s){el.hidden=true;return;}
   const v=s.view,t=audition.at+1000*audio.currentTime;
   const pct=(t-v.start)*100/(v.end-v.start);
   el.hidden=pct<0||pct>100;
   if(!el.hidden)el.style.left=pct+'%';
   if(!audio.paused)requestAnimationFrame(tick);
 }
 audio.onplay=tick;audio.onseeked=()=>{if(audio.paused)tick();};
 audio.onended=()=>{$('needle').hidden=true;};
 function off(){
   audition=null;
   revoke(audio);
   $('needle').hidden=$('watch').hidden=true;
   for(const id of ['listenA','listenB','listenMix'])$(id).setAttribute('aria-pressed','false');
 }
 async function listen(which,id){
   const p=read();
   const opts=M.audition(s.a,s.b,s.map,p,which,P.others(s));
   off();
   const run=signal=>M.render(s.a,s.b,s.map,opts.patches,{...opts,signal});
   const result=await task(t('正在准备试听','Preparing preview'),run);
   if(!result)return;
   audition={at:opts.start};
   $(id).setAttribute('aria-pressed','true');
   const label=which==='b'?t('备份 · 原音量','Backup · original level'):which==='mix'?t('加入后的效果','Patched preview'):t('主录音','Original');
   $('watch').textContent=label+' · A '+span(opts)+(result.clipped?t(' · 出现削波，请降低增益',' · Clipping. Lower the gain.'):'');
   $('watch').hidden=false;
   play(audio,result.blob);
 }
 function header(){
   const n=s.automatic.anchors.filter(v=>v.used).length;
   const text=s.sample?t('单摆示例','Example'):t('本地录音','Your tracks');
   $('source').textContent=text+' · '+C.stamp(s.a.duration);
   $('source').title=s.names.join(' / ');
   const tag=s.points?s.points.length+t(' 对手动标记',' manual pair(s)'):n+t(' 处吻合',' matches');
   $('sync').textContent=s.map?tag+'  ·  '+A.when(s.map,s.a,s.b):t('先手动对齐','Needs manual sync');
   $('export').disabled=!s.map;
   $('quiz').hidden=!s.sample;
   $('quiz').setAttribute('aria-pressed',String(challenge));
   $('monitor').hidden=!s.map;
   $('panels').hidden=!s.map;
   $('wait').hidden=!!s.map;
   $('sheet').disabled=!s.map;
   if(!s.map){
     $('wait').innerHTML='<h2>'+t('暂时对不上','No reliable match')+'</h2>'+note(A.reason(s.automatic.why)+' '+
       t('请先找两份里都能听到的同一声。','Pick a sound present in both recordings.'))+
       row(btn('manual',t('手动标记时间','Mark a sound'),'primary')+
       (s.history.length?one('undo',t('撤销','Undo')):''));
     on('manual',align);on('undo',undo);
   }
 }
 function controls(){
   const width=s.view.end-s.view.start;
   $('more').disabled=width<=500;$('less').disabled=width>=s.a.duration;
   $('all').disabled=width>=s.a.duration;
   $('focus').disabled=!s.patch;
   $('selection').textContent=s.patch?'A   '+span(s.patch)+'  ·  '+track(s.patch):t('横轴跟随主录音','A is the reference clock');
   draw();
   if(audio.paused)tick();
 }
 function zoom(factor){
   const mid=s.patch?(s.patch.start+s.patch.end)/2:(s.view.start+s.view.end)/2;
   P.center(s,mid,(s.view.end-s.view.start)*factor);controls();
 }
 function align(){
   A.align(s,apply);
 }
 function apply(map,points,patches=[]){
   P.change(s,map,points,patches);
   page=patches.length?'saved':'found';index=0;challenge=false;
   modal.close();render();
 }
 function quiz(){
   const box=$('challenge');box.hidden=!challenge||!s.sample;
   if(box.hidden)return;
   const q=t('十个完整周期，计时器读了几秒？','How many seconds for ten full cycles?');
   const done=answer==='16';
   const why=done?t('听到了 sixteen seconds。十个周期 16 秒，一个周期才是 1.6 秒。','“Sixteen seconds” covers all ten cycles. Only one cycle is 1.6 s.'):
     answer?t('再听一次备份，注意问的是总时长。','Listen to the backup again. We need the total.'):
     t('先听主录音，再听备份。计数和时间别弄反。','Listen to A, then B. The count and the time differ.');
   box.innerHTML=between('<h2>'+q+'</h2>'+row(['10','1.6','16'].map((v,i)=>btn('choice'+i,v+' s',done&&v===answer?'primary':'',state(answer===v))).join('')))+
     between(note(why,done?'correct':'hint')+one('endQuiz',t('收起挑战','Close quiz')));
   ['10','1.6','16'].forEach((v,i)=>on('choice'+i,()=>{answer=v;quiz();$('choice'+i).focus();}));
   on('endQuiz',()=>{challenge=false;quiz();header();});
 }
 function startQuiz(){
   if(challenge){challenge=false;quiz();header();return;}
   const row=s.saved.find(p=>p.start<26600&&p.end>26600);
   if(row)P.edit(s,row,row);
   else P.select(s,{start:24720,end:28120});
   challenge=true;answer='';P.focus(s,10000);render();
 }
 function read(){
   const num=id=>{
     const value=$(id).value.trim();
     if(!/^[+-]?\d+$/.test(value))throw Error('adjust');
     return Number(value);
   };
   return {start:T.time($('start').value),end:T.time($('end').value),trim:num('trim'),
     gain:num('gain'),fade:num('fade'),channel:$('channel').value};
 }
 function feedback(typing=false){
   const old=s.editing;
   let message='';
   badInput=false;
   try{
     if(typing){
       const draft=read();
       M.validate(s.a,s.b,s.map,draft);
       s.patch=draft;s.edited=true;
     }
     P.draft(s);
   }catch(e){badInput=true;message=error(e);}
   $('invalid').hidden=!message;
   $('invalid').textContent=message;
   $('commit').disabled=badInput||P.same(s.patch,old);
   for(const id of ['listenA','listenB','listenMix'])$(id).disabled=badInput;
   const q=s.patch,b=t=>Math.round(M.clock(s.map,t,q));
   $('selectionLength').textContent=track(q);
   $('target').textContent='B   '+T.clock(b(q.start))+' – '+T.clock(b(q.end));
   $('target').hidden=badInput;
   const auto=s.automatic,edge=!s.points&&(q.start<auto.first||q.end>auto.last);
   $('boundary').hidden=badInput||!(edge||auto.extended&&!s.points);
   if(typing){
     off();
     if(!badInput){P.focus(s);queue();}
     controls();
   }
 }
 function editor(){
   const p=s.patch,options=M.modes(s.a,s.b);
   const mode=k=>({mono:t('单声道','Mono'),pair:t('左右对应','Stereo pair'),left:t('取左声道','Left only'),right:t('取右声道','Right only')})[k];
   const num=(name,id,value,min,max)=>field(name,input(id,value,'type="number" step="1" min="'+min+'" max="'+max+'"'));
   const gain=M.gainHint(s.a,s.b);
   const side='<select id="channel" '+enable(options.length>1)+'>'+options.map(k=>'<option value="'+k+'" '+(p.channel===k?'selected':'')+'>'+mode(k)+'</option>').join('')+'</select>';
   const level=t('微调和音量','Timing and level');
   const title=s.editing?t('编辑已选片段','Edit saved patch'):t('选一句补回','Patch selection');
   const remove=s.editing?btn('remove',t('移除','Remove'),'link danger'):'';
   $('editor').innerHTML=between('<h2>'+title+'</h2><b id="selectionLength" class="tag"></b>')+
     row(field(t('A 开始','A start'),input('start',T.clock(p.start)))+field(t('A 结束','A end'),input('end',T.clock(p.end))),'points')+
     note('','hint target')+
     '<details id="adjust" '+(expanded?'open':'')+'><summary>'+level+'</summary>'+
       row(num(t('B 微调 · 毫秒','B trim · ms'),'trim',p.trim,-3000,3000)+num(t('B 增益 · dB','B gain · dB'),'gain',p.gain,-24,12)+
       num(t('两端各淡化 · 毫秒','Each fade · ms'),'fade',p.fade,0,400)+field(t('取音声道','B channel'),side),'points')+
       row(btn('quieter','−10 ms')+btn('later','+10 ms')+btn('hint',t('估计增益 ','Gain hint ')+signed(gain)+' dB','soft'))+
       note(t('微调为正会从 B 更晚处取音。增益按两份录音中较响处估计，请先试听。','Positive trim reads later in B. Gain uses louder moments across both tracks. Listen first.'))+
     '</details>'+
     '<p id="boundary" class="hint amber" hidden>'+t('选区在吻合点外或证据较弱，请仔细核对。','Outside matched sounds or using weaker evidence. Check by ear.')+'</p>'+
     '<p id="invalid" class="error" role="alert" hidden></p>'+
     row(btn('commit',s.editing?t('更新这段','Update patch'):t('加入成品','Save patch'),'primary')+
       remove+btn('undo',t('撤销','Undo'),'link',enable(s.history.length)));
   document.querySelector('#editor .target').id='target';
   $('adjust').ontoggle=()=>{expanded=$('adjust').open;};
   for(const id of ['start','end','trim','gain','fade','channel'])on(id,()=>feedback(true),id==='channel'?'change':'input');
   for(const [id,n] of [['quieter',-10],['later',10]])on(id,()=>{$('trim').value=(Number($('trim').value)||0)+n;feedback(true);});
   on('hint',()=>{$('gain').value=gain;feedback(true);});
   on('commit',()=>{
     s.patch=read();P.commit(s);
     page='saved';index=Math.floor(s.saved.indexOf(s.editing)/5);
     render();toast(t('已加入成品，原录音未改动','Saved. Original audio untouched.'));
   });
   on('undo',undo);
   on('remove',()=>{P.remove(s,s.editing);page='found';index=0;render();});
   feedback();
 }
 function queue(){
   const saved=page==='saved',all=saved?s.saved:s.candidates;
   index=Math.max(0,Math.min(index,Math.ceil(all.length/5)-1));
   const visible=all.slice(index*5,index*5+5);
   const tab=btn('found',t('待试听','Review')+' · '+s.candidates.length,'',state(!saved))+
     btn('saved',t('成品','Saved')+' · '+s.saved.length,'',state(saved));
   const rows=visible.map((p,i)=>{
     const n=String(index*5+i+1).padStart(2,'0');
     return btn('part'+i,'<span class="number">'+n+'</span><span>'+span(p)+'</span><strong>'+track(p)+'</strong>',
       'part',state(chosen(p)));
   }).join('');
   const empty=saved?t('在选区点「加入成品」，这里会列出每次替换。','Press Save patch to include a selection.'):
     t('没有其他建议。可直接在波形上拖选。','No further suggestions. Drag a range on the waveform.');
   const pages=all.length>5?row(btn('prev',t('上一页','Previous'),'link',enable(index>0))+
     (index+1)+' / '+Math.ceil(all.length/5)+btn('next',t('下一页','Next'),'link',enable(index*5+5<all.length))):'';
   $('list').innerHTML=between(row(tab,'tabs')+
     (saved?'<b>'+seconds(all.reduce((n,p)=>n+p.end-p.start,0))+'</b>':check('soft',t('含轻声','Soft mode'),s.soft)))+
     (saved?note(t('按主录音时间排序。选中一段可再编辑或移除。','In timeline order. Select to edit or remove.')):
      note(s.soft?t('包含微弱背景声，误报会增加。','Includes quieter sounds. Expect more false alarms.'):
       t('A 近乎静音、B 有声音。按可听时长排序，可能包含噪声。','A is nearly silent and B has sound. Longest activity first. May include noise.')))+
     (rows?'<div class="segments">'+rows+'</div>':note(empty,'note'))+pages;
   const tabTo=to=>{page=to;index=0;queue();$(to).focus();};
   on('found',()=>tabTo('found'));on('saved',()=>tabTo('saved'));
   on('prev',()=>{index--;queue();});on('next',()=>{index++;queue();});
   on('soft',()=>{
     s.soft=$('soft').checked;index=0;P.refresh(s);
     queue();draw();$('soft').focus();
   },'change');
   visible.forEach((p,i)=>on('part'+i,()=>{
     if(saved)P.edit(s,p,p);else P.select(s,p);
     P.focus(s);challenge=false;render();
     if(innerWidth<760)$('desk').scrollIntoView({block:'start'});
     else $('part'+i)?.focus({preventScroll:true});
   }));
 }
 function undo(){
   if(!s.history.length)return;
   P.undo(s);page=s.editing?'saved':'found';index=0;
   challenge=false;render();toast(t('已撤销','Undone'));
 }
 function render(){
   off();header();quiz();
   if(s.map){editor();queue();}
   controls();
 }
 function load(next,quiz=false){
   s=next;page='found';index=0;expanded=false;challenge=quiz;answer='';
   $('desk').hidden=false;
   if(s.patch&&s.a.duration>120000)P.focus(s,Math.max(30000,2*(s.patch.end-s.patch.start)));
   render();
   $('desk').dataset.ready='yes';
 }
 on('quiz',startQuiz);
 on('language',()=>{MendWords.toggle();if(s)render();});
 on('help',()=>F.help(s));
 on('open',()=>F.choose(s,load));
 on('export',()=>F.output(s,badInput));
 on('sheet',()=>F.sheet(s,apply));
 on('align',align);
 on('less',()=>zoom(2));on('more',()=>zoom(.5));
 on('all',()=>{s.view={start:0,end:s.a.duration};controls();});
 on('focus',()=>{P.focus(s,Math.max(3000,2*(s.patch.end-s.patch.start)+1500));controls();});
 for(const [which,id] of [['a','listenA'],['b','listenB'],['mix','listenMix']]){
   $(id).insertAdjacentHTML('afterbegin',icon);
   on(id,()=>listen(which,id));
 }
 C.bind($('waves'),()=>s,draw,ready((hit,tap)=>{
   P.drag(s,hit,tap);challenge=false;render();
 }));
 new ResizeObserver(()=>draw()).observe($('view'));
 addEventListener('pagehide',()=>{off();revoke($('probe'));});
 ready(async()=>{
   const next=await F.example();
   load(next,new URL(location.href).searchParams.get('listen')==='1');
 })();
})();
