'use strict';
(()=>{
 const {$,h,toast,download,icon}=Kit,C=Coach,P=PitchScreen;
 const dialog=$('dialog'),now=()=>performance.now(),short=v=>C.clock(v*1000);
 const names=['开场与问题','调研方法','主要发现','解决方案','小结'];
 const sample=C.plan({
   title:'校园自习空间观察',total:480,reserve:120,
   parts:names.map((name,i)=>({
     name,who:['林同学','周同学','周同学','陈同学','林同学'][i],target:[40,75,110,90,45][i],lock:false,page:i+1,
     note:['你上次找自习座位，绕了几层楼？先请大家想一想，再介绍我们为什么记录空位。','交代观察时间、座位的判定标准，以及为什么选这几个区域。','先讲最明显的差异，再说明这些示例数据不能代表整个学期。','请看右侧座位图。讲清入口的提示能解决什么，再说如何避免采集个人信息。','用一句话收束，说明下一步需要补充的数据，然后请老师提问。'][i]
   }))
 });
 let p,session,history=[],doc=null,demo=true,pg=1,preview=0,shown=0,captions=null,loading=false,dirty=false;
 const live=()=>['paused','running'].includes(session.phase);
 const count=()=>doc?.numPages||p.parts.at(-1).page;
 const partIndex=()=>live()?session.index:preview;
 const range=i=>C.pageRange(p,i,count());
 const pages=i=>{const [a,b]=range(i);return '第 '+a+(a===b?'':'–'+b)+' 页';};
 const delta=(x,precise=true)=>x===null?'—':(x>0?'+':'')+C.clock(x,precise);
 const show=(id,value)=>{$(id).hidden=!value;};
 function message(msg=''){$('notice').textContent=msg;show('notice',!!msg);}
 function problem(msg){$('error').textContent=msg;show('error',true);$('error').scrollIntoView({block:'nearest'});}
 P.init(message);
 function modal(title,body,ok='知道了',submit,wide=false,cancel){
   dialog.classList.toggle('wide',wide);
   dialog.setAttribute('aria-labelledby','dialogTitle');
   dialog.innerHTML='<form><div class="between"><h2 id="dialogTitle">'+title+'</h2><button type="button" class="close" id="close" aria-label="关闭">'+icon('close')+'</button></div>'+
     body+'<div class="error" id="error" hidden role="alert"></div><button type="submit" class="primary" id="confirm">'+ok+'</button></form>';
   dialog.onclose=()=>{if(dialog.returnValue!=='ok')cancel?.();};
   $('close').onclick=()=>dialog.close('cancel');
   dialog.querySelector('form').onsubmit=e=>{
     e.preventDefault();
     try{submit?.();dialog.close('ok');}
     catch(err){problem(err.message);}
   };
   dialog.returnValue='';dialog.showModal();dialog.scrollTop=0;
 }
 function install(plan,records=[],pdf=null,example=false){
   P.close();
   if(pdf!==doc||demo!==example)P.dispose(doc);
   p=C.plan(plan);doc=pdf;demo=example;history=records;shown=history.length-1;
   captions=null;message();ready();review();
 }
 function ready(){
   session=new C.Session(p);pg=1;preview=0;render();
 }
 function update(){
   const phase=session.phase,running=phase==='running',done=phase==='done';
   const {ms,local,remaining,deadline}=session.view(now());
   const display=t=>C.clock(Math.ceil(Math.abs(t)/1000)*1000);
   const timer=document.querySelector('.timer');
   timer.dataset.urgency=remaining<0?'late':remaining<=Math.min(30000,p.budget*100)?'soon':'';
   $('phase').textContent=done?'已完成 · 汇报用时':phase==='ready'?'可用汇报时间':(running?'':'已暂停 · ')+(remaining<0?'汇报超时':'汇报剩余');
   $('remaining').textContent=done?C.clock(ms):display(remaining);
   $('localLabel').textContent=done?(remaining<0?'超时':'余量'):(local<0?'本段超时':'本段剩余');
   $('local').textContent=display(done?remaining:local);
   $('local').classList.toggle('warn',done?remaining<0:local<0);
   $('elapsed').style.width=Math.min(100,ms*100/(p.budget*1000))+'%';
   $('deadline').textContent=done?'本轮已记入复盘':!live()?'共 '+p.parts.length+' 段':(deadline<0?'已过交接点 ':'距交接点 ')+display(deadline);
 }
 function restrictions(){
   $('help').disabled=loading;
   for(const id of ['load','save','attach','detach','edit','fresh','example'])$(id).disabled=live()||loading;
   for(const id of ['toggle','advance','forward','back','reset','cast'])$(id).disabled=loading;
   $('balance').disabled=loading||live()||!history[shown]||!C.compatible(p,history[shown].p);
   if(loading)return;
   $('back').disabled=pg===1;
   $('forward').disabled=!live()&&pg===count();
   $('advance').disabled=!live();
   $('undo').disabled=!live()||session.index===0;
   $('reset').disabled=session.phase==='ready'&&pg===1;
 }
 function render(){
   const i=partIndex(),part=p.parts[i],next=p.parts[i+1],done=session.phase==='done';
   $('title').textContent=p.title;
   $('doc').textContent=doc?doc.numPages+' 页':demo?'示例幻灯片':'分段标题页';
   show('detach',!!doc);show('demo',demo);
   $('page').textContent=pg+' / '+count();
   $('speaker').textContent=part.who+' · '+part.name;
   $('note').textContent=part.note||'暂无提词，可在编辑分段中添加。';
   $('handoff').textContent=next?'下一段　'+next.name+' · '+next.who+'　'+pages(i+1):'最后一段　结束后预留 '+short(p.reserve)+' 提问或机动';
   $('turn').textContent=live()?String(i+1)+' / '+p.parts.length+'　'+part.who:done?'第 '+history.length+' 轮':'尚未开始';
   $('budget').textContent='总时长 '+short(p.total)+' · 预留 '+short(p.reserve);
   $('toggle').textContent=({ready:'开始彩排',running:'暂停',paused:'继续彩排',done:'新一轮'})[session.phase];
   $('advance').textContent=i===p.parts.length-1?'完成本轮':'下一段 →';
   $('forward').title=live()&&pg===range(i)[1]?$('advance').textContent:'下一页';
   $('overview').textContent='计划 '+short(p.planned)+' · '+new Set(p.parts.map(a=>a.who)).size+' 位讲者 · '+count()+' 页';
   let sec=0;
   $('pins').innerHTML=p.parts.map(a=>{sec+=a.target;return sec>=p.budget?'':'<i style="left:'+sec/p.budget*100+'%"></i>';}).join('');
   $('order').innerHTML=p.parts.map((x,k)=>{
     const past=session.edges[k+1]!==undefined;
     const t=past?C.clock(session.edges[k+1]-session.edges[k],true):short(x.target);
     return '<button data-i="'+k+'" aria-current="'+(k===i)+'" class="'+(past?'past':'')+'" '+(live()||loading?'disabled':'')+'>'+
       '<em>'+(past?'✓':String(k+1).padStart(2,'0'))+'</em><span>'+h(x.name)+'<small>'+h(x.who)+' · '+pages(k)+(x.lock?' · 已锁定':'')+'</small></span><b>'+t+'</b></button>';
   }).join('');
   const selected=$('order').children[i],parent=$('order');
   if(selected.offsetTop<parent.scrollTop||selected.offsetTop+selected.offsetHeight>parent.scrollTop+parent.clientHeight)
     parent.scrollTop=selected.offsetTop;
   const diff=p.budget-p.planned;
   $('leftover').className=diff<0?'bad':'';
   $('leftover').textContent=diff===0?'分段时间已配平':diff>0?'另有机动 '+short(diff):'分段计划超出 '+short(-diff);
   restrictions();update();
   P.show({doc,page:pg,count:count(),part,demo});
 }

 function toggle(){
   if(session.phase==='done'){ready();toast('已准备新一轮，点开始计时');return;}
   if(session.phase==='running')session.pause(now());
   else{
     if(!live()){pg=1;preview=0;}
     session.start(now());
   }
   render();
 }
 function next(){
   if(!live())return;
   try{session.advance(now());}catch(err){toast(err.message);return;}
   preview=session.index;
   if(session.phase==='done'){
     history.push(session.record());dirty=true;
     if(history.length>30){history.shift();message('已保留最近 30 轮，之前的记录已移出列表。');}
     shown=history.length-1;captions=null;review();
     $('review').scrollIntoView({block:'start'});
   }else pg=p.parts[preview].page;
   render();
 }
 function undo(){
   if(!live()||!session.index)return;
   session.undo();preview=session.index;pg=range(preview)[1];render();
   toast('已撤销上一次交接，这两段的用时已合并');
 }
 function move(step){
   const nextPage=pg+step;
   if(live()){
     const [a,b]=range(session.index);
     if(nextPage>b){next();return;}
     if(nextPage<a){undo();return;}
   }
   if(nextPage<1||nextPage>count())return;
   pg=nextPage;preview=p.parts.findLastIndex(x=>x.page<=pg);render();
 }
 $('toggle').onclick=toggle;$('advance').onclick=next;
 $('undo').onclick=undo;$('back').onclick=()=>move(-1);$('forward').onclick=()=>move(1);
 $('order').onclick=e=>{
   const btn=e.target.closest('[data-i]');if(!btn||live()||loading)return;
   preview=+btn.dataset.i;pg=p.parts[preview].page;render();$('order').children[preview].focus({preventScroll:true});
 };
 $('reset').onclick=()=>{
   if(live())modal('重置本轮','<p>尚未完成的本轮计时会清空，已有复盘保留。</p>','重置本轮',ready);
   else ready();
 };
 function shortcut(code){
   if(dialog.open||loading)return false;
   const keys={Space:toggle,ArrowLeft:()=>move(-1),PageUp:()=>move(-1),PageDown:()=>move(1),ArrowRight:()=>move(1),KeyB:P.blank};
   if(!Object.hasOwn(keys,code))return false;
   keys[code]();return true;
 }
 document.addEventListener('keydown',e=>{
   if(e.repeat||e.ctrlKey||e.metaKey||e.altKey||e.target.closest('input,select,textarea,[contenteditable],a'))return;
   if(e.code==='Space'&&e.target.closest('button')&&e.target.id!=='toggle')return;
   if(shortcut(e.code))e.preventDefault();
 });
 $('cast').onclick=()=>{
   try{P.open(shortcut);if(P.isOpen())toast('只共享新开的放映窗口。双击画面进入全屏，B 键切换黑屏。');}
   catch(err){message(err.message);}
 };
 $('black').onclick=P.blank;
 setInterval(()=>{if(session?.phase==='running')update();},120);
 function bars(list){
   const max=Math.max(...list.flatMap(x=>[x.ms,x.target]));
   return list.map(x=>'<div class="bar"><span>'+h(x.name)+' <small> / '+C.clock(x.target)+'</small></span><span>'+C.clock(x.ms,true)+'　<small class="'+(x.ms>x.target?'bad':'')+'">'+delta(x.ms-x.target)+'</small></span>'+
     '<div class="track" style="--pos:'+x.target/max*100+'%"><i class="'+(x.ms>x.target?'late':'')+'" style="width:'+x.ms/max*100+'%"></i></div></div>').join('');
 }
 function review(){
   const current=history[shown],exists=!!current;
   show('result',exists);show('export',exists);show('empty',!exists);
   if(!exists)return;
   const r=C.summarize(current,history[shown-1]);
   $('history').innerHTML=history.map((x,i)=>'<option value="'+i+'">第 '+(i+1)+' 轮</option>').join('');
   $('history').value=shown;
   $('metrics').innerHTML=[['汇报限时',short(r.p.budget)],['实际用时',C.clock(r.actual,true)],[r.over>0?'超出':'剩余',C.clock(Math.abs(r.over),true),r.over>0],['比上轮',delta(r.change)]]
     .map(([key,value,red])=>'<div class="'+(red?'bad':'')+'">'+key+'<b>'+value+'</b></div>').join('');
   $('suggest').textContent=(r.over>0?'如要保留预定的提问时间，汇报至少需缩短 '+Math.ceil(r.over/1000)+' 秒。':'')+
      (r.most?'“'+r.most.name+'”超出计划最多，多用了 '+C.clock(r.most.delta,true)+'。':'各段均在计划内。')+' 深色刻线是计划时长。';
   $('segments').innerHTML=bars(r.parts);$('speakers').innerHTML=bars(r.speakers);
   $('balance').disabled=live()||loading||!C.compatible(p,current.p);
   drawCaptions();
 }
 function drawCaptions(){
   show('offsetBox',!!captions);show('clearSubs',!!captions);
   if(!captions){$('captions').replaceChildren();return;}
   const off=$('offset').valueAsNumber;
   const data=C.coverage(history[shown],captions.cues,Math.round(off*1000));
   $('subinfo').textContent='正数向后移。用字幕时间区间的并集计算覆盖，不能代表真实说话时长。'+
      (captions.ignored?'已跳过 '+captions.ignored+' 条异常字幕。':'')+(captions.estimated?'部分结束时间由时间码估计。':'');
   $('captions').innerHTML=data.map(({length,first},i)=>{
     const pct=100*length/history[shown].durations[i];
     return '<article><b>'+h(history[shown].p.parts[i].name)+'</b>　<small>字幕覆盖 '+pct.toFixed(1)+'%</small><p>'+h(first||'本段未匹配到字幕')+'</p></article>';
   }).join('');
 }
 $('history').onchange=()=>{shown=+$('history').value;captions=null;review();};
 $('report').onclick=()=>download('彩排记录-第'+(shown+1)+'轮.txt',C.report(history[shown],history[shown-1]));
 $('srt').onclick=()=>{download('彩排章节-第'+(shown+1)+'轮.srt',C.srt(history[shown]));toast('已导出讲者与章节时间码，不含提词和暂停时长');};
 $('attachSubs').onclick=()=>$('subs').click();
 $('clearSubs').onclick=()=>{captions=null;drawCaptions();};
 $('offset').onchange=()=>{
   if(!$('offset').checkValidity()||!Number.isFinite($('offset').valueAsNumber)){$('offset').value=0;toast('请填写正负 3600 秒内的偏移量');}
   drawCaptions();
 };
 $('subs').onchange=async e=>{
   const file=e.target.files[0];e.target.value='';if(!file)return;
   try{
     if(file.size>3*1024*1024)throw Error('请使用 3 MB 以内的 SRT 或 VTT');
     const selected=history[shown],parsed=Transcript.parse(await file.text());
     if(selected!==history[shown])return;
     captions=parsed;$('offset').value=0;drawCaptions();
   }catch(err){toast(err.message);}
 };

 function neutral(pages=3,parts=Math.min(pages,3)){
   return C.distribute({title:'我的课堂汇报',total:480,reserve:120,
     parts:Array.from({length:parts},(_,i)=>({
       name:parts===3?['开场','主体','总结'][i]:'第 '+(i+1)+' 段',who:'讲者 '+(i+1),
       target:parts===3&&i===1?120:60,page:Math.floor(i*pages/parts)+1,note:'',lock:false
     }))
   });
 }
 function edit(fresh=false,source=p,weights=null){
   const input=fresh?neutral():source;
   const onDisk=!fresh&&doc;
   const row=(x,i)=>'<section class="partrow">'+
     '<div class="between wrap"><b>第 '+(i+1)+' 段</b><div class="actions"><label class="inline"><input type="checkbox" class="locked" '+(x.lock?'checked':'')+'>锁定时长</label><button type="button" data-del="'+i+'" class="link danger">移除</button></div></div>'+
     '<div class="fields">'+[['name','环节',x.name,42],['who','讲者',x.who,28],['target','时长',short(x.target),7],['start','起始页',x.page,3]].map(([key,title,value,max])=>
       '<label class="field">'+title+'<input class="'+key+'" value="'+h(value)+'" maxlength="'+max+'" required></label>').join('')+'</div>'+
     '<label class="field">提词（仅自己可见）<textarea class="script" rows="2" maxlength="500" placeholder="写下要点和交接句">'+h(x.note)+'</textarea></label></section>';
   const read=()=>[...$('rows').children].map((el,i)=>{
     const get=key=>el.querySelector('.'+key);
     let target;
     try{target=C.seconds(get('target').value);}catch(e){throw Error('第 '+(i+1)+' 段 · '+e.message);}
     return {name:get('name').value,who:get('who').value,note:get('script').value,
       target,page:Number(get('start').value.normalize('NFKC')),lock:get('locked').checked};
   });
   const extract=()=>C.plan({title:$('subject').value,total:C.seconds($('total').value),reserve:C.seconds($('reserve').value),parts:read()});
   const fill=parts=>{$('rows').innerHTML=parts.map(row).join('');};
   modal(fresh?'新建彩排':weights?'参考本轮重分时间':'编辑分段',
     '<div class="settings"><label class="field">题目<input id="subject" maxlength="64" required></label><label class="field">总时长<input id="total" required></label><label class="field">问答及机动<input id="reserve" required></label></div>'+
     '<p class="hint">时长填分:秒或秒数。第一段从第 1 页开始，后面按页码递增。'+(onDisk?'当前 PDF 共 '+doc.numPages+' 页。':'没有 PDF 时可从第 1 页起，每段填一页。')+'</p>'+
     (weights?'<p class="note">已按这一轮各段的实际用时重分可用时间，锁定的段落保持原值。可修改后再应用。</p>':'')+
     '<div id="rows"></div><div class="between wrap"><button id="add" type="button" class="soft">＋ 添加环节</button><button type="button" id="fit">按比例配平剩余时间</button></div>'+
     '<div class="hint" id="check"></div>'+
     (fresh&&dirty?'<p class="note">新建会关闭投屏并替换当前记录。需要保留时请先关闭窗口并保存记录。</p>':''),
     '应用分段',()=>{
       const next=extract();
       if(onDisk&&next.parts.at(-1).page>doc.numPages)throw Error('起始页超出了当前 PDF 页数');
       const keepDemo=!fresh&&demo&&next.parts.length===5&&next.parts.every((x,i)=>x.page===i+1&&x.name===names[i])&&next.title===sample.title;
       install(next,fresh?[]:history,fresh?null:doc,keepDemo);dirty=true;
     },true);
   $('subject').value=input.title;$('total').value=short(input.total);$('reserve').value=short(input.reserve);fill(input.parts);
   const check=()=>{
     show('error',false);
     try{
       const cfg=extract(),diff=cfg.budget-cfg.planned;
       $('check').textContent='可用 '+short(cfg.budget)+' · 已分配 '+short(cfg.planned)+' · '+(!diff?'已配平':diff>0?'剩余 '+short(diff):'超出 '+short(-diff));
       $('check').className=diff<0?'bad':'hint';
     }catch(err){$('check').textContent=err.message;$('check').className='bad';}
   };
   function attempt(fn){try{fn();check();}catch(err){problem(err.message);}}
   $('add').onclick=()=>attempt(()=>{
     const parts=read();if(parts.length>=60)throw Error('最多添加 60 个环节');
     const start=parts.at(-1).page+1;
     if(onDisk&&start>doc.numPages)throw Error('没有可分配的后续页，请先修改前一段的起始页');
     $('rows').insertAdjacentHTML('beforeend',row({name:'第 '+(parts.length+1)+' 段',who:parts.at(-1).who,note:'',page:start,target:60,lock:false},parts.length));
     $('rows').scrollTop=$('rows').scrollHeight;
   });
   $('rows').onclick=e=>{
     const btn=e.target.closest('[data-del]');if(!btn)return;
     attempt(()=>{
       const parts=read();
       if(parts.length===1)throw Error('请保留至少一个环节');
       parts.splice(+btn.dataset.del,1);parts[0].page=1;fill(parts);
     });
   };
   $('fit').onclick=()=>attempt(()=>{
     const next=C.distribute(extract());
     for(const [i,x] of next.parts.entries())$('rows').children[i].querySelector('.target').value=short(x.target);
   });
   dialog.querySelector('form').oninput=check;check();
 }
 $('edit').onclick=()=>edit();
 $('fresh').onclick=()=>edit(true);
 $('balance').onclick=()=>{
   try{
     const weights=history[shown].durations;
     if(!C.compatible(p,history[shown].p))throw Error('请先选择与当前环节一致的轮次');
     edit(false,C.distribute(p,weights),weights);
   }catch(err){toast(err.message);}
 };
 $('attach').onclick=()=>$('pdf').click();
 $('pdf').onchange=async e=>{
   const file=e.target.files[0];e.target.value='';if(!file||live()||loading)return;
   let pdf=null;
   try{
     if(file.size>40*1024*1024)throw Error('PDF 不能超过 40 MB');
     loading=true;restrictions();message('正在读取 PDF…');
     pdf=await Reader.open(file);
     if(pdf.numPages>500)throw Error('请将幻灯片控制在 500 页以内');
     const keep=p.parts.at(-1).page<=pdf.numPages;
     message();
     modal('载入 '+pdf.numPages+' 页幻灯片','<p>已在本机打开 PDF，换文件会关闭当前投屏。请查看每段起始页是否合适。</p>'+
       (keep?'':'<div class="note">页数少于当前最后一段的起始页，需重新分段。</div>')+
       '<label class="field">分段方式<select id="mode">'+
       (keep?'<option value="keep">保留当前分段、提词与记录</option>':'')+
       '<option value="split" '+(demo?'selected':'')+'>新建分段并清空原记录</option></select></label>'+
       '<label id="countField" class="field">按页数均分为几段<input id="nparts" type="number" min="1" max="'+Math.min(60,pdf.numPages)+'" value="'+Math.min(3,pdf.numPages)+'"></label>'+
       (dirty?'<p class="hint">原记录有未保存的内容。如需保留，可关闭窗口先导出 JSON。</p>':''),
       '使用这份 PDF',()=>{
         const reuse=$('mode').value==='keep';
         const n=$('nparts').valueAsNumber;
         if(!reuse&&(!Number.isInteger(n)||n<1||n>Math.min(60,pdf.numPages)))throw Error('请检查环节数量');
         install(reuse?p:neutral(pdf.numPages,n),reuse?history:[],pdf);dirty=true;
       },false,()=>Reader.close(pdf).catch(()=>{}));
     const change=()=>{show('countField',$('mode').value==='split');$('nparts').disabled=$('mode').value!=='split';};
     $('mode').onchange=change;change();
   }catch(err){
     if(pdf)await Reader.close(pdf).catch(()=>{});
     message(err.name==='PasswordException'?'暂不支持带密码的 PDF。':/40 MB|500 页/.test(err.message)?err.message:'无法打开这份 PDF，请检查文件是否完整并使用新版浏览器。');
   }finally{loading=false;restrictions();}
 };
 $('detach').onclick=()=>install(p,history);
 $('save').onclick=()=>{
   const data=C.project(p,history);
   download('答辩彩排-'+Kit.date()+'.json',JSON.stringify(data),'application/json');
   dirty=false;toast('记录含讲者和提词，不含 PDF 与字幕，请妥善保管');
 };
 $('load').onclick=()=>$('json').click();
 $('json').onchange=async e=>{
   const file=e.target.files[0];e.target.value='';if(!file||loading||live())return;
   try{
     if(file.size>6*1024*1024)throw Error('请使用不超过 6 MB 的记录');
     const data=C.restore(JSON.parse(await file.text()));if(live()||dialog.open||loading)return;
     modal('恢复记录','<p>'+h(data.p.title)+' · '+data.p.parts.length+' 段 · '+data.history.length+' 轮</p><p>将替换当前彩排。恢复后再导入相应的 PDF，选择保留分段。</p>',
       '恢复',()=>{install(data.p,data.history);dirty=false;});
   }catch(err){toast(err instanceof SyntaxError?'请选择有效的记录文件':err.message);}
 };
 $('example').onclick=()=>modal('恢复示例','<p>将替换当前计划与历史，并移除 PDF 及字幕。</p>','恢复示例',()=>{install(sample,[],null,true);dirty=false;});
 $('help').onclick=()=>modal('怎样排练',
   '<p>先导入幻灯片的 PDF 版本，或新建一份只有标题的计划。编辑分段，设置每一段的讲者、时长、起始页与私用提词。总时长减去问答及机动时间，就是汇报限时。</p>'+
   '<p>开始前可以预览，正式开始时从第一页计时。左右方向键或翻页笔翻页，跨过分段边界即记录一次交接。也可直接按“下一段”。最后一段继续翻页会完成本轮。</p>'+
   '<p>暂停期间不计时。撤销交接会合并上次交接前后的时长。倒计时结束后继续计时。请保持设备唤醒，部分系统休眠期间会停止计时。</p>'+
   '<p>复盘中，只有项目、分段名、页码和讲者相同的相邻两轮才比较。保留最近 30 轮。章节 SRT 可配合剪去暂停部分的录音导入回听卡。</p>'+
   '<p class="note">只共享独立打开的放映窗口，双击全屏，按 B 切黑屏。PDF 页面上原有的备注仍会显示。文件仅在浏览器本地处理，网页不会录音。</p>');
 install(sample,[],null,true);
})();
