'use strict';
(()=>{
 const {$,h,icon,download,copy,toast,pad}=Kit;
 const {tr,group,round,explain,en}=MixCopy;
 const R=MixRecords;
 const all=(n,fn)=>Array.from({length:n},(_,i)=>fn(i));
 const el=(id,fn)=>{$(id).onclick=fn;};
 const show=(id,msg)=>{$(id).hidden=!msg;$(id).textContent=msg||'';};
 const label=id=>'<bdi class="alias">'+h(state.names[id])+'</bdi>';
 const seed=()=>crypto.getRandomValues(new Uint32Array(1))[0];
 const demo32=()=>R.example(32,8,10);
 const past=[],future=[];
 let state=location.hash==='#class=32-8-10'?demo32():R.example();
 let stats,t=0,chosen=-1,certified=false,counts,castPage=0;
 function remember(){
   past.push({state,t,certified});
   if(past.length>30)past.shift();
   future.length=0;
 }
 function change(next,at=t,exact=false){
   Mix.analyze(next.spec,next.table,next.fixed);
   remember();state=next;certified=exact;t=at;chosen=-1;
   render();
 }
 function rewind(from,to){
   if(!from.length)return;
   to.push({state,t,certified});
   ({state,t,certified}=from.pop());chosen=-1;render();
 }
 function teamHTML(members,g,cast=false){
   const old=stats.rounds[t].repeated;
   const long=members.some(i=>Array.from(state.names[i]).length>7);
   const heading='<h3><b>'+pad(g+1)+'</b><span class="txt">'+tr('组','Group')+'</span>'+
     (cast?'':'<small>'+members.length+tr(' 人',' people')+'</small>')+'</h3>';
   const seats=members.map(i=>{
     if(cast)return '<div class="alias" dir="auto">'+h(state.names[i])+'</div>';
     const repeated=old.some(([a,b])=>a===i||b===i);
     const active=chosen>=0&&chosen!==i;
     const style=active&&members.includes(chosen)?' same':active&&counts[chosen][i]?' met':'';
     return '<button data-id="'+i+'" aria-pressed="'+(chosen===i)+'" class="member'+style+(repeated?' seen':'')+'">'+label(i)+'</button>';
   }).join('');
   return '<section class="team">'+heading+'<div class="seats'+(long?' long':'')+'">'+seats+'</div></section>';
 }
 function go(index){
   if(index<0||index>=state.spec.rounds)return;
   t=index;board();
   if($('stage').open){castPage=0;project();}
 }
 function limitNav(){
   $('prev').disabled=$('back').disabled=t===0;
   $('next').disabled=$('forward').disabled=t===state.table.length-1;
 }
 function board(){
   const {spec,table,fixed}=state,{repeated,present}=stats.rounds[t];
   const locked=t<fixed;
   $('heading').textContent=round(t);
   $('attendance').textContent=tr(present+' 人 · '+table[t].length+' 组',present+' here · '+table[t].length+' groups');
   limitNav();
   $('rounds').innerHTML=table.map((_,k)=>{
     const bad=stats.rounds[k].repeated.length;
     const detail=round(k)+(k<fixed?tr(' 已锁定',' locked'):'')+' · '+bad+tr(' 次重复',' repeats');
     return '<button title="'+detail+'" aria-label="'+detail+'" aria-pressed="'+(t===k)+'" data-round="'+k+'" class="'+
       (bad?'hasRepeat':'')+'">'+(k<fixed?icon('lock',13):'')+pad(k+1)+'</button>';
   }).join('');
   $('grid').innerHTML=table[t].map((g,i)=>teamHTML(g,i)).join('');
   $('peopleOff').hidden=!spec.absent[t].length;
   $('peopleOff').innerHTML='<div class="actions"><small>'+tr('缺席','Away')+'</small>'+spec.absent[t].map(id=>
     '<button data-id="'+id+'" aria-pressed="'+(id===chosen)+'" class="member">'+label(id)+'</button>').join('')+'</div>';
   $('repeats').hidden=!repeated.length;
   $('repeats').innerHTML='<details><summary>'+tr('本轮重复 '+repeated.length+' 次，查看搭档',repeated.length+' repeat meetings this round')+
     '</summary>'+repeated.map(([i,j,k])=>'<div>'+label(i)+' × '+label(j)+' · '+tr('第 '+k+' 次相遇','meeting '+k)+'</div>').join('')+'</details>';
   $('lock').disabled=t>fixed;
   $('lock').innerHTML=locked?tr('从本轮解锁','Unlock from here'):icon('lock',15)+tr('完成本轮','Mark done');
   $('lockHint').textContent=tr('已锁定前 '+fixed+' 轮。'+(t>fixed?'请按顺序完成。':locked?'从本轮解锁会同时放开之后的轮次。':'完成后自动进入下一轮。'),
     fixed+' locked. '+(t>fixed?'Complete rounds in order.':locked?'Unlocking here also releases all later rounds.':'Mark done to advance.'));
   $('adjust').disabled=locked;
   $('tapHint').hidden=chosen>=0;
   $('tapHint').textContent=tr('点代号看个人路线。','Choose an alias to see their route.')+
     (locked?'':tr('再选另一组的同学可预览对调。',' Pick someone in another group to preview a swap.'));
   personal();drawMap();
 }
 function personal(){
   $('shortcut').hidden=chosen<0||state.table[t].length<=4;
   $('picked').textContent=chosen<0?'':state.names[chosen];
   $('person').hidden=chosen<0;
   if(chosen<0){$('person').replaceChildren();return;}
   const {seat,partners,unique,repeats}=stats.people[chosen];
   $('person').innerHTML='<div class="between wrap"><h3>'+label(chosen)+' · '+(seat[t]<0?tr('缺席','Away'):group(seat[t]))+
     '</h3><button id="clear" class="close" aria-label="'+tr('收起','Close')+'">'+icon('close')+'</button></div>'+
     '<div class="route">'+seat.map((v,i)=>'<button class="'+(i===t?'on':'')+'" data-round="'+i+'"><small>'+
       tr('轮 '+(i+1),'R'+(i+1))+'</small>'+group(v)+'</button>').join('')+'</div>'+
     '<div class="hint">'+tr('全程 '+unique+' 位搭档，重复 '+repeats+' 次',unique+' different partners · '+repeats+' repeats')+'</div>'+
     '<div class="pairs">'+partners.map(([i,k])=>label(i)+(k>1?' <strong>×'+k+'</strong>':'')).join('　')+'</div>'+
     '<div class="actions"><button id="route">'+icon('copy')+tr('复制个人路线','Copy route')+'</button>'+
     (t>=state.fixed?'<button id="toggle" class="soft">'+(seat[t]===-1?tr('本轮到场','Mark present'):tr('本轮请假','Mark away'))+'</button>':'')+'</div>';
   el('clear',()=>{chosen=-1;board();});
   el('route',()=>copy(state.names[chosen]+'\n'+seat.map((g,k)=>round(k)+' · '+(g<0?tr('缺席','Away'):group(g))).join('\n'),tr('已复制个人路线','Route copied')));
   if($('toggle'))el('toggle',()=>attendance(chosen));
 }
 function choose(id){
   const prev=chosen;
   if(prev===id)chosen=-1;
   else if(prev!==-1&&t>=state.fixed&&stats.people[prev].seat[t]>=0&&stats.people[id].seat[t]>=0&&
     stats.people[prev].seat[t]!==stats.people[id].seat[t]){
     previewSwap(prev,id);return;
   }else chosen=id;
   board();
 }
 function drawMap(){
   const canvas=$('heat'),ctx=canvas.getContext('2d'),n=state.spec.n;
   const unit=canvas.width/n,inset=Math.max(1,Math.floor(unit*.058));
   ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);
   for(let i=0;i<n;i++)for(let j=0;j<n;j++){
     const k=counts[i][j],x=j*unit,y=i*unit;
     ctx.fillStyle=i===j?'#d2dcd8':k>=2?'#e38649':!k?'#eaf0eb':'#4aa387';
     if(chosen!==-1&&chosen!==i&&chosen!==j)ctx.globalAlpha=.32;
     ctx.beginPath();ctx.roundRect(x+inset,y+inset,unit-2*inset,unit-2*inset,unit*.14);ctx.fill();
     if(k>1&&n<=40){
       ctx.fillStyle='#44220c';ctx.textAlign='center';ctx.textBaseline='middle';
       ctx.font='bold '+Math.floor(unit*.54)+'px sans-serif';
       ctx.fillText(k,x+unit/2,y+unit*.54);
     }
     ctx.globalAlpha=1;
   }
   cellLabel();
 }
 function cellLabel(e){
   const n=state.spec.n;
   const rect=$('heat').getBoundingClientRect();
   const row=e?Math.floor((e.clientY-rect.top)*n/rect.height):-1;
   const col=e?Math.floor((e.clientX-rect.left)*n/rect.width):-1;
   if(row<0||col<0||row>=n||col>=n){
     $('cell').textContent=tr('按名单顺序排列 · 轻触看两人相遇记录','Roster order · Tap to see meetings');return;
   }
   const both=stats.people[row].seat.flatMap((g,k)=>g>=0&&stats.people[col].seat[k]===g?[k+1]:[]);
   $('cell').textContent=row===col?state.names[row]:state.names[row]+' × '+state.names[col]+' · '+
     (!both.length?tr('从未同组','Never met'):tr('第 '+both.join('、')+' 轮','R '+both.join(', ')));
 }
 function metrics(){
   const {unique,repeated,people,lower}=stats;
   const active=people.filter(p=>p.contacts>0).map(p=>p.unique);
   const min=Math.min(...active),max=Math.max(...active);
   $('unique').textContent=unique;$('extra').textContent=repeated;
   $('extra').classList.toggle('zero',!repeated);
   $('range').textContent=min===max?min:min+'–'+max;
   const optimal=lower.minimum===repeated||certified;
   $('proof').classList.toggle('pending',!optimal);
   $('result').textContent=(!repeated?tr('全程没有重复搭档','No repeated pairs'):
     optimal?tr('重复次数已最少','Fewest possible repeats'):tr('至少重复 '+lower.minimum+' 次，尚未证实最优','Lower bound '+lower.minimum+' · best not proven'));
   $('reason').textContent=tr('每对搭档从第二次起，每次计一次重复。搭档数只统计到课过的人。锁定轮已有 '+lower.locked+
     ' 次重复。剩余 '+lower.freeEdges+' 次搭档机会，最多能出现 '+lower.available+' 对未见过且可同场的同学。综合总量、个人缺口及两轮交集，重复总数至少为 '+lower.minimum+'。'+
     (certified&&repeated>lower.minimum?'已穷举可行分组，得到更紧的最小值。':'')+'最少仅指重复总数。',
     'Each meeting after the first counts once. The range includes attendees only. Locked repeats '+lower.locked+
     '. Future meetings '+lower.freeEdges+' with up to '+lower.available+' unseen eligible pairs. The supply, individual and round overlap bounds imply at least '+lower.minimum+
     ' repeats overall. '+(certified&&repeated>lower.minimum?'Exhaustive search found a tighter minimum. ':'')+'Optimality refers only to total repeats.');
   $('improve').hidden=optimal;
   $('searchBar').hidden=state.fixed===state.table.length;
 }
 function render(){
   show('error','');
   const {spec,table,fixed,demo}=state;
   stats=Mix.analyze(spec,table,fixed);
   counts=stats.people.map(person=>{
     const data=new Uint8Array(spec.n);
     for(const [i,k] of person.partners)data[i]=k;
     return data;
   });
   $('demo').hidden=!demo;
   $('undo').disabled=!past.length;$('redo').disabled=!future.length;
   board();metrics();
 }

 function modal(title,html,buttons=[],large=false){
   const dlg=$('action');
   dlg.classList.toggle('large',large);
   $('actionTitle').textContent=title;
   $('content').innerHTML=html;show('actionError','');$('cta').replaceChildren();
   for(const [id,text,fn,css] of buttons){
     const b=document.createElement('button');b.id=id;b.textContent=text;b.className=css||'';
     b.onclick=fn;$('cta').append(b);
   }
   if(!dlg.open)dlg.showModal();
   dlg.scrollTop=0;
 }
 const cancel=()=>['cancel',tr('取消','Cancel'),()=>$('action').close()];
 function previewSwap(a,b){
   const {spec,table,fixed}=state;
   try{
     const next=Mix.swap(spec,table,fixed,t,a,b);
     const after=Mix.analyze(spec,next,fixed);
     const msg='<p>'+label(a)+' '+group(stats.people[a].seat[t])+'　⇄　'+label(b)+' '+group(stats.people[b].seat[t])+'</p>'+
       diff(after)+'<p class="hint">'+tr('只对调本轮，其他轮次保持不变。','Only this round changes.')+'</p>';
     modal(round(t)+' · '+tr('预览对调','Preview swap'),msg,[
       ['select',tr('只看第二人','View second person'),()=>{$('action').close();chosen=b;board();}],
       ['apply',tr('确认对调','Swap'),()=>{$('action').close();change({...state,table:next});},'primary']
     ]);
   }catch(e){
     modal(tr('不能对调','Swap unavailable'),'<p class="error">'+h(explain(e))+'</p>',[
       ['select',tr('查看第二人','View second person'),()=>{$('action').close();chosen=b;board();},'soft']
     ]);
   }
 }
 function diff(after){
   const worse=after.repeated>stats.repeated;
   return '<p class="'+(worse?'error':'note')+'">'+tr('全程重复次数','Repeats overall')+'　<b>'+stats.repeated+' → '+after.repeated+'</b></p>';
 }
 function attendance(id=-1){
   const options=state.names.map((name,i)=>'<option value="'+i+'" '+(id===i?'selected':'')+'>'+h(name)+
     (stats.people[i].seat[t]<0?tr(' · 缺席',' · Away'):' · '+group(stats.people[i].seat[t]))+'</option>').join('');
   modal(round(t)+' · '+tr('到课调整','Attendance'),
     '<label class="field"><span>'+tr('选择要更改出勤的人','Change attendance for')+'</span><select id="who">'+
     '<option value="" '+(id===-1?'selected':'')+'>—</option>'+options+'</select></label><div id="preview"></div>'+
     '<p class="hint">'+tr('若本轮人数不足，将减少组数以免落单。其他轮次保持不变。','Group count may shrink to avoid singletons. All other rounds stay intact.')+'</p>',
     [cancel(),['apply',tr('确认调整','Apply'),'','primary']]);
   const update=(redraw=false)=>{
     $('apply').disabled=true;show('actionError','');$('preview').replaceChildren();
     if(!$('who').value)return;
     const i=Number($('who').value);
     try{
       const repair=Mix.attend(state.spec,state.table,state.fixed,t,i,redraw);
       const {spec,table,changes,minimal,adding}=repair;
       const after=Mix.analyze(spec,table,state.fixed);
       const moves=changes.map(r=>'<li>'+label(r.i)+' · '+group(r.from)+' → '+group(r.to)+'</li>').join('');
       $('preview').innerHTML='<div class="stack"><h3>'+label(i)+' '+(adding?tr('到场，进入 ','returns to ')+group(after.people[i].seat[t]):tr('请假','will be away'))+'</h3>'+
         (minimal?'':'<p class="error">'+tr('按你的选择重排本轮，未保证改动最少。','This round was redrawn. Movement count may not be minimal.')+'</p>')+
         (changes.length?'<div><p>'+tr('另有 '+changes.length+' 人要换组','Others moving · '+changes.length)+'</p><ul>'+moves+'</ul></div>':
         '<p>'+tr('其他人都留在原组。','Everyone else stays in their group.')+'</p>')+diff(after)+'</div>';
       $('apply').disabled=false;$('apply').onclick=()=>{$('action').close();change({...state,spec,table});};
     }catch(e){
       if(redraw&&Number.isInteger(e.t))e.t=t;
       show('actionError',explain(e));
       if(e.message==='repair'){
         $('preview').innerHTML='<button id="redraw">'+tr('尝试只重排本轮','Try redrawing this round')+'</button>';
         el('redraw',()=>update(true));
       }
     }
   };
   $('who').onchange=()=>update();update();
 }
 function audit(){
   modal(tr('逐人核对','By person'),'<div class="two"><label class="field"><span>'+tr('筛选代号','Find alias')+
     '</span><input id="query" type="search" autocomplete="off"></label><label class="field"><span>'+tr('排序','Sort by')+
     '</span><select id="order"><option>'+tr('名单顺序','Roster')+'</option><option>'+tr('重复最多','Most repeats')+'</option><option>'+
     tr('搭档最少','Fewest partners')+'</option></select></label></div>'+
     '<p class="hint">'+tr('点代号查看每轮去向与搭档。短横线表示缺席。','Choose an alias to see the route and partners. A dash means absent.')+'</p>'+
     '<div id="stats"></div>',[],true);
   function fill(){
     const query=$('query').value.trim().toLowerCase(),sort=$('order').selectedIndex;
     const people=stats.people.filter(p=>state.names[p.id].toLowerCase().includes(query));
     if(sort===1)people.sort((a,b)=>b.repeats-a.repeats);
     if(sort===2)people.sort((a,b)=>a.unique-b.unique);
     $('stats').innerHTML='<table><thead><tr><th>'+tr('代号','Alias')+'</th><th>'+tr('搭档','Partners')+'</th><th>'+tr('重复','Repeats')+
       '</th><th>'+tr('各轮组号','Groups by round')+'</th></tr></thead><tbody>'+people.map(p=>'<tr class="'+(chosen===p.id?'focus':'')+'">'+
       '<td><button class="link alias" data-view="'+p.id+'">'+label(p.id)+'</button></td><td data-label="'+tr('搭档','Partners')+'">'+p.unique+'</td><td data-label="'+tr('重复','Repeats')+'">'+p.repeats+'</td><td data-label="'+tr('各轮组号','Groups')+'">'+
       p.seat.map(i=>i<0?'–':i+1).join(' · ')+'</td></tr>').join('')+'</tbody></table>'+
       (!people.length?'<p class="hint">'+tr('没有匹配的代号','No matching aliases')+'</p>':'');
   }
   $('query').oninput=fill;$('order').onchange=fill;
   $('stats').onclick=e=>{
     const b=e.target.closest('[data-view]');if(!b)return;
     chosen=Number(b.dataset.view);$('action').close();board();
     $('person').scrollIntoView({block:'nearest'});
   };
   fill();
 }
 function project(){
   const full=state.table[t],largest=Math.max(...full.map(g=>g.length));
   const width=Math.max(...full.flat().map(i=>Array.from(state.names[i]).length));
   const wide=innerWidth>790&&innerWidth>innerHeight;
   const limit=width>12?(wide?2:1):wide?(largest>6||width>7?4:8):(largest<=4&&width<6?4:2);
   const pages=Math.ceil(full.length/limit);
   castPage=Math.min(pages-1,Math.max(0,castPage));
   const start=castPage*limit;
   const row=full.slice(start,start+limit),size=row.length;
   $('pagination').hidden=pages===1;
   $('earlier').disabled=!castPage;$('later').disabled=castPage===pages-1;
   $('counter').textContent=(castPage+1)+' / '+pages+' · '+tr('组号 ','Groups ')+(start+1)+'–'+(start+size);
   $('now').textContent=round(t)+' / '+state.spec.rounds;
   $('cast').innerHTML=row.map((g,i)=>teamHTML(g,start+i,true)).join('');
   const columns=size<=2?size:size===3?3:size<=4?2:size<=6?3:4;
   const seats=width>=8?1:2;
   const vw=Math.max(1.25,Math.min(4.7,10/Math.sqrt(size),72/columns/seats/width));
   $('cast').style.setProperty('--cols',columns);
   $('cast').style.setProperty('--size',vw+'vw');
   $('cast').style.setProperty('--seats',seats);
   $('cast').scrollTop=0;limitNav();
 }
 function present(){
   castPage=0;project();$('stage').showModal();
 }
 function tickets(){
   let html='';
   for(let i=0;i<state.spec.n;i+=10){
     html+='<section class="sheet">'+stats.people.slice(i,i+10).map(p=>
       '<article class="ticket"><strong>'+label(p.id)+'</strong><section>'+
       p.seat.map((v,k)=>'<div><small>'+tr('轮','R')+(k+1)+'</small><b>'+(v===-1?'–':v+1)+'</b></div>').join('')+
       '</section><small>'+tr('上排为轮次，下排为组号。– 表示缺席。','Top row = round, bottom row = group. – means away.')+'</small></article>').join('')+'</section>';
   }
   $('print').innerHTML=html;
 }
 function exports(){
   const line=(id,a,b)=>'<div class="exportRow"><span>'+a+'</span><button class="soft" id="'+id+'">'+b+'</button></div>';
   modal(tr('打印 / 导出','Print or export'),
     line('tickets',tr('个人路线卡 · 只印本人代号与组号','Individual slips · own alias and route only'),tr('打印 / PDF','Print / PDF'))+
     '<p class="hint">'+tr('A4 纵向，每页 10 人，缩放 100%，无边距，关闭页眉页脚。','A4 portrait, 10 per page, 100% scale, no margins or headers.')+'</p><hr class="rule">'+
     line('copy',tr('本轮分组 · 仅含到场代号','This round · attendees only'),tr('复制','Copy'))+
     line('csv',tr('全班各轮组号，空白表示缺席','Full roster · blanks mean absence'),'CSV')+
     '<hr class="rule">'+line('backup',tr('私人存档 · 可继续调整','Private backup · reopen to edit'),'JSON')+
     '<p class="hint">'+tr('JSON 含完整名单、分开规则和出勤信息，请勿公开分享。','JSON includes all aliases, separation rules and attendance. Keep it private.')+'</p>');
   el('copy',()=>{
     const data=round(t)+'\n'+state.table[t].map((g,k)=>group(k)+'　'+g.map(i=>state.names[i]).join(en()?', ':'、')).join('\n');
     $('action').close();copy(data,tr('已复制本轮分组','Groups copied'));
   });
   el('csv',()=>download('groups.csv',R.csv(state,en()),'text/csv;charset=utf-8'));
   el('backup',()=>download('private-rotation.json',R.save(state),'application/json'));
   el('tickets',()=>{$('action').close();tickets();window.print();});
 }
 window.addEventListener('afterprint',()=>$('print').replaceChildren());
 window.addEventListener('beforeprint',()=>{
   if(!$('stage').open)tickets();
   else $('print').replaceChildren();
 });

 // Solve off the UI thread. Only numeric IDs and constraints go to the local worker.
 const workerBody="'use strict';const M=("+createMix.toString()+")("+JSON.stringify(MixDesigns)+");"+
   'onmessage=e=>{try{postMessage({result:M.solve(...e.data)});}catch(x){postMessage({error:{message:x.message,t:x.t,i:x.i}});}}';
 let stopSearch=null;
 function search(args){
   return new Promise((resolve,reject)=>{
     let worker,url,closed=false;
     $('busy').showModal();
     function finish(result,error){
       if(closed)return;closed=true;
       if(worker)worker.terminate();if(url)URL.revokeObjectURL(url);
       stopSearch=null;$('busy').close();
       if(error)reject(error);else resolve(result);
     }
     stopSearch=()=>finish(null);
     const local=()=>setTimeout(()=>{
       if(closed)return;
       try{finish(Mix.solve(...args));}catch(e){finish(null,e);}
     },15);
     try{
       url=URL.createObjectURL(new Blob([workerBody],{type:'text/javascript'}));
       worker=new Worker(url);
       worker.onmessage=e=>finish(e.data.result,e.data.error);
       worker.onerror=e=>{e.preventDefault();local();};
       worker.postMessage(args);
     }catch{local();}
   });
 }
 let pairs=[],away=[];
 function options(select,fields,idx=0){
   const last=select.value;
   select.replaceChildren(...fields.map(x=>new Option(x,x)));
   const k=fields.indexOf(last);select.selectedIndex=k>=0?k:Math.min(fields.length-1,idx);
 }
 function draftInfo(){
   const allNames=$('names').value.split(/\r\n?|\n/).map(x=>x.trim().normalize('NFC')).filter(Boolean);
   const n=allNames.length,g=Number($('groups').value),r=Number($('sessions').value);
   $('count').textContent=n+tr(' 人',' people');
   const small=Math.floor(n/g),big=Math.ceil(n/g);
   $('sizes').textContent=Number.isInteger(g)&&g>=2&&small>=2&&big<=10?
     tr('全员到场时每组 ','Full attendance · ')+(small===big?small:small+'–'+big)+tr(' 人',' per group'):
     tr('每组需有 2 至 10 人。','Aim for 2–10 people per group.');
   const names=allNames.slice(0,120);
   options($('first'),names);options($('second'),names,1);options($('absWho'),names);
   if(names.length>1&&$('first').value===$('second').value)$('second').selectedIndex=($('first').selectedIndex+1)%names.length;
   const rounds=Number.isInteger(r)&&r>=1&&r<=16?all(r,round):[];
   options($('absRound'),rounds);
   function chips(list,id){
     const part=id==='rules';
     $(id).innerHTML=list.map(([a,b],i)=>{
       const ok=names.includes(b)&&(part?names.includes(a):a<rounds.length);
       return '<div class="between chip '+(ok?'':'danger')+'"><span>'+(part?h(a):round(a))+' · '+h(b)+'</span><button type="button" class="link" '+
         'data-delete="'+i+'" aria-label="'+tr('移除','Remove')+' '+(i+1)+'">'+icon('close',15)+'</button></div>';
     }).join('');
   }
   chips(pairs,'rules');chips(away,'away');
 }
 function draft(){
   show('draftError','');
   const {spec,names,demo}=state;
   $('names').value=demo?'':names.join('\n');
   $('groups').value=spec.groups;$('sessions').value=spec.rounds;$('seed').value=seed();
   $('autoN').value=demo?32:spec.n;
   pairs=demo?[]:spec.apart.map(([i,j])=>[names[i],names[j]]);
   away=demo?[]:spec.absent.flatMap((a,k)=>a.map(i=>[k,names[i]]));
   $('absences').open=!!away.length;draftInfo();
   $('setup').showModal();$('setup').scrollTop=0;
 }
 function draftSpec(){
   const names=R.roster($('names').value);
   const groups=Number($('groups').value),rounds=Number($('sessions').value);
   if(!Number.isInteger(rounds)||rounds<1||rounds>16)throw Error('rounds');
   const find=x=>{
     const i=names.indexOf(x);
     if(i<0)throw Error('stale');
     return i;
   };
   const apart=pairs.map(([a,b])=>[find(a),find(b)]);
   const absent=all(rounds,()=>[]);
   for(const [k,b] of away){
     if(!absent[k])throw Error('stale');
     absent[k].push(find(b));
   }
   const spec={n:names.length,groups,rounds,seed:Number($('seed').value),absent,apart};
   Mix.context(spec);
   return {spec,names};
 }
 function draftError(e){
   show('draftError',explain(e));
   $('draftError').scrollIntoView({block:'nearest'});
 }
 $('draft').onsubmit=async e=>{
   e.preventDefault();show('draftError','');
   try{
     const {spec,names}=draftSpec();
     const result=await search([spec]);
     if(!result)return;
     change({spec,names,fixed:0,table:result.table,demo:false},0,result.method==='exact');
     $('setup').close();
   }catch(x){draftError(x);}
 };
 el('generate',()=>{
   const n=Number($('autoN').value);
   if(!Number.isInteger(n)||n<4||n>120){draftError(Error('class'));return;}
   $('names').value=R.codes(n).join('\n');
   $('groups').value=Math.max(2,Math.round(n/4));
   draftInfo();show('draftError','');
 });
 el('exclude',()=>{
   try{
     R.roster($('names').value);
     const a=$('first').value,b=$('second').value;
     if(!a||!b||a===b||pairs.length>=600||pairs.some(v=>v.includes(a)&&v.includes(b)))throw Error('apart');
     pairs.push([a,b]);show('draftError','');draftInfo();
   }catch(e){draftError(e);}
 });
 el('absAdd',()=>{
   try{
     R.roster($('names').value);
     const k=$('absRound').selectedIndex,b=$('absWho').value;
     if(k<0||!b||away.some(([t,name])=>t===k&&name===b))throw Error('absent');
     away.push([k,b]);show('draftError','');draftInfo();
   }catch(e){draftError(e);}
 });
 for(const key of ['rules','away'])el(key,e=>{
   const b=e.target.closest('[data-delete]');
   if(!b)return;
   (key==='rules'?pairs:away).splice(Number(b.dataset.delete),1);
   show('draftError','');draftInfo();
 });
 for(const key of ['names','sessions','groups'])$(key).oninput=()=>{show('draftError','');draftInfo();};
 async function reshuffle(improve){
   const {spec,table,fixed}=state;
   try{
     const next={...spec,seed:seed()};
     const result=await search([next,table.slice(0,fixed),improve?table:null,improve?4:1]);
     if(!result)return;
     if(improve&&!Mix.better(result.score,stats.score)){
       if(result.method==='exact'){certified=true;metrics();}
       toast(tr('这次没有找到更好的排法，已保留原方案。','No better draw found. Kept your current plan.'));return;
     }
     const after=Mix.analyze(next,result.table,fixed);
     modal(improve?tr('改进方案','Improved plan'):tr('重抽预览','Preview a new draw'),
       diff(after)+'<p>'+tr('已锁定的 '+fixed+' 轮保持不变。未完成的轮次将使用新分组。',fixed+' locked rounds stay intact. All future groups will use this draw.')+'</p>',
       [cancel(),['apply',tr('采用方案','Use this plan'),()=>{$('action').close();change({...state,spec:next,table:result.table},Math.max(t,fixed),result.method==='exact');},'primary']]);
   }catch(e){show('error',explain(e));}
 }
 for(const b of document.querySelectorAll('[data-close]'))b.onclick=()=>b.closest('dialog').close();
 for(const k of ['prev','back'])el(k,()=>go(t-1));
 for(const k of ['next','forward'])el(k,()=>go(t+1));
 el('stop',()=>stopSearch?.());
 $('busy').oncancel=e=>{e.preventDefault();stopSearch?.();};
 el('new',draft);el('adjust',()=>attendance());el('show',present);el('exit',()=>$('stage').close());
 el('deselect',()=>{chosen=-1;board();});
 el('details',()=>$('person').scrollIntoView({block:'center'}));
 el('earlier',()=>{castPage--;project();});el('later',()=>{castPage++;project();});
 window.addEventListener('resize',()=>{if($('stage').open)project();});
 el('open',()=>$('file').click());
 $('file').onchange=async()=>{
   const file=$('file').files[0];if(!file)return;
   $('file').value='';
   try{
     if(file.size>180000)throw Error('file');
     const next=R.restore(await file.text());
     const at=Math.min(next.fixed,next.spec.rounds-1);
     modal(tr('读取存档','Open backup'),'<p>'+tr('将读取 '+next.spec.n+' 人、'+next.spec.rounds+' 轮的方案。可以撤销。',
       'Open a plan for '+next.spec.n+' people and '+next.spec.rounds+' rounds. You can undo this.')+'</p>',
       [cancel(),['apply',tr('读取','Open'),()=>{$('action').close();change(next,at);},'primary']]);
   }catch{show('error',explain(Error('file')));}
 };
 el('exports',exports);el('audit',audit);
 el('lock',()=>{
   if(t>state.fixed)return;
   const unlock=t<state.fixed;
   change({...state,fixed:unlock?t:t+1},unlock?t:Math.min(t+1,state.spec.rounds-1),!unlock&&certified);
 });
 el('undo',()=>rewind(past,future));el('redo',()=>rewind(future,past));
 el('example16',()=>change(R.example(),0));el('example32',()=>change(demo32(),0));
 el('link',()=>copy('https://vince0120.github.io/campus-kit/mix/'+(en()?'?lang=en':'')+'#class=32-8-10',
   tr('已复制 32 人示例，不含你的名单','32-person demo copied without your roster')));
 el('draw',()=>reshuffle(false));el('improve',()=>reshuffle(true));
 el('heat',cellLabel);$('heat').onpointermove=cellLabel;
 for(const id of ['grid','peopleOff'])el(id,e=>{
   const b=e.target.closest('[data-id]');if(b)choose(Number(b.dataset.id));
 });
 for(const id of ['rounds','person'])el(id,e=>{
   const b=e.target.closest('[data-round]');if(b)go(Number(b.dataset.round));
 });
 $('stage').onkeydown=e=>{
   if(['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();go(t+(e.key==='ArrowLeft'?-1:1));}
   if(['PageUp','PageDown'].includes(e.key)){e.preventDefault();castPage+=e.key==='PageUp'?-1:1;project();}
 };
 MixCopy.header();
 el('lang',()=>{MixCopy.toggle();render();});
 el('help',()=>modal(tr('讨论换组 · 使用说明','Using Group Rotation'),MixCopy.help(),[],true));
 render();
})();
