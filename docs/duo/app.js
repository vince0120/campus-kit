'use strict';
(()=>{
 const {$,h,icon,download,toast,toolLink}=Kit,{t,message,flag,change,english}=ParallelWords;
 const P=Parallel,m=$('modal'),by=id=>document.querySelectorAll(id);
 const PAGE=48,side=n=>n?'B':'A',hist=[];
 let docs,state,current,focus=0,demo=true,set=0,shown=false,dirty=false,generation=0;
 let results=[],writeCost=0;
 const row=()=>current.analysis.rows[focus],data=()=>current.analysis;
 const player=ClipPlayer(row);
 const clock=v=>P.clock(v).replace(/\.000$/,'');
 const interval=c=>clock(c.a)+' – '+clock(c.b);
 const labelMode=mode=>mode==='length'?t('按句长配对','By length'):t('按时间配对','By time');
 const hide=k=>$('blind').value===k||$('blind').value==='all';
 const tool=(slug,zh,en)=>'<a href="'+toolLink(slug,english())+'" target="_blank" rel="noopener noreferrer">'+t(zh,en)+' ↗</a>';
 function warn(e){
   const node=$(m.open?'warning':'notice');
   node.textContent=message(e);node.hidden=false;
   node.scrollIntoView({block:'nearest'});
 }
 function clear(){
   $('notice').hidden=$('warning').hidden=true;
 }
 function safely(fn){
   return async(...args)=>{
     const id=generation;
     clear();
     try{await fn(...args);}
     catch(err){if(generation===id)warn(err);}
   };
 }
 function dialog(title,body){
   player.stop();generation++;clear();
   $('heading').textContent=title;
   $('body').innerHTML=body;
   if(!m.open)m.showModal();
   $('close').focus();m.scrollTop=0;
 }
 function close(){
   generation++;m.close();$('body').replaceChildren();clear();
 }
 $('close').onclick=close;
 m.oncancel=e=>{e.preventDefault();close();};
 function selectOptions(options,value){
   return options.map(([id,label])=>'<option value="'+id+'"'+(id===value?' selected':'')+'>'+label+'</option>').join('');
 }
 function overview(){
   const a=data(),c=current,shift=state.clock.shift;
   $('demo').hidden=!demo;
   $('method').textContent=labelMode(state.mode)+' · A '+c.left.length+' / B '+c.right.length+
     (state.clock.pins.length?' · '+state.clock.pins.length+t(' 个锚点',state.clock.pins.length===1?' anchor':' anchors'):'')+
     (shift?' · '+(shift>0?'+':'')+shift/1000+' s':'');
   $('summary').innerHTML='<span><b>'+a.paired+'</b>'+t('组双语',a.paired===1?'pair':'pairs')+'</span>'+
     '<span><b>'+a.multi+'</b>'+t('组跨条','regrouped')+'</span>'+
     '<button class="link pending" id="checkList"><b>'+a.review+'</b>'+t('组待核对','to check')+'</button>';
   $('checkList').onclick=()=>useFilter('review');
   $('filter').innerHTML=selectOptions([
     ['all',t('全部','All')+' '+a.rows.length],
     ['star',t('星标','Starred')+' '+a.stars],
     ['review',t('待核对','To check')+' '+a.review],
     ['single',t('单边','One side')+' '+a.unpaired],
     ['blocked',t('待补全','Unresolved')+' '+a.blocked],
     ['multi',t('跨条','Regrouped')+' '+a.multi]
   ],$('filter').value);
   $('search').placeholder=t('查找字幕','Search captions');
   const notes=[];
   if(a.blocked){
     notes.push('<button class="link" id="blocked"><b>'+a.blocked+t(' 组待补全',' unresolved')+' →</b></button>'+
       t('请补上空句，或核对并确认建议的结束时间。','Fill empty cues or check and accept proposed end times.'));
   }
   if(c.plan.different)notes.push(t('两轨时长差距较大，请核对版本，在“调整配对”中选择方法或校时。','Lengths differ. Check for different editions, adjust pairing or add anchors.'));
   if(state.mode==='length')notes.push(t('按句长配对不参考时间，请复核顺序和缺句。','Length matching ignores timing. Check the order and gaps.'));
   else if(a.unpaired>a.rows.length*.32&&a.rows.length>=5)notes.push(t('单边句较多。可试试调整 B 时间或切换到按句长配对。','Many one-sided groups. Try shifting B or pairing by length.'));
   $('caution').innerHTML=notes.join('<br>');$('caution').hidden=!notes.length;
   if($('blocked'))$('blocked').onclick=()=>useFilter('blocked');
   $('footnote').innerHTML=t('未标出的句组也可能错配。用 A 的时间回放，只有 B 时用校正后的 B。进度只在此页，离开前请保存草稿。需要先调一条字幕的时间？试试 ','Unflagged pairs can still be wrong. Playback uses A, or adjusted B if A is missing. Save a draft before leaving. To fix a single track, try ')+
     tool('sync','字幕校时','Caption Sync')+t('。','.');
 }
 function filter(){
   const f=$('filter').value,q=$('search').value.trim().normalize('NFKC').toLowerCase();
   return data().rows.filter(r=>{
     const ok=f==='all'||f==='review'&&r.review||f==='single'&&(!r.A||!r.B)||f==='star'&&r.u.star||
       f==='blocked'&&r.blocked||f==='multi'&&r.A&&r.B&&(r.A.count>1||r.B.count>1);
     return ok&&(!q||['A','B'].some(k=>!hide(k)&&r[k]?.text.normalize('NFKC').toLowerCase().includes(q)));
   });
 }
 function list(follow=false){
   results=filter();
   const index=results.findIndex(r=>r.index===focus);
   if(follow&&index>=0)set=Math.floor(index/PAGE);
   const max=Math.max(0,Math.ceil(results.length/PAGE)-1);
   set=Math.min(max,Math.max(0,set));
   const items=results.slice(set*PAGE,(set+1)*PAGE);
   const part=(s,k)=>!s?'—':hide(k)?t('已遮住','Hidden'):h(s.text.slice(0,130)||t('待补文字','Missing text'));
   const fragment=(r,k)=>'<span dir="auto" class="fragment">'+part(r[k],k)+'</span>';
   $('list').innerHTML=items.map(r=>
     '<button data-row="'+r.index+'"'+(focus===r.index?' aria-current="true"':'')+'>'+
     '<span><strong>'+P.clock(r.a).split('.')[0]+'</strong>'+(r.u.star?'<i>★</i>':'')+
     (r.review?'<em>'+t('核对','Check')+'</em>':r.u.checked?'<small>✓</small>':'')+'</span>'+
     '<span class="fragments">'+fragment(r,'A')+fragment(r,'B')+'</span></button>'
   ).join('')||'<p class="hint">'+t('没有符合的句组。查找时会跳过被遮住的一栏。','No matching groups. Search skips hidden sides.')+'</p>';
   $('hits').textContent=(results.length>PAGE?(set*PAGE+1)+'–'+(set*PAGE+items.length)+' / ':'')+results.length+t(' 组',' groups');
   $('prevSet').disabled=set===0;$('nextSet').disabled=set>=max;
   $('paging').hidden=results.length<=PAGE;
   const target=$('list').querySelector('[aria-current]');
   if(follow&&target){
     const box=$('list'),r=target.getBoundingClientRect(),b=box.getBoundingClientRect();
     if(r.top<b.top||r.bottom>b.bottom)box.scrollTop+=r.top-b.top-(b.height-r.height)/2;
   }
   arrows();
 }
 function neighbor(dir){
   return dir>0?results.find(r=>r.index>focus):results.findLast(r=>r.index<focus);
 }
 function arrows(){
   $('prev').disabled=!neighbor(-1);$('next').disabled=!neighbor(1);
 }
 function useFilter(f){
   $('search').value='';$('filter').value=f;set=0;
   const found=filter();
   if(found.length)move(found[0].index);
   else list();
   if(matchMedia('(max-width:760px)').matches)$('groups').scrollIntoView({block:'start'});
 }
 function ribbon(r){
   const {i,j,k,l}=r.u;
   const A=current.left.slice(i,j),B=current.right.slice(k,l);
   const start=Math.min(r.a,r.B?.a??Infinity),end=Math.max(r.b,r.B?.b??0);
   const pos=t=>1000*(t-start)/(end-start);
   const band=(arr,y,color)=>arr.map(c=>{
     const x=pos(c.a),w=Math.max(1,pos(c.b)-x);
     return '<rect x="'+x.toFixed(2)+'" width="'+w.toFixed(2)+'" y="'+y+'" height="15" rx="4" fill="'+color+'" stroke="white" stroke-width="3"><title>'+side(y===3?0:1)+' '+(c.i+1)+' · '+interval(c)+'</title></rect>';
   }).join('');
   return '<svg aria-hidden="true" viewBox="0 0 1000 42" preserveAspectRatio="none">'+band(A,3,'#389677')+band(B,24,'#8b7acc')+'</svg>';
 }
 function line(r,k){
   const u=r.u,s=r[k],n=k==='A'?P.numbers(u.i,u.j):P.numbers(u.k,u.l);
   const cover=hide(k)&&!shown;
   const absent=!s?t('这边没有对应原句','No corresponding cue'):t('原句没有文字，点“校对原句”补全。','Missing text. Use Edit to fill it.');
   const text=!s?.text?'<p class="quiet">'+absent+'</p>':
    cover?'<button data-show>'+t('点开看原句','Reveal caption')+'</button>':'<p dir="auto">'+h(s.text)+'</p>';
   return '<section class="cue '+k+'"><div class="row"><b>'+k+'</b><span>'+t('原句 ','Cue ')+n+'</span><span>'+ (s?interval(s):'—')+
     '</span></div>'+text+'</section>';
 }
 function compare(){
   const text=$('attempt').value,r=row();
   const answer=['A','B'].filter(hide).map(k=>r[k]?.text||'').join(' ');
   $('match').textContent='';
   if(!shown||!text.trim()||!answer.trim())return;
   const d=Dictation.compare(text,answer);
   if(!d){$('match').textContent=t('文字过长或没有可比较的词，请对照上方原句。','Too long or no words to compare. Check against the captions above.');return;}
   $('match').innerHTML=d.match===d.typed&&d.match===d.target?t('词字全部对上了。','All words and characters matched.'):
    '<p>'+t('绿色补上，划线删去。忽略大小写和标点。','Add green words. Remove crossed-out words. Case and punctuation are ignored.')+'</p>'+
    d.steps.map(([type,s])=>type==='match'?h(s):type==='remove'?'<del>'+h(s)+'</del>':'<ins>'+h(s)+'</ins>').join(' ');
 }
 function show(){
   const r=row();
   $('reading').innerHTML=line(r,'A')+line(r,'B');
   $('exercise').hidden=!['A','B'].some(k=>hide(k)&&r[k]?.text);
   $('reveal').textContent=shown?t('再遮住','Hide again'):t('揭晓并核对','Reveal & compare');
   compare();
 }
 function detail(){
   const r=row(),u=r.u;
   $('position').textContent=(focus+1)+' / '+data().rows.length;
   $('star').textContent=u.star?'★':'☆';$('star').setAttribute('aria-pressed',!!u.star);
   $('star').setAttribute('aria-label',t('标星','Star group'));
   $('interval').innerHTML=icon('clock',16)+' '+interval(r);
   $('track').innerHTML=ribbon(r);
   $('flags').classList.toggle('done',!!u.checked);
   $('flags').innerHTML=r.flags.map(code=>'<span>'+flag(code)+'</span>').join('')+
     (u.checked?'<span>✓ '+t('已核对','Checked')+'</span>':'');
   $('merge').disabled=focus===data().rows.length-1;
   $('split').disabled=(u.j-u.i+u.l-u.k)<2;
   $('undo').disabled=!hist.length;
   $('confirm').disabled=r.blank;
   $('confirm').textContent=u.checked?t('取消确认','Uncheck'):r.repaired?t('核对时间','Check times'):t('✓ 确认本组','✓ Mark checked');
   show();arrows();player.label();
 }
 function resetPractice(){
   player.change();shown=false;$('attempt').value='';
 }
 function redraw(reset=true){
   if(reset)resetPractice();
   overview();list(true);detail();
 }
 function move(index,scroll=false){
   if(!data().rows[index])return;
   if(focus!==index)resetPractice();
   focus=index;list(true);detail();
   if(scroll&&matchMedia('(max-width:760px)').matches)$('study').scrollIntoView({block:'start'});
 }
 function step(dir){
   const n=neighbor(dir);if(n)move(n.index);
 }
 function resetFilter(){
   $('search').value='';$('filter').value='all';set=0;
 }
 function load(next,isDemo=false){
   const c=P.compute(next.docs,next.state);
   player.detach();close();
   docs=next.docs;state=next.state;focus=next.focus;demo=isDemo;
   current=c;hist.length=0;writeCost=0;dirty=false;
   resetFilter();$('blind').value='both';redraw();window.scrollTo(0,0);
 }
 function apply(next,index=focus,reset=true,resetList=false){
   const c=P.compute(docs,next);
   const cost=JSON.stringify(state).length;
   hist.push({state,focus,cost});writeCost+=cost;
   while(hist.length>1&&(hist.length>30||writeCost>16000000))writeCost-=hist.shift().cost;
   focus=index;state=next;current=c;dirty=true;
   if(resetList)resetFilter();
   close();redraw(reset);
 }
 function mark(key){
   const units=state.units.slice(),u=row().u;
   units[focus]={...u,[key]:!u[key]};
   apply({...state,units},focus,false);
 }
 $('list').onclick=e=>{
   const btn=e.target.closest('button[data-row]');if(btn)move(+btn.dataset.row,true);
 };
 $('prev').onclick=()=>step(-1);$('next').onclick=()=>step(1);
 $('jump').onclick=()=>$('groups').scrollIntoView({block:'start'});
 $('locate').onclick=()=>{resetFilter();list(true);};
 $('prevSet').onclick=()=>{set--;list();$('list').scrollTop=0;};
 $('nextSet').onclick=()=>{set++;list();$('list').scrollTop=0;};
 $('filter').onchange=()=>{set=0;list();$('list').scrollTop=0;};
 $('search').oninput=()=>{set=0;list();$('list').scrollTop=0;};
 $('blind').onchange=()=>{resetPractice();list(true);show();};
 $('reveal').onclick=()=>{shown=!shown;show();};
 $('reading').onclick=e=>{if(e.target.closest('[data-show]')){shown=true;show();}};
 $('attempt').oninput=compare;
 $('star').onclick=safely(()=>mark('star'));
 $('confirm').onclick=safely(()=>row().repaired&&!row().u.checked?edit():mark('checked'));
 $('merge').onclick=safely(()=>apply({...state,units:P.merge(state.units,focus)}));
 $('undo').onclick=safely(()=>{
   if(!hist.length)return;
   const entry=hist.pop();writeCost-=entry.cost;
   state=entry.state;focus=entry.focus;dirty=true;current=P.compute(docs,state);
   resetFilter();redraw();toast(t('已撤销上一步','Undone'));
 });
 $('language').onclick=()=>{change();clear();redraw(false);};
 addEventListener('keydown',e=>{
   if(m.open||e.ctrlKey||e.metaKey||e.altKey||e.target.closest('textarea,input,select,video'))return;
   if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
     e.preventDefault();step(e.key==='ArrowLeft'?-1:1);
   }
 });
 function replacement(){
   return dirty?'<label class="error"><input type="checkbox" id="allow">'+t('已有修改。确认替换当前内容和撤销记录。','Unsaved edits. Replace this session including undo history.')+'</label>':'';
 }
 function allowed(){
   if($('allow')&&!$('allow').checked){$('allow').focus();throw Error('replace');}
 }
 function saveDraft(){
   download('CampusKit-Parallel.json',P.project(docs,state,focus),'application/json');dirty=false;
   if(m.open)close();
   toast(t('草稿含两份原字幕，请妥善保存。','Draft includes the original tracks. Keep it private.'));
 }
 async function textFile(file,max=10400000){
   if(!file)throw Error('file');
   if(file.size>max)throw Error('size');
   let bytes;
   try{bytes=await file.arrayBuffer();}catch{throw Error('file');}
   try{return new TextDecoder('utf-8',{fatal:true}).decode(bytes);}catch{throw Error('encoding');}
 }
 const sample=()=>{
   const docs=ParallelExample();load({docs,state:P.initialize(docs),focus:0},true);
 };
 $('drafts').onclick=()=>{
   dialog(t('存取草稿','Drafts'),
     '<p>'+t('JSON 草稿包含两份原字幕、修改和当前句组，不含媒体文件与默写内容。关闭页面不会自动保存。','A JSON draft keeps both original tracks, edits and your position. Media and typed exercises stay out. There is no autosave.')+'</p>'+
     '<button id="save" class="primary">'+t('保存草稿','Save draft')+'</button><hr class="rule">'+replacement()+
     '<label class="field">'+t('打开草稿','Open draft')+'<input type="file" id="restore" accept=".json"></label>'+
     '<button id="example">'+t('重新打开示例','Reset to sample')+'</button>');
   $('save').onclick=safely(saveDraft);
   $('example').onclick=safely(()=>{allowed();sample();});
   $('restore').onchange=safely(async e=>{
     const file=e.target.files[0],id=generation;
     e.target.value='';if(!file)return;
     allowed();
     const s=await textFile(file,56000000);
     if(generation!==id||!m.open)return;
     allowed();load(P.restore(s));
   });
 };
 $('open').onclick=()=>{
   const track=k=>'<div class="entry" data-side="'+k+'"><label class="field">'+k+
     (k==='A'?t(' · 主时间轴',' · Playback timeline'):t(' · 另一种语言',' · Second language'))+
     '<input type="file" id="file'+k+'" accept=".srt,.vtt"></label><details id="paste'+k+'"><summary>'+
     t('或直接粘贴字幕','Or paste captions')+'</summary><textarea autocomplete="off" rows="4" spellcheck="false" aria-label="'+k+'"></textarea></details></div>';
   dialog(t('打开两份字幕','Open two caption tracks'),
     '<p class="hint">'+t('同一段课的两种语言，各放一份 UTF-8 的 SRT 或 VTT，最多各 6,000 条。请先准备好两种文字，本工具不会生成译文。','Use two existing languages of the same lecture, in UTF-8 SRT or VTT. Up to 6,000 cues each. No translation is generated.')+'</p>'+
     track('A')+track('B')+replacement()+
     '<button id="pair" class="primary">'+t('开始配对','Pair captions')+'</button>');
   for(const k of ['A','B']){
     const file=$('file'+k),details=$('paste'+k),text=details.querySelector('textarea');
     file.onchange=()=>{if(file.files[0]){text.value='';details.open=false;}};
     text.oninput=()=>{file.value='';};
   }
   $('pair').onclick=safely(async()=>{
     allowed();
     const id=generation,btn=$('pair'),inputs=['A','B'].map(k=>[$('file'+k).files[0],$('paste'+k).querySelector('textarea').value]);
     btn.disabled=true;btn.textContent=t('正在配对…','Pairing…');
     try{
       const ds=[];
       for(const [i,[file,paste]] of inputs.entries()){
         try{
           const s=file?await textFile(file):paste;
           if(id!==generation||!m.open)return;
           if(!s.trim())throw Error('empty');
           ds.push(P.parse(s));
         }catch(e){e.side=side(i)+' · ';throw e;}
       }
       if(id!==generation||!m.open)return;
       allowed();load({docs:ds,state:P.initialize(ds),focus:0});
     }finally{btn.disabled=false;btn.textContent=t('开始配对','Pair captions');}
   });
 };
 function cueRanges(r){
   const u=r.u;return [current.left.slice(u.i,u.j),current.base.slice(u.k,u.l)];
 }
 function edit(){
   const r=row();
   function input(c,n){
     const f=docs[n].fixes.find(f=>f.i===c.i),k=side(n);
     const proposed=f?'<div class="error">'+t('原结束时间 ','Original end ')+P.clock(f.b)+
       t('，建议改为 ',' · Proposed ')+P.clock(f.end)+'</div>':'';
     const raw=docs[n].cues[c.i];
     const old=(raw.text!==c.text||raw.b!==c.b)?'<details><summary>'+t('查看原句','Show original')+'</summary><div class="original">'+
       h(raw.text)+' · '+P.clock(f?.b??raw.b)+'</div></details>':'';
     return '<div class="entry" data-side="'+k+'" data-index="'+c.i+'"><div class="between wrap"><strong>'+k+' '+(c.i+1)+' · '+P.clock(c.a)+'</strong>'+
       '<label class="hint">'+t('结束 ','End ')+'<input class="end" value="'+P.clock(c.b)+'"></label></div>'+proposed+
       '<textarea rows="2" maxlength="4000" autocomplete="off" aria-label="'+k+' '+(c.i+1)+'">'+h(c.text)+'</textarea>'+old+'</div>';
   }
   const cues=cueRanges(r);
   dialog(t('校对原句','Edit original cues'),
     '<p class="hint">'+t('显示平移和锚点校时前的时间。所有修改留在草稿，原文件不变。','Times are shown before shifts and anchors. Changes stay in the draft. The original files are untouched.')+'</p>'+
     cues.map((list,n)=>list.map(c=>input(c,n)).join('')).join('')+
     '<div class="editBottom actions last"><button id="applyText">'+t('只保存修改','Save edits')+'</button>'+
     '<button id="applyChecked" class="primary">'+t('保存并确认本组','Save & mark checked')+'</button></div>');
   function update(checked){
     const edits=state.edits.map(v=>({texts:{...v.texts},ends:{...v.ends}}));
     for(const el of by('#body .entry')){
       const n=el.dataset.side==='A'?0:1,i=+el.dataset.index;
       try{
         const end=P.time(el.querySelector('.end').value);
         const text=el.querySelector('textarea').value.trim().replace(/\s+/g,' ').normalize('NFC');
         if(!text)throw Error('text');
         const raw=docs[n].cues[i];
         if(end<=raw.a)throw Error('time');
         if(end!==raw.b)edits[n].ends[i]=end;else delete edits[n].ends[i];
         if(text!==raw.text)edits[n].texts[i]=text;else delete edits[n].texts[i];
       }catch(e){e.side=side(n)+' '+(i+1)+' · ';throw e;}
     }
     const units=state.units.slice();units[focus]={...r.u,checked};
     apply({...state,edits,units});
   }
   $('applyText').onclick=safely(()=>update(false));
   $('applyChecked').onclick=safely(()=>update(true));
 }
 $('edit').onclick=edit;
 $('split').onclick=()=>{
   const r=row(),cues=cueRanges(r),n=cues[0].length,m=cues[1].length;
   function selector(k,length){
     return '<label class="field">'+k+'<select id="cut'+k+'">'+
       selectOptions(Array.from({length:length+1},(_,n)=>[n,n+' / '+length]),length>=2?Math.ceil(length/2):k==='A'||n>1?length:0)+'</select></label>';
   }
   dialog(t('拆成两组','Split into two groups'),
     '<p>'+t('第一组各保留几条？填 0 可把这一栏全部放到下一组。','How many cues stay in the first group? Select 0 to move that whole side to the next group.')+'</p>'+
     '<div class="pair">'+selector('A',n)+selector('B',m)+'</div><div class="stack" id="cuts"></div>'+
     '<button id="doSplit" class="primary">'+t('确认拆开','Split here')+'</button>');
   const show=()=>{
     const x=+$('cutA').value,y=+$('cutB').value;
     const part=(list,cut,first)=>'<p dir="auto">'+(h((first?list.slice(0,cut):list.slice(cut)).map(c=>c.text).join(' '))||'—')+'</p>';
     $('doSplit').disabled=x+y===0||x+y===n+m;
     $('cuts').innerHTML=[true,false].map((v,k)=>'<div class="entry"><b>'+t('第 '+(k+1)+' 组','Group '+(k+1))+'</b>'+
       part(cues[0],x,v)+part(cues[1],y,v)+'</div>').join('');
   };
   $('cutA').onchange=$('cutB').onchange=show;show();
   $('doSplit').onclick=safely(()=>apply({...state,units:P.split(state.units,focus,+$('cutA').value,+$('cutB').value)}));
 };
 $('settings').onclick=()=>{
   const guess=P.estimate(current.left,current.base),plan=current.plan;
   const shiftHint=guess?
     '<div class="hint">'+t('根据原始时间估计 B 平移 ','Estimated shift from original cue times ')+
       (guess.ms>0?'+':'')+guess.ms/1000+' s · '+(guess.clear?t('峰值较清晰','clearer peak'):t('不确定，请先试听','uncertain, check manually'))+
       (guess.usable?'<button id="guess" class="link">'+t('填入','Use estimate')+'</button>':t('，会越过时间边界',' · out of bounds'))+'</div>':'';
   dialog(t('调整配对','Adjust pairing'),
     '<label class="field">'+t('配对方式','Method')+'<select id="mode">'+
       selectOptions([['time',labelMode('time')],['length',labelMode('length')],['auto',t('自动选择','Automatic')]],state.mode)+'</select></label>'+
     '<p class="hint">'+t('字幕跨度 ','Duration ')+ 'A '+P.clock(plan.a)+' · B '+P.clock(plan.b)+'<br>'+
       t('同一版本选时间。时长相差很大、两边都有标点时可试句长。两种方法都不判断语义。','Use time for the same edition. Try length for different durations with punctuation on both sides. Neither mode checks meaning.')+'</p>'+
     '<div class="seat"><label class="field">'+t('额外平移 B（秒，正数推迟）','Shift B after anchors (seconds, positive is later)')+
       '<input id="shift" value="'+state.clock.shift/1000+'"></label>'+shiftHint+'</div>'+
     '<div class="seat"><div class="between wrap"><h3>'+t('锚点 · 用原句序号','Anchors · original cue numbers')+'</h3><button class="link" id="addPin">'+t('＋ 加锚点','+ Add anchor')+'</button></div>'+
     '<div id="pins"></div><p class="hint">'+t('把 B 的起点对到 A。一点平移，多点按区间拉伸，区间外延用最近的偏移。锚点只校时，不强制绑定句组。','Align starts of B to A. One anchor shifts, multiple anchors stretch between points. Outside them, the nearest offset holds. Anchors adjust time only.')+'</p></div>'+
     '<div class="note">'+t('重新配对会重置手工分组和确认状态，保留文字、时间修改和星标。可撤销。','Pairing again resets manual groups and checks. Edits to text and end times and starred cues carry over. You can undo.')+'</div>'+
     '<div class="actions last"><button id="zero">'+t('重置校时','Clear timing')+'</button><button id="again" class="primary">'+t('重新配对','Pair again')+'</button></div>');
   function pin([a,b]){
     const el=document.createElement('div');el.className='row';
     el.innerHTML=['A','B'].map((k,i)=>'<label class="row grow">'+k+
       '<input type="number" min="1" max="'+docs[i].cues.length+'" value="'+((i?b:a)+1)+'"></label>').join('')+
       '<button class="close" aria-label="'+t('移除锚点','Remove anchor')+'">✕</button>';
     el.querySelector('button').onclick=()=>{el.remove();disable();};
     $('pins').append(el);disable();
   }
   function disable(){
     $('addPin').disabled=$('pins').childElementCount>=20;
     if($('guess'))$('guess').disabled=!!$('pins').childElementCount;
   }
   state.clock.pins.forEach(pin);
   $('addPin').onclick=()=>{
     const u=row().u;
     pin([Math.min(u.i,current.left.length-1),Math.min(u.k,current.base.length-1)]);
   };
   if($('guess'))$('guess').onclick=()=>$('shift').value=guess.ms/1000;
   $('zero').onclick=()=>{$('pins').replaceChildren();$('shift').value=0;disable();};
   $('again').onclick=safely(()=>{
     const s=$('shift').value.trim();
     if(!/^[+-]?\d+(?:[.,]\d{1,3})?$/.test(s))throw Error('points');
     const shift=Math.round(Number(s.replace(',','.'))*1000);
     const pins=[...$('pins').children].map(el=>[...el.querySelectorAll('input')].map(x=>Number(x.value)-1));
     const next=P.regroup(docs,state,{pins,shift},$('mode').value);
     const {i,j,k}=row().u;
     const index=next.units.findIndex(u=>i<j?u.i<=i&&i<u.j:u.k<=k&&k<u.l);
     apply(next,index,true,true);
   });
 };
 function printStudy(rows,reverse,worksheet){
   const order=reverse?['B','A']:['A','B'];
   const sheet=(title,blank,key=false)=>{
     const groups=rows.map(r=>{
       const lines=order.map((k,n)=>{
         const item=r[k];if(!item)return '';
         const ruled=blank&&n===1&&r[order[0]];
         return '<div class="answer '+k+(ruled?' ruled':'')+'"><b>'+k+'</b><span dir="auto">'+(ruled?'':h(item.text))+'</span></div>';
       }).join('');
       return '<section><h2>'+(r.u.star?'★ ':'')+(r.index+1)+' · '+interval(r)+'</h2>'+lines+'</section>';
     }).join('');
     return '<div'+(key?' class="key"':'')+'><h1>'+title+'</h1><p>CampusKit · '+t('双语对读','Parallel Captions')+
       ' · '+rows.length+t(' 组',' groups')+'</p>'+groups+'</div>';
   };
   const result=worksheet?sheet(t('写出另一栏','Fill in the other side'),true)+sheet(t('答案','Answer key'),false,true):
     sheet(t('双语讲义','Bilingual study notes'),false);
   close();$('print').innerHTML=result;
   $('print').hidden=false;document.body.classList.add('sheet');
   window.print();
 }
 addEventListener('afterprint',()=>{
   $('print').hidden=true;$('print').replaceChildren();document.body.classList.remove('sheet');
 });
 $('output').onclick=()=>{
   dialog(t('导出学习材料','Export study materials'),
     '<div class="pair"><label class="field">'+t('范围','Scope')+'<select id="scope"><option value="all">'+t('全部','All')+' '+data().rows.length+
       '</option><option value="star">'+t('星标','Starred')+' '+data().stars+'</option></select></label>'+
     '<label class="field">'+t('先显示','First side')+'<select id="first"><option>A</option><option>B</option></select></label></div>'+
     '<p class="note" id="totals"></p>'+
     '<div class="out"><button class="primary" id="md">'+t('Markdown 笔记','Markdown notes')+'</button>'+
     '<button id="tsv">'+t('闪卡 TSV','Flashcard TSV')+'</button>'+
     '<button id="srt">'+t('双语 SRT','Bilingual SRT')+'</button><button id="vtt">'+t('双语 VTT','Bilingual VTT')+'</button>'+
     '<button id="notes">'+t('打印讲义','Print notes')+'</button><button id="quiz">'+t('练习纸和答案','Worksheet & key')+'</button></div>'+
     '<p class="hint">'+t('导出保留单边句，闪卡仅含两边都有内容的句组。每组以 A 计时，缺 A 时用校时后的 B。字幕按时间排序，合并行内样式为纯文本。打印时可选择另存为 PDF。','Only flashcards skip one-sided groups. Playback uses A or adjusted B if A is missing. Subtitles use time order and plain text. Choose Save as PDF in the print dialog.')+'</p>'+
     '<p class="hint">'+t('将 TSV 导入 ','Import TSV into ')+tool('stack','口袋卡包','Flashcard Pack')+
     t('，每节课使用不同的牌组名，再导出 Anki。',' with a separate deck name per lecture, then export to Anki.')+'</p>');
   const selected=()=>$('scope').value==='star'?data().rows.filter(r=>r.u.star):data().rows;
   const reverse=()=>$('first').value==='B';
   function update(){
     const rows=selected(),pairs=rows.filter(r=>r.A&&r.B).length;
     const count=rows.filter(r=>r.blocked).length,overlap=rows.filter(r=>r.flags.includes('overlap')).length;
     $('totals').textContent=rows.length+t(' 组 · ',rows.length===1?' group · ':' groups · ')+pairs+t(' 张闪卡',pairs===1?' flashcard':' flashcards')+
      (count?' · '+count+t(' 组需先补全或确认时间',' need text or time confirmation'):'')+
      (overlap?' · '+overlap+t(' 组与相邻时间重叠，请核对',' overlap other groups, review times'):'');
   }
   $('scope').onchange=update;update();
   for(const id of ['md','srt','vtt','tsv','notes','quiz'])$(id).onclick=safely(()=>{
     const rows=selected(),rev=reverse();
     if(!rows.length)throw Error('none');
     if(id!=='tsv'&&rows.some(r=>r.blocked))throw Error('review');
     if(id==='notes'||id==='quiz'){
       if(rows.length>600)throw Error('paper');
       printStudy(rows,rev,id==='quiz');return;
     }
     const s=id==='md'?P.markdown(rows,rev):id==='tsv'?P.flashcards(rows,rev):P.subtitle(rows,id,rev);
     const type={md:'text/markdown',srt:'application/x-subrip',tsv:'text/tab-separated-values',vtt:'text/vtt'}[id];
     download('CampusKit-'+(rev?'BA':'AB')+'.'+id,s,type+';charset=utf-8');
   });
 };
 $('help').onclick=()=>{
   dialog(t('双语对读','Parallel Captions'),
    '<p>'+t('先放入同一节课的两份字幕。两种文字的分行不同也可以。每条原句只用一次，无法配对的留作单边句。跨条表示至少一边含多条原句。','Open two existing subtitle tracks of the same lecture. Line breaks may differ. Every cue is kept once. Regrouped pairs combine several cues on one or both sides. Unmatched cues stay visible.')+'</p>'+
    '<p>'+t('上方绿色是 A，下方紫色是 B。色条表示本组内部的起止位置。箭头键可在筛选结果中切换，星标可单独导出。检查数字、空句和时间提示，必要时先合并再拆开。','Green bars mark A, purple bars mark B within each group. Arrow keys step through filtered results. Star groups to export separately. Check numbers, empty text and timing. To move a boundary, join groups and split again.')+'</p>'+
    '<p>'+t('遮住一栏，选择本地音视频，点“播放本句”练习。默写核对按字词比较，不评价翻译。音视频、默写和修改都不会上传。只使用有权处理或分享的材料。','Hide a side and add a local media file to play a group. Dictation checks words and characters, not meaning. Media, practice and changes stay local. Use material you have permission to process or share.')+'</p>'+
    '<p class="hint">'+t('工具不会识别语音或翻译。离开前保存草稿。','This tool does not transcribe or translate. Save a draft before leaving.')+'</p>');
 };
 sample();
})();
