'use strict';
(()=>{
 const {$,h,toast,download,icon}=Kit;
 const W=MaskWords,{t}=W,R=Recall;
 const sheet=$('sheet'),viewport=$('viewport'),dlg=$('modal'),side=$('side');
 let source=null,filename='',demo=false,base=null,page=1;
 let state={marks:[],skip:[],margin:5},selection=null,history=[],dirty=false,saved=null;
 let cards=[],round=null,pass=1,editing=false,pan=false,zoom=1,busy=false,controller=null;
 let lastSourcePage=1,sampleLanguage=false;
 const current=()=>round?.order[round.index];
 const editor=createMaskEditor(sheet,{
   model:()=>({base,state,page,editing,pan,busy,selection,attach:$('attach').checked}),
   pick:s=>{selection=s;selectionList();},shortcut:id=>$(id).click(),notify:k=>toast(W.message(k)),
   commit:put
 });
 const show=(id,on)=>{$(id).hidden=!on;};
 const words=(id,text)=>{$(id).textContent=text;};
 function alertText(s=''){words('alert',s);show('alert',!!s);}
 function open(title,body){
   words('title',title);$('body').innerHTML=body;
   if(!dlg.open)dlg.showModal();
   dlg.scrollTop=0;
 }
 function confirm(title,body,go,action){
   open(title,'<p>'+h(body)+'</p><div class="actions"><button id="stay">'+t('取消','Cancel')+
      '</button><button class="primary" id="confirm">'+h(go)+'</button></div>');
   $('stay').onclick=()=>dlg.close();
   $('confirm').onclick=()=>{dlg.close();action();};
   $('stay').focus();
 }
 $('close').onclick=()=>dlg.close();
 $('help').onclick=()=>open(t('使用说明','How to use Recall Sheet'),W.help());
 const progress=(msg)=>words('busyText',msg);
 function lock(on,cancel=false){
   busy=on;
   if(on){show('detail',false);$('detail').replaceChildren();}
   for(const el of [side,$('tools'),document.querySelector('.bar'),document.querySelector('.bottom'),$('language')])el.inert=on;
   $('workspace').setAttribute('aria-busy',String(on));
   $('waiting').setAttribute('aria-busy',String(on));
   show('waiting',on||!source);
   show('cancel',on&&cancel);
   show('paper',!on&&!!source);
 }
 async function run(msg,job,mode='decode'){
   if(busy)return;
   editor.cancel();
   controller=new AbortController();
   const signal=controller.signal;
   alertText();progress(msg);lock(true,!!source);
   try{await job(signal);}
   catch(e){
     if(!signal.aborted){
       const key=e.name==='PasswordException'?'password':e.message;
       const code=['size','picture','ratio','limit','sheetLimit','format','source','pages','save','password','export','type','noquiz'].includes(key)?key:mode;
       alertText(W.message(code));
     }
   }finally{
     controller=null;lock(false);
     if(source)refresh();
     else{progress(t('请打开 PDF 或图片，或重试示例。','Open a PDF or image, or reload the example.'));show('sample',true);$('save').disabled=true;}
   }
 }
 $('cancel').onclick=()=>{controller?.abort();progress(t('正在取消…','Cancelling…'));};
 function updateCards(){cards=R.plan(state.marks,state.skip,state.margin);}
 const included=()=>cards.filter(c=>!$('only').checked||c.page===lastSourcePage);
 function begin(order,shuffle=$('shuffle').checked){
   editing=false;round=R.queue(order,shuffle);pass=1;
 }
 const keyLabel=()=>demo?t('神经元与突触','Neurons & synapses'):filename;
 function load(file){
   if(busy)return;
   const start=()=>run(t('打开资料…','Opening…'),async signal=>{
     const sample=!file;
     const raw=sample?await RecallDemo.file(W.en):file;
     const next=await Sheets.open(raw,signal,(i,n)=>progress(t('查找高亮','Scanning highlights')+'  '+i+' / '+n));
     let image,first=1;
     try{
       first=next.marks.length?Math.min(...next.marks.map(m=>m.page)):1;
       image=await Sheets.render(next,first,signal);
       if(signal.aborted)throw Error('cancel');
     }catch(e){await next.close();throw e;}
     const previous=source;
     source=next;demo=sample;sampleLanguage=W.en;filename=raw.name;
     base=image;page=first;lastSourcePage=first;state={marks:next.marks,skip:[],margin:5};
     dirty=false;saved=state;selection=null;history=[];pan=false;zoom=1;round=null;
     $('only').checked=$('shuffle').checked=$('attach').checked=false;
     updateCards();
     if(sample&&cards.length)begin(cards);
     else editing=true;
     if(previous)try{await previous.close();}catch{}
   });
   if(dirty)confirm(t('换一份资料？','Replace the document?'),t('当前修改过的遮挡还没保存。继续会结束这一轮，丢弃修改。','Unsaved masks and current practice progress will be discarded.'),t('继续打开','Replace'),start);
   else start();
 }
 $('choose').onclick=()=>$('file').click();
 $('file').onchange=e=>{const file=e.target.files[0];e.target.value='';if(file)load(file);};
 $('sample').onclick=()=>load();
 function setLang(){
   if(busy)return;
   W.change();alertText();
   if(demo&&!dirty&&!history.length&&(!round||(!round.index&&!round.shown))&&!editing)load();
   else if(source)refresh();
 }
 $('language').onclick=setLang;
 window.addEventListener('dragover',e=>{
   if(!e.dataTransfer.types.includes('Files'))return;
   e.preventDefault();if(!busy&&!dlg.open)show('drop',true);
 });
 window.addEventListener('dragleave',e=>{if(!e.relatedTarget)show('drop',false);});
 window.addEventListener('drop',e=>{
   if(!e.dataTransfer.types.includes('Files'))return;
   e.preventDefault();show('drop',false);
   if(busy||dlg.open)return;
   if(e.dataTransfer.files.length!==1)alertText(W.message('type'));
   else load(e.dataTransfer.files[0]);
 });
 window.addEventListener('beforeunload',e=>{if(dirty){e.preventDefault();e.returnValue='';}});
 function pageText(n){return t('第 '+n+' 页','Page '+n);}
 function zoomControls(){
   const k=zoom.toFixed(2);
   $('minus').disabled=k<=1;$('plus').disabled=k>=5;
   words('fit',Math.round(zoom*100)+'%');
 }
 function center(box){
   if(zoom===1||!box)return;
   const x=(box[0]+box[2])/2,y=(box[1]+box[3])/2;
   const r=sheet.getBoundingClientRect(),v=viewport.getBoundingClientRect();
   viewport.scrollBy({left:r.left-v.left+x*r.width-viewport.clientWidth/2,top:r.top-v.top+y*r.height-viewport.clientHeight/2,behavior:'instant'});
 }
 function target(){
   const b=selection?state.marks[selection.i]?.boxes[selection.k]:null;
   return editing?b:current()?.boxes[0];
 }
 function layout(focus=false){
   if(!base||busy)return;
   const frame=$('paper'),padding=2*parseFloat(getComputedStyle(frame).paddingLeft);
   const ratio=base.width/base.height;
   $('desk').classList.toggle('portrait',ratio<.96);
   const w=$('desk').clientWidth-padding,h=$('desk').clientHeight-padding;
   const scale=Math.min(w/base.width,h/base.height)*zoom;
   const cw=Math.max(1,Math.round(base.width*scale)),ch=Math.max(1,Math.round(base.height*scale));
   frame.style.width=(cw+padding)+'px';frame.style.height=(ch+padding)+'px';
   zoomControls();
   if(zoom===1)viewport.scrollTo(0,0);
   else if(focus)center(target()||[.5,.5,.5,.5]);
 }
 const resize=new ResizeObserver(()=>{if(!base||busy)return;layout(true);if(editing)editor.draw();});
 resize.observe($('desk'));
 function magnify(v){
   if(busy||!base)return;
   const r=sheet.getBoundingClientRect(),v0=viewport.getBoundingClientRect();
   const x=(v0.left+viewport.clientWidth/2-r.left)/r.width,y=(v0.top+viewport.clientHeight/2-r.top)/r.height;
   const anchor=zoom===1?target():null;
   zoom=Math.max(1,Math.min(5,v));layout();center(anchor||[x,y,x,y]);
   if(editing)editor.draw();
 }
 $('minus').onclick=()=>magnify(zoom-.5);
 $('plus').onclick=()=>magnify(zoom+.5);
 $('fit').onclick=()=>magnify(1);
 function displayCard(){
   const card=current(),onPage=cards.filter(c=>c.page===page);
   const out=Sheets.paint(base,onPage,{active:card?.number,show:!!round.shown});
   sheet.width=out.width;sheet.height=out.height;
   sheet.getContext('2d',{alpha:false}).drawImage(out,0,0);
   // A compact close-up is especially useful for small diagram labels on
   // phones. Only sample from the composed answer, never the source.
   if(card&&round.shown){
     const detail=$('detail');
     let budget=2000000;
     for(const box of card.boxes){
       const [x,y,w,h]=R.pixelRect(box,out.width,out.height);
       const scale=Math.min(1.5,750/w,220/h);
       const cut=Sheets.canvas(Math.max(1,Math.round(w*scale)),Math.max(1,Math.round(h*scale)));
       budget-=cut.width*cut.height;
       if(budget<0||detail.children.length>=24)break;
       cut.getContext('2d').drawImage(out,x,y,w,h,0,0,cut.width,cut.height);
       detail.append(cut);
     }
     const shown=detail.children.length;
     if(shown<card.boxes.length){
       const tip=document.createElement('small');
       tip.textContent=t('这里只放大前 '+shown+' 个框。全部 '+card.boxes.length+' 个框都已在原页揭开。','Showing '+shown+' close-ups. All '+card.boxes.length+' areas are revealed on the page.');
       detail.append(tip);
     }
     show('detail',detail.children.length>0);
   }
   out.width=1;
 }
 function draw(){
   if(!base||busy)return;
   show('detail',false);$('detail').replaceChildren();
   sheet.style.cursor='';
   sheet.className=editing?(pan?'read':'draw'):round?.shown?'':'hit';
   if(editing)editor.draw();else displayCard();
 }
 function selectionList(){
   const list=[];
   for(const [i,m] of state.marks.entries()){
     if(page!==m.page||state.skip.includes(m.color))continue;
     const card=cards.find(c=>c.ids.includes(i));
     if(!card)continue;
     for(let k=0;k<m.boxes.length;k++){
       const label=t('题 ','Q')+card.number+'  ·  '+(m.color?t('高亮','Highlight'):t('手画','Drawn'))+' '+(list.length+1);
       list.push({i,k,label});
     }
   }
   if(!list.some(r=>r.i===selection?.i&&r.k===selection.k))selection=null;
   const id=selection?selection.i+':'+selection.k:'';
   $('select').innerHTML='<option value="">'+(list.length?t('选择一个框','Select a box'):t('本页还没画框','No boxes here'))+'</option>'+
     list.map(r=>'<option value="'+r.i+':'+r.k+'">'+h(r.label)+'</option>').join('');
   $('select').value=id;$('select').disabled=!list.length;
   $('remove').disabled=$('attach').disabled=!selection;
   show('split',!!selection&&state.marks[selection.i].boxes.length>1);
   if(!selection)$('attach').checked=false;
 }
 function editPanel(){
   words('markCount',t('本页 ','On page · ')+cards.filter(c=>c.page===page).length);
   words('tip',pan?t('拖动查看放大页，点「画框」继续编辑。','Pan the zoomed sheet. Choose Draw to resume editing.'):
     t('拖动画框。拖框移动，拖角点改大小。虚线是实际遮挡边缘。','Drag to draw or move. Resize at corners. Dashes show the covered area.'));
   $('pan').setAttribute('aria-pressed',String(pan));$('pen').setAttribute('aria-pressed',String(!pan));
   $('undo').disabled=!history.length;
   selectionList();
   const colors=new Map();
   for(const m of state.marks)if(m.color)colors.set(m.color,1+(colors.get(m.color)||0));
   show('filter',!!colors.size);
   $('colors').innerHTML=Array.from(colors,([color,n])=>
    '<label title="'+color+'" class="check"><input aria-label="'+t('颜色 ','Color ')+color+' · '+n+'" type="checkbox" value="'+color+'"'+
    (state.skip.includes(color)?'':' checked')+'><i style="background:'+color+'"></i>'+n+'</label>').join('');
   words('filterNote',t('未勾选的内容会在练习中显示。','Unchecked colors stay visible.'));
   $('padding').value=state.margin+'%';
   const scope=cards.filter(c=>!$('only').checked||c.page===page);
   words('start',scope.length?t('开始练习 · '+scope.length+' 题','Start · '+scope.length+(scope.length>1?' prompts':' prompt')):t('先添加遮挡','Add a mask first'));
   $('start').disabled=!scope.length;
   const merged=scope.filter(c=>c.ids.length>1).length;
   show('merge',!!merged);
   words('merge',t('有 '+merged+' 道题包含重叠区域，会一起揭开。',merged+' prompt(s) group overlapping masks.'));
   $('only').disabled=source.pages===1;
 }
 function quizPanel(){
   const card=current(),size=round.order.length,index=round.index,shown=round.shown,miss=round.missed.length;
   const good=index-miss;
   words('round',pass===1?t('逐题自测','Practice'):t('错题再练 · '+pass,'Retry · '+pass));
   words('count',card?t('第 '+(index+1)+' / '+size+' 题',(index+1)+' / '+size):size+' / '+size);
   $('meter').max=size;$('meter').value=index;
   $('meter').setAttribute('aria-valuetext',t('已答 '+index+' 题',index+' graded'));
   show('grade',card&&shown);show('reveal',card&&!shown);show('finished',!card);
   show('keys',!!card);show('legend',!!card);
   words('legendNow',shown?t('已揭开','Revealed'):t('本题','Current'));
   $('legend').classList.toggle('shown',shown);
   words('known',t('已记住 '+good,'Got it '+good));words('again',t('没记住 '+miss,'Again '+miss));
   const n=card?.number;
   const extra=card?.boxes.length>1?t('同号的 '+card.boxes.length+' 个框一起回答。','Recall all '+card.boxes.length+' parts with the same number.'):
     t('其余答案会继续遮住。','Other answers stay covered.');
   if(card){
     words('ask',shown?t('和你想的一样吗？','Did you get it right?'):t(n+' 号框里是什么？','What’s behind box '+n+'?'));
     words('instruction',shown?t('对照绿色边框里的内容，给自己打个分。','Check the green outline and mark how you did.'):
       t('先回想深绿色框里的内容。','Think of the missing label or phrase. ')+extra);
     words('keys',shown?t('按 1 没记住，按 2 记住了','1  Again    ·    2  Got it'):t('空格键或点深绿色框揭开','Space or tap the dark box'));
   }else{
     words('ask',miss?t('还有 '+miss+' 题可以再练',miss+' to try again'):t('这一轮都记住了','All recalled this round'));
     words('instruction',t('这一轮记住了 '+good+' / '+size+' 题。'+(miss?'只重练没记住的题，其他答案仍然遮住。':'可以重新练习，或编辑遮挡换一组题。'),
        'You recalled '+good+' of '+size+'. '+(miss?'Retry the misses with other answers hidden.':'Start over or edit the set.')));
     words('retry',t('再练 '+miss+' 道错题','Retry missed · '+miss));show('retry',!!miss);
     $('restart').classList.toggle('primary',!miss);
   }
   const items=included(),pages=new Set(items.map(c=>c.page)).size;
   const lines=items.reduce((s,c)=>s+c.boxes.length,0);
   words('overview',t(pages+' 页 · '+lines+' 个框 · '+items.length+' 道题',
      pages+(pages===1?' page':' pages')+' · '+lines+(lines===1?' box':' boxes')+' · '+items.length+(items.length===1?' prompt':' prompts')));
   const start=Math.max(0,Math.min(size-24,index-10));
   $('dots').innerHTML=round.order.slice(start,start+24).map((m,j)=>{
     const k=start+j,q=k<index?round.missed.includes(m)?'redo':'good':k===index?'now':'';
     return '<i class="'+q+'"></i>';
   }).join('');
 }
 function refresh(focus=true){
   if(!base||busy)return;
   words('filename',keyLabel());show('badge',demo);show('sample',!demo);$('save').disabled=false;
   show('editor',editing);show('editTools',editing);
   show('quiz',!editing);show('switcher',!editing);
   for(const k of ['prev','pageControl','next'])show(k,editing&&source.pages>1);
   show('pageLabel',!editing||source.pages===1);
   $('prev').disabled=page===1;$('next').disabled=page===source.pages;
   $('jump').max=source.pages;$('jump').value=page;words('pageCount','/ '+source.pages);
   words('pageLabel',t('第 '+page+' / '+source.pages+' 页','Page '+page+' / '+source.pages));
   if(editing){show('legend',false);editPanel();}
   else quizPanel();
   let note=demo?t('示例是两页自制 PDF。试试编辑遮挡，或拖入自己的资料。','The sample is a two-page PDF. Edit the masks or drop in your own file.'):
     source.picture?t('图片需要手动画框。','Draw masks manually on images.'):
     source.marks.length?t('读取到 '+source.marks.length+' 条高亮，请核对遮挡是否完整。','Found '+source.marks.length+' highlight(s). Check coverage.'):
     t('没有找到标准高亮批注。扫描图和已合并的荧光笔痕迹需要手动画框。','No standard Highlight annotations found. Mark scans and flattened highlights by hand.');
   if(source.skipped)note+=t(' 已略过 '+source.skipped+' 条隐藏或无有效坐标的批注。',' Skipped '+source.skipped+' hidden or invalid highlight(s).');
   note+=t(' 仅本次保留进度，离开前可保存遮挡。',' Progress is temporary. Save the masks before closing.');
   words('note',note);
   sheet.setAttribute('aria-label',pageText(page)+' · '+(editing?t('编辑遮挡区域','Edit masks'):$('ask').textContent));
   layout(focus);draw();
 }
 function revise(next,s=selection){
   next.skip=next.skip.filter(color=>next.marks.some(m=>m.color===color));
   try{R.limits(next.marks,source.pages);}
   catch{toast(W.message('limit'));draw();return;}
   history.push({state,selection,page});if(history.length>50)history.shift();
   dirty=true;state=next;selection=s;updateCards();refresh(false);
 }
 function put(box,i,k,join){
   const marks=state.marks.slice();
   if(i===undefined&&join!==undefined){i=join;k=marks[i].boxes.length;}
   if(i===undefined){
     marks.push({page,color:null,boxes:[box]});i=marks.length-1;k=0;
   }else{
     const m=marks[i],boxes=m.boxes.slice();
     boxes[k]=box;marks[i]={...m,boxes};
   }
   $('attach').checked=false;revise({...state,marks},{i,k});
 }
 function go(n,apply){
   if(busy||!source||!Number.isInteger(n)||n<1||n>source.pages)return;
   editor.cancel();
   if(n===page){apply();refresh();return;}
   run(t('打开第 '+n+' 页…','Opening page '+n+'…'),async signal=>{
     const image=await Sheets.render(source,n,signal);
     if(signal.aborted)throw Error('cancel');
     base=image;page=n;apply();
   },'render');
 }
 function switchPage(n){
   if(!editing||n===page)return;
   go(n,()=>{selection=null;$('attach').checked=false;lastSourcePage=page;});
 }
 $('prev').onclick=()=>switchPage(page-1);
 $('next').onclick=()=>switchPage(page+1);
 $('jump').onchange=()=>{
   const n=Number($('jump').value);$('jump').value=page;
   if(Number.isInteger(n)&&n>=1&&n<=source.pages)switchPage(n);
 };
 $('jump').onkeydown=e=>{if(e.key==='Enter')$('jump').blur();};
 $('pen').onclick=()=>{pan=false;refresh(false);};
 $('pan').onclick=()=>{pan=true;refresh(false);};
 $('select').onchange=e=>{
   if(!e.target.value)selection=null;
   else{const [i,k]=e.target.value.split(':').map(Number);selection={i,k};}
   $('attach').checked=false;
   pan=false;refresh();
   if(selection)sheet.focus({preventScroll:true});
 };
 $('colors').onchange=e=>{
   const y=e.target.scrollTop||$('colors').scrollTop;
   const skip=Array.from($('colors').querySelectorAll('input:not(:checked)'),el=>el.value);
   const color=e.target.value;
   revise({...state,skip});
   $('colors').scrollTop=y;
   [...$('colors').querySelectorAll('input')].find(n=>n.value===color)?.focus({preventScroll:true});
 };
 $('padding').onchange=()=>revise({...state,margin:parseInt($('padding').value,10)});
 $('only').onchange=()=>editPanel();
 $('undo').onclick=()=>{
   const p=history.at(-1);if(!p||!editing||busy)return;
   go(p.page,()=>{
     history.pop();selection=p.selection;state=p.state;dirty=state!==saved;
     $('attach').checked=false;lastSourcePage=page;updateCards();
   });
 };
 $('remove').onclick=()=>{
   if(!selection||!editing||busy)return;
   const {i,k}=selection,marks=state.marks.slice(),m=marks[i];
   if(m.boxes.length===1)marks.splice(i,1);
   else marks[i]={...m,boxes:m.boxes.filter((_,j)=>j!==k)};
   $('attach').checked=false;
   revise({...state,marks},null);
 };
 $('split').onclick=()=>{
   if(!selection||!editing||busy)return;
   const {i,k}=selection,marks=state.marks.slice(),m=marks[i];
   if(m.boxes.length<2)return;
   marks.splice(i,1,...m.boxes.map(box=>({...m,boxes:[box]})));
   $('attach').checked=false;
   revise({...state,marks},{i:i+k,k:0});
 };
 $('edit').onclick=()=>{
   if(busy)return;
   const enter=()=>{
     editing=true;round=null;pan=false;lastSourcePage=page;
     selection=null;$('attach').checked=false;
     refresh(false);
   };
   if(round.index>0&&current())confirm(t('结束这一轮？','End this round?'),
     t('编辑会显示原内容，并清空本轮作答进度。','Editing shows the source and clears this round’s scores.'),t('编辑遮挡','Edit masks'),enter);
   else enter();
 };
 function practice(list,retry=false){
   if(!list.length){toast(W.message('noquiz'));return;}
   const next=R.queue(list,$('shuffle').checked);
   go(next.order[0].page,()=>{
     if(editing)lastSourcePage=list[0].page;
     pass=retry?pass+1:1;round=next;
     editing=false;pan=false;selection=null;$('attach').checked=false;
     if($('workspace').getBoundingClientRect().top<0)$('workspace').scrollIntoView({block:'start'});
   });
 }
 $('start').onclick=()=>{
   lastSourcePage=page;
   practice(included());
 };
 $('restart').onclick=()=>practice(included());
 $('retry').onclick=()=>practice(round.missed,true);
 function reveal(){
   if(busy||editing||!current()||round.shown||dlg.open)return;
   round={...round,shown:true};refresh(false);
   if($('grade').getBoundingClientRect().bottom>innerHeight-12)$('grade').scrollIntoView({block:'nearest'});
 }
 $('reveal').onclick=e=>{if(e.detail<=1)reveal();};
 function grade(remembered){
   if(busy||editing||!current()||!round.shown||dlg.open)return;
   const next=R.grade(round,remembered);
   const item=next.order[next.index];
   go(item?.page||page,()=>{round=next;});
 }
 $('miss').onclick=e=>{if(e.detail<=1)grade(false);};
 $('know').onclick=e=>{if(e.detail<=1)grade(true);};
 sheet.addEventListener('click',e=>{
   if(editing||busy||!current()||round.shown)return;
   const [x,y]=editor.position(e);
   if(current().boxes.some(([l,t,r,b])=>x>=l&&y>=t&&x<=r&&y<=b))reveal();
 });
 window.addEventListener('keydown',e=>{
   if(e.defaultPrevented||e.repeat||dlg.open||busy||!base||e.altKey||e.isComposing||e.target.closest('input,select,textarea,a'))return;
   if(editing){
     if((e.ctrlKey||e.metaKey)&&!e.shiftKey&&e.key.toLowerCase()==='z'){
       e.preventDefault();if(!editor.dragging())$('undo').click();
     }
     return;
   }
   if(!current()||e.ctrlKey||e.metaKey)return;
   if(e.key===' '&&!round.shown&&!e.target.closest('button')){e.preventDefault();reveal();}
   if(round.shown&&['1','2'].includes(e.key)){e.preventDefault();grade(e.key==='2');}
 });
 function printable(){
   return editing?cards.filter(c=>!$('only').checked||c.page===page):included();
 }
 function exportPDF(key){
   const set=printable();
   dlg.close();
   run(t('准备打印文件…','Preparing PDF…'),async signal=>{
     const file=await Sheets.worksheet(source,set,key,signal,(n,p)=>progress(t('制作第 '+n+' / '+p+' 页…','Rendering '+n+' / '+p+'…')));
     download(key?'Recall-Sheet-ANSWERS.pdf':'Recall-Sheet-Practice.pdf',file,'application/pdf');
   },'export');
 }
 function saveLayout(){
   if(!source.key){toast(W.message('save'));return;}
   try{
     const map=R.encode(state,source.key,source.pages);
     download('Recall-Sheet.json',map,'application/json');
     dirty=false;saved=state;
     dlg.close();
   }catch{toast(W.message('format'));}
 }
 const action=(id,label,css='',flag=true)=>'<button id="'+id+'" class="'+css+'"'+(flag?'':' disabled')+'>'+h(label)+'</button>';
 $('save').onclick=()=>{
   if(busy||!source)return;
   const set=printable(),n=set.length,k=new Set(set.map(c=>c.page)).size;
   open(t('保存与打印','Save & print'),
    '<div class="group"><h3>'+t('打印练习','Printable PDFs')+'</h3><p>'+t('选中 '+k+' 页，共 '+n+' 题。打印只包含有题的页面。',n+' selected prompt(s) on '+k+' page(s). Only marked pages are included.')+'</p>'+
    action('practicePDF',t('下载空白练习卷','Download practice PDF'),'primary',n>0)+
    action('answerPDF',t('单独下载答案','Download answer key separately'),'',n>0)+
    '<p class="sub">'+t('页面转成图像，忽略批注和表单。请核对遮挡，练习卷不能用于隐私打码。','Rasterized pages omit annotations and forms. Check coverage before sharing. Do not use this for redaction.')+'</p></div>'+
    '<div class="group"><h3>'+t('下次接着用','Reuse your masks')+'</h3><p>'+t('JSON 保存所有页的框、筛选和原文件校验值。下次先打开完全相同的资料，再读取 JSON。','The JSON keeps boxes for all pages, color settings and a file digest. Reopen the exact original before loading it.')+'</p>'+
    action('saveMap',t('保存遮挡文件','Save masks as JSON'),'soft',!!source.key)+action('loadMap',t('读取遮挡文件','Load saved masks'),'',!!source.key)+
    (!source.key?'<p class="sub">'+h(W.message('save'))+'</p>':'')+
    (demo?action('getSample',t('下载示例 PDF','Download sample PDF'),'link'):'')+'</div>'+
    '<div class="group"><h3>'+t('放进 Anki','Use in Anki')+'</h3><p>'+
     t('保存遮挡文件后，在口袋卡包里选「导入遮挡题」，再选同一份原资料和 JSON。','Save masks as JSON. In Flashcard Pack choose Recall Sheet, then load the same original and the JSON.')+'</p>'+
     '<a id="toStack" target="_blank" rel="noopener noreferrer" href="'+Kit.toolLink('stack',document.documentElement.lang==='en')+'">'+
     t('打开口袋卡包','Open Flashcard Pack')+' ↗</a></div>');
   $('practicePDF').onclick=()=>exportPDF(false);
   $('answerPDF').onclick=()=>exportPDF(true);
   $('saveMap').onclick=saveLayout;
   $('loadMap').onclick=()=>{dlg.close();$('restore').click();};
   if(demo)$('getSample').onclick=async()=>{
     const raw=await RecallDemo.file(sampleLanguage);
     download(raw.name,raw,'application/pdf');
   };
 };
 $('restore').onclick=()=>{
   if(!source?.key){toast(W.message('save'));return;}
   $('mapFile').click();
 };
 $('mapFile').onchange=async e=>{
   const f=e.target.files[0];e.target.value='';
   if(!f||busy||!source)return;
   const expected=source;
   let next;
   try{
     if(f.size>R.LIMITS.map)throw Error('format');
     next=R.decode(await f.text(),expected.key,expected.pages);
   }catch(e){alertText(W.message(e.message==='source'?'source':'format'));return;}
   if(expected!==source||busy||dlg.open)return;
   const restore=()=>{
     const first=next.marks.length?Math.min(...next.marks.map(m=>m.page)):1;
     go(first,()=>{
       alertText();history=[];selection=null;state=next;dirty=false;saved=state;
       lastSourcePage=page;round=null;editing=true;pan=false;
       $('only').checked=$('attach').checked=false;
       updateCards();toast(W.message('saved'));
     });
   };
   if(dirty||(!editing&&round?.index>0&&current()))confirm(t('读取保存的遮挡？','Load saved masks?'),
    t('将覆盖当前编辑并结束本轮练习。','This replaces current edits and ends the round.'),t('读取','Load'),restore);
   else restore();
 };
 load();
})();
