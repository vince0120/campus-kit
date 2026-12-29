'use strict';
(()=>{
 const {$,h,icon,toast,download}=Kit,L=HoursLine,D=HoursDisplay;
 const {t,en,error}=HoursWords,{check,name,clock,integer}=L;
 const dialog=$('dialog');
 let book=L.sample(en()),mode='pace',filter='active',dirty=false,practice=true;
 let initial=true,choice='',savedAt='',stamp=0;
 const state=()=>book.state;
 const turn=n=>t(n+' 分钟',n+' min');
 const nPeople=n=>t(n+' 人',n+(n===1?' ticket':' tickets'));
 const category=x=>({ready:t('等候','Waiting'),away:t('暂离','Away'),talk:t('答疑中','In a call'),done:t('已答','Helped'),left:t('已离队','Left')})[x];
 const on=(k,fn,event='click')=>{const el=$(k);if(el)el['on'+event]=fn;};
 const all=(key,fn,el=document)=>el.querySelectorAll('[data-'+key+']').forEach(b=>b.onclick=()=>attempt(()=>fn(b.getAttribute('data-'+key),b)));
 const button=(id,label,kind='',more='')=>'<button type="button" '+(id?'id="'+id+'" ':'')+'class="'+kind+'" '+more+'>'+label+'</button>';
 const row=(s,cls='row wrap')=>'<div class="'+cls+'">'+s+'</div>';
 const note=(s,cls='hint')=>'<p class="'+cls+'">'+s+'</p>';
 const checkBox=(id,label,yes=false)=>'<label class="opt"><input id="'+id+'" type="checkbox" '+(yes?'checked':'')+'><span>'+label+'</span></label>';
 const field=(label,el)=>'<label class="field"><span>'+label+'</span>'+el+'</label>';
 const num=(id,v,max,props='')=>'<input id="'+id+'" type="number" inputmode="numeric" min="1" step="1" max="'+max+'" value="'+v+'" '+props+'>';
 const menu=(id,items,cur)=>'<select id="'+id+'">'+items.map(([k,v])=>'<option value="'+h(k)+'" '+(k===cur?'selected':'')+'>'+h(v)+'</option>').join('')+'</select>';
 const go=label=>button('apply',label,'primary grow');
 const enable=b=>b?'':'disabled';
 const bad=e=>{
   const message=error(e);
   if(!dialog.open){toast(message);return;}
   $('error').textContent=message;$('error').hidden=false;$('error').scrollIntoView({block:'nearest'});
 };
 function attempt(fn){try{fn();}catch(e){bad(e);}}
 const apply=fn=>on('apply',()=>attempt(fn));
 const clearError=()=>{$('error').hidden=true;};
 function show(label,content,buttons='',cls=''){
   stamp++;$('heading').textContent=label;$('content').innerHTML=content;
   $('bottom').innerHTML=buttons;dialog.className=cls;clearError();
   if(!dialog.open)dialog.showModal();
   dialog.scrollTop=0;$('close').focus({preventScroll:true});
 }
 function close(){
   stamp++;dialog.close();$('content').replaceChildren();$('bottom').replaceChildren();
 }
 const question=(id,attr='focus',cls='number')=>button('',name(id),cls,'data-'+attr+'="'+id+'"');
 const tickets=(ids,attr)=>ids.map(n=>question(n,attr)).join('');
 const time=m=>clock(state(),m);
 const redrawBoard=()=>D.refresh(L.board(state()),en());
 const resetFilter=()=>{filter='active';$('search').value='';};
 function install(b,saved=false){
   D.stop();close();book=b;mode='pace';practice=!b.setup.epoch;initial=false;choice='';
   dirty=!saved&&!practice;savedAt=saved?time(state().now):'';
   resetFilter();render();
 }
 function replaceOK(){
   return !dirty||confirm(t('当前场次有未备份的记录，确定替换吗？','Replace this session? Some changes have no backup.'));
 }
 function sync(){
   const b=L.wall(book,Date.now());
   if(b===book)return false;
   book=b;render();return true;
 }
 function commit(op,msg=''){
   sync();
   const updated=L.command(book,op);
   close();book=updated;initial=false;dirty=!practice||dirty;
   if(op.key==='add'||op.key==='again'||op.key==='back')resetFilter();
   render();if(msg)toast(msg);
 }
 const current=()=>L.forecast(state(),mode);
 function undo(){
   sync();
   const next=L.undo(book);
   book=next;dirty=!practice||dirty;initial=false;choice='';resetFilter();
   render();toast(t('已撤销。时间和发过的号码不会倒退。','Undone. Time and issued numbers stay ahead.'));
 }
 function tick(){
   const s=state(),r=s.rules,remain=Math.max(0,r.end-s.now),angle=Math.round(remain/r.end*360);
   const intro=practice?row(button('stepOne','+1','')+button('stepFive','+5','')+'<small>'+t('分钟','min')+'</small>','row step'):'';
   const label=t(time(r.end)+' 结束 · 余 ','Ends '+time(r.end)+' · ');
   $('ticker').innerHTML=row('<div class="dial" style="--arc:'+angle+'deg" aria-hidden="true"><div>'+remain+'</div></div>'+
     '<div class="clock"><b>'+time(s.now)+'</b>'+note(remain?label+'<span style="white-space:nowrap">'+turn(remain)+'</span>':t('已到结束时间','Session ended'))+'</div>','row now')+
     intro+row(button('deskMore',t('桌位','Desks'),'dark')+button('later',t('延长','Extend'),'dark'),'row deskTools');
   on('later',()=>preferences('time'));on('deskMore',staff);
   for(const n of [1,5])on(n===1?'stepOne':'stepFive',()=>{
     book=L.advance(book,Math.min(L.LIMIT.clock,s.now+n));initial=false;render();
   });
 }
 function assignment(d,ids){
   const s=state(),r=s.rules,ok=s.now+r.pace<=r.end;
   let left,right,tag='',tone='';
   if(d.busy){
     const elapsed=s.now-d.busy.at,rest=d.busy.pace-elapsed;
     left=row(tickets(d.busy.ids),'row callNumbers');
     tag=(d.on?'':t('本轮后暂停 · ','Pausing · '))+(rest>0?
       t('已讲 '+turn(elapsed),'Elapsed '+turn(elapsed)):rest===0?t('到时，请确认','Time to check'):t('超时 '+turn(-rest),turn(-rest)+' over'));
     right=button('',t('完成','Done'),'endCall','data-end="'+d.n+'"')+
       button('',t('撤回','Recall'),'dark','data-recall="'+d.n+'"');
     if(rest<=0)tone='late';
   }else if(d.on){
     const text=!ok?t('时间不足一轮','No full turn left'):ids.length?t('准备叫号','Up next'):t('无人等候','No one ready');
     left=ids.length&&ok?row(tickets(ids),'row callNumbers'):'<b class="emptyCall">'+text+'</b>';
     tag=ids.length&&ok?(ids.length>1?t('同题合讲','Shared turn'):text):'';
     right=ok?button('',t('叫号','Call'),'call','data-call="'+d.n+'" '+enable(ids.length)):
       button('',t('调整时间','Adjust'),'dark','data-extend="'+d.n+'"');
   }else{
     left='<b class="emptyCall">'+t('暂停','Paused')+'</b>';
     right=button('',t('开放','Resume'),'dark','data-switch="'+d.n+'"');
   }
   return '<div class="desk '+tone+'">'+row('<span class="deskId">'+t('桌 ','Desk ')+d.n+'</span>'+left,'row callName')+
     row((tag?'<span class="deskStatus">'+tag+'</span>':'')+right,'row callActions')+'</div>';
 }
 function desks(){
   const s=state(),next=L.next(s);
   // All eligible desks draw from one shared queue. Show the actual next
   // ticket once, with a Call choice at each free desk.
   const first=s.desks.find(d=>d.on&&!d.busy);
   $('desks').innerHTML=s.desks.map(d=>{
     const other=d!==first&&d.on&&!d.busy&&next.length&&s.now+s.rules.pace<=s.rules.end;
     if(other)return '<div class="desk">'+row('<span class="deskId">'+t('桌 ','Desk ')+d.n+'</span><b>'+t('空闲','Free')+'</b>')+
       button('',t('在这桌叫号','Call here'),'dark','data-call="'+d.n+'"')+'</div>';
     return assignment(d,next);
   }).join('');
   all('call',n=>callDesk(+n),$('host'));
   all('end',n=>commit({key:'done',desk:+n},t('已完成本轮答疑','Turn completed')),$('host'));
   all('recall',n=>{
     if(confirm(t('撤回这次叫号，所有人按原先顺序回队？','Cancel this call and return everyone to their previous order?')))
       commit({key:'recall',desk:+n});
   },$('host'));
   all('switch',n=>commit({key:'toggle',desk:+n}),$('host'));
   all('extend',()=>preferences('time'),$('host'));
   all('focus',n=>edit(+n),$('host'));
 }
 function callDesk(n){
   sync();const s=state(),ids=L.next(s);
   const op={key:'call',desk:n,ids};
   if(ids.length===1){commit(op);return;}
   if(!ids.length)return;
   const names=ids.map(name).join(' + ');
   show(t('在第 '+n+' 桌合讲','Group at desk '+n),
     note(names,'bigNum')+note(t('共同标签','Shared topic')+' · '+h(L.person(s,ids[0]).topic),'note')+
     note(t('请先问每个人是否愿意一起听。若有人希望单独提问，点号码取消合讲意愿，再叫号。','Confirm that everyone wants to join. If anyone prefers privacy, edit their ticket to opt out before calling.'))+
     row(tickets(ids,'editCall')),go(t('已确认，叫号','Confirmed, call')));
   all('editCall',x=>edit(+x),dialog);apply(()=>commit(op));
 }
 function members(){
   const s=state(),r=s.rules,here=L.eligible(s),away=s.people.filter(p=>p.status==='away').sort((p,q)=>(p.eta??Infinity)-(q.eta??Infinity));
   const retired=s.people.filter(p=>p.status==='done'||p.status==='left').sort((p,q)=>q.seq-p.seq);
   const talking=s.people.filter(p=>p.status==='talk');
   const list={active:here.concat(away),away,retired,talking};
   $('tabs').innerHTML=[['active',t('排队','Line')],['away',t('暂离','Away')],['retired',t('结束','Past')]].map(([k,title])=>button('',title+' '+list[k].length,'','data-filter="'+k+'" aria-pressed="'+(filter===k)+'"')).join('');
   all('filter',key=>{filter=key;$('search').value='';members();},$('tabs'));
   const search=$('search').value.normalize('NFKC').trim().replace(/^#?0*/,'');
   const match=search?s.people.filter(p=>String(p.id)===search):list[filter];
   const eligible=s.accept&&s.now<r.end;
   $('intake').textContent=s.now>=r.end?t('已结束','Ended'):s.accept?t('暂停取号','Close intake'):t('恢复取号','Reopen');
   $('intake').disabled=s.now>=r.end;
   $('join').disabled=!eligible;
   const plan=current(),next=plan.entries.filter(e=>e.start===s.now).flatMap(e=>e.ids);
   const old=$('list').scrollTop;
   function showMember(p){
     const active=L.active(p),out=p.status==='away',idle=p.status==='ready',past=!active&&p.status!=='talk';
     const slot=plan.byId.get(p.id),flag=out&&p.eta!==null&&p.eta<=s.now;
     const who=category(p.status),age=turn(L.wait(p,s.now));
     const desc=out?(p.eta===null?t('等本人回来','No return time'):flag?t('到点，待确认','Check return'):t('预计 '+time(p.eta)+' 回来','Back by '+time(p.eta))):
       idle?t('已等 '+age,'Waited '+age):who+' · '+t('等待 '+age,'Wait '+age);
     const when=slot?(slot.start===s.now?t('本轮','Now'):time(slot.start)):
       plan.unknown.includes(p.id)?t('待确认','Pending'):t('排不下','No slot');
     const note=p.topic?h(p.topic):p.status==='talk'?t('答疑中','In a call'):past?who:t('未填题目','No topic');
     const share=p.share?'<small class="opted">'+t('愿合讲','Group OK')+'</small>':'';
     const visit=p.served&&active?'<small class="repeat">'+t('追问','Again')+'</small>':'';
     const kind=out?'away':next.includes(p.id)?'due':'';
     const descRow='<small class="subText '+(flag?'warn':'')+'">'+desc+'</small>';
     const tools=out?button('',t('已回来','Back'),'soft','data-back="'+p.id+'"'):
       idle?button('',t('暂离','Away'),'','data-away="'+p.id+'"'):
       past?button('',t('再排','Rejoin'),'soft','data-again="'+p.id+'" '+enable(eligible)):'';
     return '<div class="person '+kind+'" data-person="'+p.id+'">'+
       button('',name(p.id),'ticket','data-pick="'+p.id+'"')+
       button('',row('<strong>'+note+'</strong>'+share+visit,'row wrap meta')+descRow,'personText','data-pick="'+p.id+'"')+
       (active?'<span class="when '+(slot?'':'miss')+'">'+when+'</span>':'<span></span>')+tools+'</div>';
   }
   $('list').innerHTML=match.length?match.map(showMember).join(''):note(search?t('没有这个号码。','No such ticket.'):
     !s.people.length?t('点「取号」加入第一位同学。','Add the first ticket to get started.'):t('这里暂时没有人。','Nobody here right now.'),'empty');
   $('list').scrollTop=old;
   all('pick',x=>edit(+x),$('list'));all('away',x=>pause(+x),$('list'));
   all('back',x=>commit({key:'back',id:+x},t('已按原次序回队','Original place restored')),$('list'));
   all('again',x=>entry('again',+x),$('list'));
   $('queueInfo').textContent=(r.first?t('首次优先','First visits first'):t('按取号顺序','In arrival order'))+' · '+
     t('每轮按 '+turn(plan.length)+' 试算，点号码可修改。','Based on '+turn(plan.length)+' per turn. Tap a number to edit.');
 }
 function entry(key='add',id=null){
   const s=state(),p=key==='edit'?L.person(s,id):null;
   const n=key==='add'?book.high+1:id;
   const help=t('标签只在助教端和私有备份里使用。写题号就好，不需要姓名、学号或答案。','Topics stay on the operator screen and in private backups. Use a problem number. No names, IDs or solutions.');
   const lead=key==='add'?t('取号','Add ticket'):p?t('修改','Edit'):t('重新排队','Rejoin');
   const text='<input id="topic" type="text" maxlength="48" autocomplete="off" placeholder="'+t('例如 第 3 题','e.g. Q3')+'" value="'+h(p?.topic??'')+'">';
   show(lead+' · '+name(n),field(t('题目标签，可留空','Optional topic'),text)+
     checkBox('share',t('本人同意和相邻的同题同学一起听讲','I agree to share this turn with nearby tickets on the same topic.'),p?.share)+
     note(t('只有相邻、标签匹配、都同意的号码才能合讲。助教还要在叫号前确认。','Grouping requires consecutive eligible tickets, matching topics and consent. Confirm again before calling.'))+
     note(help,'note')+(key==='again'?note(t('保持原号码，重新计时，排在当前顺位的末尾。','Keep this number and rejoin at the end of the current priority tier.')):''),
     go(key==='add'?t('发号','Issue ticket'):p?t('保存','Save'):t('确认再排','Rejoin')));
   apply(()=>{
     const data={key,topic:$('topic').value,share:$('share').checked};
     if(key!=='add')data.id=n;
     commit(data,name(n)+' · '+(p?t('已修改','Updated'):t('已加入队列','Added to line')));
   });
   on('topic',e=>{if(e.key==='Enter'&&!e.isComposing)$('apply').click();},'keydown');
 }
 function pause(id){
   sync();let s=state(),rows=L.returns(s,id);
   const p=L.person(s,id),val=p.eta===null?'':p.eta>s.now?p.eta-s.now:'';
   const prompt=t('预计几分钟后回来，可留空','Minutes until return, optional');
   show(t('暂时离开','Step away')+' · '+name(id),
     field(prompt,num('after',val,720))+
     row([5,10,15,30,60].map(m=>button('','+'+m,'soft','data-delay="'+m+'"')).join(''),'row delays')+
     '<section class="box" id="returnTrial"></section>'+
     note(t('暂离时不叫号，也不累计等候时间。回来后请点「已回来」，恢复原顺序。','No calls or wait time while away. Tap Back on return to regain the original place.'),'note')+
     note(t('按当前队列和预计回队时间试算，现场以实际叫号为准。修改预计时间不会重置已暂离的时间。','Estimates assume the current queue and on-time check-ins. Actual calls can change. Editing keeps the original departure time.')),
     button('noTime',t('时间未定','Unknown'),'link')+go(t('保留顺序','Hold place')));
   const el=$('after');
   function preview(){
     const invalid=!el.validity.valid,delay=invalid||!el.value?null:+el.value;
     const plan=delay&&delay>60?L.awayPlan(s,id,delay):null;
     const start=k=>plan?plan[k]?.start??null:delay?rows[delay-1][k]:null;
     const lead=invalid?t('请填 1 到 720 的整数','Use 1 to 720 whole minutes'):
       delay?t('预计 '+time(s.now+delay)+' 回来','Return at '+time(s.now+delay)):t('来看不同时间回队能否排上','Try a return time');
     const chart=['pace','slow'].map(k=>{
       const startAt=start(k);
       const periods=L.intervals(rows,k).map(([a,b])=>a===b?a:a+'–'+b).join(t('、',', '));
       const yes=periods?t('暂离 '+periods+' 分钟可排上','Fits after '+periods+' min away'):t('这 60 分钟内回队也排不下','No slot for a return within 60 min');
       const result=delay?startAt===null?t('排不下','No slot'):t(time(startAt)+' 开始','Starts '+time(startAt)):'';
       const bar=rows.map(r=>'<i class="'+(r[k]===null?'':'fit')+(r.delay===delay?' marker':'')+'"></i>').join('');
       return '<div class="returnLane '+k+'">'+row('<span>'+rate(k)+' · '+turn(s.rules[k])+'</span><b class="'+(startAt===null?'miss':'')+'">'+result+'</b>','between')+
         '<div class="ruler" aria-hidden="true">'+bar+'</div><small>'+yes+'</small></div>';
     }).join('');
     $('returnTrial').innerHTML='<strong>'+lead+'</strong>'+chart+
       note(t('色条从现在起试算 1–60 分钟，每格 1 分钟。','Each colored step is a possible return, 1 to 60 minutes from now.'));
     dialog.querySelectorAll('[data-delay]').forEach(b=>b.setAttribute('aria-pressed',String(+b.dataset.delay===delay)));
   }
   $('returnTrial').setAttribute('role','status');
   const choose=v=>{el.value=v;clearError();preview();};
   all('delay',choose,dialog);on('noTime',()=>choose(''));
   on('after',()=>{clearError();preview();},'input');preview();
   apply(()=>{
     sync();check(el.validity.valid,'eta');
     if(s.now!==state().now&&el.value){
       s=state();rows=L.returns(s,id);preview();
       $('error').textContent=t('时间已更新，请再核对一次预计回队时间。','Time changed. Review the updated estimate before confirming.');
       $('error').hidden=false;return;
     }
     const eta=el.value?state().now+integer(+el.value,1,720,'eta'):null;
     commit({key:'away',id,eta});
   });
 }
 function edit(id){
   const s=state(),p=L.person(s,id),active=L.active(p),out=p.status==='away';
   const history=L.summary(s).filter(v=>v.id===id);
   const records=history.map(r=>{
     const stateTag=category(r.status),at=r.called!==null?t('叫号 ','Called ')+time(r.called):'';
     return '<div class="lineItem"><strong>'+t('第 '+r.visit+' 次','Visit '+r.visit)+' · '+stateTag+'</strong>'+
       note([time(r.joined)+t(' 取号',' joined'),at,r.ended!==null?t('结束 ','Ended ')+time(r.ended):''].filter(Boolean).join(' · '))+
       note(t('等候 '+turn(r.wait)+' · 暂离 '+turn(r.paused),'Wait '+turn(r.wait)+' · Away '+turn(r.paused)))+'</div>';
   }).reverse().join('');
   const eta=['pace','slow'].map(m=>{
     const view=L.forecast(s,m),u=view.byId.get(id);
     const value=u?time(u.start)+' – '+time(u.end):view.unknown.includes(id)?t('待确认','Pending'):t('排不下','No slot');
     return row(turn(view.length)+'<b>'+value+'</b>','between');
   }).join('');
   const actions=active?row(button('changeTopic',t('修改题目与意愿','Edit topic and consent'),'soft grow')+
       button('editAway',out?t('改预计时间','Return estimate'):t('暂离','Away'),'soft grow')):'';
   const controls=active?button('leave',t('离队','Leave queue'),'link danger')+(out?go(t('已回来','Check in')):''):
     p.status==='talk'?'':go(t('用原号码再排一次','Rejoin with this number'));
   show(name(id)+' · '+category(p.status),
     (active?note((h(p.topic)||t('未填题目','No topic'))+' · '+(p.share?t('同意合讲','Group OK'):t('单独答疑','Individual turn')))+
       '<div class="box">'+eta+note(out?t('假设按时回来并报到。','Assumes an on-time return and check-in.'):t('按当前队列试算。','Based on this queue.'))+'</div>':'')+
     actions+'<div class="recordList">'+records+'</div>',controls);
   on('changeTopic',()=>entry('edit',id));on('editAway',()=>pause(id));
   on('leave',()=>attempt(()=>{
     if(confirm(t('确认离开队列？再次取号会重新排队。','Leave the queue? Rejoining starts a new wait.')))commit({key:'leave',id});
   }));
   apply(()=>{if(out)commit({key:'back',id});else entry('again',id);});
 }
 const isPractice=()=>!state().epoch;
 const rate=m=>m==='pace'?t('常规','Usual'):t('较慢','Longer');
 const placed=f=>f.served+' / '+f.total;
 const ruleOp=changes=>({key:'rules',...state().rules,...changes});
 function challenge(){
   const box=$('challenge');
   const sample=initial&&practice;
   box.hidden=!sample;
   if(!sample){box.replaceChildren();return;}
   const report=L.compare(state(),ruleOp({cap:2}));
   const [normal,slow]=[report.pace,report.slow].map(r=>r.after);
   if(choice==='used'){
     box.innerHTML='<h2>'+t('下一轮一起讲给 #02 和 #03','Next up, #02 and #03 together')+'</h2>'+
       note(t('点叫号，确认两人都愿意。再试着推进 5 分钟，看看还剩多久。','Call them and confirm their consent. Advance five minutes to see the time remaining.'))+
       button('resetCase',t('重试演练','Restart practice'),'link');
     on('resetCase',example);return;
   }
   box.innerHTML='<h2>'+t('还剩 24 分钟，4 人都排得上吗？','24 minutes. Can all four get help?')+'</h2>'+
     note(t('#02 和 #03 问同一道题，都愿意一起听。#04 暂离，预计 14:45 回来。','#02 and #03 opted in for the same topic. #04 expects to return at 14:45.'))+
     (choice==='share'?
       '<div class="caseResult">'+row('<span>'+t('合讲后 · 每轮 8 分钟','Together · 8 min')+'</span><b>'+placed(normal)+'</b>','between')+
       row('<span>'+t('合讲后 · 每轮 12 分钟','Together · 12 min')+'</span><b>'+placed(slow)+'</b>','between')+
       note(t('按 8 分钟讲，#01 能在 14:44 追问。每轮 12 分钟时，#01 仍排不下。','At 8 min, #01 can ask again at 14:44. At 12 min, #01 still misses a turn.'))+'</div>'+
       row(button('applyPool',t('试用两人合讲','Try pairs'),'primary grow')+button('reviewPool',t('逐号看','Compare'),'link'),'row caseButtons'):
       button('group',t('试算两个人一起听','Try a shared turn'),'soft full'));
   on('group',()=>{choice='share';challenge();});
   on('reviewPool',()=>compare('share'));
   on('applyPool',()=>attempt(()=>{
     book=L.command(book,ruleOp({cap:2}));choice='used';mode='pace';render();
   }));
 }
 function schedule(){
   const s=state(),f=current(),r=s.rules;
   $('modes').innerHTML=['pace','slow'].map(m=>{
     const x=m===mode?f:L.forecast(s,m);
     return button('mode'+m,'<span>'+rate(m)+' · '+turn(x.length)+'</span><strong>'+placed(x)+'</strong><small>'+t('可安排','fit')+'</small>','mode','data-mode="'+m+'" aria-pressed="'+(m===mode)+'"');
   }).join('');
   all('mode',key=>{mode=key;schedule();members();},$('modes'));
   const rows=f.entries.map(u=>{
     const label=u.ids.length>1?t('合讲','Together'):'';
     const text=s.desks.length>1?t('桌 '+u.desk,'Desk '+u.desk):'';
     return '<div class="interval '+(u.ids.length>1?'pooled':'')+'"><div class="times"><b>'+time(u.start)+'</b><span>'+time(u.end)+'</span></div>'+
       '<div class="planPeople">'+row(tickets(u.ids),'row wrap tokens')+'<small>'+[text,label].filter(Boolean).join(' · ')+'</small></div></div>';
   });
   $('timeline').innerHTML=rows.length?rows.join(''):note(f.total?t('目前没有可安排的完整时段。','No full turn fits right now.'):t('没有待安排的号码。','No tickets to schedule.'),'empty');
   const warning=(ids,label,cls)=>ids.length?'<div class="case '+cls+'"><small>'+label+'</small>'+row(tickets(ids),'row wrap tokens')+'</div>':'';
   $('unplaced').innerHTML=warning(f.unplaced,t('结束前排不下','No full turn left'),'cutoff')+
     warning(f.unknown,t('暂离，等待确认','Away, awaiting check-in'),'unknown');
   const conditions=[
     t('只算等候和暂离的号码，假设按时回来，途中无人新加入。','Waiting and away tickets only. Assumes on-time returns and no new arrivals.'),
     r.cap>1?t('每轮至多 '+r.cap+' 人，同题自愿合讲。','Up to '+r.cap+' per turn with consent.'):t('每轮 1 人。','One per turn.'),
     s.desks.some(d=>d.on&&d.busy&&s.now>=d.busy.at+d.busy[mode])?
       t('本轮已到时，暂按再讲 1 分钟估算。','Overdue calls are given one more minute in this plan.'):''
   ];
   $('limits').textContent=conditions.filter(Boolean).join(en()?' ':'');
   all('focus',x=>edit(+x),$('plan'));
 }
 function compare(which='share'){
   sync();
   const s=state(),r=s.rules,choiceDesk=s.desks.find(d=>!d.on);
   const ops={
     share:{op:ruleOp({cap:r.cap===1?2:1}),label:r.cap===1?t('两人合讲','Pairs'):t('单独讲','Solo')},
     more:{op:choiceDesk?{key:'toggle',desk:choiceDesk.n}:{key:'extra'},
       label:choiceDesk?t('重开桌 '+choiceDesk.n,'Reopen '+choiceDesk.n):t('加一桌','Add desk')},
     priority:{op:ruleOp({first:!r.first}),label:r.first?t('按顺序','Arrival order'):t('首次优先','First visits')}
   };
   if(!choiceDesk&&s.desks.length===L.LIMIT.desks)delete ops.more;
   if(!Object.hasOwn(ops,which))which='share';
   const {op,label}=ops[which],cmp=L.compare(s,op);
   const line=Object.entries(ops).map(([k,item])=>button('',item.label,'soft','data-case="'+k+'" aria-pressed="'+(which===k)+'"')).join('');
   const totals=['pace','slow'].map(m=>{
     const {before,after}=cmp[m];
     return row('<span>'+rate(m)+' · '+turn(before.length)+'</span><b>'+placed(before)+' → '+placed(after)+'</b>','between checkLine');
   }).join('');
   const names={gain:t('排上','Fits'),lost:t('排不下','Loses turn'),earlier:t('提前','Earlier'),later:t('延后','Later'),none:t('仍未排','No turn'),same:t('不变','Same')};
   function result(r){
     const txt=u=>u?time(u.start):'—';
     return '<span class="move '+r.effect+'"><b>'+txt(r.from)+' → '+txt(r.to)+'</b><small>'+names[r.effect]+'</small></span>';
   }
   const rows=cmp.pace.changes.map((x,i)=>'<div class="comparison"><b>'+name(x.id)+'</b>'+result(x)+result(cmp.slow.changes[i])+'</div>').join('');
   const info=which==='more'?t('只在第二位助教确实到场时增加桌位。','Add capacity only with another TA present.'):
     which==='share'?t('只有相邻且同意合讲、题目标签匹配的同学才一起听。已经开始的轮次不变。','Only consecutive eligible tickets with matching topics and explicit consent can share. Current calls stay as they are.'):
     t('首次优先让本场尚未答疑的人先问，再按取号先后排。持续有人来可能使追问长时间排不到。','First visits puts students who have not yet received help ahead of returning ones. New arrivals may delay follow-ups.');
   show(t('换个安排试试','Compare plans'),
     row(line,'row wrap variants')+note(info)+
     '<div class="box">'+totals+'</div>'+
     note(t('下表显示试算前后的开始时间。横线表示没有排上或暂离未确认。','Start times before and after. A dash means a turn is unavailable or a return is unknown.'))+
     '<div class="compareTable"><div class="comparison head"><span>'+t('号码','Ticket')+'</span><span>'+rate('pace')+'</span><span>'+rate('slow')+'</span></div>'+
     (rows||note(t('暂无候场同学。','No one waiting.'),'empty'))+'</div>',
     button('stay',t('保持原样','Keep current'),'link')+go(t('应用','Apply')+' · '+label),'wide');
   all('case',k=>compare(k),dialog);on('stay',close);
   apply(()=>{
     sync();
     if(state().now!==s.now){
       compare(which);
       $('error').textContent=t('时间变了，请再次核对','Time changed. Review once more.');$('error').hidden=false;return;
     }
     commit(op);
   });
 }
 function policyFields(r){
   const options=[1,2,3,4].map(n=>[n,n===1?t('单独讲','Individual'):t('至多 '+n+' 人','Up to '+n)]);
   return row(field(t('常规每轮，分钟','Usual turn, min'),num('pace',r.pace,60))+
     field(t('较慢每轮，分钟','Longer turn, min'),num('slow',r.slow,60)),'columns')+
     row(field(t('同题自愿合讲','Opt-in grouping'),menu('cap',options,r.cap))+
     field(t('等候规则','Queue order'),menu('order',[[0,t('取号先后','Arrival order')],[1,t('首次优先','First visits first')]],+r.first)),'columns')+
     note(t('首次优先让这场还没问过的人先问。合讲要求同意、相邻、标签相同，每位算一次。','First visits prioritizes tickets with no completed turn. Sharing requires consent, consecutive eligible tickets and a matching topic. Each gets one visit.'));
 }
 function readPolicy(){
   return L.policy({end:+$('duration').value,pace:+$('pace').value,slow:+$('slow').value,
     cap:+$('cap').value,first:$('order').value==='1'});
 }
 function preferences(mode='edit'){
   sync();const s=state(),isNew=mode==='new',r=isNew?L.defaults:s.rules;
   const start=isNew?localMinute():s.start;
   const timing=row(field(t('整场时长，分钟','Session length, min'),num('duration',r.end,720))+
     (isNew?field(t('可同时答疑的桌数','Desks'),num('staffCount',1,4)):
       field(t('结束时间','Closing time'),'<output id="endAt"></output>')),'columns')+
     (isNew?note(t('确认时按本机当前时间开场。所有桌位共用这一个页面。','Starts on confirmation, using this device’s clock. Manage all desks from this page.')):
       row([5,10,15,30].map(n=>button('','+'+n,'soft','data-extendBy="'+n+'"')).join('')+note(t('分钟','min')),'row wrap'));
   show(isNew?t('新开一场','Start a session'):t('时间与规则','Timing and rules'),
     timing+policyFields(r)+(isNew?
       note(t('新场次从 01 号开始。上一场记录会清空，请提前保存。','Ticket numbers restart at 01. Save any previous records first.'),'note'):
       note(t('开始于 '+time(0)+'，已过 '+turn(s.now)+'。本轮继续按原时长试算。','Began at '+time(0)+', '+turn(s.now)+' elapsed. Calls in progress keep their original estimates.'),'note')),
     (isNew?button('demo',t('重置演练','Reset practice'),'link'):button('chairs',t('管理桌位','Manage desks'),'link'))+
     go(isNew?t('现在开始','Start now'):t('应用','Apply')),'wide');
   function end(){
     const v=+$('duration').value;
     if(!isNew)$('endAt').textContent=Number.isInteger(v)&&v>0&&v<=720?clock({start},v):'—';
   }
   on('duration',end,'input');end();
   all('extendBy',v=>{$('duration').value=Math.min(720,+$('duration').value+Number(v));end();},dialog);
   on('demo',example);on('chairs',staff);
   apply(()=>{
     const rules=readPolicy();
     if(isNew){
       check(rules.end>=rules.pace,'time');
       const count=+$('staffCount').value;integer(count,1,4,'desk');
       if(!replaceOK())return;
       const ms=Date.now();
       install(L.fresh({...rules,start:localMinute(ms),epoch:Math.floor(ms/60000),desks:count}));
     }else{
       sync();
       if(rules.end<=state().now&&rules.end!==state().rules.end&&
         !confirm(t('已到这个时间，应用后停止取号和叫号。继续吗？','This closing time has passed. Stop new tickets and calls?')))return;
       commit({key:'rules',...rules});
     }
   });
 }
 function localMinute(ms=Date.now()){
   const d=new Date(ms);return d.getHours()*60+d.getMinutes();
 }
 function staff(){
   const s=state();
   show(t('答疑桌位','Desks'),s.desks.map(d=>{
     const label=d.on?d.busy?t('本轮后暂停','Pause after turn'):t('暂停','Pause'):t('开放','Resume');
     const tag=d.busy?d.busy.ids.map(name).join(' + '):d.on?t('空闲','Free'):t('暂停','Paused');
     return row('<div><strong>'+t('桌 ','Desk ')+d.n+'</strong>'+note(tag)+'</div>'+
       button('',label,'soft','data-desk="'+d.n+'"'),'between checkLine');
   }).join('')+note(t('暂停桌位时，当前一轮仍要手动完成。其他桌位继续从同一队列叫号。','Pausing lets the current turn finish. Mark it done manually. All desks take tickets from the same line.')),
     button('rulesFromDesk',t('规则','Settings'),'link')+
     button('openExtra',t('增加一桌','Add one desk'),'primary grow',enable(s.desks.length<4)));
   on('rulesFromDesk',()=>preferences());
   all('desk',n=>commit({key:'toggle',desk:+n}),dialog);
   on('openExtra',()=>attempt(()=>commit({key:'extra'})));
 }
 function files(){
   const s=state(),rows=L.summary(s),history=s.history.filter(r=>r.status==='done');
   const waits=history.map(r=>r.wait).sort((a,b)=>a-b);
   const median=waits.length?turn((waits[Math.floor((waits.length-1)/2)]+waits[Math.floor(waits.length/2)])/2):'—';
   const summary=[
     [t('完成答疑的人数','Distinct tickets helped'),new Set(history.map(r=>r.id)).size],
     [t('完成答疑的人次','Completed visits'),history.length],
     [t('已答人次等候中位数','Median wait for completed visits'),median],
     [t('未问就离队的人次','Withdrawn visits'),s.history.length-history.length]
   ].map(([k,v])=>row('<span>'+k+'</span><b>'+v+'</b>','between checkLine')).join('');
   show(t('记录与备份','Session records'),
     '<section class="box">'+summary+'</section>'+
     note(t('CSV 按每次取号列出状态、等候、暂离、叫号和结束。时间均从本场开始计分钟。未叫到者不计入已答等候中位数。','One CSV row per visit. Times are minutes from the start. The wait median counts completed visits only.'))+
     button('csv',t('保存无题目 CSV','Save CSV without topics'),'soft full',enable(rows.length))+
     '<hr class="rule"><h3>'+t('留给自己的私有备份','Private backup')+'</h3>'+
     note(t('JSON 含题目标签和操作历史，即使修改或结束后也可能保留旧标签。仅在自己的设备保存。实际场次恢复后，时间会跟随原来的开场时刻。','JSON includes topic labels and event history, including previous edits. Keep it private. A live session resumes with its original start time.'))+
     (savedAt?note(t('最近一次备份操作 ','Last backup action ')+savedAt+(dirty?t('，之后有新改动。',' · later changes pending.'):'')):'')+
     row(button('save',t('保存 JSON','Save JSON'),'primary grow')+button('restore',t('恢复备份','Restore backup'),'grow'))+
     '<input type="file" id="source" accept=".json,application/json" hidden>'+
     note(t('新场次和重置演练会清空当前记录。','New sessions and practice resets clear current records.')),
     button('reset',t('重置演练','Reset practice'),'link')+button('newFromFiles',t('新开一场','New session'),'soft grow'));
   const base='CampusKit-hours'+(practice?'-sample':'');
   on('csv',()=>{
     sync();download(base+'.csv','\ufeff'+L.csv(state()),'text/csv;charset=utf-8');
   });
   on('save',()=>{
     sync();download(base+'.json',L.save(book),'application/json');
     savedAt=time(state().now);dirty=false;close();
     toast(t('请检查下载记录，妥善保管备份','Check the download and keep the backup private.'));
   });
   on('restore',()=>{$('source').value='';$('source').click();});
   on('source',async()=>{
     const file=$('source').files[0],here=stamp;
     if(!file)return;
     try{
       check(file.size<=1600000,'backup');
       const raw=await file.text();
       if(stamp!==here||!dialog.open)return;
       const b=L.wall(L.restore(raw),Date.now());
       if(b.setup.epoch)check(b.setup.epoch<=Math.floor(Date.now()/60000)+1,'clock');
       const text=t('恢复这份备份？场次内有 '+b.state.people.length+' 个号码。将替换当前记录。','Restore '+b.state.people.length+' tickets? This replaces your current session.');
       if(confirm(text))install(b,true);
     }catch{if(here===stamp)bad({reason:'backup'});}
   },'change');
   on('reset',example);on('newFromFiles',()=>preferences('new'));
 }
 function board(){
   sync();const opened=D.active();
   show(t('只给大家看号码','Show ticket numbers'),
     note(t('请把弹出的号码窗口移到投影屏。不要共享整个桌面，助教页面有题目标签。单屏展示时退出会回到助教界面。',
       'Move the new ticket window to the projector. Share just that window. Closing a single-screen view reveals the operator page.'),'note')+
     note(t('号码屏显示当前桌号、正在答疑和现场等候的号码、暂离人数。预计时间与问题内容留在助教端。','The display shows desks, active and waiting tickets, and a count of people away. Topics and projections stay with the operator.'))+
     button('popup',opened?t('回到号码窗口','Focus ticket window'):t('新窗口投屏','Open ticket window'),'primary full')+
     button('preview',t('本屏预览','Preview here'),'soft full')+
     (opened?button('stop',t('关闭号码窗口','Close ticket window'),'link full'):''));
   on('stop',()=>{D.stop();close();});
   on('popup',()=>{
     if(D.open(L.board(state()),en()))close();
     else{
       $('error').textContent=t('浏览器阻止了新窗口。允许弹窗后重试，或选择本屏预览。','Popup blocked. Allow popups and retry, or preview here.');
       $('error').hidden=false;
     }
   });
   on('preview',()=>{close();D.open(L.board(state()),en(),true);});
 }
 function help(){
   show(t('怎样管理一场答疑','Run office hours'),
     '<h3>'+t('一人操作，多桌共用','One operator for all desks')+'</h3>'+
     note(t('这是一台设备上的本地队列。演练时用 +1 或 +5 推进时间。新开一场后按这台设备的时钟计时。取号只需给同学看号码，每人一个。','This queue lives on one device. Use +1 or +5 in practice. A new session follows this device’s clock. Give each person one number.'))+
     note(t('点号码补充题目、暂离或离队。暂离后跳过叫号，按「已回来」才恢复原顺序。已经问完的人可在「结束」里用原号码重新排队，重新计时。','Tap a number to edit it, step away or leave. Away tickets keep their order but must check back in. Use Past to rejoin with the same number and a fresh wait.'))+
     '<h3>'+t('先试算，再调整','Check before changing the line')+'</h3>'+
     note(t('每次估算只考虑眼前的队列。假设大家按预计时间回来，未给时间或到点还没确认的号码单列。回来的同学可能改变合讲组合和后续次序。','Plans use the current queue. They assume expected returns. Missing or overdue return times go in a separate list. Returning tickets can change which people are together.'))+
     note(t('同一题标签要匹配。合讲只取当前可叫队首相邻的自愿者，首次优先时不跨优先级。按每组一轮估算，计入每位的答疑次数。不同意合讲可以单独问。','Grouping uses matching topics and only adjacent opt-ins at the head of the eligible line. First visits never group across tiers. A group takes one turn, counted once per ticket.'))+
     note(t('计划只放得下完整的一轮。实际开始和结束都要手动点，超时不会自动叫下一位。看「比较」检查加桌、合讲或首次优先会让哪些人排得更早、晚或排不下。','Plans fit full turns only. Start and finish each one manually. Compare who gains, loses or waits longer before changing a rule.'))+
     '<h3>'+t('保护隐私，保存记录','Privacy and records')+'</h3>'+
     note(t('投屏前只共享号码窗口。队列不会上传，退出前在「记录」里下载需要的文件。撤销不会倒退时间，也不会回收已发号码。每场最多 4 桌、200 人、3000 步。','Share only the ticket window. Download records before closing. Undo does not rewind time or recycle issued numbers. Limits per session are 4 desks, 200 people and 3000 actions.'))+
     '<a href="'+h(Kit.toolLink('slots',en()))+'" target="_blank" rel="noopener">'+t('要提前约定每人时间？打开面试排期 ↗','Need fixed appointments? Open Interview Planner ↗')+'</a>',
     button('resetHelp',t('重置演练','Reset practice'),'link')+go(t('明白了','Got it')),'wide');
   apply(close);on('resetHelp',example);
 }
 function example(){
   if(!replaceOK())return;
   install(L.sample(en()));initial=true;render();
 }
 function render(){
   const s=state();
   $('kind').textContent=practice?t('演练','Practice'):s.now>=s.rules.end?t('已到时','Ended'):t('现场','Live');
   $('undo').disabled=!book.actions.length||initial&&choice!=='used';
   tick();desks();members();schedule();challenge();
   redrawBoard();$('work').dataset.ready='yes';
 }
 on('close',close);dialog.oncancel=e=>{e.preventDefault();close();};
 on('help',help);on('new',()=>preferences('new'));on('files',files);on('board',board);
 on('undo',()=>attempt(undo));on('join',()=>entry());
 on('rules',()=>preferences());on('try',()=>compare());on('search',members,'input');
 on('intake',()=>attempt(()=>commit({key:'intake'})));
 on('language',()=>{
   HoursWords.toggle();
   if(initial){
     book=L.sample(en());
     if(choice==='used')book=L.command(book,ruleOp({cap:2}));
   }
   render();
 });
 window.addEventListener('beforeunload',e=>{if(dirty){e.preventDefault();e.returnValue=true;}});
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)sync();});
 window.addEventListener('focus',sync);
 setInterval(sync,2000);
 setInterval(()=>{if(D.active()||$('audience').open)redrawBoard();},20000);
 render();
})();
