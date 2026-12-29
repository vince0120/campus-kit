'use strict';
(()=>{
 const {$,h,icon,download,toast}=Kit;
 const S=CueTiming,V=SyncVisuals,L=SyncLanguage,{tr,label,message}=L;
 const {clock}=S,video=$('media');
 const PAGE=60;
 let doc,focus,state,res,atSource,atOutput,isDemo=true,filename='',mediaUrl=null;
 let audio=false,ready=false,historyBack=[],historyAhead=[],matches=[],page=0;
 let ms=0,length=0,isPlaying=false,stamp=0,precise=0,frame=0,stopAt=null,original=false;
 let viewKey='',sourceSeq=0,dirty=false;
 const fail=(code)=>{throw Object.assign(new Error(code),{code});};
 const current=()=>res.rows[focus];
 const warn=(node,t='')=>{node.textContent=t;node.hidden=!t;};
 const problem=err=>warn($('modal').open?$('modalError'):$('editError'),message(err));
 const reviewed=row=>row.errors.length||row.warnings.length;
 function info(){
   const sim=isDemo&&!mediaUrl;
   $('demo').hidden=!sim;
   const file=mediaUrl?video.title:sim?tr('采样与混叠 · 无声演示','Sampling · Silent demo'):filename;
   $('mediaName').textContent=file;$('mediaName').title=file;
   $('detach').hidden=!mediaUrl;
   $('attach').innerHTML=icon(mediaUrl?'edit':'plus',15)+(mediaUrl?tr('更换','Replace'):tr('选择录课','Add media'));
   $('slide').dataset.slow=ms>=67000?'1':'0';
   V.slide(!mediaUrl||audio,sim,audio,ms>=67000);
   if(!mediaUrl){
     length=Math.max(isDemo?105000:1000,...doc.cues.map(r=>r.b),...res.rows.map(r=>Math.min(3599999999,r.b)));
   }else length=ready?Math.floor(video.duration*1000):0;
   ms=Math.min(length,ms);
   $('duration').textContent='/ '+clock(length).split('.')[0];$('scrub').max=length;
   $('play').disabled=!!mediaUrl&&!ready;
   viewKey='';tick();
 }
 function tick(){
   if(!doc)return;
   $('now').textContent=clock(ms);$('scrub').value=ms;
   const visible=(original?atSource:atOutput)(ms);
   const key=(original?'a':'b')+visible.join(',');
   if(viewKey!==key){
     $('caption').firstChild.textContent=visible.map(i=>doc.cues[i].title).join('\n');
     viewKey=key;
   }
   V.tick(ms,isDemo&&!mediaUrl,audio);
 }
 function playIcon(){
   document.body.classList.toggle('playing',isPlaying);
   label('play',isPlaying?'暂停':'播放',isPlaying?'Pause':'Play');
   $('play').innerHTML='<svg width="17" height="17" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true"><path d="'+
    (isPlaying?'M4 3h4v14H4zM12 3h4v14h-4z':'M5 2l13 8L5 18z')+'"/></svg>';
   $('before').classList.toggle('soft',original);$('after').classList.toggle('soft',!original);
 }
 function pause(){
   isPlaying=false;cancelAnimationFrame(frame);
   if(mediaUrl)video.pause();
   stopAt=null;playIcon();
 }
 function seek(t){
   ms=Math.max(0,Math.min(length,Math.round(t)));
   if(ready&&mediaUrl)video.currentTime=ms/1000;
   stamp=performance.now();precise=ms;tick();
 }
 function loop(now){
   if(!isPlaying)return;
   precise=mediaUrl?video.currentTime*1000:precise+Math.max(0,now-stamp)*parseFloat($('speed').value);
   ms=Math.min(length,Math.round(precise));
   stamp=now;
   const end=stopAt??length;
   if(ms>=end||ms>=length){pause();seek(Math.min(end,length));return;}
   tick();frame=requestAnimationFrame(loop);
 }
 function play(){
   if(!length||isPlaying)return;
   if(ms>=length)seek(0);
   isPlaying=true;playIcon();stamp=performance.now();precise=ms;
   if(mediaUrl)video.play().catch(e=>{if(e.name!=='AbortError'&&isPlaying){pause();problem({code:'media'});}});
   frame=requestAnimationFrame(loop);
 }
 function preview(before){
   pause();original=before;
   const r=before?doc.cues[focus]:current();
   seek(Math.max(0,r.a-1000));stopAt=Math.min(length,r.b+700);play();
 }
 function plot(){V.chart(doc,res,focus,i=>choose(i,true));}
 function summary(){
   $('stats').textContent=tr(state.points.length+' 个点 · '+res.sections.length+' 段',state.points.length+' pins · '+res.sections.length+' sections');
   $('cueTitle').textContent=tr('字幕','Cues')+' · '+doc.cues.length;
   $('cueTitle').title=filename;
   const num=res.rows.filter(reviewed).length;
   const opts=[tr('全部','All'),tr('校准点','Pins'),tr('待检查','Review'),tr('已跳过','Skipped')];
   [...$('filter').options].forEach((el,i)=>{el.textContent=opts[i]+' '+[doc.cues.length,state.points.length,num,state.omit.length][i];});
   $('undo').disabled=!historyBack.length;$('redo').disabled=!historyAhead.length;
   const error=res.errors?tr(res.errors+' 句时间异常，导出前请筛选「待检查」。',res.errors+' invalid cues. Filter by Review before exporting.'):'';
   warn($('notice'),error);
   $('export').disabled=!!res.errors||!res.kept;
 }
 function pending(){
   const r=current();
   const open=$('target').value!==clock(Math.max(0,r.a))||$('cut').checked!==!!r.pin?.cut;
   $('pending').hidden=!open;
   $('pendingTip').textContent=tr('这次修改还没有设为校准点。','Apply this change as a pin first.');
   $('cancel').textContent=tr('取消修改','Discard edit');
   $('export').disabled=open||!!res.errors||!res.kept;
   $('save').disabled=open;
 }
 function renderEdit(){
   const c=doc.cues[focus],r=current();
   $('editTitle').textContent=tr('第 '+(focus+1)+' 句','Cue '+(focus+1));
   $('picked').textContent=c.title;
   $('delta').textContent=r.skip?tr('已跳过','Skipped'):V.delta(r.shift);
   $('delta').classList.toggle('alert',!!r.errors.length);
   $('prev').disabled=!focus;$('next').disabled=focus===doc.cues.length-1;
   $('timeLabel').textContent=tr('原起点 ','Start ')+clock(c.a)+tr(' → 对齐到',' → target');
   $('target').value=clock(Math.max(0,r.a));
   $('cut').checked=r.pin?.cut||false;
   $('cut').disabled=r.skip||focus===0;
   for(const id of ['pin','take','target'])$(id).disabled=r.skip;
   $('pin').textContent=r.pin?tr('更新校准点','Update pin'):tr('设校准点','Pin cue');
   $('unpin').hidden=!r.pin;
   $('skip').textContent=r.skip?tr('恢复这句','Restore cue'):tr('跳过这句','Skip cue');
   $('skip').disabled=!!r.pin;
   $('skip').title=r.pin?tr('先移除校准点','Remove this pin first'):'';
   $('before').disabled=c.a>=length;$('after').disabled=r.skip||!!r.errors.length||r.a>=length;
   warn($('editError'),[...r.errors,...r.warnings].map(message).join(' · '));pending();
 }
 function search(){
   const q=$('search').value.trim().normalize('NFKC').toLowerCase(),f=$('filter').value;
   const exact=/^#\d+$/.test(q)?Number(q.slice(1))-1:null;
   matches=[];
   for(const r of res.rows){
     if(f==='pins'&&!r.pin||f==='review'&&!reviewed(r)||f==='skip'&&!r.skip)continue;
     if(exact!=null?exact!==r.i:q&&!doc.cues[r.i].title.normalize('NFKC').toLowerCase().includes(q))continue;
     matches.push(r.i);
   }
 }
 function list(follow=false){
   const k=matches.indexOf(focus);
   if(follow&&k>=0)page=Math.floor(k/PAGE);
   const pages=Math.ceil(matches.length/PAGE);
   page=Math.max(0,Math.min(page,pages-1));
   $('pages').hidden=pages<=1;
   $('earlier').disabled=!page;$('later').disabled=page>=pages-1;
   $('page').textContent=(page+1)+' / '+pages;
   const rows=$('rows');
   rows.innerHTML=matches.slice(page*PAGE,(page+1)*PAGE).map(i=>{
     const r=res.rows[i],c=doc.cues[i];
     const num='num'+(r.pin?.cut?' cut':r.pin?' bound':'');
     const label=r.pin?.cut?tr('新片段','New section'):r.pin?tr('校准点','Pin'):'';
     const score=r.skip?tr('跳过','Skipped'):reviewed(r)?tr('检查','Review'):V.delta(r.shift);
     return '<button type="button" class="cue'+(i===focus?' sel':'')+(r.skip?' omit':'')+'" data-id="'+i+'" aria-pressed="'+(focus===i)+'">'+
       '<span class="'+num+'" title="'+label+'">'+(i+1)+'</span>'+
       '<span class="copy"><span class="label">'+h(c.title)+'</span><small>'+clock(c.a)+(r.skip?'':' → '+clock(r.a))+'</small></span>'+
       '<span class="score'+(reviewed(r)?' alert':'')+'">'+score+'</span></button>';
   }).join('')||'<p class="hint">'+tr('没有符合条件的句子。','No matching cues.')+'</p>';
   const selected=rows.querySelector('.sel');
   if(follow&&selected){
     const top=selected.getBoundingClientRect().top-rows.getBoundingClientRect().top;
     if(top<0||top+selected.offsetHeight>rows.clientHeight)rows.scrollTop+=top-(rows.clientHeight-selected.offsetHeight)/2;
   }
 }

 function choose(i,move,keep=true){
   if(!Number.isInteger(i)||!doc.cues[i])return;
   focus=i;
   if(!keep&&!matches.includes(i))resetFilter();
   if(move){
     pause();original=false;playIcon();
     seek(current().skip?doc.cues[i].a:current().a);
   }
   list(true);plot();renderEdit();
 }
 function resetFilter(){
   page=0;$('search').value='';$('filter').value='all';search();
 }
 function compute(d,s){return S.align(d,s,mediaUrl&&ready?Math.round(video.duration*1000):null);}
 function draw(move=false){
   atOutput=S.at(res.rows);atSource=S.at(doc.cues);
   original=false;playIcon();info();summary();search();
   choose(focus,move);
 }
 function commit(next,move=true,record=true){
   const canonical=S.check(doc,next.points,next.omit),result=compute(doc,canonical);
   if(!result.kept)fail('none');
   if(record){
     if(JSON.stringify(canonical)===JSON.stringify(state)){renderEdit();toast(tr('时间没有变化','No change'));return;}
     historyBack.push(state);
     // Bound history even on lectures with thousands of word cues.
     while(historyBack.length>40||historyBack.reduce((n,s)=>n+s.points.length+s.omit.length,0)>120000)historyBack.shift();
     historyAhead=[];
   }
   state=canonical;res=result;dirty=true;pause();draw(move);
 }
 function step(undo){
   const from=undo?historyBack:historyAhead,to=undo?historyAhead:historyBack;
   if(!from.length)return;
   to.push(state);commit(from.pop(),true,false);
 }
 function load(data,name='',demo=false){
   const result=compute(data.doc,data.state);
   if(!result.kept)fail('none');
   pause();
   doc=data.doc;focus=data.focus;state=data.state;res=result;isDemo=demo;
   filename=name;historyBack=[];historyAhead=[];dirty=false;resetFilter();
   draw(true);
 }
 function toggleRange(first,last,skip){
   if(!Number.isInteger(first)||!Number.isInteger(last)||first<0||last<first||last>=doc.cues.length)fail('interval');
   if(skip&&state.points.some(p=>p.i>=first&&p.i<=last))fail('locked');
   const set=new Set(state.omit);
   for(let i=first;i<=last;i++)skip?set.add(i):set.delete(i);
   commit({points:state.points,omit:Array.from(set)});
 }
 function submit(e){
   e.preventDefault();
   try{
     const t=S.time($('target').value);
     const points=state.points.filter(p=>p.i!==focus);
     points.push({i:focus,t,cut:$('cut').checked});
     commit({points,omit:state.omit});
   }catch(err){problem(err);}
 }
 function language(){
   const target=$('target').value,cut=$('cut').checked;
   L.change();
   if(isDemo){doc=V.example().doc;atSource=S.at(doc.cues);}
   info();summary();search();list(true);plot();playIcon();renderEdit();
   $('target').value=target;$('cut').checked=cut;pending();
 }
 function detach(update=true){
   pause();ready=false;audio=false;
   if(mediaUrl){
     video.removeAttribute('src');video.load();URL.revokeObjectURL(mediaUrl);mediaUrl=null;
   }
   video.title='';
   if(update){res=compute(doc,state);draw(false);}
 }
 function attach(file){
   if(!file)return;
   detach(false);
   mediaUrl=URL.createObjectURL(file);video.title=file.name;video.src=mediaUrl;
   audio=file.type.startsWith('audio/');
   info();
 }
 function metadata(){
   if(!mediaUrl||video.currentSrc!==mediaUrl)return;
   if(!(video.duration>0&&video.duration<3600000)){mediaError();return;}
   audio=!video.videoWidth;ready=true;video.playbackRate=parseFloat($('speed').value);
   res=compute(doc,state);draw(true);
 }
 function mediaError(){
   if(!mediaUrl)return;
   detach();problem({code:'media'});
 }
 function dialog(title,inside){
   $('dialogTitle').textContent=title;$('details').innerHTML=inside;warn($('modalError'));
   const modal=$('modal');
   if(!modal.open)modal.showModal();
   modal.scrollTop=0;
 }
 function action(id,cn,en,cls=''){
   return '<button type="button" class="'+cls+'" id="'+id+'">'+tr(cn,en)+'</button>';
 }
 function open(){
   pause();
   dialog(tr('打开字幕或工程','Open captions or project'),
    '<p>'+tr('选择 UTF-8 编码的 SRT、WebVTT 或本工具保存的 JSON。也可直接粘贴字幕。','Choose a UTF-8 SRT, WebVTT or saved project JSON. You can also paste subtitles.')+'</p>'+
    (dirty?'<p class="error">'+tr('还有未保存的修改。打开新文件或示例会替换当前字幕和校准点。','Unsaved edits will be replaced by a new file or demo.')+'</p>':'')+
    '<div class="btns">'+action('read','选文件','Select file','soft')+action('restore','载入示例','Load demo')+action('backup','保存当前工程','Save current')+'</div>'+
    '<textarea rows="7" id="paste" aria-label="'+tr('粘贴字幕','Paste subtitles')+'" placeholder="1&#10;00:00:02,000 --> 00:00:04,000&#10;'+tr('第一句','First cue')+'"></textarea>'+
    action('readText','打开粘贴的内容','Open pasted text','primary')+
    '<p class="hint">'+tr('原始字幕留在本机。打开新字幕会保留当前选择的录课，载入示例会移除录课。','Files stay on this device. Opening subtitles keeps your recording. Loading the demo detaches it.')+'</p>');
   $('read').onclick=()=>$('docFile').click();
   $('restore').onclick=()=>{sourceSeq++;detach(false);load(V.example(),'',true);$('modal').close();};
   $('backup').disabled=$('save').disabled;$('backup').onclick=save;
   $('readText').onclick=()=>{sourceSeq++;read($('paste').value,tr('粘贴的字幕','Pasted captions'));};
 }
 function read(raw,name){
   try{
     const text=raw.replace(/^\ufeff/,'');
     const data=text.trimStart().startsWith('{')?S.restore(text):{doc:S.parse(text),state:{points:[],omit:[]},focus:0};
     load(data,name);$('modal').close();
   }catch(err){problem(err);}
 }
 async function file(f){
   if(!f)return;
   const seq=++sourceSeq;
   try{
     if(f.size>(/\.json$/i.test(f.name)?24000000:12000000))fail('long');
     const raw=await f.text();
     if(seq===sourceSeq)read(raw,f.name);
   }catch(err){if(seq===sourceSeq)problem(err);}
 }
 function save(){
   try{
     download('caption-sync.json',S.project(doc,state,focus),'application/json;charset=utf-8');
     dirty=false;toast(tr('已生成含原文的工程，不含录课','Project includes subtitles, without media'));
   }catch(err){problem(err);}
 }

 function pointSheet(){
   pause();
   dialog(tr('校准表与批量跳过','Point sheet and omissions'),
    '<p>'+tr('只有序号、原起点、目标时间和操作。pin 表示校准，cut 从这里分段，skip 跳过。表里没有字幕正文。','Columns are cue number, source start, target and action. Use pin, cut for a new section, or skip. No subtitle text is included.')+'</p>'+
    '<textarea rows="6" spellcheck="false" id="map" aria-label="'+tr('校准表','Point sheet')+'"></textarea>'+
    '<div class="btns">'+action('copy','复制表格','Copy')+action('dump','下载 TSV','Save TSV')+action('applyMap','替换当前校准表','Apply sheet','primary')+'</div>'+
    '<p class="hint">'+tr('应用前请核实两份字幕相同。工具只比对表中句子的序号与原起点，应用后可撤销。','Check that both copies match. Only listed cue numbers and start times are verified. You can undo an import.')+'</p>'+
    '<hr class="rule"><h3>'+tr('按序号处理一段','Edit a range by cue number')+'</h3><div class="range">'+
    '<label>'+tr('从','From')+'<input type="number" min="1" id="from" value="'+(focus+1)+'"></label>'+
    '<label>'+tr('到','Through')+'<input type="number" min="1" id="to" value="'+(focus+1)+'"></label></div>'+
    '<div class="btns">'+action('skipGroup','跳过这段','Skip range')+action('restoreGroup','恢复这段','Restore range')+action('clear','清空全部调整','Reset all','link danger')+'</div>');
   $('map').value=S.sheet(doc,state);
   $('copy').onclick=async()=>{
     const t=$('map');
     try{await navigator.clipboard.writeText(t.value);/* browser event */document.dispatchEvent(new Event('campuskit:output'));toast(tr('校准表已复制','Sheet copied'));}
     catch{t.focus();t.select();warn($('modalError'),tr('请手动复制选中的表格。','Copy the selected text manually.'));}
   };
   $('dump').onclick=()=>{
     try{const parsed=S.readSheet(doc,$('map').value);download('sync-points.tsv',S.sheet(doc,parsed),'text/tab-separated-values;charset=utf-8');}
     catch(err){problem(err);}
   };
   const apply=fn=>()=>{try{fn();$('modal').close();}catch(err){problem(err);}};
   $('applyMap').onclick=apply(()=>commit(S.readSheet(doc,$('map').value)));
   $('skipGroup').onclick=apply(()=>toggleRange(+$('from').value-1,+$('to').value-1,true));
   $('restoreGroup').onclick=apply(()=>toggleRange(+$('from').value-1,+$('to').value-1,false));
   $('clear').onclick=apply(()=>commit({points:[],omit:[]}));
 }
 function output(){
   pause();
   const review=res.warnings||state.omit.length;
   const alt=doc.fmt==='srt'?'vtt':'srt';
   const flagged=res.rows.filter(r=>r.warnings.length);
   const brief=tr('保留 '+res.kept+' 句，跳过 '+state.omit.length+' 句，'+res.warnings+' 句需复核。',res.kept+' kept, '+state.omit.length+' skipped, '+res.warnings+' to review.');
   dialog(tr('导出字幕','Export captions'),
    '<p class="'+(review?'error':'note')+'">'+brief+'</p>'+
    (review?'<div>'+flagged.slice(0,3).map(r=>'<p>#'+(r.i+1)+' · '+r.warnings.map(message).join(' · ')+'</p>').join('')+
     action('review',flagged.length?'查看需复核的句子':'查看跳过的句子',flagged.length?'Review cues':'Check skipped cues','link')+'</div>'+
     '<label><input id="ack" type="checkbox">'+tr('我已检查以上情况，按当前时间导出。','I checked the warnings and omissions. Use these times.')+'</label>':'')+
    '<div class="download">'+action('native','保留原格式 · '+doc.fmt.toUpperCase(),'Original format · '+doc.fmt.toUpperCase(),'primary')+
     action('plain','另存纯文本 · '+alt.toUpperCase(),'Plain captions · '+alt.toUpperCase())+'</div>'+
    '<p class="hint">'+tr('保留原格式会保留字幕标记，并重排 SRT 数字序号。转换格式只保留文字与起止时间，样式、逐字时间等会丢失。','Native export keeps markup and renumbers numeric SRT cues. Converting keeps only text, start and end times. Styles and inline timings are lost.')+'</p>'+
    '<hr class="rule">'+action('audit','下载时间对照表 · CSV','Timing audit · CSV','soft')+
    '<p class="hint">'+tr('对照表不含字幕正文。想接着编辑，请另存工程。','The audit omits the text. Save a project to continue editing.')+'</p>');
   function exportTo(fmt){
     if(review&&!$('ack').checked)return;
     try{download('retimed.'+fmt,S.write(doc,res,fmt),fmt==='vtt'?'text/vtt;charset=utf-8':'application/x-subrip;charset=utf-8');}
     catch(err){problem(err);}
   }
   if(review){
     $('native').disabled=$('plain').disabled=true;
     $('ack').onchange=()=>$('native').disabled=$('plain').disabled=!$('ack').checked;
     $('review').onclick=()=>{
       $('modal').close();$('search').value='';$('filter').value=flagged.length?'review':'skip';
       search();choose(matches[0],true);$('filter').focus();
     };
   }
   $('native').onclick=()=>exportTo(doc.fmt);
   $('plain').onclick=()=>exportTo(alt);
   $('audit').onclick=()=>download('caption-timing.csv',S.audit(doc,res),'text/csv;charset=utf-8');
 }
 function help(){
   pause();
   const tips=[
    tr('打开 SRT 或独立 WebVTT，选一段本机视频或录音。未选录课时可用无声时间轴检查。','Open SRT or standalone WebVTT, then add a local video or audio file. A silent timeline works without media.'),
    tr('选中一句，在听到开头时暂停。点「用当前时间」，再点「设校准点」。也可手动输入秒数或时间码。','Select a cue. Pause at the first word, then choose Use playhead and Pin cue. You can also type a timecode or seconds.'),
    tr('一个点让全段平移。两点之间按比例拉伸，最外侧保持最近一点的偏移。所有修改都从原始时间重新计算。','One pin shifts a section. Time is stretched linearly between pins. Outside the pins the nearest shift is held. Every edit starts from the original.'),
    tr('如果删掉了一段录课，在剪切后的首句勾选「从这句起单独校时」再设点。在校准表中跳过已剪掉的台词。','After an edit, pin the first remaining cue with Start a section here. Skip removed dialogue using the point sheet.'),
    tr('试播从该句前 1 秒到后 0.7 秒。预览最多同时显示三句。空格播放或暂停，左右键微调 0.1 秒。','Preview from 1 s before to 0.7 s after a cue. Up to three simultaneous cues are shown. Space plays or pauses. Arrow keys step 0.1 s.'),
    tr('保存工程包含字幕原文和校准表，重新打开需再选录课。没有自动存档。此工具不转写语音，也不修改媒体文件。','Projects include the original text and timing map. Reattach recordings when reopening. There is no autosave, speech recognition or media editing.')
   ];
   dialog(tr('如何校时','How to align captions'),'<ol class="notice">'+tips.map(t=>'<li>'+t+'</li>').join('')+'</ol>');
 }

 L.init();L.header();
 $('lang').onclick=language;
 $('open').onclick=open;$('help').onclick=help;
 $('close').onclick=()=>$('modal').close();
 $('modal').onclose=()=>{sourceSeq++;};
 $('save').onclick=save;$('export').onclick=output;$('sheet').onclick=pointSheet;
 $('docFile').onchange=e=>{file(e.target.files[0]);e.target.value='';};
 $('videoFile').onchange=e=>{attach(e.target.files[0]);e.target.value='';};
 $('attach').onclick=()=>$('videoFile').click();$('detach').onclick=()=>detach();
 video.onloadedmetadata=metadata;video.onerror=mediaError;
 video.onended=()=>{pause();seek(length);};
 $('play').onclick=()=>isPlaying?pause():play();
 $('scrub').oninput=e=>{stopAt=null;seek(+e.target.value);};
 $('speed').onchange=e=>{video.playbackRate=parseFloat(e.target.value);};
 const nudge=amount=>{pause();seek(ms+amount);};
 $('back').onclick=()=>nudge(-100);$('forward').onclick=()=>nudge(100);
 $('take').onclick=()=>{pause();$('target').value=clock(ms);pending();$('target').focus();};
 $('before').onclick=()=>preview(true);$('after').onclick=()=>preview(false);
 $('pinForm').onsubmit=submit;
 $('cut').onchange=$('target').oninput=pending;$('cancel').onclick=renderEdit;
 $('skip').onclick=()=>{try{toggleRange(focus,focus,!current().skip);}catch(err){problem(err);}};
 $('unpin').onclick=()=>{try{commit({...state,points:state.points.filter(p=>p.i!==focus)});}catch(err){problem(err);}};
 $('undo').onclick=()=>step(true);$('redo').onclick=()=>step(false);
 $('prev').onclick=()=>choose(focus-1,true,false);$('next').onclick=()=>choose(focus+1,true,false);
 $('earlier').onclick=()=>{page--;list();$('rows').scrollTop=0;};
 $('later').onclick=()=>{page++;list();$('rows').scrollTop=0;};
 $('search').oninput=$('filter').onchange=()=>{page=0;search();list();$('rows').scrollTop=0;};
 $('rows').onclick=e=>{
   const item=e.target.closest('[data-id]');
   if(!item)return;
   choose(+item.dataset.id,true);
   $('rows').querySelector('.sel')?.focus({preventScroll:true});
 };
 document.addEventListener('keydown',e=>{
   if($('modal').open||e.target.closest('input,textarea,select,button,a')||e.ctrlKey||e.altKey||e.metaKey)return;
   if(e.key===' '){e.preventDefault();$('play').click();}
   if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();nudge(e.key==='ArrowRight'?100:-100);}
 });
 let width=0;
 new ResizeObserver(()=>{
   if(width!==$('plot').clientWidth&&doc){width=$('plot').clientWidth;plot();}
 }).observe($('plot'));
 window.addEventListener('pagehide',e=>{pause();if(!e.persisted&&mediaUrl)URL.revokeObjectURL(mediaUrl);});
 load(V.example(),'',true);
})();
