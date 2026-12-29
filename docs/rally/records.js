'use strict';
const RallyRecords=(({en,t,on,show,close,btn,text,note,row,between,disabled,error},Q,B,F,Image)=>{
 const {$,icon}=Kit;
 const KEY='CampusKit.rally.v1';
 let saved=null,auto=false;
 function readLocal(){
   try{return localStorage.getItem(KEY);}catch{return null;}
 }
 function writeLocal(value){
   try{
     // Do not silently replace another open tab's record.
     if(readLocal()!==saved)throw Error('changed');
     if(value==null)localStorage.removeItem(KEY);else localStorage.setItem(KEY,value);
     saved=value;
   }catch(e){auto=false;throw Error(e.message==='changed'?'changed':'storage');}
 }
 function persist(S){
   if(!auto)return;
   try{writeLocal(S.book.save());}catch(e){error(e);}
 }
 function endKeep(){auto=false;}
 function recover(S){
   if(auto){$('recovery').hidden=true;return;}
   saved=readLocal();
   const banner=$('recovery');
   banner.hidden=!saved;
   if(!saved)return;
   banner.innerHTML='<b>'+t('本机留有上次的活动','A session is saved here')+'</b>'+
     row(btn('local',t('查看并恢复','Review & restore'),'soft')+btn('forget',t('清除','Remove'),'link danger'));
   on('local',()=>confirm(S,Q.unpack(saved),true));on('forget',()=>forget(S));
 }
 function forget(S){
   show(t('清除本机备份','Remove saved session'),note(t('只移除本工具在当前浏览器保存的一份记录。当前看板保留。','This removes the saved session in this browser. The current board stays open.'),'note'),
     btn('cancel',t('取消','Cancel'))+btn('remove',t('移除备份','Remove backup'),'danger'));
   on('cancel',close);
   on('remove',()=>{writeLocal(null);auto=false;$('recovery').hidden=true;close();S.render();});
 }
 function confirm(S,data,local=false){
   const {state:s,seconds}=data;
   show(t('恢复活动','Restore session'),
     note(t(s.players.length+' 人 · '+s.courts.length+' 块场地 · 已结束 '+s.finished.length+' 场',
       s.players.length+' players · '+s.courts.length+' courts · '+s.finished.length+' finished'),'note')+
     note(t('恢复到计时 ','Clock at ')+B.duration(seconds))+
     '<p>'+t('将替换当前看板。恢复后暂停计时，离线期间不计入候场时间。','This replaces the current board. The restored clock is paused. Time away is excluded.')+'</p>'+
     (local?note(t('继续在本浏览器保留后续操作。','Further actions will be saved in this browser.')):''),
     btn('cancel',t('取消','Cancel'))+btn('restore',t('恢复到看板','Restore'),'primary'));
   on('cancel',close);on('restore',()=>{
     if(local&&readLocal()!==saved)throw Error('changed');
     S.replace(data,false,false);auto=local;if(local)$('recovery').hidden=true;S.render();
   });
 }
 function bind(S){
   on('import',async()=>{
     const f=$('import').files[0];$('import').value='';
     if(!f)return;if(f.size>1400000)throw Error('state');
     const data=Q.unpack(await f.text());confirm(S,data);
   },'change');
   recover(S);
 }
 function board(S){
   const s=S.s,pick=S.picks[S.picked],at=S.book.time();
   show(t('场边大字牌','Courtside board'),'<div id="bigList"></div>'+
     '<label class="toggle"><input id="namesOnBoard" type="checkbox"> '+t('显示昵称','Show nicknames')+'</label>'+
     note(t('这是打开时的快照，不含自评。场次变化时请重新打开。','This snapshot excludes levels. Reopen it when a court changes.')),
     btn('copy',icon('copy')+t('复制文字','Copy text'))+btn('image',icon('download')+t('下载图片','Save PNG'),'primary'),'boardModal');
   const full=()=>$('namesOnBoard').checked;
   function render(){
     const current=(label,m,caption,isNext)=>'<div class="bigRow '+(isNext?'future':'')+'"><b>'+label+'</b>'+
       (m?'<div><bdi>'+text(B.side(s,m.ids.slice(0,2),full()))+'</bdi><i>VS</i><bdi>'+text(B.side(s,m.ids.slice(2),full()))+'</bdi></div>':'<div>—</div>')+
       '<span>'+caption+'</span></div>';
     $('bigList').innerHTML=s.courts.map((c,i)=>current(F.number(i),c.match,c.closed?t('停用','Closed'):c.match?B.duration(at-c.match.start):t('空场','Open'))).join('')+
       (pick?current(t('下一组','Next four'),pick,t('待确认','Suggested'),true):'')+
       '<div class="bigQueue"><b>'+t('候场顺序','Waiting order')+'</b>'+s.queue.map(id=>'<span>'+text(B.label(s,id,full()))+'</span>').join('')+'</div>';
   }
   render();on('namesOnBoard',render,'change');
   on('copy',()=>Kit.copy(B.board(s,at,en(),full(),pick),t('已复制','Copied')));
   on('image',async()=>{
     const c=Image.make(s,at,full(),pick),file=await new Promise(resolve=>c.toBlob(resolve,'image/png'));
     if(!file)throw Error('state');Kit.download('CampusKit-courts.png',file,'image/png');
   });
 }
 function stats(S){
   const s=S.s,at=S.book.time();
   const rows=s.players.map(q=>{
     const p=Q.stats(s,q.id,at);
     const val=(label,k)=>'<span>'+label+'<b>'+k+'</b></span>';
     return '<li><bdi><b>'+text(B.label(s,p.id,true))+'</b></bdi>'+
       val(t('完场','Games'),p.games)+val(t('已打','Play'),B.duration(p.play))+
       val(t('等候','Wait'),B.duration(p.wait))+val(t('最长等候','Max wait'),B.duration(p.longest))+
       val(t('搭档','Partners'),p.partners)+val(t('后移','Bypasses'),p.delays)+'</li>';
   }).join('');
   const games=s.finished.slice().reverse().map(m=>'<li><div><b>#'+m.number+' · '+F.number(m.court)+'</b> · '+
     B.duration(m.start)+' – '+B.duration(m.end)+'</div><bdi>'+text(B.lineup(s,m.ids,true))+'</bdi><strong>'+
     (m.score?m.score.join(' – '):'—')+'</strong></li>').join('');
   show(t('场次与等候','Games & waits'),
     note(t('截至 ','As of ')+B.duration(at)+t('。完场、搭档只算结束的比赛。时间包含当前场和正在等待的部分。',' · Games and partners count completed games. Times include current games and waits.'))+
     '<div class="segments">'+btn('byPerson',t('按人查看','By player'))+btn('byGame',t('完场记录','Finished games'))+'</div>'+
     '<ul id="statsList"></ul>',
     btn('back',t('返回','Back'))+btn('export',t('导出','Export'),'primary'),'statsModal');
   const switchTo=game=>{
     $('statsList').className=game?'games':'stats';
     $('statsList').innerHTML=game?(games||'<li>'+t('还没有完场记录','No finished games yet.')+'</li>'):rows;
     $('byPerson').setAttribute('aria-pressed',!game);$('byGame').setAttribute('aria-pressed',game);$('modal').scrollTop=0;
   };
   switchTo(false);on('byPerson',()=>switchTo(false));on('byGame',()=>switchTo(true));on('back',close);on('export',()=>save(S));
 }
 function save(S){
   const s=S.s;
   show(t('记录与备份','Records & backup'),
     between('<h3>'+t('统计与比分','Stats & scores')+'</h3>'+btn('stats',t('查看','View'),'link'))+
     '<label><input id="full" type="checkbox"> '+t('在 CSV 里附上昵称','Include names in CSV')+'</label>'+
     row(btn('csv',t('个人统计 CSV','Players CSV'))+btn('games',t('完场 CSV','Games CSV'),'',disabled(!s.finished.length)))+
     '<hr class="rule"><h3>'+t('换设备继续','Continue on another device')+'</h3>'+
     note(t('JSON 含昵称、自评、逐步操作记录和计时。仅交给接手的人。恢复时会暂停计时，先检查候场顺序。','JSON includes names, ratings, actions and elapsed time. Keep it private. Verify the queue before resuming the restored clock.'),'note')+
     row(btn('backup',icon('download')+t('备份 JSON','Save JSON'),'primary')+btn('load',t('导入记录','Import JSON')))+
     '<hr class="rule"><h3>'+t('仅在这台设备','On this device')+'</h3>'+
     note(t('可在每次操作后留一份本机备份。计时器跳动不触发保存。共用设备请避免开启。','Keep one local copy after each action. Clock ticks do not save. Avoid this on shared devices.'))+
     row(btn('keep',auto?t('停止保存','Stop saving'):saved?t('替换本机备份','Replace local copy'):t('在本机保留','Keep locally'),'soft')+
       (saved?btn('previous',t('恢复','Restore'),'link')+btn('forgetCopy',t('清除','Remove'),'link danger'):'')),
     btn('back',t('返回','Back')),'wide');
   on('stats',()=>stats(S));on('back',close);
   on('csv',()=>Kit.download('CampusKit-players.csv',B.counts(s,S.book.time(),en(),$('full').checked),'text/csv;charset=utf-8'));
   on('games',()=>Kit.download('CampusKit-games.csv',B.results(s,en(),$('full').checked),'text/csv;charset=utf-8'));
   on('backup',()=>Kit.download('CampusKit-rally.json',S.book.save(),'application/json'));
   on('load',()=>$('import').click());
   on('previous',()=>confirm(S,Q.unpack(saved),true));
   on('forgetCopy',()=>forget(S));
   on('keep',()=>{
     if(auto){auto=false;recover(S);save(S);return;}
     const keep=()=>{writeLocal(S.book.save());auto=true;$('recovery').hidden=true;save(S);};
     if(!saved)return keep();
     show(t('替换本机备份','Replace local copy'),note(t('浏览器只留一份活动。将覆盖上次保存的副本。','Only one session is kept. This replaces the last saved copy.'),'note'),
       btn('cancel',t('返回','Back'))+btn('replace',t('确认替换','Replace'),'primary'));
     on('cancel',()=>save(S));on('replace',keep);
   });
 }
 return {persist,bind,save,board,stats,endKeep,recover};
})(RallyUI,Rally,RallyBook,RallyForms,RallyImage);
