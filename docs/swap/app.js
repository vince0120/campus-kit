'use strict';
(()=>{
 const {$,h,icon,toast,download,time,pad}=Kit;
 const I=SwapInput,S=SwapSolver,P=SwapPlan,W=SwapWords,{t,english}=W;
 const dialog=$('modal'),working=$('working'),pagesize=10;
 let plan,focus=0,group=0,page=0,demo=true,job=null;
 const arr=(sel,el=document)=>[...el.querySelectorAll(sel)];
 const code=(i,p=plan)=>h(p.data.people[i].id);
 const vector=v=>h(v.join('/'));
 const course=(k,p=plan)=>h(p.data.subjects[k]);
 const tag=(text,cls='')=>'<span class="tag '+cls+'">'+text+'</span>';
 const choice=r=>r?t('志愿 '+r,'Choice '+r):t('原班','Stay');
 const short=(d)=>t('周'+' 日一二三四五六'.trim()[d%7],['','Mon','Tue','Wed','Thu','Fri','Sat','Sun'][d]);
 const slot=s=>short(s.day)+' '+time(s.start)+'–'+time(s.end);
 const session=(s,p=plan)=>s.k<0?t('个人忙时','Busy time'):course(s.k,p)+' '+h(s.section);
 const active=()=>plan.groups[group];
 const label=(n)=>t('第 '+pad(n)+' 组','Group '+pad(n));
 const waiting=g=>g.people.filter(i=>!plan.confirmed.has(i));
 const excluded=(i,p=plan)=>p.excluded.includes(i);
 const condition=(i,p=plan)=>excluded(i,p)?t('退出','Out'):p.confirmed.has(i)?t('已同意','Agreed'):
   p.members[i]?t('待询问','Pending'):t('原班','Stay');
 const showIssue=(v,p=plan)=>t('第 '+v.week+' 周','Week '+v.week)+' · '+session(v.a,p)+' '+slot(v.a)+
    ' × '+session(v.b,p)+' '+slot(v.b);
 const baseClashes=p=>p.data.issues.filter(v=>!v.r);
 function partError(e){
   const n=$(dialog.open?'warning':'notice');
   n.textContent=W.message(e);n.hidden=false;n.scrollIntoView({block:'nearest'});
 }
 function hideError(){$('warning').hidden=$('notice').hidden=true;}
 function button(id,label,cls=''){return '<button id="'+id+'" class="'+cls+'">'+label+'</button>';}
 function modal(title,body,options='',wide=false){
   hideError();
   dialog.classList.toggle('wide',wide);
   $('heading').textContent=title;
   $('panel').innerHTML=body;
   $('controls').innerHTML=options;
   $('controls').hidden=!options;
   if(!dialog.open)dialog.showModal();
   dialog.scrollTop=0;
 }
 const bind=(id,fn)=>{const node=$(id);if(node)node.onclick=fn;};
 function guard(fn){
   return async()=>{hideError();try{await fn();}catch(e){partError(e);}};
 }
 function confirmRead(){if(!$('agree').checked)throw Error('confirm');}
 function checkbox(text){return '<label class="check"><input type="checkbox" id="agree"><span>'+text+'</span></label>';}
 function proof(p){
   const a=p.answer;
   if(a.restored)return t('已核对可行性','Feasible draft');
   if(a.exact)return a.restricted?t('指定志愿下最优','Best with request'):t('已证最优','Optimal');
   if(a.countExact)return t('人数已达上限','Headcount optimal');
   if(a.fallback)return t('已用基础搜索','Basic search');
   return p.moves?t('可行，未证最优','Best found'):t('暂未找到','Search incomplete');
 }
 function summary(){
   const p=plan,n=p.data.people.length-p.excluded.length,r=p.counts;
   $('score').innerHTML='<div class="between wrap">'+
     '<h2>'+(demo?tag(t('示例','Example'),'sample'):'')+t('能换班的人','Can switch')+'</h2>'+
     '<span class="proof">'+icon(p.answer.exact?'check':'info',15)+proof(p)+'</span></div>'+
     '<div class="metric"><strong>'+p.moves+'</strong><span> / '+n+t(' 人','')+'</span>'+
     '<div class="breakdown">'+[[r[1],t('第一志愿','1st choice')],[p.moves-r[1],t('其他志愿','Other choices')],[n-p.moves,t('留在原班','Staying')]].map(([value,key])=>
       '<div><b>'+value+'</b><span>'+key+'</span></div>').join('')+'</div></div>'+
     '<div class="strip" aria-hidden="true">'+[r[1],p.moves-r[1]].map(v=>'<i style="width:'+(100*v/(n||1))+'%"></i>').join('')+'</div>';
   for(const mode of ['cycle','pair'])$(mode).setAttribute('aria-pressed',p.mode===mode);
   $('limits').textContent=p.mode==='pair'?t('每门课都要两人对换，各科搭档可不同。','One partner per activity. Partners may differ.'):
     t('允许三人以上接力，所有班级人数不变。','Three or more may rotate. Class sizes stay fixed.');
   const issues=p.data.issues,missed=issues.filter(v=>v.r>0).length;
   const clashes=issues.length-missed,items=[];
   if(p.data.hasTimes){
     items.push(button('clashes',icon('calendar',15)+(missed?t('排除 '+missed+' 个撞课志愿',missed+' clashing choices blocked'):t('已核对所填课时','Entered times checked')),'link'+(missed?' amber':'')));
     if(clashes)items.push(tag(t(clashes+' 人原课表冲突',clashes+' initial clashes'),'caution'));
   }else items.push(button('addTimes',icon('clock',15)+t('没填课时，未查撞课','No times, clashes unchecked'),'link amber'));
   items.push(button('order',p.data.subjects.map((_,k)=>course(k)).join(' / '),'link key'));
   if(p.excluded.length)items.push(tag(t(p.excluded.length+' 人退出',p.excluded.length+' out'),'neutral'));
   if(p.answer.restricted){
     const [i,r]=p.answer.restricted;
     items.push(tag(code(i)+' · '+choice(r)+' '+t('指定','fixed'),'caution'));
   }
   if(!p.answer.exact)items.push(button('longer',t('再搜 25 秒','Try 25 s'),'soft'));
   if(p.answer.restricted||p.answer.restored)items.push(button('fresh',t('重新自由试排','Replan freely'),'soft'));
   $('checks').innerHTML='<div class="actions">'+items.join('')+'</div>'+
     button('jump',t('查看名单','Roster')+' ↓','link');
   bind('order',audit);bind('clashes',showTimes);bind('addTimes',edit);
   bind('jump',()=>$('roster').focus());
   bind('longer',()=>replan({seconds:25,force:p.answer.restricted}));
   bind('fresh',()=>replan({}));
 }
 function lane(c,index,forPrint=false){
   const paired=c.ring.length===2,k=c.k;
   let body='<div class="courseLine"><span class="course"><i>'+(k+1)+'</i>'+course(k)+'</span>'+
     '<span>'+(paired?t('两人互换','Pair swap'):t(c.ring.length+' 人轮换',c.ring.length+'-way rotation'))+'</span></div>';
   const compact=c.ring.length>4;
   body+='<div class="ring'+(compact?' compact':'')+'">';
   for(const [j,e] of c.ring.entries()){
     const i=e.i,next=plan.data.times[i][plan.answer.picks[i]].filter(a=>a.k===k);
     const card='<span class="nodeTop">'+code(i)+
       (plan.confirmed.has(i)?icon('check',14):'')+'</span><span class="shift"><b>'+h(e.from)+'</b>'+icon('arrow',16)+'<b>'+h(e.to)+'</b></span>'+
       (next.length?'<span class="when">'+short(next[0].day)+' '+time(next[0].start)+(next.length>1?' +'+(next.length-1):'')+'</span>':'');
     if(!forPrint)body+='<button data-seat="'+i+'" class="node'+(i===focus?' chosen':'')+'">'+card+'</button>';
     else body+='<div class="node">'+card+'</div>';
     if(j<c.ring.length-1)body+='<span class="connector" aria-hidden="true">'+(paired?'⇄':icon('right',16))+'</span>';
   }
   return '<div class="lane tone'+(index%2)+'">'+body+'</div></div>';
 }
 function flow(){
   const p=plan,g=active();
   $('groups').innerHTML='<div class="between wrap"><h2>'+t('一起确认的换班组','Linked swaps')+' <small>· '+p.groups.length+'</small></h2>'+
    (g?'<div class="row groupnav"><button id="back" aria-label="'+t('上一组','Previous group')+'">←</button>'+
      '<select id="group" aria-label="'+t('选择组','Choose group')+'">'+p.groups.map((g,k)=>'<option value="'+k+'"'+(k===group?' selected':'')+'>'+label(g.id)+'</option>').join('')+'</select>'+
      '<button id="forward" aria-label="'+t('下一组','Next group')+'">→</button></div>':'')+'</div>';
   $('flow').innerHTML=g?g.circuits.map((c,j)=>lane(c,j)).join(''):
     '<div class="empty">'+icon('people',30)+'<h3>'+(p.answer.exact?t('当前条件下找不到可换的组合','No feasible swaps under these rules'):
     t('当前方案没有交换','No moves in this proposal'))+'</h3><p>'+t('在名单里选一个代号，查看每个志愿缺了什么。','Select a code in the roster to review its choices.')+'</p></div>';
   $('respond').hidden=!g;
   if(!g)return;
   const pending=waiting(g).length;
   $('respond').innerHTML='<div><b>'+icon('people',17)+(pending?t('还要问 '+pending+' 人',pending+' to ask'):t('本组已记录全员同意','All in group agreed'))+
     '</b><p class="hint">'+(g.circuits.length>1?t('有人要同时换几门课，本组需一起确认。','Linked courses need the entire group to agree.'):t('每个人都同意后，再按学校要求申请。','Ask everyone before applying through your school.'))+'</p></div>'+
     button('groupNote',icon('copy',15)+t('协商单','Group note'),'soft');
   $('back').disabled=!group;$('forward').disabled=group+1>=p.groups.length;
   const select=k=>choose(p.groups[k].people[0],false,true);
   $('group').onchange=e=>select(+e.target.value);
   bind('back',()=>select(group-1));bind('forward',()=>select(group+1));bind('groupNote',groupNote);
   for(const node of arr('[data-seat]'))node.onclick=()=>choose(+node.dataset.seat,true);
 }
 function roster(){
   const p=plan,search=$('search').value.trim().toLowerCase(),filter=$('filter').value;
   const list=p.data.people.map((_,i)=>i).filter(i=>
     p.data.people[i].id.toLowerCase().includes(search)&&(!filter||
     (filter==='stay'&&!p.members[i]&&!excluded(i))||(filter==='out'&&excluded(i))||
     (filter==='ask'&&p.members[i]&&!p.confirmed.has(i))||
     (filter==='clash'&&p.data.issues.some(v=>v.i===i))));
   page=Math.max(0,Math.min(page,Math.ceil(list.length/pagesize)-1));
   const start=page*pagesize;
   $('people').innerHTML=list.slice(start,start+pagesize).map(i=>{
     const r=p.answer.picks[i],a=p.data.people[i];
     return '<button class="ticket'+(focus===i?' current':'')+'" data-who="'+i+'" aria-pressed="'+(i===focus)+'">'+
       '<span class="ticketId">'+code(i)+'</span><span class="route">'+vector(a.from)+
       (r?icon('arrow',15)+'<b>'+vector(p.next[i])+'</b>':'')+'</span>'+
       tag(p.confirmed.has(i)?condition(i):r?choice(r):condition(i),!r?'neutral':r>1&&!p.confirmed.has(i)?'sand':'')+'</button>';
   }).join('')||'<p class="empty">'+t('没有符合条件的记录','No matches')+'</p>';
   $('paging').hidden=list.length<=pagesize;$('prev').disabled=page===0;$('next').disabled=start+pagesize>=list.length;
   $('hits').textContent=(start+1)+'–'+Math.min(list.length,start+pagesize)+' / '+list.length;
   for(const b of arr('[data-who]'))b.onclick=()=>choose(+b.dataset.who,true);
 }
 function reason(i,r){
   const el=plan.answer.removed?.find(v=>v.index===i&&v.rank===r);
   if(!el)return '';
   const [k,a,b]=el.key;
   if(b)return course(k)+' · '+h(a)+' ⇄ '+h(b)+t(' 缺少反向互换',' needs a reverse swap');
   return course(k)+' '+h(a)+(el.sign===1?t(' 没有可让出的名额',' has no remaining offer'):t(' 没有可接替的人',' has no remaining taker'));
 }
 function person(){
   const p=plan,i=focus,a=p.data.people[i],pick=p.answer.picks[i],g=p.members[i],out=excluded(i);
   const timeline=(r)=>{
     const meetings=p.data.times[i][r];
     if(!meetings.length)return '';
     return '<details><summary>'+t('上课时间','Times')+'</summary>'+
       meetings.map(v=>'<p>'+session(v)+' · '+slot(v)+' · '+(v.label==='*'?t('每周','Weekly'):t('周次 ','Weeks ')+h(v.label))+'</p>').join('')+'</details>';
   };
   $('person').innerHTML='<div class="between wrap"><div class="actions"><h2>'+code(i)+'</h2>'+
     (g?tag(label(g.id)):tag(condition(i),'neutral'))+
     (g?'<span class="hint">'+condition(i)+'</span>':'')+'</div><div class="actions">'+
     button('withdraw',out?t('恢复参与','Rejoin'):t('试试退出','Try withdrawal'),'link')+
     (g?button('yes',p.confirmed.has(i)?t('撤回同意','Undo agreement'):t('记录同意','Record agreement'),'soft'):'')+
     '</div></div><div class="byChoice">'+[a.from,...a.options].map((v,r)=>{
       const bad=p.data.issues.find(z=>z.i===i&&z.r===r);
       const why=r?reason(i,r):'';
       return '<div class="wish'+(pick===r?' picked':'')+'"><div><div class="actions">'+
         '<span>'+choice(r)+'</span><b>'+vector(v)+'</b>'+
         (pick===r?tag(t('当前方案','In plan')):'')+'</div>'+
         (bad?'<div class="amber">'+showIssue(bad)+'</div>':why?'<small>'+why+'</small>':'')+timeline(r)+'</div>'+
         (r&&pick!==r&&!bad&&!out?'<button class="try" data-rank="'+r+'">'+t('试这个','Try this')+'</button>':'')+
         '</div>';
     }).join('')+'</div>'+
     (a.options.length?'':'<p class="hint">'+t('未填其他志愿，只保留原班。','No alternatives submitted. Keeps existing sections.')+'</p>');
   for(const n of arr('[data-rank]'))n.onclick=()=>replan({force:[i,+n.dataset.rank]});
   bind('withdraw',()=>replan({excluded:out?p.excluded.filter(v=>v!==i):[...p.excluded,i],withdraw:i}));
   bind('yes',()=>record(i));
 }
 function choose(i,scroll=false,reset=false){
   focus=i;
   if(plan.members[i])group=plan.members[i].id-1;
   if(reset){$('search').value=$('filter').value='';page=Math.floor(i/pagesize);}
   flow();person();roster();
   if(scroll)$('person').focus({preventScroll:true});
   if(scroll)$('person').scrollIntoView({block:'nearest'});
 }
 function render(reset=true){
   summary();const keep=reset?'':$('filter').value;
   $('search').placeholder=t('搜索代号','Search code');
   $('filter').innerHTML=[['',t('全部','All')],['ask',t('待询问','Pending')],['stay',t('留原班','Stay')],
     ['clash',t('有冲突','Clash')],['out',t('已退出','Out')]].map(([k,v])=>'<option value="'+k+'">'+v+'</option>').join('');
   $('filter').value=keep;
   choose(focus,false,reset);
 }
 function record(i){
   const g=plan.members[i];
   if(!g)return;
   if(plan.confirmed.delete(i)){choose(i);return;}
   modal(t('记录本人答复','Record a response'),
     '<p><b>'+code(i)+'</b> · '+vector(plan.data.people[i].from)+' → '+vector(plan.next[i])+'</p>'+
     '<p>'+label(g.id)+' · '+g.people.map(j=>code(j)).join('、')+'</p>'+
     '<p class="hint">'+t('只在本页记录。组员、换法或规则改变后，需重新询问。','On this page only. Ask again if the group, swaps or rules change.')+'</p>'+
     checkbox(t('本人已了解整组方案并同意参与。','This person has seen and agreed to the full group proposal.')),
     button('confirm',t('记录同意','Record agreement'),'primary'));
   bind('confirm',guard(()=>{confirmRead();plan.confirmed.add(i);dialog.close();choose(i);}));
 }
 function groupNote(){
   const g=active();
   const note=[t('换班征询 · 尚未提交','Section swap proposal · Not submitted')+' · '+label(g.id),
     t('请大家核对整组，确认所有变动都可接受后再回复。','Please check all linked changes and reply only after reviewing the whole group.'),
     ...g.circuits.map(c=>plan.data.subjects[c.k]+'\n'+c.ring.map(e=>plan.data.people[e.i].id+'  '+e.from+' → '+e.to).join('\n')),
     t('以学校规定和系统结果为准。','University rules and official registration apply.')].join('\n\n');
   modal(t('本组协商单','Group note'),
     '<p class="hint">'+t('只含本组代号和拟换班级。请仅发给相关同学。','Only this group’s codes and proposed changes. Share with those involved only.')+'</p>'+
     '<textarea id="message" rows="11" readonly aria-label="'+t('协商单','Group note')+'">'+h(note)+'</textarea>',
     button('copy',t('复制协商单','Copy note'),'primary'));
   bind('copy',()=>{dialog.close();Kit.copy(note,t('已复制本组协商单','Group note copied'));});
 }
 function audit(){
   const p=plan;
   const top=t('逐班对账','Seat check');
   const subject=p.data.subjects.map((s,k)=>'<h3>'+(k+1)+' · '+h(s)+'</h3><table><thead><tr>'+
     [t('班号','Section'),t('原人数','Before'),t('调出','Out'),t('调入','In'),t('试排后','After')].map(v=>'<th>'+v+'</th>').join('')+'</tr></thead><tbody>'+
     p.totals.filter(v=>v.k===k).map(r=>'<tr><td>'+h(r.s)+'</td><td>'+r.before+'</td><td>'+r.leaving+'</td><td>'+r.entering+'</td><td><b>'+r.after+'</b></td></tr>').join('')+'</tbody></table>').join('');
   modal(top,'<p class="note">'+t('只统计志愿表中的人，含退出者的原名额。每班调入和调出相等。','Only the listed participants, including those who withdrew and keep their seats. Every section balances.')+'</p>'+subject,'',true);
 }
 function showTimes(){
   const {issues}=plan.data;
   modal(t('课时核对','Meeting checks'),
     '<p class="hint">'+t('只检查已填的课程与个人忙时，显示每个组合的首个冲突。相邻但不重叠的课时可以衔接，未计路程。','Only entered classes and busy times are checked. First clash per combination. Adjacent slots are allowed. No travel time.')+'</p>'+
     (issues.map(v=>'<div><b>'+code(v.i)+' · '+choice(v.r)+'</b> '+tag(v.r?t('已排除','Blocked'):t('原课表，请核对','Review current'),v.r?'neutral':'caution')+
       '<p>'+showIssue(v)+'</p></div>').join('')||'<p class="note">'+t('所填时间中没有冲突。','No clashes in the entered times.')+'</p>'),
     button('fixTimes',t('查看时间表','View timetable'),'soft'),true);
   bind('fixTimes',()=>edit(true));
 }
 function preview(next,opts={}){
   const {force,withdraw,vary,replacement,back}=opts;
   const p=plan,diff=P.compare(p,next),n=next.data.people.length;
   const {same,changes,keep,reset}=diff;
   if(next.answer.restored){keep.clear();reset.splice(0,reset.length,...p.confirmed);}
   const title=force?t('指定这条志愿','With this choice'):withdraw!==undefined?
     (excluded(withdraw,next)?t('模拟退出','Preview withdrawal'):t('恢复参与','Rejoin')):vary?t('另一种换法','Another plan'):
     next.answer.restored?t('读取草稿','Restore draft'):t('预览新方案','Preview proposal');
   const row=(i)=>{
     const field=(q)=>excluded(i,q)?t('退出','Out'):q.members[i]?vector(q.next[i]):t('原班','Stay');
     return '<tr><td>'+code(i,next)+'</td>'+(same?'<td>'+field(p)+'</td>':'')+'<td>'+field(next)+'</td>'+
       '<td>'+(next.members[i]?pad(next.members[i].id):'—')+'</td></tr>';
   };
   const changed=same?changes:next.data.people.map((_,i)=>i);
   const all=next.answer.restored||!same;
   let text='';
   if(force)text+='<p class="note"><b>'+code(force[0],next)+' · '+choice(force[1])+'</b> · '+t('只为这次试排指定。下次改规则或有人退出时会放开。','Applies to this preview only. Changing rules or participation releases this choice.')+'</p>';
   if(withdraw!==undefined)text+='<p class="note">'+code(withdraw)+' · '+(excluded(withdraw,next)?
     t('保留原班，所有人重新试排。','Keeps current sections. Everyone else is reconsidered.'):t('将原有志愿放回名单一起试排。','Adds their choices back to the pool.'))+'</p>';
   if(p.answer.restricted&&!force)text+='<p class="amber">'+t('本次已解除之前指定的志愿。','Previous fixed choice released.')+'</p>';
   if(next.answer.restored)text+='<p class="hint">'+t('已重查班额、志愿和所填课时。草稿不保存同意记录，也不沿用最优结论。','Seats, choices and entered times checked. Agreements and optimality claims are not restored.')+'</p>';
   text+='<div class="preview">'+
     (same?'<div><small>'+t('当前可换','Now')+'</small><strong>'+p.moves+'</strong></div>'+icon('arrow',22):'')+
     '<div><small>'+t('预计可换','New')+'</small><strong>'+next.moves+' / '+(n-next.excluded.length)+'</strong></div>'+
     '<div><small>'+t('第一志愿','1st choices')+'</small><strong>'+next.counts[1]+'</strong></div>'+
     '</div><div class="actions">'+tag(proof(next))+tag(next.mode==='pair'?t('只两人互换','Pairs only'):t('可多人轮换','Rotations allowed'),'neutral')+
     (next.data.hasTimes?tag(t('排除撞课志愿 ','Blocked ')+next.data.issues.filter(v=>v.r).length,'neutral'):tag(t('未查撞课','Times unchecked'),'caution'))+'</div>';
   if(next.answer.fallback)text+='<p class="amber">'+t('扩展求解未完成，已保留通过校验的基础结果。','Extended search unavailable. Showing the checked basic result.')+'</p>';
   if(baseClashes(next).length)text+='<p class="error">'+t('有人的原课表存在冲突，试排无法保证原班无冲突。','Some current schedules overlap. Check existing classes separately.')+'</p>';
   if(next.excluded.length)text+='<p class="hint">'+t('已退出','Withdrawn')+' · '+next.excluded.map(i=>code(i,next)).join(' / ')+'</p>';
   if(same&&next.moves<p.moves)text+='<p class="amber">'+t('可换班人数减少了 ','Fewer moves by ')+(p.moves-next.moves)+'</p>';
   if(changed.length){
     text+='<h3>'+t(same?'组合、组员或参与状态变化':'完整名单',same?'Changes to choices, groups or participation':'All entries')+' · '+changed.length+'</h3>'+
       '<div class="scroll"><table><thead><tr><th>'+t('代号','Code')+'</th>'+(same?'<th>'+t('原方案','Prior')+'</th>':'')+
       '<th>'+t('新方案','New')+'</th><th>'+t('所在组','Group')+'</th></tr></thead><tbody>'+changed.map(row).join('')+'</tbody></table></div>';
   }else text+='<p>'+t('这次的换法与当前方案相同。','Same swaps as the current proposal.')+'</p>';
   if(reset.length)text+='<p class="error">'+t('应用后需重新询问','Ask again after applying')+' · '+reset.map(i=>code(i,p)).join(' / ')+'</p>';
   if(all&&!demo)text+=checkbox(t('替换现在的志愿和方案。需要的旧记录已另存。','Replace current requests and plan. I have saved what I need.'));
   const reversible=vary&&same&&!changes.length&&!p.answer.restricted&&p.answer.exact;
   modal(title,text,button('dismiss',back?t('返回编辑','Back to edit'):t('保留当前','Keep current'))+
     (reversible?'':button('apply',t('应用方案','Apply plan'),'primary')),true);
   bind('dismiss',()=>back?back():dialog.close());
   bind('apply',guard(()=>{
     if(all&&!demo)confirmRead();
     next.confirmed=keep;
     plan=next;group=0;
     if(replacement!==undefined)demo=replacement;
     focus=same?Math.min(focus,n-1):plan.groups[0]?.people[0]??0;
     dialog.close();render();
     toast(t('已更新本页试排','Proposal updated on this page'));
   }));
 }
 async function replan(opts={}){
   if(job)return;
   hideError();
   const p=plan;
   const {src=p.src,mode=p.mode,excluded=p.excluded,force=null,vary=false}=opts;
   const controller=new AbortController();
   job=controller;
   try{
     const data=src===p.src?p.data:I.parse(src);
     const seconds=opts.seconds??(mode==='pair'&&data.people.length>=90&&data.subjects.length>=3?10:6);
     const cfg=I.config(data,mode,excluded,force,src===p.src?p.answer.picks:null,vary);
     $('progress').textContent=t('按整组志愿试排','Checking linked choices');
     working.showModal();
     const result=await runSwap(data.people,cfg,{seconds,signal:controller.signal,progress:count=>{
       $('progress').textContent=t('已找到 '+count+' 人可换，继续搜索','Found '+count+' moves. Searching…');
     }});
     if(controller.signal.aborted)return;
     working.close();
     if(force&&!result.met){
       const certain=result.exact||result.impossible;
       modal(certain?t('这条志愿无法实现','Choice infeasible'):t('尚未找到换法','No result yet'),
         '<p><b>'+code(force[0])+' · '+choice(force[1])+'</b></p><p>'+
         (certain?(reason(...force)||t('在当前参与人、志愿和规则下，无法让所有班的人数保持不变。','With these choices, participants and rules, no balanced plan includes this request.')):
          t('本次搜索未找到满足该志愿的方案，不能断定无解。','This search could not place the choice. It may still be possible.'))+'</p>',
         button('dismiss',t('保留当前','Keep current'))+(certain?'':button('retry',t('再搜 25 秒','Try 25 s'),'primary')));
       bind('dismiss',()=>dialog.close());bind('retry',()=>replan({...opts,seconds:25}));
       return;
     }
     if(force)result.restricted=force;
     const next=P.build(src,mode,excluded,result,data);
     preview(next,opts);
   }catch(e){
     if(e.message!=='cancel')partError(e);
   }finally{
     if(working.open)working.close();
     job=null;
   }
 }
 function guided(src,expand,example){
   const {subjects,people}=I.parse({...src,times:'',blocks:''},true);
   let j=people.length>=160?0:people.length;
   const cell=(name,v,cls='')=>'<label class="field">'+h(name)+'<input class="'+cls+'" maxlength="24" autocomplete="off" value="'+h(v)+'"></label>';
   const renderForm=()=>{
     const p=people[j];
     const item=(row,r)=>'<fieldset class="combo"><legend>'+(r?choice(r):t('当前班级','Current sections'))+'</legend><div>'+
       subjects.map((s,k)=>cell(s,row?.[k]||'','section')).join('')+'</div></fieldset>';
     $('entry').innerHTML=cell(t('代号','Code'),p?.id||'','alias')+
       item(p?.from,0)+item(p?.options[0],1)+'<details'+(p?.options.length>1?' open':'')+'><summary>'+
       t('更多志愿','More choices')+'</summary>'+[2,3,4].map(r=>item(p?.options[r-1],r)).join('')+'</details>';
   };
   modal(t('分格填志愿','Fill by section'),
     '<p class="hint">'+t('每一格填一个班号。未选的课所有行都写 -。填原班和想去的组合，多余的整行留空。','One section per box. Put - in each row for activities not taken. Enter current sections and desired combinations. Leave unused rows blank.')+'</p>'+
     '<label class="field">'+t('新增或编辑','Add or edit')+'<select id="which">'+
     (people.length<160?'<option value="'+people.length+'">'+t('新增一个代号','New code')+'</option>':'')+
     people.map((p,i)=>'<option value="'+i+'">'+h(p.id)+' · '+vector(p.from)+'</option>').join('')+
     '</select></label><div id="entry"></div>',
     button('backForm',t('返回表格','Back to table'))+button('more',t('保存并继续','Save & add'))+
     button('insert',t('填入表格','Use row'),'primary'),true);
   $('which').onchange=()=>{j=+$('which').value;renderForm();hideError();};
   renderForm();
   const save=(more)=>{
     const id=document.querySelector('#entry .alias').value.trim();
     const combos=arr('.combo').map(group=>arr('.section',group).map(n=>n.value.trim()));
     while(combos.length>1&&combos.at(-1).every(c=>!c))combos.pop();
     const taken=new Set(people.filter((_,i)=>i!==j).map(p=>p.id));
     if(taken.has(id))throw Error('duplicate');
     const invalid=s=>/[,，\t;"；/／]/.test(s);
     if(!id||invalid(id))throw Error('alias');
     if(combos.some(row=>row.some(s=>!s||invalid(s))))throw Error('combination');
     const rows=people.map(p=>[p.id,...[p.from,...p.options].map(v=>v.join('/'))]);
     rows[j]=[id,...combos.map(v=>v.join('/'))];
     const requests=[I.sample(english()).requests.split('\n')[0]+t(',志愿3,志愿4',',Choice 3,Choice 4'),
       ...rows.map(row=>row.join(','))].join('\n');
     I.parse({subjects:src.subjects,requests,times:'',blocks:''});
     const next={...src,requests};
     if(more&&rows.length<160)guided(next,expand,false);
     else edit(expand,next,false);
   };
   bind('more',guard(()=>save(true)));bind('insert',guard(()=>save(false)));
   bind('backForm',()=>edit(expand,src,example));
 }
 function edit(expand=false,draft=plan.src,example=demo){
   const input=(id,name,rows)=>'<label class="field">'+name+'<textarea id="'+id+'" rows="'+rows+'" wrap="off" maxlength="160000" spellcheck="false"></textarea></label>';
   modal(t('填写志愿','Enter requests'),
     '<div class="between wrap"><p class="hint">'+t('只用代号。可从表格复制多行，或读取 UTF-8 CSV。','Use codes only. Paste spreadsheet rows or read a UTF-8 CSV.')+'</p>'+
       '<div class="actions">'+button('sample',t('填入示例','Example'),'link')+button('clear',t('清空重填','Start blank'),'link')+'</div></div>'+
     '<label class="field">'+t('课程顺序 · 最多 4 门，逗号分隔','Activity order · Up to 4, comma separated')+'<input id="subjects" maxlength="150" autocomplete="off"></label>'+
     '<div class="stack thin"><div class="between wrap"><h3>'+t('志愿表','Requests')+'</h3>'+button('guided',icon('plus',15)+t('分格填写','Fill by section'),'soft')+'</div>'+input('requests',t('代号，原组合，志愿 1，志愿 2 …','Code, current, choice 1, choice 2 …'),7)+
     '<p class="hint">'+t('每人一行，最多 160 人、4 个志愿。A/1 换成 B/2 表示两门一起换。未选的课一直用 -，留原班无需再填。','One row each. Up to 160 people and four choices. A/1 to B/2 swaps both together. Keep - for activities not taken. Staying is automatic.')+'</p></div>'+
     '<details id="dates"><summary>'+t('选填课时与忙时，检查撞课','Optional meetings and busy times')+' <small id="entered"></small></summary><div class="stack">'+
     '<p class="hint">'+t('若填课时，请列全原班和志愿里的班号。同一班多次上课分行填。星期 1 至 7，周次留空为每周，也可写 1-8 10-16 或 1-16单。','Include every current and requested section, one meeting per line. Days 1–7 start on Monday. Blank weeks mean every week. Try 1-8 10-16 or 1-16odd.')+'</p>'+
     input('times',t('课程，班号，星期，开始，结束，周次','Activity, section, day, start, end, weeks'),5)+
     input('blocks',t('代号，星期，开始，结束，周次','Code, day, start, end, weeks'),3)+'</div></details>'+
     '<div class="actions"><select id="destination" aria-label="'+t('读到哪一栏','Import into')+'"><option value="requests">'+t('志愿表','Requests')+'</option>'+
       '<option value="times">'+t('班级课时','Meetings')+'</option><option value="blocks">'+t('个人忙时','Busy times')+'</option></select>'+
       button('readCsv',t('读取 CSV / TSV','Read CSV / TSV'))+button('template',t('下载模板','Download template'),'link')+
       '<input id="upload" type="file" accept=".csv,.tsv,.txt" hidden></div>'+
     '<p class="hint">'+t('修改输入后重新试排会让所有人重新参与，并清空同意记录。请先核对预览。','Changing input brings everyone back into the pool and resets responses. Review the preview first.')+'</p>',
     button('compute',t('预览试排','Preview plan'),'primary'),true);
   const fields=['subjects','requests','times','blocks'];
   const read=()=>Object.fromEntries(fields.map(k=>[k,$(k).value]));
   const countDates=()=>{
     const count=k=>$(k).value.split(/\r?\n/).filter(s=>s.trim()).length;
     $('entered').textContent=count('times')||count('blocks')?t('已填，请核对','Already filled'):'';
   };
   const fill=(data,isExample)=>{
     for(const k of fields)$(k).value=data[k];
     example=isExample;countDates();
   };
   fill(draft,example);
   $('dates').open=expand===true;
   for(const k of fields)$(k).oninput=()=>{example=false;countDates();};
   bind('guided',guard(()=>guided(read(),$('dates').open,example)));
   const sample=I.sample(english());
   bind('sample',()=>fill(sample,true));
   bind('clear',()=>fill({subjects:'',requests:sample.requests.split('\n')[0]+'\n',times:'',blocks:''},false));
   bind('template',()=>{const k=$('destination').value;download('CampusKit-'+k+'.csv','\ufeff'+sample[k]+'\r\n','text/csv;charset=utf-8');});
   bind('readCsv',()=>{$('upload').value='';$('upload').click();});
   $('upload').onchange=guard(async()=>{
     const file=$('upload').files[0],k=$('destination').value,area=$(k);
     if(!file)return;
     if(file.size>500000)throw Error('size');
     const text=ExamSheet.decode(await file.arrayBuffer());
     if(text.length>160000)throw Error('size');
     if(!area.isConnected)return;
     area.value=text;example=false;countDates();
     if(k!=='requests')$('dates').open=true;
     area.focus();
   });
   bind('compute',()=>{
     const src=read(),open=$('dates').open;
     const same=fields.every(k=>src[k]===plan.src[k]);
     replan({src:same?plan.src:src,excluded:same?plan.excluded:[],replacement:example,back:()=>edit(open,src,example)});
   });
 }
 function drafts(){
   modal(t('存取草稿','Drafts'),
     '<p>'+t('JSON 包含代号、志愿、课时、个人忙时、退出名单和本次试排。不保存同意记录。请妥善保管，刷新页面前另存。','The JSON includes codes, requests, hours, busy times, withdrawals and the proposal. Responses are omitted. Keep it private. Save before refreshing.')+'</p>'+
     '<input type="file" id="json" accept=".json" hidden>',
     button('read',t('读取草稿','Open draft'))+button('save',t('保存草稿','Save draft'),'primary'));
   bind('save',()=>download('CampusKit-section-swap.json',I.dump(plan.src,plan.mode,plan.excluded,plan.answer.picks),'application/json'));
   bind('read',()=>{$('json').value='';$('json').click();});
   const file=$('json');
   file.onchange=guard(async()=>{
     const f=file.files[0];if(!f)return;
     if(f.size>2000000)throw Error('draft');
     const raw=ExamSheet.decode(await f.arrayBuffer());
     if(!file.isConnected||!dialog.open)return;
     let next;
     try{next=P.restore(raw);}catch{throw Error('draft');}
     preview(next,{replacement:false});
   });
 }
 function printPlan(){
   const p=plan;
   $('paper').innerHTML='<h1>'+t('换班试排 · 协商草案','Section Swap · Proposal')+'</h1>'+
     '<p>'+p.data.subjects.map((_,k)=>course(k)).join(' / ')+' · '+proof(p)+' · '+(p.mode==='pair'?t('两人互换','Pairs'):t('允许轮换','Rotations'))+'</p>'+
     '<p>'+t('请向本人确认方案，并按学校规定办理。','Check with each person and follow university rules.')+' '+
       (p.data.hasTimes?t('仅检查所填课时。','Entered times only.'):t('未检查课时。','Times unchecked.'))+'</p>'+
     p.groups.map(g=>'<section><h2>'+label(g.id)+' · '+t('待询问 ','Pending ')+waiting(g).length+'</h2>'+
       g.circuits.map(c=>'<p><b>'+course(c.k)+'</b> · '+c.ring.map(e=>code(e.i)+' ('+h(e.from)+' → '+h(e.to)+')').join('　')+'</p>').join('')+
       '<p>'+t('已同意','Agreed')+' · '+(g.people.filter(i=>p.confirmed.has(i)).map(i=>code(i)).join(' / ')||'—')+'</p></section>').join('')+
     '<section><h2>'+t('保留原班','Staying')+'</h2><p>'+p.data.people.flatMap((_,i)=>p.members[i]?[]:[code(i)+(excluded(i)?' ('+condition(i)+')':'')]).join(' / ')+'</p></section>';
   dialog.close();window.print();
 }
 function exports(){
   modal(t('导出协商草案','Export proposal'),
     '<p>'+t('CSV 列出每个人的原班、试排、意向记录和组号。用文本列导入可保留前导零。打印版按组列出所有交换。','CSV lists current and proposed sections, responses and group numbers. Import as text for leading zeros. Print lists all swaps by group.')+'</p>'+
     '<p class="note">'+t('包含所有代号，仅交给需要核对方案的人。单组沟通可用「协商单」。','Contains all codes. Share only with coordinators. Use a group note for a single group.')+'</p>'+
     checkbox(t('已核对范围，知道这份草案不代表教务批准。','I have checked the scope. This proposal does not imply university approval.')),
     button('print',t('打印 / PDF','Print / PDF'))+button('csv',t('保存 CSV','Save CSV'),'primary'));
   bind('csv',guard(()=>{confirmRead();download('CampusKit-swap-proposal.csv',P.report(plan,english()),'text/csv;charset=utf-8');}));
   bind('print',guard(()=>{confirmRead();printPlan();}));
 }
 function method(){
   modal(t('怎么算的','How it works'),
     '<p>'+t('每人只选一个完整志愿，或者保留原班。排除与所填课程或个人忙时重叠的志愿，保留原来的志愿序号。每门课、每个班调出与调入人数必须相等。','Each person gets one entire choice or stays put. Clashes with entered meetings or busy times block a choice without renumbering. Moves in and out must balance for each section.')+'</p>'+
     '<p>'+t('先尽量多让人换成，再依次让第一、第二、第三志愿人数尽量多。打平时优先保留旧安排。「试另一方案」会在同样的主要目标下尽量改变原结果。','First maximize the number who switch. Then maximize first, second and third choices in order. Ties favor keeping previous assignments. “Try another plan” favors different choices in a tie.')+'</p>'+
     '<p>'+t('两人互换要求每一门都有人对换。多人轮换可以让甲去乙的班、乙去丙的班、丙去甲的班。多门课通过同一个人连起来时，一组可能超过两人。组的拆法不唯一。','Pairs require a reverse move in each activity. In a rotation A may take B’s seat, B takes C’s, and C takes A’s. Linked courses can connect several pairs. Groups are one valid decomposition.')+'</p>'+
     '<p>'+t('单科轮换用指派算法，多门联动先按班额差搜索，大问题再在本机用 HiGHS 求解。限时结果只表示已找到的方案。已证最优只针对填写的限制与上述排序。','Single-activity rotations use assignment. Linked choices use a balance search, then local HiGHS for larger cases. Time-limited results are incumbents. Optimality applies only to entered constraints and the ranking above.')+'</p>'+
     '<p class="note">'+t('请核对未填的课时、跨校区路程、资格、截止时间和学校允许的操作。退出者保留原班。','Check unlisted classes, travel, eligibility, deadlines and school rules. Withdrawn participants keep their original seats.')+'</p>','',true);
 }
 function help(){
   modal(t('从两门课开始','Start with two activities'),
     '<p>'+t('示例里 S01 想从 A/1 换到 B/2。只动一门就会撞课。微积分需要三人轮换，实验课还要和 S04 对换，所以这四人要一起确认。','S01 needs A/1 to become B/2. Moving either alone causes a clash. The first course needs a three-way rotation and the lab needs S04. All four should agree together.')+'</p>'+
     '<p>'+t('选中一位同学，试试指定某个志愿或模拟退出。先看谁受影响，再决定要不要应用。也可以切换到只允许两人互换，比较结果。','Pick a code, try a specific choice or preview a withdrawal. Review changes before applying. Compare the result with pairs only.')+'</p>'+
     '<p>'+t('点「填写志愿」可粘贴自己的表格。用代号代替真实姓名。每项只填同一活动的不同班，课程和实验可分成两项。按学校实际规则填写。','Enter your own table with codes instead of names. Each column position represents sections of one activity. List a lecture and a lab separately if appropriate.')+'</p>'+
     '<p class="note">'+t('这是一份本机协商草案。不会代你选课、发消息或保留名额。刷新前可另存草稿。','This proposal stays on your device. It cannot enroll, message anyone or hold seats. Save a draft before reloading.')+'</p>',
     button('explain',t('计算说明','Method'))+button('example',t('查看示例表','See example input'),'soft'));
   bind('example',()=>edit(true,I.sample(english()),true));bind('explain',method);
 }
 bind('close',()=>dialog.close());
 bind('cancel',()=>job?.abort());
 working.oncancel=e=>{e.preventDefault();job?.abort();};
 window.addEventListener('afterprint',()=>{$('paper').replaceChildren();});
 bind('method',method);bind('help',help);bind('drafts',drafts);bind('export',exports);bind('edit',()=>edit());
 bind('audit',audit);bind('vary',()=>replan({vary:true}));
 for(const mode of ['pair','cycle'])bind(mode,()=>{if(mode!==plan.mode)replan({mode});});
 $('search').oninput=$('filter').onchange=()=>{page=0;roster();};
 bind('next',()=>{page++;roster();});bind('prev',()=>{page--;roster();});
 bind('language',()=>{
   W.change();
   if(demo){
     plan.src=I.sample(english());
     plan.data=I.parse(plan.src);
   }
   hideError();render(false);
 });
 const src=I.sample(english()),data=I.parse(src);
 plan=P.build(src,'cycle',[],S.solve(data.people,I.config(data,'cycle')),data);
 render();
})();
