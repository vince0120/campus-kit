'use strict';
((U,Q,B,D,F,V,R)=>{
 const {t,en,language,show,close,on,btn,note,ready}=U;
 const {$}=Kit;
 function help(){
   const part=(h,p)=>'<h3>'+h+'</h3><p>'+p+'</p>';
   show(t('怎么轮换','Run a session'),
     part(t('先试两块场','Try the two-court sample'),
       t('点「确认上场」，03、04 号会排到队首。给示例加 5 分钟，点 1 号场，再点「结束本场」。下一组一定有这两人，除非他们主动休息。','Start the suggested game. Players 03 and 04 move to the front. Advance the demo by five minutes and finish Court 1. The next call includes both unless they take a break.'))+
     part(t('一块场地一次确认','One court at a time'),
       t('点场号切换场地。开场前可比较合法搭配，只有确认后才移出候场名单。比赛不必同时结束。结束时可填比分、标记休息。点名字查看时间，或归队。','Select a court and compare lineups. Players leave the queue when you confirm. End each game separately. Add an optional score or breaks. Tap a name to review time or rejoin.'))+
     part(t('顺序和时间','Order and time'),
       t('严格排队只取前四位。多换搭档固定前两位，在前六位中选另外两人。被越过的人下一次必上，前提是继续候场且确实再开场。这个上限按开场次数算，实际等多久取决于场地。','First four keeps the line intact. Mix partners always takes the first two and fills the last two spots from the first six. Anyone passed plays on the next start if they stay in line. This bounds calls, not minutes.'))+
     part(t('记录和隐私','Records and privacy'),
       t('按场馆规则使用。可随时撤销或重做操作，已过去的时间不回退。记录默认只在当前页面保留，刷新前请导出 JSON 或主动开启本机保存。导出前核对昵称是否合适。','Follow your venue rules. Undo and redo do not rewind time. By default this page forgets the session on refresh. Save a private JSON or opt in to local storage. Check names before sharing.')),
     btn('ok',t('知道了','Got it'),'primary'),'wide');
   on('ok',close);
 }
 const S={
   book:B.open(D.example(en())),demo:true,pristine:true,court:1,tab:'wait',picked:0,picks:[],
   get s(){return S.book.state;},
   render(){V.render(S);},
   refresh(){
     S.pristine=false;S.render();R.persist(S);
   },
   focus(i){S.court=i;S.picked=0;S.render();},
   firstOpen(){
     const i=S.s.courts.findIndex(c=>!c.match&&!c.closed);
     return i<0?0:i;
   },
   act(event,court,tab='wait'){
     S.book.event(event);close();
     S.court=court??S.firstOpen();S.picked=0;S.tab=tab;
     S.refresh();
     const msg=({start:t('确认开场','Game started'),end:t('已记录完场','Game recorded'),
       pause:t('已移到休息区','On break'),return:t('已回到队尾','Rejoined at back'),
       join:t('已加入队尾','Joined at back')})[event.type]||t('已更新','Updated');
     $('announce').textContent=msg;
     Kit.toast(msg);
   },
   rewind(redo){
     if(redo)S.book.again();else S.book.undo();
     S.court=S.firstOpen();S.picked=0;S.tab='wait';
     S.refresh();Kit.toast(redo?t('已重做','Redone'):t('已撤销，计时保持不变','Undone. Time was not rewound.'));
   },
   replace(data,running,demo){
     const book=B.open(data,running);
     R.endKeep();S.book=book;S.court=S.firstOpen();S.tab='wait';
     S.picked=0;S.demo=demo;S.pristine=demo;
     close();R.recover(S);S.render();
   },
   stats(){R.stats(S);}
 };
 on('help',help);
 on('sample',()=>{
   const reset=()=>S.replace(D.example(en()),false,true);
   if(S.pristine)return reset();
   show(t('回到示例','Return to sample'),note(t('这会替换当前看板。如需保留活动，请先备份。','This replaces the current board. Save a backup first if needed.'),'note'),
     btn('cancel',t('返回','Back'))+btn('reset',t('重开示例','Open sample'),'primary'));
   on('cancel',close);on('reset',reset);
 });
 on('language',()=>{
   language(true);
   if(S.pristine)S.book=B.open(D.example(en()));
   R.recover(S);S.render();
 });
 on('create',()=>F.start(S));on('big',()=>R.board(S));on('save',()=>R.save(S));
 R.bind(S);S.render();$('work').dataset.ready='yes';
 const tick=()=>{if(S.book.running){V.tick(S);if(!S.book.running)S.refresh();}};
 setInterval(tick,1000);document.addEventListener('visibilitychange',tick);
})(RallyUI,Rally,RallyBook,RallyDemo,RallyForms,RallyBoard,RallyRecords);
