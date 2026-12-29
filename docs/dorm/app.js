'use strict';
(()=>{
 const {$,h,icon,toast,download}=Kit;
 const D=DormPlan,{t,toggle,names,labels,sides,issue,toward,message}=DormLabels;
 const modal=$('modal'),floor=$('floor');
 let room,original,current,data,active=-1,trial=null,drag=null,pick=false,quiz=null,example=true;
 let history=[],future=[],showNames=true,zones=true,playId=0,position=0,frame=0,changed=false;
 const cp=r=>structuredClone(r);
 const item=i=>(current.items[i]??current.bag);
 const label=i=>i===-1?t('行李箱','Suitcase'):names(current)[i];
 const dims=a=>a.w+' × '+a.d;
 const size=a=>dims(a)+' cm';
 const cm=n=>n+' cm';
 const steps=n=>t(n+' 个转弯',n===1?'1 bend':n+' bends');
 const distance=n=>cm(n);
 const action=(id,body,cls='',extra='')=>'<button type="button" id="'+id+'" class="'+cls+'" '+extra+'>'+body+'</button>';
 const btn=(id,body,disabled=false,cls='')=>action(id,body,cls,disabled?'disabled':'');
 const on=(id,fn)=>{if($(id))$(id).onclick=fn;};
 const para=(s,cls='hint')=>'<p class="'+cls+'">'+s+'</p>';
 const heading=text=>'<h2>'+text+'</h2>';
 const row=(a,b)=>'<div class="between wrap">'+a+b+'</div>';
 const axes=()=>({w:t('横向宽度','Width'),d:t('纵向深度','Depth')});
 const guard=()=>!!(trial||quiz||pick);
 const display=(d,r)=>{
   if(d.issues.length)return t('有 '+d.issues.length+' 处摆放冲突',d.issues.length===1?'1 placement conflict':d.issues.length+' placement conflicts');
   if(d.current.path)return t('可以通过','Route found')+' · '+distance(d.current.distance);
   return t('当前朝向过不去','No route in this orientation');
 };
 function problem(e){
   if(!modal.open)show(t('检查一下','Check input'),'');
   const msg=typeof e==='string'?e:message(e);
   $('warning').textContent=msg;$('warning').hidden=false;$('warning').scrollIntoView({block:'nearest'});
 }
 function show(title,html,cls=''){
   stop();$('title').textContent=title;$('warning').hidden=true;$('panel').innerHTML=html;
   modal.className=cls;if(!modal.open)modal.showModal();modal.scrollTop=0;
 }
 const close=()=>modal.close();
 on('done',close);$('done').innerHTML=icon('close',20);
 for(const [id,symbol] of [['fresh','grids'],['add','plus'],['output','download']])$(id).insertAdjacentHTML('afterbegin',icon(symbol));
 const pressed=(id,b)=>$(id).setAttribute('aria-pressed',String(b));
 function reset(seed,sample=false,challenge=false){
   D.valid(seed);
   stop();original=cp(seed);room=seed;trial=null;pick=false;history=[];future=[];example=sample;changed=false;
   quiz=challenge?{tried:[],offset:0,solved:false}:null;
   active=sample?8:-1;
   position=0;render();
 }
 function commit(next,i=active){
   D.valid(next);stop();
   if(JSON.stringify(room)!==JSON.stringify(next)){
     history.push({room,active});if(history.length>70)history.shift();
     future=[];room=next;changed=true;
   }
   active=i>=room.items.length?-1:i;pick=false;trial=null;position=0;
   render();
 }
 function go(back){
   if(guard())return;
   const [src,dest]=back?[history,future]:[future,history];
   if(!src.length)return;
   const snapshot=src.pop();dest.push({room,active});
   room=snapshot.room;active=snapshot.active;position=0;changed=true;render();
 }
 function stop(){
   cancelAnimationFrame(playId);playId=0;
   if($('play'))$('play').textContent=position&&position>=data?.current?.distance?t('重放','Replay'):t('试走','Play');
 }
 function paint(r=current,s=data,opts={}){
   const options={labels:names(r),active,names:showNames,zones,route:true,at:position,
     en:t(false,true),selected:!quiz, ...opts};
   if(!s.current.path&&!s.issues.length)options.gap=D.gap(r,s);
   if(trial?.move)options.before=room.items[trial.move.i];
   floor.innerHTML=DormArt.draw(r,s,options);
 }
 function notice(msg='',bad=false){
   $('notice').textContent=msg;$('notice').hidden=!msg;$('notice').className=bad?'warn':'';
 }
 function render(){
   stop();
   current=trial?.room??(quiz?D.shift(room,8,-quiz.offset,0):room);
   data=D.summary(current);
   $('work').dataset.mode=quiz?'challenge':trial?'preview':pick?'target':'plan';
   $('sample').hidden=!example;$('dims').textContent=size(current);
   $('sample').textContent=quiz?t('挑战','Quiz'):trial?t('预览','Preview'):t('示例','Example');
   $('undo').disabled=guard()||!history.length;$('redo').disabled=guard()||!future.length;
   $('add').disabled=guard()||current.items.length>=D.limit;
   for(const id of ['room','output','compare'])$(id).disabled=guard();
   $('fresh').disabled=$('load').disabled=!!(pick||trial||quiz);
   $('puzzle').hidden=!!quiz;$('puzzle').disabled=guard();
   $('compare').disabled=guard()||!changed;
   $('reset').disabled=!!(pick||trial);
   $('reset').textContent=quiz?t('退出挑战','Exit challenge'):example?t('还原示例','Reset example'):t('载入示例','Load example');
   $('tools').hidden=!!(trial||pick);
   pressed('names',showNames);pressed('zones',zones);
   notice(pick?t('点图中空地设置行李终点','Tap the floor to set the bag destination'):null);
   paint();selection();result();choices();inventory();mobile();
   $('work').dataset.ready='yes';
 }
 function selection(){
   if(quiz){
     $('selected').innerHTML='<div class="grow"><b>'+t('你的选择','Your move')+'</b><small>'+t('收纳箱向左挪 ','Trunk to the left ')+cm(quiz.offset)+'</small></div>'+
       btn('jump',quiz.solved?t('查看答案','See answer'):t('选择距离','Pick a distance'),false,'soft');
     on('jump',()=>focusOptions());
     return;
   }
   if(trial){
     const xy=a=>'('+a.x+', '+a.y+')',i=trial.move?.i;
     const change=i===undefined?size(room.bag)+' → '+size(current.bag):
       h(label(i))+' · '+xy(room.items[i])+' → '+xy(current.items[i]);
     $('selected').innerHTML='<div class="grow"><b>'+change+'</b><small>'+
       t('正在预览，未改动原方案。','Preview only. The original plan is unchanged.')+'</small></div>'+
       btn('seeChoice',t('试走与采用','Test or apply'),false,'soft');
     on('seeChoice',()=>$('choices').scrollIntoView({block:'center'}));
     return;
   }
   if(pick){
     $('selected').innerHTML='<b>'+t('选择新的行李终点','Choose a destination')+'</b>'+btn('cancelPick',t('取消','Cancel'));
     on('cancelPick',cancel);
     return;
   }
   const a=item(active),bag=active<0;
   const move=(dir,tip,degrees)=>action(dir,'<span style="display:inline-flex;transform:rotate('+degrees+'deg)">'+icon('right',16)+'</span>','','title="'+tip+'" aria-label="'+tip+'"'+(a.lock?' disabled':''));
   const arrows=move('left',t('左移 1 cm','Left 1 cm'),180)+move('right',t('右移 1 cm','Right 1 cm'),0)+
     move('up',t('上移 1 cm','Up 1 cm'),-90)+move('down',t('下移 1 cm','Down 1 cm'),90);
   $('selected').innerHTML='<div class="grow"><b>'+(a.lock?icon('lock',14)+' ':'')+h(label(active))+
     '</b><small>'+size(a)+' · '+(bag?t('中心 ','Centre '):'')+a.x+', '+a.y+'</small></div><div class="row">'+(a.lock?'':arrows)+
     btn('edit',t('编辑','Edit'),false,'soft')+'</div>';
   on('edit',()=>edit(active));
   for(const [id,x,y] of [['left',-1,0],['right',1,0],['up',0,-1],['down',0,1]])on(id,()=>nudge(x,y));
 }
 function result(){
   const s=data,r=current,b=r.bag;
   const ok=!!s.current.path,box=$('verdict'),horizontal=!s.entry.alongY;
   const head=t('行李试走','Move-in route');
   const tag=(txt,bad=false)=>'<span class="tag'+(bad?' bad':'')+'">'+txt+'</span>';
   const edit='<div class="between edit"><b>'+t('行李箱 ','Bag ')+size(b)+'</b>'+btn('bag',t('修改尺寸','Edit bag'),guard(),'link')+'</div>';
   if(s.issues.length){
     const l=names(r);
     box.innerHTML=row('<b class="brow">'+head+'</b>',tag(t('先调整摆放','Check layout'),true))+
       heading(display(s,r))+'<div class="errors">'+s.issues.slice(0,4).map((x,i)=>btn('error'+i,h(issue(x,l))+icon('right',16),guard())).join('')+'</div>'+
       para(t('先让家具、开门和留空区不冲突，再试走。','Resolve overlaps and reserved spaces before checking a route.'))+edit;
     s.issues.slice(0,4).forEach((x,i)=>on('error'+i,()=>editItem(x.j??x.i)));
     on('bag',editBag);return;
   }
   if(quiz&&!quiz.solved){
     box.innerHTML=row('<b class="brow">'+t('搬入日挑战','Move-in challenge')+'</b>',tag('01 / 01'))+
       heading(t('最少往左挪多少？','What is the smallest shift?'))+
       para(t('行李箱宽 54 厘米，两侧各留 2 厘米。原来收纳箱与右床只隔 50 厘米。保持朝向，试着把收纳箱往左挪。','The suitcase is 54 cm wide. Allow 2 cm on each side. The original gap to the right bed is 50 cm. Move the trunk left without rotating the bag.'),'detail');
     return;
   }
   const measured=horizontal?b.w:b.d;
   const max=Math.max(measured,s.width,1);
   const meter=(n,name,over=false)=>'<div class="meter'+(over?' over':'')+'">'+row(name,'<b>'+n+' <i>cm</i></b>')+
     '<div class="track"><span style="width:'+(100*n/max)+'%"></span></div></div>';
   const gap=D.gap(r,s);
   let why='';
   if(gap){
     why=t(label(gap.i)+' 和 '+label(gap.j)+' 之间有 '+gap.span+' cm。两侧各留 '+b.pad+' cm，能过的箱子最宽 '+s.width+' cm。',
       'The gap between '+label(gap.i)+' and '+label(gap.j)+' is '+gap.span+' cm. After '+b.pad+' cm on each side, up to '+s.width+' cm fits.');
   }else if(!ok)why=message({kind:s.current.error})+' '+t('每侧已计入 '+b.pad+' cm 余量。','Includes '+b.pad+' cm per side.');
   else why=t('从门槛线到目标中心，箱子不在屋内转向。每侧留 '+b.pad+' cm。','From the threshold to the target centre. The bag keeps its orientation with '+b.pad+' cm on each side.');
   const missing=measured-s.width;
   const headline=ok?t('行李路线长 '+cm(s.current.distance),cm(s.current.distance)+' route'):
     s.width?t('还差 '+missing+' cm 才能过',missing+' cm too wide'):t('需要调整位置','Check the placement');
   box.innerHTML=row('<b class="brow">'+head+'</b>',tag(ok?t('可以通过','Route found'):t('当前过不去','Blocked'),!ok))+
     heading(headline)+'<div class="meters">'+meter(measured,horizontal?t('箱子横向宽度','Suitcase width'):t('箱子纵向深度','Suitcase depth'),!ok)+
     meter(s.width,horizontal?t('最多能过的宽度','Largest width that fits'):t('最多能过的深度','Largest depth that fits'))+'</div>'+
     para(h(why),'detail')+edit;
   on('bag',editBag);
 }
 function preview(move=null){
   trial={room:move?D.shift(room,move.i,move.dx,move.dy):D.rotateBag(room),move};
   active=move?move.i:-1;pick=false;position=0;render();
   if(innerWidth<=825)$('work').scrollIntoView({block:'start'});
 }
 function trialTitle(){
   return trial.move?label(trial.move.i)+' · '+toward(trial.move):t('进门前把箱子转 90°','Rotate 90° before entry');
 }
 function cancel(){trial=null;pick=false;position=0;render();}
 function apply(){if(trial)commit(trial.room);}
 function mobile(){
   $('mobile').innerHTML=quiz||trial||pick?'':action('jump',h(display(data,current))+icon('right'),data.current.path?'':'bad');
   on('jump',focusOptions);
 }
 function focusOptions(){
   $('verdict').scrollIntoView({block:'start',behavior:'auto'});
 }
 function choices(){
   const s=data,r=current,b=r.bag,box=$('choices');
   const player='<div class="between"><b>'+t('行李路线','Bag route')+'</b><span class="hint" id="playTime"></span></div>'+
     '<div class="row">'+btn('play',t('试走','Play'),false,'primary')+
     '<input aria-label="'+t('行李行程','Along the path')+'" id="progress" type="range" min="0" max="'+(s.current.distance||0)+'" step="0.5" value="'+position+'"></div>';
   if(quiz){
     const hint=quiz.tried.length?quiz.solved?
       t('通道原宽 50 cm。箱子加两侧余量共 58 cm。向左挪 8 cm 就够了。','50 cm is available. The bag and both margins need 58 cm. Moving 8 cm opens the route.'):
       s.current.path?t('能通过了，但还可以少挪一点。','It fits, but a smaller move also works.'):
         t('这一档还差 '+(b.w-s.width)+' cm。再试一次。','Still '+(b.w-s.width)+' cm short. Try again.'):
       t('点一个距离，在图上验证。','Choose a distance to try it on the plan.');
     box.innerHTML=heading(quiz.solved?t('正好 8 厘米','Exactly 8 cm'):t('向左平移','Shift the trunk left'))+
       '<div class="quizChoices">'+[4,6,8,10].map(n=>btn('guess'+n,n+' cm',quiz.solved,
       quiz.tried.includes(n)?(n===8?'yes':'wrong'):'')).join('')+'</div>'+para(hint,quiz.solved?'note':'detail')+
       (quiz.solved?player:'')+
       '<div class="actions">'+btn('leave',t('自由试摆','Explore the room'))+btn('share',t('分享挑战','Share challenge'),false,'soft')+'</div>';
     for(const n of [4,6,8,10])on('guess'+n,()=>{
       quiz.tried.push(n);quiz.offset=n;quiz.solved=n===8;position=0;render();
       if(innerWidth<=825)$('selected').scrollIntoView({block:'center'});
     });
     on('share',shareChallenge);on('leave',leaveChallenge);
     if(quiz.solved)bindPlayer();return;
   }
   if(pick){box.innerHTML=heading(t('点一下终点','Choose a destination'))+
     para(t('终点按行李箱中心定位。也可以在尺寸面板输入坐标。','Tap where the centre of the bag should finish. You can also edit its coordinates.'))+
     btn('stopPick',t('取消选点','Cancel'),false,'soft');on('stopPick',cancel);return;}
   if(trial){
     box.innerHTML=heading(h(trialTitle()))+(s.current.path?player:'')+
       '<div class="actions">'+btn('cancel',t('返回原摆法','Go back'))+btn('apply',t('采用摆法','Apply'),false,'primary')+'</div>';
     on('cancel',cancel);on('apply',apply);if(s.current.path)bindPlayer();return;
   }
   const alt=(id,name,detail,cls,svg)=>btn(id,'<span class="sym">'+svg+'</span><span class="grow"><b>'+h(name)+'</b><small>'+h(detail)+'</small></span>'+icon('right',16),false,'alt '+cls);
   const rotateIcon='<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M4 11a8 8 0 0 1 16-1M16 8l4 3 2-5"/><rect x="5" y="14" width="13" height="7" rx="1.5"/></svg>';
   const controls='<div class="between footer wrap">'+btn('target',t('点选终点','Set destination'),false,'link')+
     btn('breakdown',t('路线详情','Route details'),false,'link')+'</div>';
   let body='';
   if(s.issues.length){
     body=heading(t('怎么调整','How to adjust'))+para(t('点选冲突项编辑位置或朝向。柜前蓝色留空区可以互相重叠，不能被另一件家具占用。','Select a conflict to edit a position or facing. Blue access zones may overlap each other but must stay free of furniture.'),'detail')+
       btn('placeInfo',t('查看尺寸说明','Measurement guide'),false,'soft');
   }else if(s.current.path){
     body=player+para(t('沿虚线试走，'+steps(s.current.bends)+'。拖动进度条可以停在任意位置。','Follow the dashed line with '+steps(s.current.bends)+'. Drag the slider to inspect a position.'));
     if(s.alternate.path&&b.d!==b.w)body+=btn('rotate',t('也试试进门前转向','Try turning before entry'),false,'soft');
   }else{
     const rotate=!!s.alternate.path&&b.d!==b.w;
     body=heading(rotate&&s.moves.length?t('有两种办法','Two ways through'):
       s.moves.length||rotate?t('试试这个改动','Try a change'):t('从哪里排查','Check these first'));
     if(rotate)body+=alt('rotate',t('进门前把箱子转 90°','Turn the bag before entry'),dims(D.rotateBag(r).bag)+' cm · '+t('不动家具','Keep the furniture'),'flip',rotateIcon);
     body+=s.moves.slice(0,3).map((m,i)=>alt('move'+i,label(m.i)+' · '+toward(m),t('保持行李朝向，先预览','Preview with bag orientation unchanged'),'slide',
       '<span style="transform:rotate('+(m.dy?m.dy>0?90:-90:m.dx>0?0:180)+'deg)">'+icon('arrow',24)+'</span>')).join('');
     if(!rotate&&!s.moves.length)body+=para(t('试着移动终点，或检查门的尺寸。没有找到只直挪一件未锁物品 100 cm 以内的走法。','Move the target or check the door. No straight shift of a single unlocked item up to 100 cm worked.'),'detail');
   }
   box.innerHTML=body+(s.issues.length?'':controls);
   on('rotate',()=>preview());on('placeInfo',info);
   s.moves.slice(0,3).forEach((m,i)=>on('move'+i,()=>preview(m)));
   on('target',()=>{pick=true;position=0;render();floor.scrollIntoView({block:'center'});});
   on('breakdown',breakdown);
   if(s.current.path)bindPlayer();
 }
 function showProgress(){
   $('progress').value=position;
   $('playTime').textContent=(Math.round(position*2)/2)+' / '+cm(data.current.distance);
 }
 function bindPlayer(){
   showProgress();
   $('progress').oninput=()=>{position=Number($('progress').value);stop();showProgress();paint();};
   on('play',()=>{
     if(playId){stop();return;}
     if(position>=data.current.distance)position=0;
     if(innerWidth<=825)floor.scrollIntoView({block:'center'});
     $('play').textContent=t('暂停','Pause');
     let prev=performance.now();
     const advance=now=>{
       position=Math.min(data.current.distance,position+Math.min(60,now-prev)*Math.max(.04,data.current.distance/5300));
       prev=now;showProgress();paint();
       if(position<data.current.distance)playId=requestAnimationFrame(advance);else stop();
     };
     playId=requestAnimationFrame(advance);
   });
 }
 function inventory(){
   const bad=new Set(data.issues.flatMap(x=>[x.i,x.j]));
   const l=names(current);
   $('items').innerHTML=current.items.map((a,i)=>btn('select'+i,'<span class="dot '+a.kind+'"></span><span class="grow">'+h(l[i])+
     '<small>'+size(a)+(a.reserve?' · '+t('留 ','Zone ')+a.reserve:'')+'</small></span>'+icon(a.lock?'lock':'edit',16),guard(),bad.has(i)?'bad':active===i?'current':'')).join('')||
     para(t('先添一件家具。','Add the first item to start.'));
   current.items.forEach((_,i)=>on('select'+i,()=>editItem(i)));
 }
 function breakdown(){
   const d=data.current;
   const l=names(current);
   const report=d.path?'<table><thead><tr><th>'+t('位置','Point')+'</th><th>X / cm</th><th>Y / cm</th></tr></thead><tbody>'+
     d.path.map((p,i)=>'<tr><td>'+(i===0?t('门槛','Threshold'):i===d.path.length-1?t('终点','End'):t('转弯 ','Turn ')+i)+'</td><td>'+p.x+'</td><td>'+p.y+'</td></tr>').join('')+'</tbody></table>':
     para(message({kind:d.error}),'error')+(data.affected.length?
       para(t('单独拿开以下任一件，原方向就能过。','Removing any one of these would open the route. ')+
       data.affected.map(i=>h(l[i])+(current.items[i].lock?' ('+t('锁定','locked')+')':'')).join(' · '),'detail'):'');
   show(t('路线详情','Route details'),report+para(t('从门槛量到行李中心的终点。先直进，完全入内后可以横移、纵移，箱子保持朝向。按最短平移距离找路。','Distances follow the bag centre from the threshold. Enter straight, then slide along the axes with a fixed orientation. The path minimises travel distance.'))+
     para(t('宽度上限只改变平行门口的一边，另一边、每侧余量和终点保持不变。只试着直挪一件未锁定的物品，每厘米试一次，最多 100 cm。','The limit varies only the side parallel to the doorway. The other dimension, margin and target stay fixed. Shift suggestions test one unlocked object at a time, in straight 1 cm increments up to 100 cm.'))+
     para(t('入内时门已打开。可临时经过柜前空地。人的站位、转动、抬高、软包变形、门外走廊和把手等均未建模。','The door is open. The bag may pass across access zones. People, lifting, rotation, flex, handles and the outside corridor are not modelled.'),'note'));
 }
 function invalidMove(next,i){
   const s=D.inspect(next);
   const old=data.issues;
   const remaining=s.issues.find(x=>x.i===i||x.j===i);
   if(remaining&&(!old.length||s.issues.length>=old.length))return issue(remaining,names(next));
   return '';
 }
 const coords=e=>{
   const svg=floor.firstElementChild;
   const p=new DOMPoint(e.clientX,e.clientY).matrixTransform(svg.getScreenCTM().inverse());
   return {x:Math.round(p.x),y:Math.round(p.y)};
 };
 function nudge(dx,dy){
   if(guard())return;
   const a=item(active);
   if(a.lock){toast(message({kind:'locked'}));return;}
   const next=cp(room),b=active<0?next.bag:next.items[active];
   b.x=D.clamp(a.x+dx,0,active<0?room.w:Math.max(0,room.w-a.w));
   b.y=D.clamp(a.y+dy,0,active<0?room.d:Math.max(0,room.d-a.d));
   if(active>=0){
     const problem=invalidMove(next,active);
     if(problem){toast(problem);return;}
   }
   const control=document.activeElement?.id;
   commit(next);
   if(control&&$(control))$(control).focus({preventScroll:true});
 }
 floor.addEventListener('touchstart',e=>{
   if(!guard()&&e.cancelable&&e.target.closest('.movable'))e.preventDefault();
 },{passive:false});
 floor.onpointerdown=e=>{
   if(!e.isPrimary||e.button!==0||quiz||trial||drag)return;
   const pos=coords(e);
   if(pick){
     if(pos.x<0||pos.x>room.w||pos.y<0||pos.y>room.d)return;
     commit({...room,bag:{...room.bag,...pos}},-1);return;
   }
   const element=e.target.closest('[data-item]');
   if(!element)return;
   const i=Number(element.dataset.item);
   const clicked=item(i);
   stop();
   active=i;position=0;
   if(!clicked.lock){
     e.preventDefault();floor.setPointerCapture(e.pointerId);
     drag={id:e.pointerId,pos,i,next:room,changed:false,
       centreOnPointer:i<0&&(Math.abs(clicked.x-pos.x)>clicked.w/2||Math.abs(clicked.y-pos.y)>clicked.d/2)};
     floor.classList.add('dragging');
   }
   floor.focus({preventScroll:true});
   // Keep the pressed SVG child attached until the browser dispatches
   // touchstart. Replacing it early can turn a drag into page scrolling.
   if(!drag){paint();selection();inventory();}
   if(data.current.path)showProgress();
 };
 function updateDrag(e){
   if(!drag||e.pointerId!==drag.id)return;
   const pos=coords(e),{i}=drag;
   if(!drag.changed&&pos.x===drag.pos.x&&pos.y===drag.pos.y)return;
   const a=item(i),next=cp(room),b=i<0?next.bag:next.items[i];
   b.x=D.clamp(drag.centreOnPointer?pos.x:a.x+pos.x-drag.pos.x,0,i<0?room.w:Math.max(0,room.w-a.w));
   b.y=D.clamp(drag.centreOnPointer?pos.y:a.y+pos.y-drag.pos.y,0,i<0?room.d:Math.max(0,room.d-a.d));
   if(b.x===a.x&&b.y===a.y&&!drag.changed)return;
   drag.changed=true;drag.next=next;
   if(frame)return;
   frame=requestAnimationFrame(()=>{
     frame=0;if(!drag)return;
     const layout=drag.next,preview=D.summary(layout,false);
     const obj=i<0?layout.bag:layout.items[i];
     const warning=i>=0?invalidMove(layout,i):'';
     paint(layout,preview,{at:0});
     notice(warning||'X '+obj.x+' · Y '+obj.y+'   ·   '+display(preview,layout),!!warning);
   });
 }
 function endDrag(e,cancelled=false){
   if(!drag||e.pointerId!==drag.id)return;
   if(!cancelled)updateDrag(e);
   const {id,i,next,changed}=drag;drag=null;
   cancelAnimationFrame(frame);frame=0;
   floor.classList.remove('dragging');
   if(floor.hasPointerCapture(id))floor.releasePointerCapture(id);
   const warning=i>=0?invalidMove(next,i):'';
   if(cancelled||!changed||warning){
     render();if(!cancelled&&changed&&warning)toast(warning);
   }else commit(next,i);
 }
 floor.onpointermove=updateDrag;
 floor.onpointerup=e=>endDrag(e);
 floor.onpointercancel=floor.onlostpointercapture=e=>endDrag(e,true);
 floor.onkeydown=e=>{
   const delta={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];
   if(delta&&!guard()){e.preventDefault();nudge(...delta.map(x=>x*(e.shiftKey?10:1)));}
   if(e.key==='Enter'&&!guard()){e.preventDefault();edit(active);}
 };
 document.addEventListener('keydown',e=>{
   if(modal.open||drag)return;
   if(e.key==='Escape'&&(pick||trial)){e.preventDefault();cancel();}
   if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'){e.preventDefault();go(!e.shiftKey);}
 });
 on('undo',()=>go(true));on('redo',()=>go(false));
 on('zones',()=>{zones=!zones;pressed('zones',zones);paint();});
 on('names',()=>{showNames=!showNames;pressed('names',showNames);paint();});
 on('language',()=>{toggle();render();});
 const columns=(children,triple=false)=>'<div class="cols'+(triple?' triple':'')+'">'+children+'</div>';
 const field=(txt,html)=>'<label class="field">'+txt+html+'</label>';
 const num=(id,txt,value,min=0,max=D.max)=>field(txt,'<input id="'+id+'" type="number" step="1" min="'+min+'" max="'+max+'" value="'+value+'">');
 const pickList=(id,label,options,current)=>field(label,'<select id="'+id+'">'+Object.entries(options).map(([k,txt])=>'<option value="'+k+'"'+(k===current?' selected':'')+'>'+h(txt)+'</option>').join('')+'</select>');
 const value=id=>{
   const f=$(id);
   if(f.type!=='number')return f.value;
   if(!Number.isInteger(f.valueAsNumber))throw {kind:'input'};
   return f.valueAsNumber;
 };
 const xy=(obj,bag=false)=>columns(num('x',bag?t('中心 X','Centre X'):t('距左墙 X','X from left'),obj.x)+num('y',bag?t('中心 Y','Centre Y'):t('距上墙 Y','Y from top'),obj.y));
 const measure=(a,extra='')=>columns(num('w',axes().w,a.w,1)+num('d',axes().d,a.d,1)+extra,!!extra);
 const read=(obj,ids)=>({...obj,...Object.fromEntries(ids.split(' ').map(k=>[k,value(k)]))});
 const swapDims=()=>{
   const [w,d]=[$('w').value,$('d').value];$('w').value=d;$('d').value=w;
   if($('facing'))$('facing').value=D.sides[(D.sides.indexOf($('facing').value)+1)%4];
 };
 function edit(i){i===-1?editBag():editItem(i);}
 function editBag(){
   const b=room.bag;
   show(t('行李尺寸与终点','Luggage and target'),para(t('用箱子立在地上时的外沿尺寸，计入轮子、把手等凸出部分。单位为厘米。','Measure the footprint as carried, including projecting wheels and handles. Use cm.'))+
     measure(b,num('pad',t('每侧余量','Each side'),b.pad,0,30))+btn('swapSides',t('交换宽和深','Swap width and depth'),'','soft')+
     xy(b,true)+para(t('终点取箱子的中心，X 向右，Y 向下。','Target the centre of the bag. X increases to the right and Y downwards.'))+
     btn('saveBag',t('试走这只箱子','Test this bag'),false,'primary'));
   on('swapSides',swapDims);
   on('saveBag',()=>{
     try{const next={...room,bag:read(b,'w d pad x y')};D.valid(next);close();commit(next,-1);}
     catch(e){problem(e);}
   });
 }
 function editRoom(blank=false){
   const r=blank?{w:320,d:420,door:{...DormExample().door},bag:{w:54,d:32,pad:2,x:160,y:66},items:[]}:room;
   const d=r.door,away=()=>D.vertical($('side').value);
   const selectDoor=()=>'<div id="hingeField"></div>';
   show(blank?t('新建空房间','New empty room'):t('房间与门','Room and door'),
     para(t('测量两面墙之间的净尺寸，填整数厘米。图中上方和左侧为坐标起点。','Use whole cm between finished walls. Coordinates start at the top left.'))+
     measure(r)+columns(pickList('side',t('门在哪一面墙','Door wall'),sides(),d.side)+selectDoor())+
     columns(num('offset',t('离墙角','Offset'),d.offset)+num('size',t('门洞宽','Opening'),d.size,20,240)+num('thick',t('门板厚','Leaf'),d.thick,0,16),true)+
     '<p class="hint" id="sideNote"></p>'+
     pickList('opens',t('开门方向','Swing'),{in:t('向室内开 90°','90° into the room'),out:t('向室外开或无门板','Opens outside or no leaf')},d.opens)+
     para(blank?t('建立空房间会替换当前内容。需要时请先保存原方案。','A new room replaces this plan. Save the old plan first if needed.'):
       t('调整墙面保留家具原坐标。房间缩小时请复核留空区和终点。','Items keep their coordinates. Check reserved zones and the target after resizing.'),'note')+
     btn('saveRoom',blank?t('建立空房间','Create empty room'):t('应用尺寸','Apply dimensions'),false,'primary'));
   function axis(){
     const up=away();
     $('hingeField').innerHTML=pickList('hinge',t('门轴位置','Hinge'),{start:up?t('上端','Top'):t('左端','Left'),end:up?t('下端','Bottom'):t('右端','Right')},$('hinge')?.value||d.hinge);
     $('sideNote').textContent=up?t('从上墙量到门洞上端。打开后的门板按厚度占用门洞内侧。','Measure from the top wall to the start of the opening. The open leaf occupies part of it.'):
       t('从左墙量到门洞左端。打开后的门板按厚度占用门洞内侧。','Measure from the left wall to the start of the opening. The open leaf occupies part of it.');
   }
   $('side').onchange=axis;axis();
   on('saveRoom',()=>{
     try{
       const next=read(r,'w d');next.door=read(d,'side offset size thick hinge opens');
       next.bag={...r.bag,x:blank?Math.round(next.w/2):Math.min(r.bag.x,next.w),y:blank?Math.round(next.d*.25):Math.min(r.bag.y,next.d)};
       D.valid(next);close();if(blank){clearQuizUrl();reset(next);}else commit(next);
     }catch(e){problem(e);}
   });
 }
 on('fresh',()=>editRoom(true));on('room',()=>editRoom());
 const defaults={
   bed:[90,205,'E',true],desk:[100,55,'S',false],wardrobe:[80,60,'S',false],chair:[42,45,'N',false],
   trunk:[80,50,'S',false],shelf:[95,25,'S',false],pillar:[30,30,'S',true],other:[60,45,'S',false]
 };
 const template=kind=>{
   const [w,d,facing,lock]=defaults[kind];
   return {kind,x:0,y:0,w,d,lock,facing,reserve:0,name:''};
 };
 function editItem(i){
   const adding=i<0,a=adding?template('trunk'):room.items[i];
   const mark=(id,txt,selected)=>'<label class="check"><input id="'+id+'" type="checkbox"'+(selected?' checked':'')+'>'+txt+'</label>';
   show(adding?t('添一件家具','Add an item'):t('编辑物件','Edit item'),
     columns(pickList('kind',t('物件类型','Type'),labels(),a.kind)+field(t('名称（可选）','Name (optional)'),'<input id="name" maxlength="36" value="'+h(a.name)+'">'))+
     measure(a)+
     columns(pickList('facing',t('正面朝向','Front faces'),sides(),a.facing)+num('reserve',t('前方留空深度','Space in front'),a.reserve,0,300))+
     para(t('所有尺寸为厘米。留空区可给开柜或拉椅子用，填 0 则不检查。','Use cm. Reserve space for drawers or a chair. Set zero to omit this check.'))+
     (adding?mark('auto',t('先找一处空位','Find an open spot'),true):'')+
     '<div id="manual">'+xy(a)+'</div>'+
     mark('locked',t('锁定位置和尺寸','Lock position and size'),a.lock)+
     '<div class="actions">'+btn('turn',t('转 90°','Turn 90°'))+btn('saveItem',adding?t('添加','Add'):t('应用','Apply'),false,'primary')+'</div>'+
     (adding?'':btn('remove',t('移除此件','Remove item'),false,'link danger')));
   function controls(){
     const locked=!adding&&$('locked').checked;
     for(const id of ['kind','w','d','reserve','facing','x','y','turn','remove'])if($(id))$(id).disabled=locked;
     $('manual').hidden=adding&&$('auto').checked;
   }
   $('locked').onchange=controls;if(adding)$('auto').onchange=controls;controls();
   $('kind').onchange=()=>{
     const def=template(value('kind'));
     for(const id of ['w','d','reserve','facing'])$(id).value=def[id];
     $('locked').checked=def.lock;controls();
   };
   on('turn',swapDims);
   on('saveItem',()=>{
     try{
       const auto=adding&&$('auto').checked;
       let piece=read(a,'kind w d name reserve facing'+(auto?'':' x y'));
       piece.lock=$('locked').checked;piece.name=piece.name.trim();
       const next=cp(room),n=adding?next.items.length:i;
       next.items[n]=piece;D.valid(next);
       if(auto){
         piece=D.firstSpace(room,piece);
         if(!piece)throw {kind:'place'};
         next.items[n]=piece;
       }
       const check=D.inspect(next);
       const bad=check.issues.find(x=>x.i===n||x.j===n);
       const same=['w','d','x','y','facing','reserve'].every(k=>piece[k]===a[k]);
       if(bad&&(adding||!same))return problem(issue(bad,names(next)));
       close();commit(next,n);
     }catch(e){problem(e);}
   });
   on('remove',()=>{const next=cp(room);next.items.splice(i,1);close();commit(next,-1);});
 }
 on('add',()=>editItem(-1));
 function info(){
   show(t('怎么看尺寸','Reading the plan'),heading(t('把一面墙当作下边','Pick a bottom wall'))+
     para(t('俯视图以左上角为原点。X 往右，Y 往下。家具记录左上角坐标，行李记录目标中心。虚构示例的双人房为 320 × 420 cm。','Measure in plan view. X goes right and Y down from the top left. Items use the top-left corner. The suitcase target is its centre. The fictional example is 320 × 420 cm.'),'detail')+
     heading(t('先量固定物','Start with fixed objects'))+
     para(t('床量床架外沿，柱子可以用固定柱表示。上床下桌若投影重叠，按同一件落地占地处理。仅支持矩形、直角墙面和一扇门。','Use the outer frame of a bed. Add posts for fixed obstacles. For lofts and stacked furniture, use one conservative footprint. One door and a rectangular room are supported.'),'detail')+
     heading(t('留空区和门板','Access and door swing'))+
     para(t('蓝色斜纹可相互重合，不能与家具、墙外或打开的门板重合。内开门使用 90° 扇区加打开后的门板。外开门假定外侧有空间。边界接触按刚好容纳计算。','Blue zones may overlap one another. Furniture, walls and the open door must leave them clear. An inward door uses a quarter-circle and the open leaf. Exterior space is assumed for an outward door. Touching edges count as fitting.'),'detail')+
     para(t('点选未锁定物件，方向键每次移动 1 厘米。按住 Shift 每次移动 10 厘米。摆法有冲突时，尝试编辑或移动到空位。','Select an unlocked item. Arrows move by 1 cm, or 10 cm with Shift. Edit or move an object to correct an overlap.'),'note'));
 }
 on('help',info);on('info',info);
 let savedQuiz=null;
 function clearQuizUrl(){
   const url=new URL(location.href);url.searchParams.delete('challenge');
   try{window.history.replaceState(null,'',url);}catch{}
 }
 function startChallenge(){
   savedQuiz={room,original,active,changed,example,history,future};
   reset(DormExample(),true,true);
   if(innerWidth<=825)$('work').scrollIntoView({block:'start'});
 }
 function leaveChallenge(){
   quiz=null;clearQuizUrl();position=0;
   if(savedQuiz){
     ({room,original,active,changed,example,history,future}=savedQuiz);savedQuiz=null;render();
   }else reset(DormExample(),true);
 }
 function shareChallenge(){
   Kit.copy('https://vince0120.github.io/campus-kit/dorm/?challenge=1'+t('','&lang=en'),t('已复制公开挑战，不含个人摆法','Copied the challenge without your plan'));
 }
 on('puzzle',startChallenge);
 on('reset',()=>{
   if(quiz){leaveChallenge();return;}
   const reload=()=>{close();reset(DormExample(),true);};
   if(!changed&&example){reload();return;}
   show(t('载入默认示例','Load the example'),para(t('将替换当前方案和撤销记录。如要保留，请先保存。','This replaces the layout and its undo history. Save it first if needed.'))+btn('confirmReset',t('载入示例','Load example'),false,'primary'));
   on('confirmReset',reload);
 });
 function compare(){
   const card=(r,title,number)=>{
     const a=D.summary(r,false),gap=D.gap(r,a);
     let drawing=DormArt.draw(r,a,{labels:names(r),at:a.current.distance||0,en:t(false,true),selected:false,gap});
     drawing=drawing.replace(/id="(linen|grain|zoneHatch)"/g,(_,id)=>'id="'+id+number+'"')
       .replace(/(fill="url\(#)(linen|grain|zoneHatch)(\)")/g,(_,left,id,end)=>left+id+number+end);
     return '<div class="floorCard"><b>'+title+'</b>'+drawing+'<strong>'+h(display(a,r))+'</strong><span class="hint">'+
       size(r.bag)+t(' · 每侧 ',' · Each side ')+cm(r.bag.pad)+'</span></div>';
   };
   show(t('两种摆法','Compare layouts'),columns(card(original,t('初始摆法','Initial layout'),0)+card(room,t('当前摆法','Current layout'),1))+
     para(t('初始摆法是本次打开、新建或载入示例时的房间。两张图各自按可见范围缩放。','Initial layout means the most recently opened, created or loaded example room. Each view is scaled separately.')),'wide');
 }
 on('compare',compare);
 function exportDrawing(){
   const s=data;
   const width=Math.max(450*Math.max(room.w,room.d)/420,room.w+84*Math.max(room.w,room.d)/420);
   const height=room.d+222*Math.max(room.w,room.d)/420;
   const scale=2000/Math.max(width,height);
   const w=Math.round(width*scale),d=Math.round(height*scale);
   const svg=DormArt.draw(room,s,{display:true,verdict:display(s,room),en:t(false,true),labels:names(room),selected:false,
     gap:D.gap(room,s),at:s.current.distance||0,zones,names:showNames});
   return {svg:svg.replace('<svg ','<svg width="'+w+'" height="'+d+'" '),w,d};
 }
 async function saveImage(){
   const {svg,w,d}=exportDrawing();
   const src=URL.createObjectURL(new Blob([svg],{type:'image/svg+xml;charset=utf-8'}));
   $('png').disabled=true;
   try{
     const img=new Image();img.src=src;await img.decode();
     const canvas=document.createElement('canvas');canvas.width=w;canvas.height=d;
     canvas.getContext('2d').drawImage(img,0,0,w,d);
     const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));
     if(!blob)throw {kind:'image'};
     download('CampusKit-room.png',blob,'image/png');close();
   }catch{problem({kind:'image'});}
   finally{URL.revokeObjectURL(src);if($('png'))$('png').disabled=false;}
 }
 function save(){
   show(t('保存这一间','Save this room'),para(t('再次编辑请保存 JSON。图中包含尺寸和当前显示的名称。分享前请检查，不要写宿舍号或真实姓名。','Use JSON to edit later. Images include dimensions and visible labels. Review them before sharing and avoid personal names or room numbers.'),'note')+
     btn('json',t('可编辑方案 · JSON','Editable plan · JSON'),false,'primary')+
     '<div class="actions">'+btn('png',t('平面图 PNG','Plan PNG'))+btn('svg',t('矢量图 SVG','Plan SVG'))+btn('csv',t('路线 CSV','Route CSV'),!data.current.path)+'</div>'+
     para(t('路线坐标取行李中心，单位为厘米。只保存已采用的摆法。','Route coordinates follow the centre of the bag in cm. Only the applied layout is saved.'))+
     btn('share',t('只分享公开挑战','Share the public challenge only'),false,'link'));
   on('png',saveImage);
   on('svg',()=>{download('CampusKit-room.svg',exportDrawing().svg,'image/svg+xml;charset=utf-8');close();});
   on('share',shareChallenge);
   on('json',()=>{
     download('CampusKit-room.json',JSON.stringify({schema:'campuskit/dorm/1',unit:'cm',room:D.clean(room)},null,2)+'\n','application/json');
     close();
   });
   on('csv',()=>{
     const route=data.current.path;let total=0;
     const lines=route.map((p,i)=>{
       if(i)total+=Math.abs(p.x-route[i-1].x)+Math.abs(p.y-route[i-1].y);
       return [i+1,p.x,p.y,total,room.bag.w,room.bag.d,room.bag.pad].join(',');
     });
     download('CampusKit-route.csv','\ufeffpoint,centre_x_cm,centre_y_cm,distance_cm,bag_width_cm,bag_depth_cm,pad_cm\r\n'+lines.join('\r\n')+'\r\n','text/csv;charset=utf-8');close();
   });
 }
 on('output',save);
 on('load',()=>{$('file').value='';$('file').click();});
 $('file').onchange=async()=>{
   const f=$('file').files[0];if(!f)return;
   try{
     if(f.size>131072)throw Error();
     const parsed=JSON.parse(await f.text());
     if(parsed.schema!=='campuskit/dorm/1'||parsed.unit!=='cm')throw Error();
     const next=D.clean(parsed.room),s=D.summary(next,false);
     show(t('打开已保存方案','Open saved layout'),heading(size(next)+' · '+next.items.length+t(' 件物品',' items'))+
       para(display(s,next),s.issues.length?'error':'note')+
       para(t('打开后会替换当前摆法与撤销记录。','This replaces the current layout and undo history.'))+
       btn('confirmLoad',t('打开这间房','Open room'),false,'primary'));
     on('confirmLoad',()=>{close();clearQuizUrl();reset(next);});
   }catch(e){problem(e?.kind?e:{kind:'load'});}
 };
 reset(DormExample(),true,new URL(location.href).searchParams.get('challenge')==='1');
})();
