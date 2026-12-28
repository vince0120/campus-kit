'use strict';
(()=>{
 const {$,h,icon}=Kit,T=TourExamples;
 const packed=document.documentElement.hasAttribute('data-pack'),file=location.protocol==='file:';
 const assets=/* packed previews */null;
 const image=name=>assets?assets[name]:'tour/'+name;
 const initial=()=>location.hash?T.parse(location.hash):T.pick('board','compare');
 let en=new URL(location.href).searchParams.get('lang')==='en';
 let {entry,i}=initial(),last=null,paintId=0;
 const t=(zh,english)=>en?english:zh;
 const label=d=>d.labels[Number(en)];
 const Q=TourQuiz;
 let playing=location.hash==='#quiz',round=Q.newRound(),home=initial();
 const qNow=()=>playing&&!round.done?Q.current(round):null;
 const qDone=()=>playing&&round.done;
 const session=()=>round.order.map(n=>Q.items[n]);
 function setHash(hash){
   const target=location.pathname+T.locale(en)+hash;
   try{history.replaceState(null,'',target);}
   catch{if(location.hash!==hash)location.hash=hash;}
 }
 function focusOn(id){
   $(id).focus({preventScroll:true});
   if($('showcase').getBoundingClientRect().top<0)$('showcase').scrollIntoView({block:'start'});
 }
 function resetQuiz(order){
   if(!playing)home={entry,i};
   playing=true;round=Q.newRound(order);
   refresh(true);focusOn('question');
 }
 function questionNav(){
   $('quick').hidden=playing;
   $('quit').hidden=!playing;
   $('counter').hidden=playing;
   $('feature').hidden=qDone();
   $('report').hidden=!qDone();
   $('normal').hidden=playing;
   $('exercise').hidden=!playing;
   $('current').textContent=playing?t('课间题','Quick quiz'):t('使用示例','Examples');
   $('quit').textContent=t('看图解','Examples')+' →';
   $('quickTitle').textContent=t('课间来答 4 道题','Try four quick questions');
   $('quickHint').textContent=t('抽样、识图、读波形、补单词。每题都能打开原工具。','A survey, a diagram, a wave and a missing word. Each opens its own tool.');
   $('playQuiz').textContent=t('开始答题','Take the quiz')+' →';
   $('feature').classList.toggle('asking',playing);
   $('exercise').replaceChildren();
   $('report').replaceChildren();
   if(qDone())for(const el of $('menu').children)el.setAttribute('aria-pressed','false');
 }
 const buttonCopy=()=>'<button type="button" data-quiz-copy class="link">'+icon('copy',16)+t('分享题目','Share quiz')+'</button>';
 function toolAnchor(slug,word){
   const item=T.pick(slug).entry;
   return '<a class="link" target="_blank" rel="noopener noreferrer" href="'+h(T.destination(item,en,packed,file))+'">'+h(word)+' ↗</a>';
 }
 function titleText(text){
   $('question').replaceChildren(...(en?[text]:text.split(/(?<=，)/).map(part=>{
     const span=document.createElement('span');span.textContent=part;return span;
   })));
 }
 function showQuestion(q){
   const at=round.picks.length+1,N=round.order.length,answered=round.picked!==undefined;
   const count=at+' / '+N;
   const head=t('课间题','Quick quiz')+' · '+count;
   document.title=head+' · CampusKit';
   $('tool').textContent=head;
   $('category').textContent=t(...q.subject);
   titleText(t(...q.prompt));
   const list=q.choices.map((pair,k)=>{
     const chosen=answered&&round.picked===k,ok=answered&&q.answer===k;
     const end=ok?'✓':chosen?'×':'';
     const text=t(...pair);
     const info=(chosen?t('你的选择','Your choice')+' · ':'')+(ok?t('正确','Correct')+' · ':'');
     return '<button type="button" data-pick="'+k+'" aria-label="'+h(info+text)+'"'+(answered?' disabled':'')+
        ' class="'+(ok?'yes':chosen?'no':'')+'"><small>'+String.fromCharCode(65+k)+'</small><b>'+
        h(text)+'</b><strong aria-hidden="true">'+end+'</strong></button>';
   }).join('');
   const note=round.picked===q.answer?t('答对了！','Correct! '):t('再看一眼。','Take another look. ');
   const actions=answered?
     '<p id="why" tabindex="-1"><b>'+note+'</b>'+h(t(...q.why))+'</p>'+
     '<div class="row wrap quizActions"><button class="primary" type="button" id="continueQuiz">'+
       (at===N?t('看本轮结果','See results'):t('下一题','Next'))+' →</button>'+
       toolAnchor(q.slug,t('打开','Try ')+label(entry))+'</div>':
     '<div class="row wrap quizActions">'+buttonCopy()+'<span class="hint">'+t('答案只在本页保留','Answers stay in this tab')+'</span></div>';
   $('exercise').innerHTML='<div class="answerGrid" role="group" aria-labelledby="question">'+list+'</div>'+actions;
 }
 function report(){
   const missed=Q.misses(round),size=round.order.length;
   const title=t('答对 '+(size-missed.length)+' / '+size+' 题',(size-missed.length)+' / '+size+' correct');
   document.title=title+' · CampusKit';
   $('report').innerHTML='<div class="resultHead"><div class="eyebrow">'+t('课间题 · 本轮结果','Quick quiz · Results')+'</div>'+
     '<h1 tabindex="-1" id="resultTitle">'+title+'</h1><p>'+
     t('点任意一项，去对应工具试试完整示例。','Select any topic to try the full example in its tool.')+'</p></div>'+
     '<div id="answers">'+session().map((q,j)=>{
       const k=round.picks[j],right=q.answer===k;
       const item=T.pick(q.slug).entry;
       return '<a target="_blank" rel="noopener noreferrer" href="'+h(T.destination(item,en,packed,file))+'" class="'+(right?'yes':'no')+'"><b>'+h(t(...q.subject))+' · '+
         (right?t('答对','Correct'):t('再练','Review'))+'</b><p>'+
         (right?'':h(t(...q.choices[k]))+' → ')+h(t(...q.choices[q.answer]))+'</p>'+
         '<span>'+h(label(item))+' ↗</span></a>';
     }).join('')+'</div><div class="row wrap quizActions">'+
     (missed.length?'<button class="primary" type="button" id="againMiss">'+t('只练错题','Retry missed')+'</button>':'')+
     '<button type="button" class="'+(missed.length?'':'primary')+'" id="againAll">'+t('再答四题','Try all four')+'</button>'+
     buttonCopy()+'</div><p class="hint">'+t('链接只分享题目，不带分数或答案。','The shared link includes no answers or scores.')+'</p>';
   if(missed.length)$('againMiss').onclick=()=>resetQuiz(missed);
   $('againAll').onclick=()=>resetQuiz();
 }
 $('playQuiz').onclick=()=>resetQuiz();
 $('quit').onclick=()=>{playing=false;({entry,i}=home);refresh(true);focusOn('question');};
 $('exercise').onclick=e=>{
   const b=e.target.closest('[data-pick]');
   if(b&&qNow()&&!b.disabled){
     round=Q.mark(round,+b.dataset.pick);refresh();$('why').focus();
   }else if(e.target.closest('#continueQuiz')&&qNow()){
     round=Q.forward(round);refresh();focusOn(round.done?'resultTitle':'question');
   }
 };
 document.addEventListener('click',e=>{
   if(e.target.closest('[data-quiz-copy]'))Kit.copy(Q.share(en),t('已复制题目链接，不含答题记录','Quiz link copied without your answers'));
 });
 const language=document.createElement('button');
 language.id='langTour';language.className='link';
 const header=document.querySelector('header'),footer=document.querySelector('footer');
 header.querySelector('nav').prepend(language);
 const primary=header.querySelector('.brand');
 const dialog=$('lightbox'),slider=$('wipe');
 const headers=['#back','#all'].map(q=>document.querySelector(q));
 const plus='<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9V4h5m6 0h5v5m0 6v5h-5M9 20H4v-5"/></svg>';
 function translate(){
   document.documentElement.lang=t('zh-CN','en');
   language.textContent=t('English','中文');language.lang=t('en','zh-CN');
   const home=(packed||file?'index.html':'./')+T.locale(en);
   for(const a of [primary,...headers])a.setAttribute('href',home);
   $('back').textContent=t('全部工具','All tools');
   $('all').textContent=t('工具目录 →','All tools →');
   $('current').textContent=t('使用示例','Examples');
   $('copyTour').innerHTML=icon('copy',16)+t('分享示例','Share');
   $('choices').setAttribute('aria-label',t('切换演示画面','Example steps'));
   for(const [id,name,word] of [['prev','上一个例子','Previous example'],['next','下一个例子','Next example']]){
     $(id).setAttribute('aria-label',t(name,word));
     $(id).innerHTML=icon(id==='next'?'right':'left',18);
   }
   slider.setAttribute('aria-label',t('拖动分界线比较两幅图','Drag to compare the two images'));
   dialog.setAttribute('aria-label',t('放大画面','Larger preview'));
   $('more').textContent=t('选个例子','Explore examples');
   $('note').textContent=t('自制示例 · 不用上传文件','Built-in samples · No files needed');
   $('support').textContent=t('用得顺手的话，欢迎在 GitHub 点个 Star，方便下次找到。','Found something useful? Star CampusKit to find it again.');
   $('repo').textContent='☆ GitHub';
   footer.querySelector('span').lastChild.textContent=t('数据在本机处理','Processed on this device');
   footer.querySelector('a').textContent=t('离线下载','Offline kit');
   footer.querySelector('a:last-of-type').textContent=t('反馈问题','Feedback');
   $('menu').innerHTML=T.entries.map(d=>
      '<button data-slug="'+d.slug+'"><img alt="" width="80" height="52" src="'+image(d.slug+'-thumb.webp')+'">'+
      '<span><b>'+h(label(d))+'</b><small>'+h(t(...d.short))+'</small></span></button>').join('');
 }
 function zoomLabel(){
   $('zoom').innerHTML=dialog.open?icon('close',17)+t('收起','Close'):plus+t('放大','Enlarge');
 }
 function wipe(){
   const pct=slider.valueAsNumber;
   $('frame').style.setProperty('--x',pct+'%');
   if(entry.pair){
     const [a,b]=entry.pair;
     const first=entry.steps[a][Number(en)],last=entry.steps[b][Number(en)];
     slider.setAttribute('aria-valuetext',first+' '+pct+'% · '+last+' '+(100-pct)+'%');
   }
 }
 slider.oninput=wipe;
 function display(){
   const turn=++paintId;
   const compare=i===3,[a,b]=compare?entry.pair:[i,i];
   const status=$('imageStatus');
   const sameLanguage=Number(en);
   const names=entry.steps.map(v=>v[sameLanguage]);
   status.textContent=compare?names[a]+'   /   '+names[b]+'   ·   '+t('拖动分界线','Drag to compare'):
     String(i+1)+' / 3   ·   '+names[i];
   $('viewer').setAttribute('aria-busy','true');
   $('frame').hidden=true;$('fallback').hidden=true;$('zoom').disabled=true;
   const front=$('before'),back=$('after');
   slider.hidden=$('divider').hidden=front.hidden=!compare;
   if(compare){
     slider.value=entry.slug==='board'?'75':entry.slug==='cue'?'37':'50';
     wipe();
     front.alt=names[a];front.src=image(T.image(entry,a,en));
   }else front.removeAttribute('src');
   back.alt=compare?names[b]:t(entry.steps[i][2],entry.steps[i][3]);
   const quiz=qNow();
   if(quiz){
     const answered=round.picked!==undefined;
     status.textContent=t(...quiz.subject)+' · '+(answered?t('看解析','Explanation'):t('看图答题','Look at the figure'));
     back.alt=t(...quiz.alt)+(answered?' '+t(...quiz.why):'');
   }
   back.src=image(T.image(entry,b,en));
   const list=compare?[front,back]:[back];
   Promise.all(list.map(el=>el.decode())).then(()=>{
     if(turn!==paintId)return;
     const ratio=back.naturalWidth/back.naturalHeight;
     if(!(ratio>0)||list.some(el=>el.naturalWidth!==back.naturalWidth||el.naturalHeight!==back.naturalHeight))
        throw Error('size');
     $('frame').style.setProperty('--ratio',String(ratio));
     $('frame').hidden=false;$('zoom').disabled=false;
   }).catch(()=>{
     if(turn!==paintId)return;
     $('fallback').textContent=t('图片没有加载成功，可直接打开示例。','This preview could not load. You can still open the tool.');
     $('fallback').hidden=false;
   }).finally(()=>{if(turn===paintId)$('viewer').setAttribute('aria-busy','false');});
 }
 function refresh(replace=false){
   questionNav();
   if(playing&&replace)setHash('#quiz');
   if(qDone()){report();return;}
   const quiz=qNow();
   if(quiz){entry=T.pick(quiz.slug).entry;i=round.picked===undefined?quiz.front:quiz.back;}
   const index=T.entries.indexOf(entry),names=entry.steps.map(v=>v[Number(en)]);
   if(!playing&&replace)setHash(T.fragment(entry,i));
   document.title=label(entry)+t('操作示例',' walkthrough')+' · CampusKit';
   $('progress').textContent=String(index+1).padStart(2,'0')+' / '+String(T.entries.length).padStart(2,'0');
   $('feature').dataset.theme=entry.palette;
   $('tool').textContent=label(entry);$('category').textContent=t(...entry.short);
   titleText(t(...entry.title));
   if(entry.pair)names.push(t('对比','Compare'));
   if(last!==entry.slug+en){
     $('choices').innerHTML=names.map((n,j)=>'<button data-step="'+j+'">'+
        (j===3?'<span aria-hidden="true">⇆</span> ':'')+h(n)+'</button>').join('');
     last=entry.slug+en;
   }
   for(const el of $('choices').children)el.setAttribute('aria-pressed',String(Number(el.dataset.step)===i));
   for(const el of $('menu').children)el.setAttribute('aria-pressed',String(entry.slug===el.dataset.slug));
   $('story').textContent=i===3?t(...entry.compare):t(entry.steps[i][2],entry.steps[i][3]);
   $('openTool').textContent=t('试试'+label(entry)+' ↗','Try '+label(entry)+' ↗');
   $('openTool').href=T.destination(entry,en,packed,file);
   $('tip').textContent=t(...entry.hint);
   if(quiz)showQuestion(quiz);
   zoomLabel();display();
 }
 function jump(next){
   playing=false;entry=next;i=0;refresh(true);
   if($('feature').getBoundingClientRect().top<0)document.querySelector('.trail').scrollIntoView({block:'start'});
 }
 $('choices').onclick=e=>{
   const b=e.target.closest('[data-step]');if(!b)return;
   i=Number(b.dataset.step);refresh(true);
 };
 $('choices').onkeydown=e=>{
   const n=$('choices').children.length;
   const k={ArrowLeft:(i+n-1)%n,ArrowRight:(i+1)%n,Home:0,End:n-1}[e.key];
   if(!Number.isInteger(k))return;
   e.preventDefault();i=k;refresh(true);$('choices').children[i].focus();
 };
 $('menu').onclick=e=>{
   const b=e.target.closest('[data-slug]');
   if(!b)return;
   jump(T.pick(b.dataset.slug).entry);
   $('choices').children[0].focus({preventScroll:true});
 };
 const move=n=>jump(T.entries[(T.entries.indexOf(entry)+n+T.entries.length)%T.entries.length]);
 $('prev').onclick=()=>move(-1);$('next').onclick=()=>move(1);
 $('copyTour').onclick=()=>Kit.copy(T.share(entry,i,en),t('已复制当前示例链接','Example link copied'));
 $('zoom').onclick=()=>{
   if(dialog.open){dialog.close();return;}
   $('big').append($('viewer'));dialog.showModal();zoomLabel();$('zoom').focus();
 };
 dialog.onclose=()=>{$('display').append($('viewer'));zoomLabel();$('zoom').focus({preventScroll:true});};
 dialog.onclick=e=>{if(e.target===dialog)dialog.close();};
 language.onclick=()=>{en=!en;translate();refresh(true);};
 window.addEventListener('hashchange',()=>{
   if(dialog.open)dialog.close();
   const next=location.hash==='#quiz';
   if(next&&!playing){home={entry,i};round=Q.newRound();}
   playing=next;
   if(!playing)({entry,i}=initial());
   refresh();
 });
 translate();refresh();
})();
