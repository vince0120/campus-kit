'use strict';
(()=>{
 const {$,h,icon,download}=Kit,T=CueTiming,G=GapPlan,W=GapWave,L=GapWords,K=GapKeeps;
 const {t,english}=L,modal=$('modal'),busy=$('busy');
 const btn=(id,text,cls='')=>'<button type="button" id="'+id+'" class="'+cls+'">'+text+'</button>';
 const soft=(id,text)=>btn(id,text,'soft');
 const bind=(id,f)=>{if($(id))$(id).onclick=f;};
 const press=(id,v)=>$(id).setAttribute('aria-pressed',String(v));
 const value=id=>$(id).value;
 const fmt=(n,d=2)=>Number(n.toFixed(d)).toString();
 const seconds=ms=>fmt(ms/1000,3)+t(' 秒',' s');
 const clock=ms=>T.clock(Math.max(0,Math.round(ms))).split('.')[0];
 const time=ms=>T.clock(ms).replace(/(\.\d+?)0+$/,'$1').replace(/\.0$/,'');
 const stamp=ms=>T.clock(ms).replace(/0$/,'');
 const fileSize=n=>fmt(n/1048576,1)+' MiB';
 const number=v=>String(v).padStart(2,'0');
 const glyph=mode=>'<svg width="21" height="21" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="'+
   (mode?'M6 4h4v16H6zm8 0h4v16h-4z':'M6 3.5L21 12 6 20.5z')+'"/></svg>';
 const sampleCues=[
   [360,4680,'Start the clock when the pendulum passes the center.','摆球经过中心时开始计时。'],
   [9420,11990,'Count ten complete cycles.','数十个完整的周期。'],
   [15650,18660,'Same direction, every time.','每次都要沿同一个方向经过。'],
   [24770,28050,'Our clock reads sixteen seconds.','计时器显示十六秒。'],
   [33750,34980,'Divide by ten.','除以十。'],
   [35500,39360,'The period is one point six seconds.','周期是一点六秒。']
 ];
 const sampleDoc=()=>T.parse(sampleCues.map(([a,b,word,zh],i)=>
   (i+1)+'\n'+T.clock(a,true,',')+' --> '+T.clock(b,true,',')+'\n'+word+'\n'+zh).join('\n\n'));
 let src=null,filename='',demo=false,doc=null,notes=[],cfg=G.defaults,result,decisions={},rows=[],map,original;
 let here=0,short=true,tab='gaps',page=0,filter='',riskOnly=false,findCue=()=>[],pending=null,listen=null;
 let history=[],currentCue='',saved=true,kept=[];
 let example=null;
 const player=GapPlayer.create(onTime,endPlay,()=>{stop();fail(Error('play'));});
 const currentMap=()=>listen?.map||(short?map:original);
 const unset=()=>{$('error').hidden=$('warning').hidden=true;};
 function fail(e){
   const target=$(modal.open?'warning':'error');
   target.textContent=L.message(e);target.hidden=false;target.scrollIntoView({block:'nearest'});
 }
 function guarded(fn){
   unset();try{return fn();}catch(e){fail(e);}
 }
 function show(title,body,actions=''){
   stop();unset();
   $('heading').textContent=title;
   $('panel').innerHTML=body;
   $('actions').innerHTML=actions;$('actions').hidden=!actions;
   if(!modal.open)modal.showModal();
   modal.scrollTop=0;
 }
 async function task(title,fn){
   if(pending)return;
   stop();unset();
   const op=pending=new AbortController();
   $('status').textContent=title;$('progress').removeAttribute('value');
   busy.showModal();
   const progress=v=>{$('progress').value=v;};
   try{await fn(op.signal,progress);}
   catch(e){
     if(!op.signal.aborted&&e.name!=='AbortError'){
       busy.close();fail(e);
     }
   }finally{
     if(busy.open)busy.close();pending=null;
   }
 }
 function snapshot(){return {doc,notes,cfg,decisions,kept,here,saved};}
 function record(){
   history.push(snapshot());
   if(history.length>18)history.shift();
   saved=false;
 }
 function analyze(d,c,n){return G.pauses(src.env,src.duration,src.rate,c,G.locks(src.duration,d,n),src.stats);}
 function apply(next,remember=true,move=false){
   const report=next.result||analyze(next.doc,next.cfg,next.notes);
   if(remember)record();
   stop();
   kept=next.kept??kept;
   if(next.decisions===undefined)next.decisions=K.picks(kept,report.items);
   ({doc,notes,cfg,decisions}=next);
   if(next.saved!==undefined)saved=next.saved;
   result=report;here=next.here??here;
   findCue=doc?T.at(doc.cues):()=>[];
   if(move){page=0;riskOnly=false;filter='';}
   render();
 }
 async function load(file=null){
   await task(t('读取录音并检查停顿','Analyzing recording'),async(signal,progress)=>{
     const base=file?await W.fromFile(file,signal):W.int16(GapExample());
     const r=await W.inspect(base,{signal,progress});
     if(signal.aborted)return;
     src=r;original=G.timeline(src.duration,[]);
     filename=file?.name||'';demo=!file;history=[];
     tab='gaps';short=true;here=0;
     $('desk').hidden=false;$('export').disabled=false;
     $('lookupKind').value='source';
     $('lookupTime').value=file?'00:00':'00:35.50';
     const n=demo?[{ms:15820,label:t('计时方向','Direction')},{ms:35500,label:t('周期公式','Period')}]:[];
     apply({doc:demo?sampleDoc():null,notes:n,cfg:G.defaults,decisions:{},kept:[],saved:true},false,true);
     example=demo?{src,map,doc}:null;
     if(modal.open)modal.close();
     $('desk').dataset.ready='yes';
   });
 }
 function stop(){
   player.halt();listen=null;
   if(map)position(true);
 }
 function endPlay(){listen=null;position(true);}
 function onTime(ms){
   const clockMap=currentMap();
   here=clockMap.back(Math.min(ms,clockMap.length)).ms;
   position();
 }
 function position(force=false){
   const q=currentMap(),review=listen?.short??short;
   const v=q.forward(here).ms;
   if(force){
     press('raw',!review);press('short',review);
     $('now').parentElement.title=t('当前时间','Current position');
     $('end').textContent=' / '+time(q.length);
     $('play').innerHTML=glyph(player.playing());
     $('play').setAttribute('aria-label',player.playing()?t('暂停','Pause'):t('播放','Play'));
     $('comparison').hidden=!listen;
     if(listen)$('comparison').textContent=listen.short?t('试听衔接 · 局部','Preview join · excerpt'):t('试听原声 · 局部','Original · excerpt');
   }
   $('now').textContent=clock(v);
   $('seek').value=here;
   $('seek').setAttribute('aria-valuetext',t('原声 ','Original ')+time(here)+t('，精听版 ',', review ')+time(map.forward(here).ms));
   $('needle').style.left=100*here/src.duration+'%';
   const active=findCue(here),idx=doc?G.index(doc.cues,'a',here):-1;
   // Preview the first sentence during a short lead-in, without changing
   // the actual caption times, its padding or the exported subtitle.
   if(!active.length&&idx===-1&&doc?.cues[0]?.a<=500)active.push(0);
   const key=active.join('/')+'|'+idx+'|'+(q.forward(here).cut?'in':'out')+'|'+(here===src.duration);
   if(!force&&currentCue===key)return;
   currentCue=key;
   const line=$('line');
   line.classList.toggle('idle',!active.length);
   line.textContent=active.length?active.map(i=>doc.cues[i].title).join('\n'):
     here===src.duration?t('播放结束','End of recording'):
     q.forward(here).cut?t('精听版将跳过这里，可切回原声试听。','The review skips this part. Switch to Original to listen.'):
     doc?t('此处没有字幕','No caption here'):t('导入字幕可保护对应原声','Add captions to protect spoken sections');
   $('nextCue').disabled=!doc||idx+1>=doc.cues.length;
   $('prevCue').disabled=!doc||idx<0;
 }
 function start(from=here){
   const m=short?map:original;
   if(from>=src.duration)from=0;
   here=from;listen=null;
   player.play(W.renderPlan(src,m),m.forward(from).ms,m.length);
   position(true);
 }
 function move(ms,resume=player.playing()){
   stop();here=Math.min(src.duration,Math.max(0,ms));
   if(resume&&here<src.duration)start();
   else position(true);
 }
 function jump(delta){
   if(!doc)return;
   const pos=G.index(doc.cues,'a',here);
   const i=delta>0?pos+1:pos>0&&here-doc.cues[pos].a<450?pos-1:pos;
   if(doc.cues[i])move(doc.cues[i].a);
 }
 function audition(i,review){
   stop();
   const r=rows[i],m=review?G.timeline(src.duration,[r]):original;
   here=Math.max(0,r.a-1650);
   listen={map:m,short:review};
   const a=m.forward(here).ms,b=m.forward(Math.min(src.duration,r.b+1750)).ms;
   player.play(W.renderPlan(src,m),a,b);
   position(true);
   if(matchMedia('(max-width:800px)').matches)document.querySelector('.player').scrollIntoView({block:'nearest'});
 }
 function draw(){
   if(!src||!map||$('desk').hidden)return;
   const canvas=$('wave'),width=canvas.clientWidth,height=canvas.clientHeight;
   if(width<2||height<2)return;
   const scale=Math.min(3,window.devicePixelRatio||1);
   canvas.width=Math.round(width*scale);canvas.height=Math.round(height*scale);
   const g=canvas.getContext('2d');
   g.scale(scale,scale);
   const x=ms=>width*ms/src.duration,mid=height/2,bar=Math.max(1.7,width/276);
   // Time always runs on the original file, including regions skipped
   // during playback. Note pins and caption bands stay put when editing.
   for(const r of rows){
     const a=x(r.a),b=x(r.b);
     g.fillStyle=r.skip?'#f7b25a30':'#7ee4bd26';g.fillRect(a,2,b-a,height-4);
     g.fillStyle=r.skip?'#ffbe78':'#91eccf';g.fillRect(a,height-4,Math.max(1,b-a),3.5);
     g.fillStyle=r.skip?'#ffbe7877':'#91eccf77';
     g.fillRect(a,2,1,height-6);g.fillRect(b-1,2,1,height-6);
   }
   const top=Math.max(-65,src.stats.peak),base=Math.max(-84,Math.min(-56,src.stats.floor+3));
   const y=v=>Math.min(1,Math.max(0,(v-base)/Math.max(14,top-base)));
   for(let i=0;i<width;i+=bar){
     const a=Math.floor(i/width*src.env.length),b=Math.min(src.env.length,Math.ceil((i+bar)/width*src.env.length));
     let peak=-120,sum=0;
     for(let k=a;k<b;k++){peak=Math.max(peak,src.env[k]);sum+=src.env[k];}
     const amp=Math.max(1,(.65*y(peak)+.35*y(sum/(b-a)))*(mid-9));
     g.fillStyle=amp<2?'#c1e0d785':'#a5f3d2';
     g.fillRect(i,mid-amp,Math.max(1,bar*.65),amp*2);
   }
   g.fillStyle='#c7f6ea80';
   for(const c of doc?.cues||[])g.fillRect(x(c.a),height-4,Math.max(1,x(c.b-c.a)),3);
   g.fillStyle='#e2ff86';
   for(const n of notes){
     const a=x(n.ms);g.fillRect(a-.6,4,1.2,mid-4);
     g.beginPath();g.moveTo(a-4,2);g.lineTo(a+4,2);g.lineTo(a,10);g.fill();
   }
   const ticks=width>=475?6:4;
   $('ruler').innerHTML=Array.from({length:ticks+1},(_,i)=>'<span>'+clock(src.duration*i/ticks)+'</span>').join('');
 }
 function score(){
   const ms=map.saved;
   $('score').innerHTML='<div class="between wrap"><span>'+t('精听时长','Review length')+'</span><span class="tag">'+
     t('省下 ','Save ')+fmt(100*ms/src.duration,1)+'%</span></div><div class="row wrap">'+
     '<strong>'+time(map.length)+'</strong><s>'+time(src.duration)+'</s></div>'+
     '<p>'+t('缩短 '+map.cuts.length+' 处，少听 ','Shorten '+map.cuts.length+(map.cuts.length===1?' pause, saving ':' pauses, saving '))+
     (ms<60000?seconds(ms):clock(ms))+'</p>';
   $('minimum').innerHTML=[600,800,1000,1400,2000,3000,5000,10000,15000,30000,cfg.minimum].filter((n,i,arr)=>arr.indexOf(n)===i).sort((a,b)=>a-b)
     .map(n=>'<option value="'+n+'">'+seconds(n)+'</option>').join('');
   $('minimum').value=cfg.minimum;
   const keeps=[100,200,300,400,600,800,900,1000,1200,1500,2000,3000,5000,cfg.keep].filter((n,i,arr)=>n&&n+100<=cfg.minimum&&arr.indexOf(n)===i).sort((a,b)=>a-b);
   $('keep').innerHTML='<option value="auto">'+(cfg.keep===null?t('自动 ','Auto ')+seconds(result.keep):t('自动','Auto'))+'</option>'+
     keeps.map(n=>'<option value="'+n+'">'+seconds(n)+'</option>').join('');
   $('keep').value=cfg.keep??'auto';
   $('auto').checked=cfg.threshold===null;
   $('tuning').hidden=$('auto').checked;
   $('threshold').value=result.gate;
   $('db').textContent=result.gate+' dBFS';
   const warn=result.uncertain||src.stats.floor>-48||cfg.threshold!==null&&cfg.threshold>src.stats.auto;
   $('codec').hidden=!src.converted;
   $('caution').classList.toggle('amber',warn);
   $('caution').textContent=result.uncertain?
    t('可辨的声音太少，已保留整段。请检查文件或降低阈值。','Very little sound detected. Kept the full track. Check the file or lower the threshold.'):
    warn?t('底噪或阈值较高，可能漏掉轻声。先试听原声，尽量导入字幕。','High noise or threshold can hide quiet words. Compare with the original and add captions.'):
    t('两端各留 '+seconds(result.keep/2)+'。音量低也可能有人讲话，请先试听。','Leave '+seconds(result.keep/2)+' on each side. Check quiet speech before saving.');
   $('locked').innerHTML='<b>'+t('原声保护','Protected')+'</b><br><span class="hint">'+
     t((doc?.cues.length||0)+' 条字幕 · '+notes.length+' 条笔记',(doc?.cues.length||0)+' cues · '+notes.length+' notes')+'</span>';
 }
 const pageSize=7;
 const cueButton=(ms,title)=>'<button data-goto="'+ms+'" class="timeButton" title="'+t('定位到原声','Seek in original')+'">'+title+'</button>';
 function bar(){
   const groups=['gaps','subtitles','notes'];
   const names=[t('停顿','Pauses'),t('字幕','Captions'),t('笔记','Notes')],counts=[rows.length,doc?.cues.length||0,notes.length];
   for(const [i,id] of groups.entries()){
     $(id).innerHTML=names[i]+' <span>'+counts[i]+'</span>';press(id,id===tab);
   }
   $('undo').textContent=t('撤销','Undo');$('undo').disabled=!history.length;
   const c=$('tools');
   if(tab==='gaps'){
     const n=rows.filter(r=>r.risk).length;
     c.innerHTML='<span class="hint">'+t('试听前后，再决定跳过哪段。','Listen both ways before choosing.')+'</span>'+
       '<div class="actions">'+(n?btn('reviewOnly',riskOnly?t('看全部','See all'):t('需核对 ','Check ')+n,'link'):'')+
       btn('keepAll',t('全部保留','Keep all'),'link')+'</div>';
     $('keepAll').disabled=!map.cuts.length;
     bind('keepAll',()=>guarded(()=>{
       const next=K.add(kept,rows,src.duration);
       record();stop();kept=next;decisions=K.picks(kept,rows);render();
     }));
     bind('reviewOnly',()=>{riskOnly=!riskOnly;page=0;bar();});
     if(!n)riskOnly=false;
   }else{
     c.innerHTML='<input type="search" id="filter" placeholder="'+t('查找文字','Search text')+'" aria-label="'+t('查找文字','Search text')+'">'+
       btn('editList',tab==='notes'?t('编辑笔记','Edit notes'):t('编辑字幕','Edit captions'),'link');
     $('filter').value=filter;
     $('filter').oninput=()=>{filter=value('filter');page=0;listing();};
     bind('editList',()=>texts(tab==='notes'));
   }
   listing();
 }
 function listing(){
   const show=tab==='gaps',cues=tab==='subtitles';
   const list=show?rows:cues?doc?.cues||[]:notes;
   const q=filter.trim().toLowerCase();
   const ids=list.map((r,i)=>i).filter(i=>show?!riskOnly||list[i].risk:!q||(cues?list[i].title:list[i].label).toLowerCase().includes(q));
   const max=Math.ceil(ids.length/pageSize);
   page=Math.max(0,Math.min(page,max-1));
   const lines=[];
   for(const i of ids.slice(page*pageSize,page*pageSize+pageSize)){
     const r=list[i];
     if(show){
       lines.push('<div class="pause '+(r.skip?'skipping':'keeping')+'" data-row="'+i+'">'+
       '<span class="idx">'+number(i+1)+'</span><div class="cell"><b>'+stamp(r.a)+' – '+stamp(r.b)+'</b>'+
       '<span class="hint">'+(r.risk?'<em>'+t('需核对','Check')+'</em> · ':'')+
       (r.skip?t('省下 ','Save '):t('已保留 ','Kept '))+seconds(r.b-r.a)+'</span></div>'+
       '<div class="pairButtons"><button data-original="'+i+'">'+t('原声','Original')+'</button>'+
       '<button data-join="'+i+'">'+t('听衔接','Join')+'</button></div>'+
       '<button class="decide" data-toggle="'+i+'" aria-pressed="'+r.skip+'" aria-label="'+
       (r.skip?t('改为保留停顿 ','Keep pause '):t('改为跳过停顿 ','Skip pause '))+(i+1)+'">'+
       (r.skip?icon('check',14)+t('跳过','Skip'):t('保留','Keep'))+'</button></div>');
     }else{
       const ms=cues?r.a:r.ms;
       lines.push('<div class="captionRow"><div>'+cueButton(ms,time(ms))+
         '<span class="hint">→ '+time(map.forward(ms).ms)+'</span></div><p>'+h((cues?r.title:r.label)||t('无标题','Untitled'))+'</p>'+
         (cues?'':'<button data-edit="'+i+'" class="link" aria-label="'+t('编辑笔记','Edit note')+'">'+icon('edit')+'</button>')+'</div>');
     }
   }
   const empty=show?t('没有可缩短的长停顿。可以查看设置和保护区间。','No eligible pauses. Check the settings and protected spans.'):
     q?t('没有匹配文字。','No matching text.'):cues?t('导入 SRT 或 WebVTT 后，可按原句跳回录音。','Import SRT or WebVTT to jump to a sentence.'):
     t('听到重点时点「记一笔」，会保留前后各一秒。','Choose Mark during playback. One second on each side stays protected.');
   $('rows').innerHTML=lines.join('')||'<p class="hint empty">'+empty+'</p>';
   $('pager').hidden=max<=1;
   if(max>1){
     $('pager').innerHTML=btn('prevPage',t('上一页','Previous'))+'<span class="hint">'+(page+1)+' / '+max+'</span>'+btn('nextPage',t('下一页','Next'));
     $('prevPage').disabled=page===0;$('nextPage').disabled=page===max-1;
     for(const [k,d] of [['prevPage',-1],['nextPage',1]])bind(k,()=>{page+=d;listing();$('tabs').scrollIntoView({block:'nearest'});});
   }
 }
 function render(){
   ({rows,map}=G.select(src.duration,result.items,decisions));
   $('fileName').textContent=demo?t('单摆实验 · 示例','Pendulum demo'):filename;
   $('fileName').title=$('fileName').textContent;
   $('badge').hidden=!demo;
   $('seek').max=src.duration;
   score();bar();draw();position(true);lookup(false);
 }
 function settings(){
   const min=+value('minimum');
   const keep=value('keep')==='auto'||+value('keep')>min-100?null:+value('keep');
   const proposed=G.config({minimum:min,keep,threshold:$('auto').checked?null:+value('threshold')});
   apply({doc,notes,cfg:proposed});
 }
 function lookup(warn=true){
   const rev=value('lookupKind')==='review',box=$('answer');
   let ms;
   try{
     ms=T.time(value('lookupTime'));
     if(ms>(rev?map.length:src.duration))throw Error('time');
   }catch{
     box.innerHTML=warn?'<span class="amber">'+L.message(Error('time'))+'</span>':'';return;
   }
   const q=rev?map.back(ms):map.forward(ms);
   const jump=(at,label,mode,play=false)=>'<button class="link" data-at="'+at+'" data-mode="'+mode+'" data-play="'+play+'">'+label+'</button>';
   if(!rev&&q.cut){
     box.innerHTML='<p>'+t('这段已跳过。拼接处为 ','Skipped. Join at ')+time(q.ms)+'</p>'+
       jump(ms,t('回原声试听','Hear original'),'raw',true)+jump(q.cut.b,t('听拼接后','Hear after join'),'short',true);
   }else if(rev&&q.cut){
     box.innerHTML='<p>'+t('这里连接了原声两端','This join has two original times')+'</p>'+
       jump(q.cut.a,time(q.cut.a),'raw')+' ↔ '+jump(q.cut.b,time(q.cut.b),'raw');
   }else{
     box.innerHTML='<div class="between"><b>'+(rev?t('原声 ','Original '):t('精听版 ','Review '))+time(q.ms)+'</b>'+
       jump(rev?q.ms:ms,t('定位','Go there'),rev?'raw':'short')+'</div>';
   }
 }
 function goto(ms,review,play=false){
   short=review;
   move(ms,play);
   document.querySelector('.player').scrollIntoView({block:'nearest'});
 }
 function open(){
   show(t('打开课堂录音','Open a recording'),
     (src&&!saved?'<p class="amber">'+t('打开另一段录音将替换本次编辑。需要继续时，请先保存编辑记录。','Opening another file replaces this session. Save your edits first to resume later.')+'</p>':'')+
     '<label class="field">'+t('选择本机音频','Choose local audio')+
     '<input id="file" type="file" accept=".wav,.mp3,.m4a,.flac,.aac,.opus,.ogg,.oga,.webm"></label>'+
     '<p class="hint">'+t('PCM WAV 最长 3 小时、最大 1.5 GiB。MP3、M4A、FLAC 等压缩录音依赖浏览器解码，最多 90 分钟、100 MiB。长录音建议在电脑上使用 PCM WAV。','PCM WAV up to 3 hours and 1.5 GiB. Compressed files such as MP3, M4A or FLAC need browser support, up to 90 min and 100 MiB. For long recordings use PCM WAV on a computer.')+'</p>'+
     '<div class="note">'+t('仅处理有权使用的录音。文件留在本机。加载后选择「字幕和笔记」，可保护这些时段。','Use only recordings you have permission to process. Files stay on this device. Add captions and notes after loading to protect those times.')+'</div>',
     btn('sample',t('载入示例','Use sample'),'link')+btn('load',t('打开录音','Open audio'),'primary'));
   bind('sample',()=>load());
   bind('load',()=>{const f=$('file').files[0];if(f)load(f);else fail(Error('file'));});
 }
 async function readText(f,cap=10485760){
   if(!f||f.size>cap)throw Error('textSize');
   try{return new TextDecoder('utf-8',{fatal:true}).decode(await f.arrayBuffer());}
   catch{throw Error('textSize');}
 }
 function texts(noteMode=false){
   const area=(name,label,types,example)=>'<div class="fieldBlock"><div class="between wrap"><label for="'+name+'">'+label+'</label>'+
     '<div class="row">'+btn('pick'+name,t('选文件','Choose file'),'soft')+btn('clear'+name,t('清空','Clear'),'link')+'</div></div>'+
     '<input hidden type="file" id="in'+name+'" accept="'+types+'"><textarea id="'+name+'" spellcheck="false" rows="4" placeholder="'+example+'"></textarea></div>';
   const notesBox=area('notesText',t('带时间的笔记','Timestamped notes'),'.txt,.md','[00:14.2] '+t('计时方向','Direction'));
   const subBox=area('subText',t('原声字幕','Original captions')+' · SRT / WebVTT','.srt,.vtt,.txt','00:00:02,000 --> 00:00:05,000');
   show(t('保护字幕和笔记','Protect captions and notes'),
     '<p class="hint">'+t('都按原声时间输入。每句字幕前后各留 0.12 秒。每条笔记保护前后各 1 秒。清空后应用可取消对应保护。','Use original times. Captions keep an extra 0.12 seconds on each side. Each note keeps one second on either side. Clear a field and apply to remove that protection.')+'</p>'+
     (src.converted?'<p class="hint amber">'+h($('codec').textContent)+'</p>':'')+
     (noteMode?notesBox+subBox:subBox+notesBox)+
     '<p class="hint">'+t('笔记每行以 [分:秒] 或 [时:分:秒] 开头。字幕需与原录音对齐，偏移时可先用','Begin each note with [mm:ss] or [hh:mm:ss]. Use captions synced to the original. To adjust them first, open ')+
     '<a target="_blank" rel="noopener" href="'+Kit.toolLink('sync',english())+'">'+t('字幕校时','Caption Sync')+' ↗</a></p>',
     btn('applyText',t('应用保护','Apply protection'),'primary'));
   $('notesText').value=G.noteText(notes);
   $('subText').value=doc?.raw||'';
   for(const name of ['notesText','subText']){
     bind('clear'+name,()=>{$(name).value='';});
     bind('pick'+name,()=>$('in'+name).click());
     $('in'+name).onchange=async e=>{
       const f=e.target.files[0],area=$(name);
       if(!f)return;
       try{const text=await readText(f);if(area.isConnected)area.value=text;}
       catch(e){if(area.isConnected)fail(e);}
       e.target.value='';
     };
   }
   bind('applyText',()=>guarded(()=>{
     let picked=null;
     try{if(value('subText').trim())picked=T.parse(value('subText'));}
     catch(e){throw Object.assign(Error('subtitle'),{line:e.line});}
     const n=G.markers(value('notesText'),src.duration);
     apply({doc:picked,notes:n,cfg},true,true);
     modal.close();
   }));
 }
 function mark(index=-1){
   const prev=notes[index],at=prev?.ms??Math.min(src.duration-1,here);
   show(prev?t('编辑笔记','Edit note'):t('记一笔','New bookmark'),
     '<label class="field">'+t('原声时间','Original time')+'<input id="at" value="'+time(at)+'"></label>'+
     '<label class="field">'+t('笔记内容','Note')+'<input id="label" maxlength="300" autocomplete="off"></label>'+
     '<p class="hint">'+t('会保留这个时间前后各 1 秒。可在字幕和笔记里批量添加。','Protects one second on each side. Import more under Captions & notes.')+'</p>',
     (prev?btn('remove',t('移除','Remove'),'link danger'):'')+btn('markSave',t('保存','Save'),'primary'));
   $('label').value=prev?.label||'';$('label').focus();
   const change=remove=>guarded(()=>{
     let ms=at;
     const n=notes.filter((v,j)=>j!==index);
     if(!remove){
       try{ms=T.time(value('at'));}catch{throw Error('marker');}
       if(ms>=src.duration)throw Error('marker');
       n.push({ms,label:value('label').trim()});
       n.sort((a,b)=>a.ms-b.ms);
     }
     if(n.length>2000)throw Error('notes');
     apply({doc,notes:G.markers(G.noteText(n),src.duration),cfg},true,true);
     tab='notes';page=Math.floor(Math.max(0,n.findIndex(v=>v.ms===ms))/pageSize);bar();
     modal.close();
   });
   bind('markSave',()=>change(false));bind('remove',()=>change(true));
   $('label').onkeydown=e=>{if(!e.isComposing&&e.key==='Enter')change(false);};
 }
 function projects(load){
   show(load?t('恢复编辑记录','Restore edits'):t('保存编辑记录','Save edits'),
     '<p>'+t('记录包含设置、手动选择、字幕、笔记和波形校验值，不含音频。请妥善保管。','Edits include settings, decisions, captions, notes and a waveform checksum. They contain no audio. Keep them private.')+'</p>'+
     (load?'<label class="field">'+t('先打开同一份原录音，再选择记录。','Open the same original recording first, then choose your edits.')+
       '<input id="json" type="file" accept=".json"></label>':''),
     btn('jsonAction',load?t('恢复','Restore'):t('下载记录','Download edits'),'primary'));
   bind('jsonAction',()=>task(t('核对波形','Checking waveform'),async signal=>{
     const hash=await W.identity(src);
     if(load){
       const text=await readText($('json').files[0],30*1024*1024);
       const next=K.read(text,hash,src);
       if(signal.aborted)return;
       apply({...next,saved:true},true,true);
     }else{
       if(signal.aborted)return;
       const text=K.save(hash,cfg,notes,doc,decisions,kept);
       if(text.length>=9400000)throw Error('editSize');
       download('CampusKit-edits.json',text,'application/json');
       saved=true;
     }
     modal.close();
   }));
 }
 function exports(){
   const size=W.bytes(src,map);
   const canStream=typeof window.showSaveFilePicker==='function';
   const zipOK=size<=220*1024*1024;
   const wavOK=size<=384*1024*1024;
   const choice=(kind,id,title)=>'<button class="pick" data-save="'+kind+'" id="'+id+'">'+icon('download')+title+'</button>';
   show(t('导出精听版','Export review'),
     '<div class="note"><b>'+time(src.duration)+' → '+time(map.length)+'</b><br>WAV · 16 bit · '+fmt(src.rate/1000,3)+' kHz · '+
     (src.channels===1?t('单声道','mono'):t('双声道','stereo'))+' · '+fileSize(size)+'</div>'+
     (src.converted?'<p class="hint">'+t('压缩音频已通过浏览器解码，并转为 24 kHz。','The browser decoded compressed audio at 24 kHz.')+'</p>':'')+
     '<p>'+t('压缩包内含精听 WAV、时间对照 CSV 和按精听时间调整的字幕和笔记（如有）。解压后打开 timeline.html，离线也能查回原声。','The ZIP includes review audio, a timeline CSV and any retimed captions and notes. Extract it and open timeline.html to look up original times offline.')+'</p>'+
     '<label class="agree"><input id="ok" type="checkbox"><span>'+t('已试听过可能有轻声的地方，并保留原录音。','I checked quiet passages and kept the original recording.')+'</span></label>'+
     (zipOK?btn('bundle',icon('download')+t('一起下载 ZIP','Download ZIP'),'primary'):'<p class="hint">'+t('音频超过 220 MiB，请分开保存。','Save files separately above 220 MiB.')+'</p>')+
     '<div class="picks">'+(wavOK?choice('wav','audioOnly',t('只下载 WAV','WAV only')):canStream?choice('stream','stream',t('直接存 WAV','Save WAV to disk')):'')+
     choice('csv','csv',t('时间对照 CSV','Timeline CSV'))+
     choice('sheet','sheet',t('时间互查网页','Offline lookup'))+
     (doc?choice('sub','sub',doc.fmt.toUpperCase()+' '+t('精听字幕','captions')):'')+
     (notes.length?choice('txt','txt',t('精听笔记 TXT','Notes TXT')):'')+'</div>'+
     (!wavOK&&!canStream?'<p class="amber">'+L.message(Error('large'))+'</p>':'')+
     '<p class="hint">'+t('时间表和互查网页只含时间和操作。导出的字幕及笔记可能含个人信息，请核对后分享。','The CSV and lookup page contain only times and edits. Check captions and notes for private information before sharing.')+'</p>');
   const content=k=>({
     sheet:()=>({name:'timeline.html',file:new Blob([GapSheet.make(map,english())],{type:'text/html;charset=utf-8'})}),
     csv:()=>({name:'timeline.csv',file:new Blob([G.csv(map)],{type:'text/csv;charset=utf-8'})}),
     sub:()=>({name:'review.'+doc.fmt,file:new Blob([G.captions(doc,map)],{type:'text/plain;charset=utf-8'})}),
     txt:()=>({name:'review.txt',file:new Blob([G.noteText(notes,map)+'\n'],{type:'text/plain;charset=utf-8'})})
   })[k]();
   const save=kind=>{
     if(['csv','sheet','sub','txt'].includes(kind)){
       guarded(()=>{
         const {name,file}=content(kind);download(name,file,file.type);
       });return;
     }
     if(!$('ok').checked){fail(Error('confirm'));return;}
     task(t('生成精听版','Building review'),async(signal,progress)=>{
       if(kind==='stream'){
         const dest=await window.showSaveFilePicker({suggestedName:'CampusKit-review.wav',
           types:[{description:'WAV',accept:{'audio/wav':['.wav']}}]});
         if(signal.aborted)return;
         if(dest.name.toLowerCase()===filename.toLowerCase())throw Error('protected');
         const file=await dest.createWritable();
         try{
           await W.write(src,map,chunk=>file.write(chunk),{signal,progress});
           if(signal.aborted){await file.abort();return;}
           await file.close();
         }catch(e){try{await file.abort();}catch{}throw e;}
       }else{
         const wav=await W.wav(src,map,{signal,progress});
         if(signal.aborted)return;
         if(kind==='wav')download('CampusKit-review.wav',wav,wav.type);
         else{
           $('status').textContent=t('打包时间表与文件','Packing files');$('progress').removeAttribute('value');
           const files=[{name:'review.wav',file:wav},content('csv'),content('sheet')];
           if(doc)files.push(content('sub'));
           if(notes.length)files.push(content('txt'));
           const zip=await Packet.archive(files,()=>{if(signal.aborted)throw Error('cancel');});
           if(signal.aborted)return;
           download('CampusKit-review.zip',zip,'application/zip');
         }
       }
       modal.close();
     });
   };
   bind('bundle',()=>save('zip'));
   for(const el of document.querySelectorAll('[data-save]'))el.onclick=()=>save(el.dataset.save);
 }
 function help(){
   show(t('先听一处停顿','Try a single pause'),
     '<p>'+t('点「原声」听整段，再点「听衔接」比较缩短后的前后两句。点击每行末尾的跳过或保留即可调整。','Choose Original on a pause, then Join to compare both sides. Use Skip or Keep on each row to change the decision.')+'</p>'+
     '<p>'+t('上方波形始终按原声排列。切换版本时播放位置会跟着原声走。用「时间互查」输入 00:35.50 查看例子里的周期公式。','The waveform always uses original time. Switching versions follows the same original position. Look up 00:35.50 to find the period in the demo.')+'</p>'+
     '<p class="note">'+t('只按音量判断。嘈杂录音、轻声词尾或讲台很远时可能误剪。先导入对齐的字幕，听过再导出。手动选定的保留段与新候选重叠时会继续保留。','Low level does not mean silence. Background noise, quiet words and distant speech can fool the detector. Add synced captions and listen before exporting. Explicit keeps carry over to overlapping candidates.')+'</p>'+
     '<p>'+t('字幕前后各留 0.12 秒，笔记前后各留 1 秒。编辑记录可下载保存，关闭页面后请重新打开原录音再恢复。','Captions keep 0.12 seconds on each side. Notes keep one second on each side. Save edits to resume with the original file after closing.')+'</p>'+
     '<p class="hint">'+t('示例使用原创英文合成语音与中英字幕，停顿和音量经过调整。','The demo uses original synthetic speech with bilingual captions and edited pauses and levels.')+'</p>',
     btn('done',t('知道了','Done'),'primary'));
   bind('done',()=>modal.close());
 }
 bind('open',open);bind('export',exports);bind('help',help);
 bind('badge',()=>{
   if(!demo||!example)return;
   task(t('准备示例','Preparing demo'),async signal=>{
     const data=await GapQuiz.prepare(example,signal);
     if(signal.aborted)return;
     busy.close();
     GapQuiz.open(data,show);
   });
 });
 bind('close',()=>modal.close());
 bind('cancel',()=>pending?.abort());
 busy.oncancel=e=>{e.preventDefault();pending?.abort();};
 bind('language',()=>{stop();L.change();if(src)render();});
 bind('play',()=>{
   if(player.playing()){
     player.pause();listen=null;position(true);
   }else start();
 });
 for(const [id,mode] of [['raw',false],['short',true]])bind(id,()=>{
   short=mode;move(here);
 });
 for(const [id,d] of [['back5',-1],['next5',1]])bind(id,()=>{
   const m=short?map:original;
   const ms=Math.max(0,Math.min(m.length,m.forward(here).ms+d*5000));
   move(m.back(ms).ms);
 });
 let scrubbing=false;
 $('seek').oninput=()=>{
   scrubbing||=player.playing();
   move(+value('seek'),false);
 };
 $('seek').onchange=()=>{
   if(scrubbing&&here<src.duration)start();
   scrubbing=false;
 };
 bind('bookmark',()=>mark());bind('prevCue',()=>jump(-1));bind('nextCue',()=>jump(1));
 bind('text',()=>texts());bind('savePlan',()=>projects(false));bind('loadPlan',()=>projects(true));
 for(const id of ['gaps','subtitles','notes'])bind(id,()=>{tab=id;page=0;filter='';bar();});
 $('rows').onclick=event=>{
   const b=event.target.closest('button');if(!b)return;
   const d=b.dataset;
   if(d.original!==undefined)audition(+d.original,false);
   else if(d.join!==undefined)audition(+d.join,true);
   else if(d.edit!==undefined)mark(+d.edit);
   else if(d.goto!==undefined)goto(+d.goto,false);
   else if(d.toggle!==undefined)guarded(()=>{
     const r=rows[+d.toggle];
     const next=r.skip?K.add(kept,[r],src.duration):K.drop(kept,r);
     record();stop();kept=next;decisions={...decisions,[r.key]:!r.skip};
     render();
     document.querySelector('[data-toggle="'+d.toggle+'"]')?.focus({preventScroll:true});
   });
 };
 bind('undo',()=>{const prev=history.pop();if(prev)apply(prev,false);});
 bind('defaults',()=>apply({doc,notes,cfg:G.defaults,decisions:{},kept:[]},true,true));
 for(const id of ['auto','minimum','keep','threshold'])$(id).onchange=()=>guarded(settings);
 $('threshold').oninput=()=>{$('db').textContent=value('threshold')+' dBFS';};
 bind('lookup',()=>lookup());
 $('lookupKind').onchange=()=>lookup(false);$('lookupTime').oninput=()=>lookup(false);
 $('lookupTime').onkeydown=e=>{if(e.key==='Enter')lookup();};
 bind('useNow',()=>{$('lookupTime').value=time(value('lookupKind')==='review'?map.forward(here).ms:here);lookup();});
 $('answer').onclick=e=>{
   const b=e.target.closest('button[data-at]');if(!b)return;
   goto(+b.dataset.at,b.dataset.mode==='short',b.dataset.play==='true');
 };
 $('close').innerHTML=icon('close',20);
 for(const [id,key] of [['open','upload'],['export','download'],['bookmark','plus'],['prevCue','left'],['nextCue','right']]){
   $(id).insertAdjacentHTML('afterbegin',icon(key));
 }
 new ResizeObserver(draw).observe($('wave'));
 document.addEventListener('keydown',e=>{
   if(e.code!=='Space'||e.repeat||modal.open||busy.open||!src||
      e.target.closest('input,textarea,select,button,a,[contenteditable]'))return;
   e.preventDefault();$('play').click();
 });
 window.addEventListener('pagehide',()=>player.halt());
 load().then(()=>{
   if(demo&&new URL(location.href).searchParams.get('listen')==='1')$('badge').click();
 });
})();
