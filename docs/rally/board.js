'use strict';
const RallyBoard=(({t,on,en,btn,state,disabled,row,note,between,text},Q,B,F)=>{
 const {$,icon}=Kit;
 const time=since=>'<time data-clock="'+since+'"></time>';
 const mode=s=>s.mode==='mix'?t('多换搭档','Mix partners'):t('严格排队','First four');
 function board(S){
   const b=S.book,limit=b.time()===Q.END;
   $('clockbar').innerHTML=row('<span class="clockLabel">'+(S.demo?t('演示','Demo'):t('活动','Session'))+'</span>'+
     '<b class="total">'+time(0)+'</b>'+
     btn('time',limit?t('计时已满','Clock limit'):b.running?t('暂停计时','Pause clock'):t('继续计时','Resume'),'link',disabled(limit))+
     (S.demo&&!b.running&&!limit?btn('advance',t('+5 分钟','+5 min'),'small'):'')
   )+row(btn('undo',t('撤销','Undo'),'link',disabled(!b.last))+
     btn('redo',t('重做','Redo'),'link',disabled(!b.canRedo))+
     btn('manage',t('场地','Courts'),'link')+btn('rules',mode(S.s)+(S.s.even?t(' · 平衡',' · Level'):'')+icon('edit',15),'soft'));
   on('time',()=>{if(b.running)b.pause();else b.play();S.refresh();});
   on('advance',()=>{b.advance(300);S.refresh();});
   on('rules',()=>F.rules(S));on('manage',()=>F.courts(S));
   on('undo',()=>S.rewind(false));on('redo',()=>S.rewind(true));
 }
 function tabs(S){
   const s=S.s;
   $('tabs').innerHTML=s.courts.map((c,i)=>{
     const status=c.closed?t('停用','Closed'):c.match?time(c.match.start):t('空场','Open');
     return btn('court'+i,'<span><i></i>'+F.number(i)+'</span><b>'+status+'</b>',c.closed?'closed':c.match?'playing':'idle',state(i===S.court));
   }).join('');
   s.courts.forEach((c,i)=>on('court'+i,()=>S.focus(i)));
 }
 function field(s,ids){
   const player=(id,i)=>btn('seat'+i,'<b>'+B.code(id)+'</b><bdi>'+text(s.players[id].name)+'</bdi>',
     'player '+(i<2?'home':'away'),'data-who="'+id+'"');
   const court='<svg viewBox="0 0 670 305" preserveAspectRatio="none" aria-hidden="true">'+
     '<path d="M2 2H668V303H2Z M2 25H668 M2 280H668 M40 2V303 M630 2V303 M236 2V303 M434 2V303 M2 152.5H236 M434 152.5H668" fill="none" stroke="currentColor" stroke-width="2.3"/>'+
     '<path d="M335 0V305" stroke="#f9eeb7" stroke-width="5" stroke-dasharray="8 5"/></svg>';
   return '<div class="ground"><div class="lines">'+court+'</div>'+
     '<div class="players">'+ids.map(player).join('')+'</div><div class="vs" aria-hidden="true">VS</div></div>';
 }
 function current(S){
   const s=S.s,c=s.courts[S.court],m=c.match,pick=S.picks[S.picked];
   const target=$('court'),bar=$('details');
   if(c.closed||(!m&&!pick)){
     const need=4-s.queue.length;
     const prompt=c.closed?t('这块场地暂停使用','This court is closed'):t('还差 '+need+' 人可开场',need+' more needed for doubles');
     target.innerHTML='<div class="emptyCourt"><span class="tag">'+F.number(S.court)+'</span><h2>'+prompt+'</h2>'+
       note(c.closed?t('已结束场次的记录会保留。','Finished games remain in the history.'):t('可以等另一场结束，或请新来的同学加入。','Wait for another game to end or add a new arrival.'))+
       (c.closed?btn('reopen',t('重新开放','Reopen court'),'primary'):btn('extraPlayers',icon('plus')+t('加入候场','Add players'),'primary'))+'</div>';
     bar.innerHTML=note(t('点上方场号，切换到其他场地。','Use the court numbers above to switch courts.'));
     on('reopen',()=>S.act({type:'court',court:S.court},S.court));on('extraPlayers',()=>F.join(S));return;
   }
   const ids=m?m.ids:pick.ids;
   const label=m?t('第 '+m.number+' 场','Game '+m.number):S.picked===0?t('下一组','Next four'):t('自选搭配','Your pick');
   const extra=m?'<b class="elapsed">'+time(m.start)+'</b>':btn('why',t('换个搭配','Other lineups')+icon('right',15),'link');
   target.innerHTML=between(row('<h2>'+F.number(S.court)+'</h2><span class="tag">'+label+'</span>')+extra)+field(s,ids);
   on('court',e=>{const b=e.target.closest('[data-who]');if(b)F.profile(S,Number(b.dataset.who));});
   on('why',()=>F.choose(S));
   if(m){
     bar.innerHTML=between('<div><b>'+t('比赛进行中','In play')+'</b>'+note(t('结束后可记比分，选择要休息的人。','Add scores or breaks when this game ends.'))+'</div>'+
       btn('end',t('结束本场','Finish game'),'primary'));
     on('end',()=>F.finish(S,S.court));
   }else{
     const fresh=pick.pair.filter(x=>!x).length,info=fresh===2?t('两组都是新搭档','Two fresh partnerships'):
       t('这两组曾搭档 '+pick.pair.join('、')+' 次','Previous pairings · '+pick.pair.join(' / '));
     const passed=pick.passed.map(B.code).join(' · ');
     const desc=passed?t(passed+' 本次后移，下一场优先。',passed+' will go first next time.'):t('按候场顺序叫前四位。','Call the first four in order.');
     bar.innerHTML=between('<div><b>'+info+(s.even?t(' · 自评差 ',' · Level gap ')+pick.gap:'')+'</b>'+note(desc)+'</div>'+
       btn('start',icon('check')+t('确认上场','Start game'),'primary'));
     on('start',()=>S.act({type:'start',ids:pick.ids,court:S.court},S.court,'wait'));
   }
 }
 function queue(S){
   const s=S.s;
   const tabs=[['wait',t('候场','Waiting')],['play',t('场上','Playing')],['rest',t('休息','Break')]];
   const ids=S.tab==='wait'?s.queue:s.players.filter(p=>p.status===S.tab).map(p=>p.id);
   const c=s.courts[S.court],next=!c.match&&!c.closed?S.picks[S.picked]:null;
   const menu=tabs.map(([k,label])=>btn('tab'+k,label+' '+s.players.filter(p=>p.status===k).length,'',state(S.tab===k))).join('');
   $('lineup').innerHTML=between('<h2>'+t('场边名单','Players')+'</h2>'+btn('add',icon('plus',15)+t('加人','Add'),'link',disabled(s.players.length===Q.MAX)))+
     '<div class="segments">'+menu+'</div>';
   for(const [k] of tabs)on('tab'+k,()=>{S.tab=k;$('queue').scrollTop=0;queue(S);tick(S);});
   on('add',()=>F.join(S));
   const scroll=$('queue').scrollTop;
   $('queue').innerHTML=ids.map((id,i)=>{
     const p=s.players[id];
     const active=next?.ids.indexOf(id)??-1;
     const move=next?.passed.includes(id);
     const badge=p.status==='play'?F.number(s.courts.findIndex(c=>c.match?.ids.includes(id))):p.status==='rest'?t('点此归队','Rejoin'):
       p.passed?t('优先','First up'):active>=0?(active<2?t('甲队','A'):t('乙队','B')):
       move?t('下次优先','Next up'):t('第 '+(i+1)+' 位','#'+(i+1));
     const role=active>=0?(active<2?'teamA':'teamB'):move?'hold':'';
     return btn('person'+id,'<span class="token">'+B.code(id)+'</span><bdi>'+text(p.name)+'</bdi>'+
       '<span class="nGames">'+t(p.games+' 场',p.games+' done')+'</span>'+
       time(p.since)+'<span class="queueTag">'+badge+'</span>','queueEntry '+role,'data-id="'+id+'"');
   }).join('')||note(t('此处暂时无人。','No players here yet.'),'note');
   $('queue').scrollTop=scroll;
   on('queue',e=>{const b=e.target.closest('[data-id]');if(b)F.profile(S,Number(b.dataset.id));});
 }
 function tick(S){
   const at=S.book.time();
   document.querySelectorAll('time[data-clock]').forEach(el=>{
     const next=B.duration(at-Number(el.dataset.clock));if(el.textContent!==next)el.textContent=next;
   });
 }
 function render(S){
   S.picks=Q.choices(S.s);
   if(!S.picks[S.picked])S.picked=0;
   board(S);tabs(S);current(S);queue(S);
   $('bottomBar').innerHTML='<span>'+t('点名字看上场与等候时间。场次按已结束的比赛计算。','Tap a name for play and wait times. Counts show finished games.')+'</span>'+
     btn('summary',t('已结束 '+S.s.finished.length+' 场 · 查看统计',S.s.finished.length+' finished · Stats')+icon('right',15),'link');
   on('summary',()=>S.stats());
   tick(S);
 }
 return {render,tick};
})(RallyUI,Rally,RallyBook,RallyForms);
