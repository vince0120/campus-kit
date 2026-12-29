'use strict';
(()=>{
 const {$,h,icon,toolLink}=Kit,{id}=LoopInk,G=LoopGame,X=LoopExamples,C=LoopClass,M=LoopMenu;
 const {t,en,language,on,close,btn,note,between,row}=LoopUI;
 const first=X.load(location.href,en());
 let d=first.deck,s=G.begin(d,first.start);
 const titles={
   audit:['课表查漏','Timetable check'],pitch:['答辩彩排','Rehearse a talk'],replay:['回听卡','Lecture replay'],
   review:['复习倒排','Plan revision'],handout:['讲义拼印','Print handouts'],shuttle:['赶校车','Catch the shuttle'],
   uncertainty:['实验不确定度','Uncertainty lab'],swing:['单摆周期','Swing Check'],lines:['曲线直标','Line Labels'],
   calibrate:['标定反算','Calibration Lab'],motion:['轨迹尺','Track motion'],pair:['实验对照台','Compare pairs'],
   split:['划分体检','Split Check'],curve:['续跑曲线','Training Curves']
 };
 const related=i=>{
   const k=d.tools?.[i];if(!k)return '';
   return '<a class="more" href="'+toolLink(k,en())+'" target="_blank" rel="noreferrer noopener">'+t('用工具试试','Try the tool')+' · '+t(...titles[k])+' ↗</a>';
 };
 const share=()=>M.invite(d,s.start);
 const station=i=>t('第 '+id(i)+' 站','Stop '+id(i));
 const launch=(set,start)=>{
   if($('modal').open)close();
   d=set;s=G.begin(d,start);render('question');
 };
 function track(){
   const total=d.items.length,passed=s.visited.length+(+s.hit),all=s.done;
   const history=s.visited.map(k=>'<span class="step">'+id(k)+'</span>').join('');
   const tip=all?t('走完一圈','Loop complete'):s.hit?t('答对了，下一站已找到','Next stop found'):t('从 '+id(s.start)+' 站出发','Started at '+id(s.start));
   $('track').innerHTML='<div class="progress">'+
     '<svg width="94" height="94" viewBox="0 0 94 94" aria-hidden="true"><circle cx="47" cy="47" r="40" stroke="#e4ede8" stroke-width="8" fill="none"/>'+
     '<circle cx="47" cy="47" r="40" pathLength="100" stroke="#14745d" stroke-width="8" fill="none" stroke-linecap="round" transform="rotate(-90 47 47)" stroke-dasharray="'+(100*passed/total)+' 100"/></svg>'+
     '<b>'+passed+'<small> / '+total+'</small></b><div><h2>'+t('我的路线','My route')+'</h2>'+note(tip)+'</div></div>'+
     '<div id="stops">'+history+'<span class="step active">'+id(s.here)+'</span>'+
     (all?'<b>✓</b>':'<span>→</span><span class="step blank">'+(s.hit?id(d.next[s.here]):'?')+'</span>')+
     '</div>'+between(note(t('查看答案或答错的站会记入复习单。','Wrong picks and reveals go on your review list.'))+
     btn('restart',t('重新开始','Restart'),'link'))+
     (s.visited.length?'<details><summary>'+t('回看前面的题','Previous answers')+'</summary>'+review(s.visited)+'</details>':'');
   on('restart',()=>launch(d,s.start));
   $('meter').innerHTML=d.order.map((_,i)=>'<span class="'+(i<passed?'passed':i===passed?'now':'')+'"></span>').join('');
 }
 function review(items){
   return items.map(i=>{
     const v=d.items[i];
     return '<div class="item">'+note(id(i)+' · '+h(v.q),'lead')+
       '<b>'+h(v.a)+'</b>'+note(h(v.why))+related(i)+'</div>';
   }).join('');
 }
 function result(){
   const n=d.items.length,score=n-s.misses.length;
   $('question').textContent=t('回到 '+id(s.start)+' 站，走完一圈！','All the way back to stop '+id(s.start)+'!');
   const challenge=d.preset==='morning'?t('试试实验室八问','Play Eight lab stops'):t('试试校园早八','Play Campus mornings');
   $('play').innerHTML='<div id="finish">'+
     between('<h2>'+t('首答正确 ','Right on the first try · ')+score+' / '+n+'</h2>'+btn('again',t('再走一圈','Play again')))+
     (s.misses.length?'<h3>'+t('只看需要复习的 '+s.misses.length+' 题','Review these '+s.misses.length+' stops')+'</h3>'+btn('drill',t('遮住选项再练一次','Recall without choices'),'soft')+review(s.misses):
       note(t('每站都一次答对了。把这局交给同学试试？','All correct on your first try. Pass the loop to a friend?'),'note'))+
     row(btn('pass',t(d.preset?'邀请同学':'保存题组',d.preset?'Invite a friend':'Save set'),'primary')+
       (d.preset?btn('other',challenge):'')+
       '<a id="star" target="_blank" rel="noreferrer noopener" href="https://github.com/vince0120/campus-kit">'+
       t('喜欢这局？到 GitHub 点 Star ↗','Enjoyed it? Star CampusKit on GitHub ↗')+'</a>')+'</div>';
   on('again',()=>launch(d,s.start));on('pass',share);on('drill',()=>M.drill(d,s.misses));
   on('other',()=>launch(X.sample(d.preset==='morning'?'lab':'morning',en()),0));
 }
 function play(){
   const v=d.items[s.here],next=d.next[s.here],n=d.items.length;
   $('question').textContent=v.q;
   const answers=d.heads.map((a,i)=>{
     const bad=s.tried.includes(i),yes=s.hit&&i===next;
     const label='<span>'+id(i)+(yes?' ✓':bad?' ×':'')+'</span><b>'+h(d.items[a].a)+'</b>';
     return btn('pick'+id(i),label,'choice tone'+(i%6)+(Array.from(d.items[a].a).length>6?' long':'')+(bad?' tried':'')+(yes?' right':''),
       'data-stop="'+id(i)+'" '+(s.hit||bad?'disabled':''));
   }).join('');
   const wrong=s.tried.length>0;
   const message=s.hit?(s.hint?t('已记入复习单','Saved for review'):t('答对了','Correct'))+' · '+h(v.a):
     wrong?t(h(d.items[d.heads[s.last]].a)+' 没有对上，再算一次。','Try again. '+h(d.items[d.heads[s.last]].a)+' does not match.'):'';
   const right=s.hit?'<div class="explain">'+
     between('<b>'+message+'</b>'+related(s.here))+(v.why?note(h(v.why),'lead'):'')+
     btn('next',(s.start===next?t('返回起点 ','Return to '):t('前往 ','Go to '))+id(next)+icon('arrow'),'primary')+'</div>':'';
   $('play').innerHTML=between('<b>'+t('哪个答案带你去下一站？','Which answer leads to the next stop?')+'</b>'+
     (s.hit?'':btn('reveal',t('看答案','Reveal answer'),'link')))+
     (wrong&&!s.hit?note(message,'error'):'')+
     '<div id="grid" class="'+(n>8?'many':n===8?'eight':'')+'">'+answers+'</div>'+
     (s.hit?right:wrong?'':note(t('选错可以重试。左上角的数字是站号。','You can try again. Numbers in the corners are stop IDs.')));
   $('announce').textContent=s.hit?(s.hint?t('已查看答案 ','Revealed '):t('正确 ','Correct '))+v.a+' '+v.why:wrong?t('请再试一次','Try another answer'):'';
   for(let i=0;i<n;i++)on('pick'+id(i),()=>{
     s=G.pick(d,s,i);render(s.hit?'next':'pick'+id(d.heads.findIndex((_,j)=>!s.tried.includes(j))));
   });
   on('reveal',()=>{s=G.pick(d,G.reveal(s),next);render('next');});
   on('next',()=>{s=G.next(d,s);render('question');});
 }
 function render(focus){
   $('head').innerHTML='<b>'+h(d.title)+'</b><span>'+(d.preset?t('第 '+d.round+' 轮','Round '+d.round):t('自编','Custom'))+
     '　·　'+(s.done?t('已完成','Complete'):station(s.here))+'</span>';
   $('local').textContent=t('本页不保存进度。离开前请下载自编题组。','Progress stays on this page. Save custom sets before leaving.');
   $('share').innerHTML=(d.preset?icon('send'):icon('download'))+t(d.preset?'邀请同学来一局':'保存自编题组',d.preset?'Invite a classmate':'Save custom set');
   if(s.done)result();else play();
   track();$('work').dataset.ready='yes';
   if(focus&&$(focus)){
     $(focus).focus({preventScroll:true});
     (focus==='question'?$('board'):focus.startsWith('pick')?document.querySelector('#play .error'):$(focus)).scrollIntoView({block:focus==='question'?'start':'nearest'});
   }
 }
 on('language',()=>{
   language(true);
   if(d.preset)d=X.sample(d.preset,en(),d.round);
   render();
 });
 on('choose',()=>M.choose(d,s.start,launch));on('edit',()=>M.edit(d,launch));
 on('print',()=>C.print(d));on('audit',()=>C.audit(d));on('labels',()=>C.labels(d,launch));
 on('help',M.help);on('share',share);
 render();
 if(first.fallback)Kit.toast(t('邀请参数不完整，先从校园早八开始。','Invalid invitation. Starting Campus mornings.'));
})();
