'use strict';
const RallyForms=(({en,t,on,show,close,btn,state,disabled,note,text,row,between,field,choices},Q,B)=>{
 const {$,icon}=Kit;
 const number=n=>t((n+1)+' 号场','Court '+(n+1));
 const level=(n=2)=>'<select id="level">'+choices(String(n),[['1',t('1 · 初学','1 · Beginner')],['2',t('2 · 常打','2 · Regular')],['3',t('3 · 进阶','3 · Experienced')]])+'</select>';
 function options(s){
   return '<div class="modes">'+
    '<label><input name="order" type="radio" value="fifo" '+(s.mode==='fifo'?'checked':'')+'><b>'+t('严格排队','First four')+'</b><span>'+t('固定队首四人，只换搭配。','Keep the first four. Change only the teams.')+'</span></label>'+
    '<label><input name="order" type="radio" value="mix" '+(s.mode==='mix'?'checked':'')+'><b>'+t('多换搭档','Mix partners')+'</b><span>'+t('从前六人中选，队首两人固定。被越过的人下次优先。','Pick from the first six. Keep the first two. Anyone passed goes next.')+'</span></label></div>'+
    '<label class="toggle"><input id="even" type="checkbox" '+(s.even?'checked':'')+'> '+t('优先平衡双方自评之和','Prioritize similar team level totals')+'</label>'+
    note(t('默认先减少重复搭档，条件相同时少让人后移。勾选后先比自评差，再比搭档重复。','By default minimize repeated partnerships, then queue displacement. Enable levels to compare team totals first.'));
 }
 const selection=()=>({mode:document.querySelector('input[name=order]:checked').value,even:$('even').checked});
 function rules(S){
   show(t('叫场规则','Queue rules'),options(S.s)+
     '<hr class="rule">'+note(t('迟到或休息归来都排队尾。同时下场的四人，先排已完场数少的，再排已打时间短的，仍相同则沿用开场前的顺序。规则变更只影响今后的开场。','New and returning players join the back. At a shared finish, fewer completed games, then less playing time, then earlier queue position break ties. Changes apply to future starts.'),'note'),
     btn('cancel',t('返回','Back'))+btn('rulesOk',t('应用规则','Apply rules'),'primary'),'wide');
   on('cancel',close);on('rulesOk',()=>{
     const v=selection();
     if(v.mode===S.s.mode&&v.even===S.s.even)return close();
     S.act({type:'rule',...v},S.court);
   });
 }
 const roster=()=>field(t('每行一个昵称或代号','One name or code per line'),
   '<textarea id="names" rows="5" maxlength="6000" autocomplete="off" spellcheck="false" placeholder="'+t('小乔&#10;阿松&#10;思齐&#10;阿禾','Jo&#10;Sam&#10;Kai&#10;Rey')+'"></textarea>')+
   note(t('每人最多 18 字，不重名。可从表格粘贴两列，昵称和自评用 Tab 分开。自评 1–3，省略取 2。','Use unique names up to 18 characters. Optional second column, separated by a tab, for a self-rating from 1 to 3. Default 2.'));
 function start(S){
   show(t('新建双打活动','Start a session'),'<div class="two">'+field(t('场地数','Courts'),'<select id="courtsCount">'+
     choices('2',Array.from({length:Q.MAX_COURTS},(_,i)=>[String(i+1),String(i+1)]))+'</select>')+
     field(t('或自动编号','Or assign numbers'),row('<input id="quantity" type="number" min="1" max="48" value="12">'+btn('number',t('填入','Fill'),'soft')))+
     '</div>'+roster()+options({mode:'mix',even:false})+
     note(t('最多 48 人。建立后从零开始计时。请先备份仍需保留的活动。','Up to 48 players. The clock starts at zero. Save your current session first if needed.'),'note'),
     btn('cancel',t('返回','Back'))+btn('begin',t('开始活动','Start session'),'primary'),'wide');
   on('cancel',close);
   on('number',()=>{
     const n=Number($('quantity').value);if(!Number.isInteger(n)||n<1||n>48)throw Error('capacity');
     $('names').value=Array.from({length:n},(_,i)=>t('球友 ','Player ')+B.code(i)).join('\n');
   });
   on('begin',()=>{
     const data=B.blank({people:Q.names($('names').value),courts:Number($('courtsCount').value),...selection()});
     S.replace(data,true,false);
   });
 }
 function join(S){
   show(t('中途加入','Add players'),note(t('新加入的人从现在开始候场。已有号码的人请点「休息」名单归队。','New players queue from now. Use the break list for returning players.'),'note')+
     roster()+note(t('还能加入 '+(Q.MAX-S.s.players.length)+' 人','Room for '+(Q.MAX-S.s.players.length)+' more')),
     btn('cancel',t('取消','Cancel'))+btn('join',t('排到队尾','Add to queue'),'primary'));
   on('cancel',close);on('join',()=>{S.act({type:'join',people:Q.names($('names').value)},S.court,'wait');});
 }
 function profile(S,id){
   const s=S.s,p=Q.stats(s,id,S.book.time()),index=s.queue.indexOf(id);
   const partners=s.partner[id].map((n,i)=>n?text(B.label(s,i,true))+' × '+n:'').filter(Boolean);
   const v= (h,x)=>'<div><span>'+h+'</span><strong>'+x+'</strong></div>';
   const summary='<div class="profileStats">'+v(t('已完场','Finished'),p.games)+v(t('上场时间','Playing'),B.duration(p.play))+
     v(t('最长候场','Longest wait'),B.duration(p.longest))+v(t('主动休息','Break time'),B.duration(p.restTime))+'</div>';
   const next=index>=0?t('第 '+(index+1)+' 位。继续候场，按当前规则最晚在接下来的第 '+Q.bound(index+1,s.mode)+' 次开场时上。','Place '+(index+1)+'. Stay in line to play within the next '+Q.bound(index+1,s.mode)+' start(s) under these rules.'):
     p.status==='rest'?t('已暂停排队。归队后从队尾重新候场。','On break. Return at the back of the line.'):t('正在比赛。结束这场时可勾选休息。','Playing now. A break can start at the end of this game.');
   const act=p.status==='play'?'':btn('status',p.status==='rest'?t('归队','Rejoin'):t('休息或离场','Take a break'),'primary');
   show(B.label(s,id,true),note(next,'note')+summary+note(t('搭档记录','Previous partners'))+
     '<div>'+(partners.join('　')||'—')+'</div>'+
     '<details><summary>'+t('更改昵称或自评','Edit player')+'</summary>'+
     field(t('昵称','Name'),'<input id="alias" maxlength="48" value="'+text(p.name)+'">')+
     field(t('自评','Level'),level(p.level))+btn('rename',t('保存','Save'),'soft')+
     note(t('号码不变，历史记录同步显示新昵称。','The number stays fixed. History will show the new name.'))+'</details>',
     btn('cancel',t('返回','Back'))+act);
   on('cancel',close);
   on('status',()=>S.act({type:p.status==='rest'?'return':'pause',id},S.court,'wait'));
   on('rename',()=>S.act({type:'profile',id,person:{name:$('alias').value,level:Number($('level').value)}},S.court,S.tab));
 }
 function choose(S){
   const s=S.s,all=S.picks,current=S.picked;
   const names=ids=>text(ids.map(i=>B.code(i)).join(' · '));
   const cards=all.map((r,i)=>btn('pick'+i,'<div>'+between('<b>'+text(B.lineup(s,r.ids))+'</b>'+(i===0?'<span class="tag">'+t('推荐','Top pick')+'</span>':''))+
     '<small>'+t('搭档次数 ','Prior partnerships ')+r.pair.join(' / ')+(s.even?' · '+t('自评差 ','Level gap ')+r.gap:'')+
     ' · '+(r.passed.length?t('后移 ','Bypassed ')+names(r.passed):t('按顺序','In order'))+'</small></div>',
     'choice',state(i===current)+' data-pick="'+i+'"')).join('');
   show(t('为什么选这四人','Why this group'),note(s.mode==='fifo'?t('按顺序叫前四位，再比较三种搭配。','Keep the first four and compare three ways to pair up.'):
     t('队首两人必须上。另两个名额从接下来最多四人里选。被越过的人留在队首，下次必须上。','The first two play. Two more come from the next four. Anyone passed stays at the front for the next start.'),'note')+
     note(t('先比'+(s.even?'双方自评总和之差，然后比':'')+'两组搭档中过去配对次数的最大值、总和。持平时尽量按顺序，再减少对手重复。下列次数只看已结束的场次。',
       (s.even?'Level gap first, then ':'Compare ')+'the higher partner count and the sum. Ties favor queue order, then fewer repeat opponents. Only completed games count.'))+
     between('<b>'+t('可选搭配','Available lineups')+' · '+all.length+'</b>'+btn('settings',t('改规则','Change rules'),'link'))+
     '<div id="picks">'+cards+'</div>',btn('cancel',t('返回','Back')),'wide');
   on('cancel',close);on('settings',()=>rules(S));
   on('picks',e=>{
     const b=e.target.closest('[data-pick]');if(!b)return;
     S.picked=Number(b.dataset.pick);close();S.render();
   });
   const selected=$('pick'+current);if(selected)$('picks').scrollTop=selected.offsetTop-$('picks').offsetTop;
 }
 function finish(S,court){
   const s=S.s,m=s.courts[court].match;
   const score=(name,i)=>field(text(B.side(s,m.ids.slice(i,i+2))),'<input id="'+name+'" type="number" min="0" max="99" inputmode="numeric" placeholder="—">');
   const people=m.ids.map(id=>'<label class="restOpt"><input type="checkbox" id="rest'+id+'"> '+text(B.label(s,id,true))+'</label>').join('');
   show(number(court)+' · '+t('结束本场','Finish game'),
     note(text(B.lineup(s,m.ids,true)),'note')+'<b>'+t('可选 · 记下比分','Optional score')+'</b>'+
     '<div class="two">'+score('leftScore',0)+score('rightScore',2)+'</div>'+
     '<b>'+t('谁要休息或离开？','Who is taking a break or leaving?')+'</b>'+
     '<div class="two">'+people+'</div>'+note(t('勾选的人先不排队，其他人回到队尾。本场结束后再确认下一组。','Checked players will sit out. Others join the end of the line. Review the next call separately.')),
     btn('cancel',t('返回','Back'))+btn('finish',t('确认下场','End game'),'primary'),'wide');
   on('cancel',close);
   on('finish',()=>{
     const raw=[$('leftScore'),$('rightScore')],any=raw.some(i=>i.value!=='');
     if(raw.some(i=>i.validity.badInput||!i.validity.valid||(any&&!i.value)))throw Error('score');
     const rest=m.ids.filter(id=>$('rest'+id).checked);
     S.act({type:'end',court,rest,score:any?raw.map(i=>Number(i.value)):null},court,'wait');
   });
 }
 function courts(S){
   const state=S.s;
   show(t('管理场地','Manage courts'),note(t('正在使用的场地需先结束本场。停用场地保留号码与记录。','Finish any active game first. Closed courts retain their numbers and history.'))+
     state.courts.map((c,i)=>between('<b>'+number(i)+'</b>'+btn('use'+i,c.match?t('进行中','Playing'):c.closed?t('重新开放','Reopen'):t('停用','Close court'),'soft',disabled(!!c.match)))).join(''),
     btn('cancel',t('返回','Back'))+btn('extra',icon('plus')+t('加场地','Add court'),'primary',disabled(state.courts.length>=Q.MAX_COURTS)));
   state.courts.forEach((c,i)=>on('use'+i,()=>S.act({type:'court',court:i},c.closed?i:undefined)));
   on('extra',()=>S.act({type:'extra'},state.courts.length));on('cancel',close);
 }
 return {rules,start,join,profile,choose,finish,courts,number};
})(RallyUI,Rally,RallyBook);
