'use strict';
(()=>{
 const {$,h,icon,download,toast}=Kit,G=BurstGroup,D=BurstDetail,C=BurstChoices,F=BurstFiles,T=BurstText;
 const {limits,clamp,fail,label,check}=G,{tr,t,labelGroup,count}=T;
 const sides=['A','B'],other=side=>side==='A'?'B':'A';
 const tag=(s,c='')=>'<span class="tag '+c+'">'+s+'</span>';
 const note=(s,c='note')=>'<p class="'+c+'">'+s+'</p>';
 const hint=s=>'<p class="hint">'+s+'</p>';
 const btn=(id,s,c='',disabled=false)=>'<button type="button" id="'+id+'" class="'+c+'"'+(disabled?' disabled':'')+'>'+s+'</button>';
 const action=(key,s,active=false,disabled=false)=>'<button type="button" data-action="'+key+'" aria-pressed="'+!!active+'"'+(disabled?' disabled':'')+'>'+s+'</button>';
 const select=(id,list,selected,aria)=>'<select id="'+id+'" aria-label="'+h(aria)+'">'+list.map(([value,s])=>'<option value="'+h(value)+'"'+(value===selected?' selected':'')+'>'+h(s)+'</option>').join('')+'</select>';
 const file=(id,s,accept,multiple=false)=>'<label class="btn soft file">'+icon('upload')+s+'<input type="file" id="'+id+'" accept="'+accept+'"'+(multiple?' multiple':'')+'></label>';
 const ack=(id,s)=>'<label class="check"><input type="checkbox" id="'+id+'"><span>'+s+'</span></label>';
 const bind=(selector,fn)=>document.querySelectorAll(selector).forEach(el=>el.onclick=()=>fn(el));
 const modal=$('modal'),cancel=()=>btn('cancel',t('cancel'));
 let items=[],matrix=[],groups=[],twins=[],state,stats,undo=[],demo=true,visibleNames=false,filter='all';
 let chosen={A:0,B:1},replace='B',centres,zoom=0,linked=true,groupIndex=0,active=false;
 let bitmaps={},queue=0,task=0,interval=0,drawFrame=0,alignment='';
 function close(){
   interval++;modal.close();$('content').replaceChildren();$('buttons').replaceChildren();
 }
 function show(title,content,controls='',wide=false){
   interval++;
   $('dlgTitle').textContent=title;$('content').innerHTML=content;$('buttons').innerHTML=controls;
   $('error').hidden=true;modal.className=wide?'wide':'';
   if(!modal.open)modal.showModal();
   modal.scrollTop=0;
   if($('cancel'))$('cancel').onclick=close;
 }
 function error(e){
   if(e.code==='cancel')return;
   const el=modal.open?$('error'):$('notice');
   el.textContent=T.error(e);el.hidden=false;el.scrollIntoView({block:'nearest'});
 }
 function attempt(fn){
   $('error').hidden=true;
   try{fn();}catch(e){error(e);}
 }
 async function work(fn){
   if(active)return;
   close();const id=++task;active=true;
   $('progress').hidden=false;$('notice').hidden=true;
   $('desk').inert=true;$('desk').setAttribute('aria-busy','true');
   for(const key of ['open','lang','save','ballot'])$(key).disabled=true;
   $('progress').scrollIntoView({block:'nearest'});
   const current=()=>check(task===id,'cancel');
   const tick=phase=>async(i,n)=>{
     current();$('phase').textContent=t(phase)+' · '+i+' / '+n;$('bar').value=i/n;
     await new Promise(r=>setTimeout(r,0));current();
   };
   try{await fn(tick,current);}
   catch(e){if(id===task)error(e);}
   finally{
     active=false;$('progress').hidden=true;$('desk').inert=false;$('desk').removeAttribute('aria-busy');
     for(const key of ['open','lang','save','ballot'])$(key).disabled=!state&&['save','ballot'].includes(key);
   }
 }
 async function load(files=null,backup=''){
   return work(async(tick,current)=>{
     await tick('loading')(0,files?files.length:10);
     const list=files||await BurstDemo.all();current();
     let incoming=await F.load(list,tick('loading'));
     const recovered=backup?C.restore(backup,incoming):null;
     if(recovered)incoming=recovered.order.map(i=>incoming[i]);
     const choices=recovered?.state||C.fresh(incoming.length);
     if(!files)choices.target=3;
     const matches=await G.matrix(incoming,tick('stage'));
     current();release();
     demo=!files;items=incoming;matrix=matches;state=choices;
     for(const item of items)item.url=URL.createObjectURL(item.preview);
     filter='all';visibleNames=false;undo=[];twins=G.duplicateOf(items);
     groups=G.groups(matrix,state.threshold);
     $('desk').hidden=false;await pairAt(0);
     if(recovered)toast(tr('按原来顺序恢复了选片与推荐','Restored the original order, picks and votes'));
   });
 }
 function release(){
   queue++;
   for(const item of items)if(item.url)URL.revokeObjectURL(item.url);
   for(const b of Object.values(bitmaps))b.img.close();
   bitmaps={};
 }
 function recentre(){
   const focus=demo&&chosen.A<4?{x:.5,y:.45}:{x:.5,y:.5};
   const expected=matrix[chosen.A][chosen.B];
   centres={A:focus,B:{x:focus.x+expected.dx,y:focus.y+expected.dy}};
   zoom=0;linked=true;alignment='';
 }
 async function pairAt(i){
   const a=groups[i];
   groupIndex=i;chosen={A:a[0],B:a[1]??a[0]};replace='B';recentre();
   render();await decode();
 }
 async function decode(){
   const id=++queue;
   $('desk').dataset.ready='no';
   const needed=new Set(Object.values(chosen));
   for(const k of Object.keys(bitmaps)){
     if(!needed.has(+k)){bitmaps[k].img.close();delete bitmaps[k];}
   }
   draw();
   try{
     for(const index of needed){
       if(bitmaps[index])continue;
       const img=await F.bitmap(items[index]);
       if(queue!==id){img.close();return;}
       bitmaps[index]={img};draw();
     }
     if(queue===id){controls();$('desk').dataset.ready='yes';}
   }catch(e){if(queue===id)error(e);}
 }
 function replacePhoto(i,scroll=true){
   if(!items[i])return;
   if(chosen.A===i||chosen.B===i){
     if(chosen.A===chosen.B)replace='B';
     else replace=chosen.A===i?'A':'B';
     controls();actions();strip();
   }else{
     const keep=other(replace);
     chosen[replace]=i;
     const guess=matrix[chosen[keep]][i],center=centres[keep];
     centres[replace]={x:clamp(center.x+guess.dx),y:clamp(center.y+guess.dy)};
     groupIndex=groups.findIndex(g=>g.includes(i));alignment='';
     render();decode();
   }
   if(scroll)document.querySelector('.table').scrollIntoView({block:'nearest'});
 }
 function screen(side){
   const target=$(side),entry=items[chosen[side]],w=target.clientWidth,h=target.clientHeight;
   if(!entry||!w||!h)return null;
   const area=D.region(entry,centres[side],zoom,{w,h});
   return {target,w,h,area,entry};
 }
 function draw(){
   if(!items.length)return;
   for(const side of sides){
     const pane=screen(side);if(!pane)continue;
     const {target,w,h,area:r}=pane;
     const scale=Math.min(2,window.devicePixelRatio||1);
     const pw=Math.round(w*scale),ph=Math.round(h*scale);
     if(target.width!==pw||target.height!==ph){target.width=pw;target.height=ph;}
     const ctx=target.getContext('2d',{alpha:false});
     ctx.setTransform(pw/w,0,0,ph/h,0,0);
     ctx.fillStyle='#172721';ctx.fillRect(0,0,w,h);
     const image=bitmaps[chosen[side]]?.img;
     target.dataset.ready=image?'yes':'no';
     if(!image)continue;
     ctx.imageSmoothingEnabled=zoom<2;
     ctx.imageSmoothingQuality='high';
     ctx.drawImage(image,r.x,r.y,r.w,r.h);
     const point=centres[side],x=r.x+point.x*r.w,y=r.y+point.y*r.h;
     for(const [color,width] of [['#102a26b0',3.5],['#ffffffde',1.55]]){
       ctx.strokeStyle=color;ctx.lineWidth=width;
       const k=zoom?16:11;
       ctx.beginPath();
       for(const dx of [-1,1])for(const dy of [-1,1]){
         ctx.moveTo(x+dx*k*.50,y+dy*k);ctx.lineTo(x+dx*k,y+dy*k);ctx.lineTo(x+dx*k,y+dy*k*.50);
       }
       ctx.stroke();
     }
   }
 }
 function schedule(){
   cancelAnimationFrame(drawFrame);drawFrame=requestAnimationFrame(draw);
 }
 function shift(side,x,y){
   const a=centres[side],b=centres[other(side)];
   const u=clamp(x),v=clamp(y);
   if(linked)centres[other(side)]={x:clamp(b.x+u-a.x),y:clamp(b.y+v-a.y)};
   centres[side]={x:u,y:v};alignment='';schedule();
 }
 function zoomTo(k){
   zoom=k;controls();draw();
 }
 function align(){
   const a=bitmaps[chosen.A]?.img,b=bitmaps[chosen.B]?.img;
   if(!a||!b)return;
   const r=D.align(a,b,centres.A,centres.B);
   if(!r.ok){
     alignment=T.error({code:r.why});controls();toast(alignment);return;
   }
   centres.B=r.target;linked=true;
   alignment=tr('已按 A 局部对齐，仅用于预览。','Matched to A for preview only.');
   zoomTo(zoom||1);
 }
 function pointer(side){
   const el=$(side);
   let drag;
   el.onpointerdown=e=>{
     if(e.button!==0||!e.isPrimary||!state)return;
     const pane=screen(side);if(!pane)return;
     const origin=el.getBoundingClientRect();
     drag={x:e.clientX,y:e.clientY,origin,at:{...centres[side]},r:pane.area,id:e.pointerId,moved:false};
     el.setPointerCapture(e.pointerId);
   };
   el.onpointermove=e=>{
     if(!drag||e.pointerId!==drag.id)return;
     const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
     if(Math.hypot(dx,dy)<4&&!drag.moved)return;
     drag.moved=true;
     if(zoom)shift(side,drag.at.x-dx/drag.r.w,drag.at.y-dy/drag.r.h);
     else shift(side,(e.clientX-drag.origin.x-drag.r.x)/drag.r.w,(e.clientY-drag.origin.y-drag.r.y)/drag.r.h);
   };
   el.onpointerup=e=>{
     if(drag&&drag.id===e.pointerId&&!drag.moved){
       shift(side,(e.clientX-drag.origin.x-drag.r.x)/drag.r.w,(e.clientY-drag.origin.y-drag.r.y)/drag.r.h);
       if(!zoom)zoomTo(1);
     }
     drag=null;controls();
   };
   el.onpointercancel=el.onlostpointercapture=()=>{drag=null;};
   el.onkeydown=e=>{
     const k={ArrowRight:[1,0],ArrowLeft:[-1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];
     if(!k)return;
     e.preventDefault();const item=items[chosen[side]],amount=e.shiftKey?30:1;
     shift(side,centres[side].x+k[0]*amount/item.w,centres[side].y+k[1]*amount/item.h);controls();
   };
 }

 function controls(){
   const both=chosen.A!==chosen.B;
   $('zoom').innerHTML=[0,.5,1,2,4].map(v=>action('z'+v,v?v*100+'%':t('fit'),zoom===v)).join('');
   $('coupling').innerHTML=action('link',linked?t('sync'):t('manual'),linked,!both)+
     btn('match',t('align'),'soft',!both||!sides.every(k=>bitmaps[chosen[k]]))+btn('homeView',t('reset'),'link');
   bind('#zoom button',el=>zoomTo(+el.dataset.action.slice(1)));
   $('coupling').querySelector('[data-action=link]').onclick=()=>{linked=!linked;controls();};
   $('match').onclick=()=>attempt(align);
   $('homeView').onclick=()=>{recentre();zoomTo(0);};
   $('swap').disabled=!both;
   $('guide').textContent=alignment||(!both?tr('这组只有一张。可从下方挑另一张放到 B。','Only one here. Choose another photo below for B.'):
     !linked?tr('已分开。拖动照片微调，重新联动可固定相对位置。','Unlinked. Pan to adjust and link again to keep this offset.'):
       zoom?tr('拖动平移。方向键微调，按住 Shift 移动 30 像素。','Drag to pan. Arrows move 1 pixel, Shift + arrows move 30.'):t('guide'));
   for(const side of sides){
     const i=chosen[side],item=items[i],single=side==='B'&&!both;
     $('frame'+side).classList.toggle('single',single);
     $('frame'+side).classList.toggle('replacing',side===replace);
     $('meta'+side).innerHTML=single?'<b>'+tr('等待另一张','Second frame')+'</b>':
       '<b>#'+label(i)+'</b><span>'+item.w+' × '+item.h+'</span>'+
       (twins[i]>=0?tag('= #'+label(twins[i]),'amber'):'')+
       (state.votes.length?tag(stats.ratings[i]+tr(' 票',' votes')):'')+
       (visibleNames?'<span class="name" title="'+h(item.name)+'">'+h(item.name)+'</span>':'');
     $(side).hidden=single;
     $('action'+side).hidden=single;
     const screen=$('frame'+side).querySelector('.screen');
     screen.dataset.prompt=tr('从下方点选第二张照片','Choose a second frame below');
   }
 }
 function actions(){
   for(const side of sides){
     const i=chosen[side],mark=stats.status[i];
     $('action'+side).innerHTML=action('pick',mark==='pick'?'✓ '+t('picked')+' '+(state.picks.indexOf(i)+1):'+ '+t('pick'),mark==='pick')+
       action('aside',mark==='aside'?t('held'):t('aside'),mark==='aside')+
       select('role'+side,C.roles.map(k=>[k,t(k)]),state.roles[i],side+' '+t('role'));
     bind('#action'+side+' button',el=>apply(()=>C.change(state,i,el.dataset.action)));
     $('role'+side).onchange=e=>apply(()=>C.assign(state,i,e.target.value));
   }
 }
 function tools(){
   const sets=groups.filter(g=>g.length>1).length;
   $('tools').innerHTML='<div class="actions">'+tag(demo?t('demo'):t('local'),demo?'amber':'')+'<strong>'+count(items.length)+'</strong>'+
     '<span class="hint">'+tr(sets+' 组相似画面',sets+' similar sets')+' · '+tr('已标记 ','Marked ')+(items.length-stats.open)+' / '+items.length+'</span></div>'+
     '<div class="actions">'+select('threshold',C.thresholds.map((v,i)=>[v,t(['broad','normal','narrow','same'][i])]),state.threshold,t('threshold'))+
     btn('names',visibleNames?t('hide'):t('names'),'link')+btn('undo',t('undo'),'link',!undo.length)+'</div>';
   $('threshold').onchange=e=>apply(()=>({...state,threshold:+e.target.value}));
   $('names').onclick=()=>{visibleNames=!visibleNames;tools();controls();gallery();};
   $('undo').onclick=()=>{
     if(!undo.length)return;
     state=undo.pop();
     regroup();render();
   };
 }
 function tile(i,kind='strip'){
   const status=stats.status[i],at=chosen.A===i?'A':chosen.B===i?'B':'';
   const chosenText=status==='pick'?'✓ '+(state.picks.indexOf(i)+1):status==='aside'?'–':'';
   const votes=stats.ratings[i];
   const name=visibleNames&&kind==='gallery'?'<small>'+h(items[i].name)+'</small>':'';
   return '<button type="button" class="thumb '+status+(at?' side'+at:'')+'" data-photo="'+i+'" aria-label="#'+label(i)+' · '+t(status)+'"'+
     (visibleNames?' title="'+h(items[i].name)+'"':'')+'><img loading="'+(items.length<30||kind!=='gallery'?'eager':'lazy')+'" alt="" src="'+items[i].url+'">'+
     (at?'<b class="badge">'+at+'</b>':'')+(chosenText?'<b class="rank">'+chosenText+'</b>':'')+
     '<span class="number">#'+label(i)+(votes?' · '+votes+'♥':'')+'</span>'+name+'</button>';
 }
 function strip(){
   const here=groups[groupIndex],same=matrix[chosen.A][chosen.B].exact&&chosen.A!==chosen.B;
   $('seriesNav').innerHTML='<div class="actions">'+btn('prev','‹','square',groups.length<2)+
     select('which',groups.map((g,i)=>[i,labelGroup(i)+' · '+count(g.length)]),groupIndex,tr('选组','Choose set'))+btn('next','›','square',groups.length<2)+
     (same?tag(t('exact'),'amber'):'')+'</div><div class="actions sidePick"><span class="hint">'+t('active')+'</span>'+
     action('A','A',replace==='A',chosen.A===chosen.B)+action('B','B',replace==='B')+'</div>';
   $('prev').setAttribute('aria-label',t('prev'));$('next').setAttribute('aria-label',t('next'));
   $('prev').onclick=()=>pairAt((groupIndex+groups.length-1)%groups.length);
   $('next').onclick=()=>pairAt((groupIndex+1)%groups.length);
   $('which').onchange=e=>pairAt(+e.target.value);
   bind('.sidePick button',el=>{replace=el.dataset.action;controls();strip();});
   const offset=$('strip').scrollLeft;
   $('strip').innerHTML=here.map(i=>tile(i)).join('');
   $('strip').scrollLeft=offset;
   bind('#strip [data-photo]',el=>replacePhoto(+el.dataset.photo,false));
 }
 function shortlist(){
   const picks=state.picks,n=picks.length;
   const target=select('target',Array.from({length:Math.min(limits.chosen,items.length)},(_,j)=>[j+1,j+1]),state.target,t('target'));
   const flagged=picks.filter((i,k)=>picks.slice(0,k).some(j=>matrix[i][j].exact));
   const summary=stats.counts.map((v,i)=>v?tag(h(t(C.roles[i]))+' '+v):'').join('');
   const rows=picks.map((i,k)=>'<div class="entry"><button type="button" data-look="'+i+'" class="look" aria-label="'+t('show')+' '+label(i)+'">'+
     '<img alt="" src="'+items[i].url+'"><span><strong>'+(k===0?t('cover'):String(k+1))+' · #'+label(i)+'</strong>'+
     '<small>'+t(state.roles[i])+(state.votes.length?' · '+stats.ratings[i]+tr(' 票',' votes'):'')+'</small></span></button>'+
     '<div class="reorder">'+[['up','↑',!k],['down','↓',k===n-1],['remove','×',false]].map(([id,mark,disabled])=>
       '<button data-move="'+id+'" data-at="'+k+'" aria-label="'+t(id)+' #'+label(i)+'"'+(disabled?' disabled':'')+'>'+mark+'</button>').join('')+'</div></div>').join('');
   const examples=tr('先试着选一张风筝，再选徽章和夜场。','Try a kite, a badge and a concert shot.');
   $('shortlist').innerHTML='<div class="between wrap"><h2>'+t('selected')+'</h2><span class="pill">'+n+' / '+state.target+'</span></div>'+
     '<div class="quota"><i style="width:'+Math.min(100,n/state.target*100)+'%"></i></div>'+
     '<div class="between wrap"><label class="row hint">'+t('target')+' '+target+'</label><span class="hint">'+
     (n>=state.target?tr('已达到计划','Goal met'):tr('还差 '+(state.target-n)+' 张',(state.target-n)+' to go'))+'</span></div>'+
     (n?'<div class="actions roles">'+summary+'</div><div class="entries">'+rows+'</div>':
       '<div class="blank"><b>'+tr('第一张作封面','First pick is the cover')+'</b>'+hint(demo?examples:tr('点任一照片下的入选。','Pick a photo below either preview.'))+'</div>')+
     (flagged.length?note(tr('入选了完全相同的文件，请检查 ','Identical files picked. Check ')+flagged.map(i=>'#'+label(i)).join(' · '),'error'):'')+
     '<div class="counts">'+btn('miss',tr('还没选的组','Unpicked sets')+' · '+stats.missing.length,'link',!stats.missing.length)+
     btn('excess',tr('同组选了多张','Multiple picks')+' · '+stats.excess.length,'link',!stats.excess.length)+
     btn('responses',tr('组员回复','Responses')+' · '+state.votes.length,'link')+'</div>'+
     btn('take',icon('download')+t('save'),'primary full',!n);
   $('target').onchange=e=>apply(()=>({...state,target:+e.target.value}));
   $('miss').onclick=()=>pairAt(groups.indexOf(stats.missing[0]));
   $('excess').onclick=()=>pairAt(groups.indexOf(stats.excess[0]));
   $('take').onclick=exportModal;$('responses').onclick=votes;
   bind('[data-look]',el=>replacePhoto(+el.dataset.look));
   bind('[data-move]',el=>{
     const {move,at}=el.dataset;
     const i=picks[+at];
     apply(()=>move==='remove'?C.change(state,i,'clear'):C.move(state,i,+at+(move==='up'?-1:1)));
   });
 }

 function gallery(){
   $('filters').innerHTML=select('filter',['all','open','pick','aside','noPick','vote'].map(k=>[k,t(k)]),filter,t('filter'));
   $('filter').onchange=e=>{filter=e.target.value;gallery();};
   $('groupHint').textContent=tr('点照片放到指定一侧，点组名看组内前两张。相似度只辅助分组，完全相同按文件内容核对。','Tap a photo to replace the active side. Choose a set to open its first pair. Similarity suggests sets. Identical means matching file fingerprints.')+
     (items.some(item=>!item.digest)?' '+T.error({code:'fingerprint'}):'');
   const html=groups.map((g,ix)=>{
     const included=g.filter(i=>filter==='all'||stats.status[i]===filter||filter==='noPick'&&stats.missing.includes(g)||filter==='vote'&&stats.ratings[i]);
     if(!included.length)return '';
     return '<section><button class="link set" data-set="'+ix+'">'+labelGroup(ix)+' · '+included.length+(included.length!==g.length?' / '+g.length:'')+' ↗</button>'+
       '<div class="tray">'+included.map(i=>tile(i,'gallery')).join('')+'</div></section>';
   }).join('');
   const y=$('groups').scrollTop;
   $('groups').innerHTML=html||hint(tr('没有照片符合当前筛选。','No matching photos.'));
   $('groups').scrollTop=y;
   bind('[data-set]',el=>{pairAt(+el.dataset.set);document.querySelector('.table').scrollIntoView({block:'start'});});
   bind('#groups [data-photo]',el=>replacePhoto(+el.dataset.photo));
 }
 function render(){
   stats=C.stats(state,groups);
   const scroll=$('shortlist').querySelector('.entries')?.scrollTop||0;
   tools();controls();actions();strip();shortlist();gallery();draw();
   const list=$('shortlist').querySelector('.entries');if(list)list.scrollTop=scroll;
 }
 function regroup(){
   groups=G.groups(matrix,state.threshold);
   groupIndex=groups.findIndex(g=>g.includes(chosen[replace]));
 }
 function apply(fn){
   attempt(()=>{
     const next=fn(),refresh=next.threshold!==state.threshold;
     undo.push(state);if(undo.length>60)undo.shift();
     state=next;if(refresh)regroup();
     render();
   });
 }
 function openModal(files=[]){
   show(t('openFiles'),hint(tr('静态 JPEG、PNG、WebP，最多 144 张、合计 560 MiB，每张限 32 MiB、3600 万像素。整批替换当前照片，原片保留。','Still JPEG, PNG or WebP. Up to 144 files and 560 MiB total. 32 MiB and 36 MP each. Opening replaces this batch. Originals stay untouched.'))+
     '<div class="drop">'+file('originals',t('openFiles'),'image/jpeg,image/webp,image/png',true)+'<span id="summary" aria-live="polite"></span></div>'+
     '<div class="actions">'+file('restore',t('restore')+' JSON','.json')+btn('discard',tr('清除存档选择','Clear backup'),'link',true)+'</div>'+
     '<p id="restoreHint" class="hint"></p>'+
     hint(tr('要继续上次选片，请同时选择原图和存档。按内容重新配对，原文件名和路径不进入存档。字节相同的多份文件无法靠内容区分，按导入顺序对应。','To resume, select originals and a backup. Matching uses contents. Names and paths stay out. Byte-identical copies follow selection order.'))+
     (state&&!demo?note(tr('当前批次未自动保存。打开前可先保存存档。','Current work is not auto-saved. Back up before replacing it.'),'error'):''),
     (state&&!demo?btn('backupNow',t('json')):'')+btn('example',t('resetDemo'))+btn('apply',tr('开始选片','Open batch'),'primary',true));
   let backupFile=null;
   const refresh=()=>{
     const size=files.reduce((n,f)=>n+f.size,0);
     $('summary').textContent=count(files.length)+' · '+Binder.format(size);
     $('apply').disabled=!files.length||files.length>limits.count||size>limits.total;
     $('restoreHint').textContent=backupFile?tr('将从所选存档恢复。','A backup will be restored.'):'';
     $('discard').disabled=!backupFile;
     if(files.length>limits.count)error({code:'count'});else if(size>limits.total)error({code:'total'});else $('error').hidden=true;
   };
   $('originals').onchange=e=>{files=[...e.target.files];refresh();};
   $('restore').onchange=e=>{backupFile=e.target.files[0]||null;refresh();};
   $('discard').onclick=()=>{backupFile=null;$('restore').value='';refresh();};
   if($('backupNow'))$('backupNow').onclick=backup;
   $('example').onclick=()=>load();
   $('apply').onclick=async()=>{
     const id=interval;
     const snapshot=files,saved=backupFile;
     $('apply').disabled=true;
     try{
       check(!saved||saved.size<800000,'backup');
       const raw=saved?await saved.text():'';
       check(!saved||raw.trim(),'backup');
       if(id===interval&&files===snapshot&&saved===backupFile)load(snapshot,raw);
     }catch(e){if(id===interval){refresh();error(e);}}
   };
   refresh();
 }
 function backup(){
   attempt(()=>download('Burst-'+state.key.slice(-5)+'.json',C.backup(state,items),'application/json'));
 }
 function exportModal(){
   const picks=state.picks.length;
   show(t('save'),'<div class="between wrap"><b>'+count(picks)+' · JPEG</b>'+select('edge',[[1600,'1600 px'],[2560,'2560 px'],[4096,'4096 px'],[12288,tr('保留原尺寸','Full dimensions')]],2560,tr('最长边','Long edge'))+'</div>'+
     hint(tr('按入选顺序命名。重编码会改变画质，透明区域转白，去除原文件的隐藏字段。画面里的姓名、人像和地标仍可见。','Named in selection order. JPEG re-encoding changes pixels and removes source metadata. Transparency turns white. Visible people, names and landmarks remain.'))+
     btn('zip',icon('download')+t('zip'),'primary full',!picks)+
     '<hr class="rule">'+ack('include',tr('在 CSV 里带原始文件名，仅供本机核对','Include original names in CSV for local review'))+
     '<div class="two">'+btn('csv',t('plain'))+btn('backupNow',t('json'),'',demo)+'</div>'+
     hint(demo?tr('当前是模拟图。换入原片后可保存 JSON。','Demo batch. Backups are enabled for your own images.'):
       tr('CSV 含全部编号、用途、状态和票数。JSON 含文件指纹、选片与回复，恢复时还要原片。请自行保管。','CSV includes all numbers, tags, marks and counts. JSON includes fingerprints, selections and responses and needs the originals. Keep it private.')));
   $('backupNow').onclick=backup;
   $('csv').onclick=()=>download('Burst-list.csv',F.manifest(state,items,groups,$('include').checked),'text/csv;charset=utf-8');
   $('zip').onclick=()=>{
     const edge=+$('edge').value;
     work(async(tick,current)=>{
       const result=await F.pack(items,state,edge,tick('packing'));
       current();download('Burst-picks.zip',result,'application/zip');toast(tr('已生成 JPEG 副本','JPEG copies ready'));
     });
   };
 }
 function team(){
   show(t('ballot'),note(tr('小样含可见的照片内容，请检查编号和分享许可。暂放的照片默认不发。','Proofs contain visible image content. Check included numbers and permission. Set-aside shots are omitted by default.'),'error')+
     hint(tr('同学用浏览器打开 HTML，选中照片后发回短码。你在下方汇总推荐。纸质 PDF 则用于线下勾选。两者都只包含编号和缩略图。','Reviewers open the HTML in a browser, select photos and return one code each. Add their responses below. Use the PDF for paper review. Both contain numbered previews.'))+
     select('scope',[['review',tr('入选和待看','Picks and unmarked')],['picked',tr('仅入选','Only picks')],['all',tr('全部，含暂放','All including set aside')]],'review',tr('小样范围','Proof contents'))+
     '<div id="scopeList"></div>'+
     ack('confirm',tr('我已核对上述照片','I checked these photos'))+
     '<div class="two">'+btn('ballotFile',t('copy'),'primary',true)+btn('proof',t('print'),'',true)+'</div>'+
     '<hr class="rule">'+hint(tr('批次 ','Batch ')+state.key.slice(-5)+tr(' · 短码只建议选片，同一人重新打开小样可再次回复。请自行核对。',' · Advisory only. Reopening creates a new response. Check for repeats.'))+
     (!demo?hint(tr('等同学回复前先保存本批次的 JSON。','Save your JSON backup before waiting for responses.')):''),
     (!demo?btn('backupNow',t('json')):'')+btn('receive',t('respond')+' · '+state.votes.length,'soft'));
   if($('backupNow'))$('backupNow').onclick=backup;
   let selected=[];
   function scope(){
     const key=$('scope').value;
     selected=items.flatMap((it,index)=>key==='all'||(key==='picked'?stats.status[index]==='pick':stats.status[index]!=='aside')?
       [{index,thumb:it.thumb}]:[]);
     $('scopeList').innerHTML='<b>'+count(selected.length)+'</b>'+hint(selected.map(v=>'#'+label(v.index)).join(' · '));
     $('confirm').checked=false;$('confirm').disabled=!selected.length;
     $('ballotFile').disabled=$('proof').disabled=true;
   }
   $('scope').onchange=scope;scope();
   $('confirm').onchange=e=>{$('ballotFile').disabled=$('proof').disabled=!e.target.checked||!selected.length;};
   $('receive').onclick=votes;
   $('ballotFile').onclick=()=>attempt(()=>{
     const html=BurstBallot.html(selected,state.key,T.en());
     download('Burst-review-'+state.key.slice(-5)+'.html',html,'text/html;charset=utf-8');
     toast(tr('离线小样已生成，未自动发送。','Offline ballot created locally.'));
   });
   $('proof').onclick=()=>work(async(tick,current)=>{
     const pdf=await F.sheets(selected,state.key,T.en(),tick('thumbs'));current();
     download('Burst-proof-'+state.key.slice(-5)+'.pdf',pdf,'application/pdf');
   });
 }
 function votes(){
   const summary=state.votes.length?'<div class="voters">'+state.votes.map((v,i)=>
     '<div><b>'+h(v.id.slice(-5))+'</b><span>'+v.ids.map(k=>'#'+label(k)).join(' ')+'</span><button class="link" data-remove="'+i+'">'+t('remove')+'</button></div>').join('')+'</div>':'';
   show(t('respond')+' · '+state.votes.length,hint(tr('每次粘贴一位同学返回的完整短码。同一个回复标识只能计一次，可以替换。不同标识不代表不同的人。','Paste one response at a time. A response ID counts once and can be updated. IDs do not prove identity.'))+
     '<label class="field">'+tr('选择短码','Response')+'<textarea id="reply" rows="3" maxlength="640" placeholder="BP1:…"></textarea></label>'+
     '<div id="review" aria-live="polite"></div>'+summary,cancel()+btn('accept',tr('计入推荐','Add response'),'primary',true));
   $('reply').oninput=()=>{
     const input=$('reply').value;
     $('review').replaceChildren();$('accept').disabled=true;
     try{
       if(!input.trim())return;
       const v=C.vote(state,input);
       $('review').innerHTML=note(v.ids.map(i=>'#'+label(i)).join(' · '))+(v.replaces?ack('replace',tr('替换原来的推荐','Replace previous response')):'');
       $('accept').disabled=v.replaces;
       if(v.replaces)$('replace').onchange=e=>{$('accept').disabled=!e.target.checked;};
     }catch(e){$('review').innerHTML=note(h(T.error(e)),'error');}
   };
   $('accept').onclick=()=>attempt(()=>{
     const next=C.addVote(state,$('reply').value,$('replace')?.checked);
     apply(()=>next);votes();$('reply').focus();
   });
   bind('[data-remove]',el=>{apply(()=>({...state,votes:state.votes.filter((_,i)=>i!==+el.dataset.remove)}));votes();});
 }

 $('swap').onclick=()=>{
   chosen={A:chosen.B,B:chosen.A};centres={A:centres.B,B:centres.A};alignment='';render();
 };
 $('open').onclick=()=>openModal();
 $('save').onclick=exportModal;$('ballot').onclick=team;
 $('lang').onclick=()=>{T.toggle();alignment='';if(state)render();};
 $('cancelWork').onclick=()=>{task++;};
 $('help').onclick=()=>show(t('help'),T.help(),btn('cancel',t('close')));
 $('close').onclick=close;modal.addEventListener('cancel',e=>{e.preventDefault();close();});
 for(const side of sides)pointer(side);
 const observe=new ResizeObserver(schedule);
 for(const side of sides)observe.observe($('frame'+side).querySelector('.screen'));
 window.addEventListener('dragover',e=>{if(e.dataTransfer.types.includes('Files'))e.preventDefault();});
 window.addEventListener('drop',e=>{
   if(!e.dataTransfer.files.length)return;
   e.preventDefault();if(!active)openModal([...e.dataTransfer.files]);
 });
 T.header();load();
})();
