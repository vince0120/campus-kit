'use strict';
(()=>{
 const {$,h,icon,download,toast}=Kit;
 const B=Binding,I=InkScan,{t,toggle,label,face,sheet,page,total,mode,mm,percent,message}=ProofLabels;
 const modal=$('modal'),busy=$('busy');
 const button=(id,text,cls='')=>'<button type="button" class="'+cls+'" id="'+id+'">'+text+'</button>';
 const on=(id,fn)=>{if($(id))$(id).onclick=fn;};
 const line=text=>'<p class="hint">'+text+'</p>';
 const note=(text,bad=false)=>'<div class="'+(bad?'error':'note')+'">'+text+'</div>';
 const pill=(text,cls='')=>'<span class="pill '+cls+'">'+text+'</span>';
 const status=(n,txt,kind='',id='')=>'<button type="button" data-filter="'+id+'" class="total '+kind+'"><b>'+n+'</b>'+txt+'</button>';
 const input=(id,title,body)=>'<label class="field" for="'+id+'">'+title+body+'</label>';
 const opt=(v,l,yes)=>'<option value="'+v+'"'+(yes?' selected':'')+'>'+l+'</option>';
 const fraction=(a,b)=>a+' / '+b;
 let src=null,demo=true,z=null,chosen=1,prior=null,working=null,drawId=0,zoomId=0,job=null;
 let groups=[],groupIndex=0,filter='all',block=0;
 const blockSize=10,focus=()=>z.rows[chosen-1];
 const allRows=()=>({all:z.rows,risk:z.risk,original:z.unsafe,near:z.close,empty:z.empty,odd:z.odd,changed:z.shifted,
   marked:z.rows.filter(r=>r.marked),notes:z.rows.filter(r=>r.source.notes>0)});
 const specs=()=>['inner','outer','top','bottom'];
 const countOf=(n,s)=>n+' '+s+(n===1?'':'s');
 const specNames=()=>[t('装订边','Inside'),t('外侧','Outside'),t('顶部','Top'),t('底部','Bottom')];
 const placement=()=>z.c.mode;
 const faceInfo=r=>sheet(r)+' · '+face(r);
 function show(title,html,cls=''){
   $('warning').hidden=true;$('title').textContent=title;$('panel').innerHTML=html;
   modal.className=cls;if(!modal.open)modal.showModal();modal.scrollTop=0;
 }
 function report(e){
   if(!modal.open)show(t('未完成','Could not finish'),'');
   $('warning').textContent=message(e);$('warning').hidden=false;
   $('warning').scrollIntoView({block:'nearest'});
 }
 function close(){modal.close();}
 $('done').innerHTML=icon('close',21);on('done',close);
 modal.addEventListener('close',()=>{if(!modal.open){zoomId++;$('panel').replaceChildren();}});
 $('prev').innerHTML=icon('left',20);$('next').innerHTML=icon('right',20);
 $('upload').insertAdjacentHTML('afterbegin',icon('upload'));
 $('outputs').insertAdjacentHTML('afterbegin',icon('download'));
 function progress(title,n,max){
   $('activity').textContent=title;
   const bar=$('bar');
   if(max){bar.max=max;bar.value=n;}else bar.removeAttribute('value');
   $('status').textContent=max?fraction(n,max):t('文件留在本机','On this device');
 }
 async function task(title,fn){
   if(working)return;
   const ctrl=working=new AbortController();
   const stop=()=>{ctrl.abort();$('cancel').disabled=true;};
   busy.oncancel=e=>{e.preventDefault();stop();};
   $('cancel').disabled=false;on('cancel',stop);
   progress(title);busy.showModal();
   let finish,failed;
   try{finish=await fn(ctrl.signal);}
   catch(e){failed=e;}
   finally{working=null;busy.close();}
   if(ctrl.signal.aborted||failed?.reason==='cancel')toast(t('已取消','Cancelled'));
   else if(failed)report(failed);
   else if(finish)finish();
 }
 async function open(file=null){
   const title=t('测量原页','Measuring pages');
   await task(title,async signal=>{
     const sample=!file;
     const data=file||new File([await BindingDemo.build()],'Campus walk.pdf',{type:'application/pdf'});
     const next=await I.open(data,{signal,tick:(n,max)=>progress(title,n,max)});
     let layout;
     try{layout=B.plan(next.pages);}
     catch(e){await Reader.close(next.doc);throw e;}
     const old=src;
     return ()=>{
       src=next;demo=sample;prior=null;
       $('work').hidden=false;$('empty').hidden=true;$('outputs').disabled=false;
       $('sample').hidden=!demo;$('name').textContent=demo?t('树荫下的校园路','A walk in the shade'):src.file.name;
       apply(layout,layout.unsafe[0]?.n||1);
       if(old)Reader.close(old.doc).catch(()=>{});
     };
   });
 }
 function apply(layout,n=chosen){
   z=layout;chosen=n;block=Math.floor((chosen-1)/blockSize);filter='all';
   groups=B.spreads(z);
   render();
 }
 function update(change,n=chosen){
   const layout=B.plan(src.pages,{...z.c,...change});
   prior={c:z.c,n:chosen};
   apply(layout,n);
 }
 function editStarts(n){
   const set=new Set(z.c.starts);
   if(set.has(n))set.delete(n);else set.add(n);
   update({starts:Array.from(set)},n);
 }
 function totals(){
   const {c,faces,sheets,blanks,rows,risk,shifted}=z;
   $('name').textContent=demo?t('树荫下的校园路','A walk in the shade'):src.file.name;
   $('overview').textContent=c.paper+' · '+t('原稿 '+rows.length+' 页 → '+faces.length+' 面，'+sheets+' 张纸',
     total(rows.length)+' → '+faces.length+(faces.length===1?' side':' sides')+' on '+sheets+(sheets===1?' sheet':' sheets'));
   $('totals').innerHTML=status(risk.length,t('留白不足','Too close'),risk.length?'amber':'green','risk')+
     status(blanks.length,t('补白面','Inserted'),'','insert')+
     status(shifted.length,t('挪位或缩小','Adjusted'),'','changed')+
     status(z.empty.length,t('疑似空白','No ink'),'','empty');
   $('margins').textContent=c.paper+'  ·  '+t('内 '+c.inner+'　外 '+c.outer+'　上 '+c.top+'　下 '+c.bottom+' mm',
     'In '+c.inner+' / Out '+c.outer+' / Top '+c.top+' / Base '+c.bottom+' mm');
   for(const el of $('sides').children)el.setAttribute('aria-pressed',el.dataset.side===c.flip);
   $('mark').disabled=!z.duplex;
   $('marked').textContent=!z.duplex?t('单面每页都另起一张','Every page starts a new sheet'):
     c.starts.length?t('原页 ',c.starts.length===1?'Page ':'Pages ')+c.starts.slice(0,7).join(', ')+(c.starts.length>7?' …':''):
     t('用原页码指定章节起点','Choose chapter starts');
 }
 function options(){
   const z0=z.unsafe.length;
   const descriptions={
     plain:t('按原尺寸居中，超出纸张才缩小。','Center at original size. Reduce oversize pages.'),
     smart:z0?t('只处理靠边的内容，先移动再按需缩小。','Move or reduce pages with marks near the edge.'):
       t('有可见内容的页面已经留足边距。','All pages with visible ink have room.'),
     frame:t('连同原有白边一起放进留白线内。','Keep the entire visible page inside the guides.')
   };
   $('options').innerHTML=['plain','smart','frame'].map(m=>'<button class="option" data-mode="'+m+'" aria-pressed="'+(m===placement())+'">'+
     '<span class="radio" aria-hidden="true"></span><span><b>'+mode(m)+'</b><small>'+descriptions[m]+'</small></span></button>').join('');
 }
 function advice(){
   const best=B.recommendation(z),n=z.risk.length;
   // A single borderline page is not sufficient evidence of a parity issue.
   const offer=best&&z.c.mode==='plain';
   const card=$('advice');
   card.className='card '+(offer||n?'caution':'safe');
   let title,content,act='';
   if(offer){
     title=t('在原页 '+best.n+' 前补一面？','A blank before page '+best.n+'?');
     content=t('原页 '+best.n+'–'+best.end+' 将换边，留白不足从 '+n+' 页减至 '+(n-best.net)+' 页。',
       'Pages '+best.n+'–'+best.end+' would flip sides, reducing the number of pages too close to an edge from '+n+' to '+(n-best.net)+'.');
     if(best.broken)content+=t('其中 '+best.broken+' 页会出现新问题。',' This introduces issues on '+total(best.broken)+'.');
     act=button('trial',t('试着补白','Try a blank'),'dark');
   }else if(n){
     const r=z.risk[0];
     title=t('还有 '+n+' 页留白不足',total(n)+(n===1?' is':' are')+' too close');
     content=t('先看原页 '+r.n+' 的'+r.fail.map(label).join('、')+'边。试着只调整靠边的页面。','Check page '+r.n+' ('+r.fail.map(label).join(', ')+'). Try moving or reducing those pages.');
     act=button('findIssue',t('去看问题页','Inspect'),'dark')+button('adjustAll',t('试调留白','Try a fit'),'outline');
   }else{
     title=z.empty.length===z.rows.length?t('未测到可见内容','No marks detected'):t('测到的内容都在线内','Measured marks fit');
     content=z.empty.length===z.rows.length?t('可能为空页或显示不完整，先与原稿对照。','Check for blank or missing content in the original.'):
       t('补白 '+z.blanks.length+' 面，调整 '+z.shifted.length+' 页。先试印当前纸张，核对方向和字号。',
       'Added '+countOf(z.blanks.length,'blank side')+' and adjusted '+total(z.shifted.length)+'. Print one sheet to check orientation and type size.');
     act=button('trySheet',t('试印本张','Proof sheet'),'dark');
   }
   card.innerHTML='<h3>'+title+'</h3><p>'+content+'</p><div class="actions">'+act+
     (prior?button('undo',t('撤回上一步','Undo'),'link'):'')+'</div>';
   on('trial',()=>editStarts(best.n));on('findIssue',()=>visit(z.risk[0].n,true));
   on('adjustAll',()=>update({mode:'smart'},z.risk[0].n));
   on('undo',()=>{const prev=prior;prior=null;apply(B.plan(src.pages,prev.c),prev.n);});
   on('trySheet',()=>exportDialog(true));
 }
 function notices(){
   const list=[];
   const notes=z.rows.filter(r=>r.source.notes).length;
   const tiny=z.rows.filter(r=>r.s<.78).length;
   if(z.odd.length||z.turned.length)list.push(t('与所选纸张尺寸不符的原页有 '+z.odd.length+' 页。横向转入 '+z.turned.length+' 页。展开封面、大幅附图建议单独核对。',
     total(z.odd.length)+(z.odd.length===1?' differs':' differ')+' from the chosen sheet. Rotated '+total(z.turned.length)+'. Review foldouts separately.'));
   if(z.close.length)list.push(t('有 '+z.close.length+' 页的内容接近留白线，测量精度可能影响判断。可在下方筛选「接近边界」逐页试印。',total(z.close.length)+' close to a guide. Some measurements may vary. Filter by Near guide and proof those sheets.'));
   if(z.empty.length)list.push(t('有 '+z.empty.length+' 页没有测到明显内容，仍保留在文件中。请对照原稿，排除漏画。','Kept '+total(z.empty.length)+' with no detected ink. Check for missing artwork.'));
   if(z.crop.length)list.push(t('有 '+z.crop.length+' 页的原边框移出纸面。很浅的线或背景可能被裁掉。要完整保留可见页面，请选「整页留边」。',
     'The original edges extend off paper on '+total(z.crop.length)+'. Faint marks may be cut. Use Fit whole page to keep the full frame.'));
   if(tiny)list.push(t('有 '+tiny+' 页会缩至原尺寸的 78% 以下，请核对小字。',total(tiny)+' below 78% of original size. Check small type.'));
   if(notes)list.push(t(notes+' 页含批注或表单。这里仅测量、排印页面底稿，若需手写批注请先在原软件合并。',
     total(notes)+' with annotations or forms. Only base content is used. Flatten notes in the original app first.'));
   $('notices').innerHTML=list.length?'<ul>'+list.map(s=>'<li>'+h(s)+'</li>').join('')+'</ul>':'';
   $('notices').hidden=!list.length;
 }
 function detail(){
   const r=focus();
   const desc=[pill(page(r.n),'green'),faceInfo(r),r.turn?t('横页转入','Turned'):'',percent(r.s)].filter(Boolean).join(' · ');
   const metrics=['left','right','top','bottom'].map(s=>{
     const key=s===r.e.spine,cls=r.fail.includes(s)?'fail':key?'strong':'';
     return '<div class="measure '+cls+'"><small>'+label(s)+(key?t(' · 装订',' · Bind'):'')+'</small>'+
       '<div><b>'+(r.margin?mm(r.margin[s]):'—')+'</b> / '+r.e[s]+'</div></div>';
   }).join('');
   const movable=z.duplex&&r.n>1;
   $('detail').innerHTML='<div class="between wrap"><span>'+desc+'</span>'+
     (movable?button('toggleStart',r.marked?t('取消另起正面','Clear front'):t('本页另起正面','Start on front'),'link'):'')+'</div>'+
     '<div class="measures">'+metrics+'</div>'+
     (r.close.length?'<p class="hint warn">'+t(r.close.map(label).join('、')+'边距留白线不超过 '+r.tolerance.toFixed(2)+' mm，请试印确认。',r.close.map(label).join(', ')+' within '+r.tolerance.toFixed(2)+' mm of the guide. Check a proof.')+'</p>':'')+
     '<div class="hint">'+t('约测值 / 目标值（毫米） · 页眉、页码和扫描黑边也会计入','Estimate / target in mm · Includes folios, headers and scan borders')+'</div>';
   on('toggleStart',()=>editStarts(chosen));
 }
 function buildPage(row,large=false){
   const c=z.c;
   const button=document.createElement(large||!row?.n?'div':'button');
   button.className='slot'+(row?.n===chosen?' active':'');
   if(!row){button.classList.add('air');button.setAttribute('aria-hidden','true');return button;}
   let title=row.n?page(row.n):t('补白面','Blank');
   if(row.n&&!large){
     button.dataset.page=row.n;
     button.setAttribute('aria-pressed',row.n===chosen);
     button.onclick=()=>{if(row.n===chosen)enlarge();else visit(row.n);};
   }
   const note=row.n&&row.fail.length?' hot':'';
   const info=large?'':'<span class="folio'+note+'">'+title+' · '+face(row)+'</span>';
   const box='<span class="paper" style="aspect-ratio:'+c.w+' / '+c.h+'">';
   if(!row.n){
     button.innerHTML=box+'<span class="blank">'+t('新增空白','Added blank')+'</span></span>'+info;return button;
   }
   const lines=B.sides.map(s=>{
     const horizontal=['top','bottom'].includes(s);
     const size=horizontal?'height':'width',pct=row.e[s]*100/(horizontal?c.h:c.w);
     return '<i class="edge '+s+(row.fail.includes(s)?' bad':s===row.e.spine?' spine':'')+'" style="'+size+':'+pct+'%"></i>';
   }).join('');
   button.innerHTML=box+'<canvas></canvas><span aria-hidden="true" class="marks">'+lines+'</span></span>'+info;
   return button;
 }
 async function paint(el,row,signal,large=false){
   const can=el.querySelector('canvas'),cfg=z.c;
   if(!can)return;
   const px=(large?Math.min(11,3140/cfg.h):Math.min(4.2,1080/cfg.h));
   can.width=Math.round(cfg.w*px);can.height=Math.round(cfg.h*px);
   const original=await I.source(src.doc,row.n,px*row.s,signal);
   const ctx=can.getContext('2d',{alpha:false});
   try{
     ctx.fillStyle='white';ctx.fillRect(0,0,can.width,can.height);
     ctx.scale(can.width/(px*cfg.w),can.height/(px*cfg.h));
     ctx.imageSmoothingQuality='high';
     I.draw(ctx,original,row,px);
   }finally{I.clear(original);}
 }
 async function book(){
   const turn=++drawId;job?.abort();job=new AbortController();
   const {signal}=job;
   $('work').dataset.ready='no';
   groupIndex=groups.findIndex(pair=>pair.some(r=>r?.n===chosen));
   const group=groups[groupIndex],el=$('book');
   el.className='book'+(z.duplex?'':' solo');
   el.style.setProperty('--ratio',String(z.c.w/z.c.h*(z.duplex?2:1)));
   const papers=group.map(r=>buildPage(r));el.replaceChildren(...papers);
   $('prev').disabled=!groupIndex;$('next').disabled=groupIndex+1===groups.length;
   $('range').textContent=t('第 '+(groupIndex+1)+' / '+groups.length+' 组','View '+fraction(groupIndex+1,groups.length));
   try{
     await Promise.all(group.map((r,i)=>r?.n?paint(papers[i],r,signal):null));
     if(turn===drawId)$('work').dataset.ready='yes';
   }catch(e){if(!signal.aborted&&turn===drawId)report(e);}
 }
 function flip(step){
   const next=groups[groupIndex+step]?.find(f=>f?.n);if(next)visit(next.n);
 }
 on('prev',()=>flip(-1));on('next',()=>flip(1));
 $('guides').onchange=()=>document.body.classList.toggle('bare',!$('guides').checked);
 document.addEventListener('keydown',e=>{
   if(!z||modal.open||busy.open||e.ctrlKey||e.altKey||e.metaKey||e.target.closest('input,textarea,select,button[data-mode]'))return;
   if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();flip(e.key==='ArrowRight'?1:-1);}
 });
 let touch=null;
 $('stage').addEventListener('touchstart',e=>{touch=e.touches.length===1?e.touches[0]:null;},{passive:true});
 $('stage').addEventListener('touchend',e=>{
   if(!touch)return;
   const dx=e.changedTouches[0].clientX-touch.clientX,dy=e.changedTouches[0].clientY-touch.clientY;
   if(Math.abs(dx)>50&&Math.abs(dx)>2*Math.abs(dy))flip(dx>0?-1:1);
   touch=null;
 },{passive:true});
 async function enlarge(){
   const stamp=++zoomId,r=focus(),el=buildPage(r,true);
   show(page(chosen)+' · '+faceInfo(r),'<div class="between"><div class="row"><button id="smaller">−</button><span id="magnify">100%</span><button id="larger">+</button></div>'+
     button('hideLines',t('留白线','Margins'),'soft')+'</div><div id="magnifier"></div>','large');
   $('magnifier').append(el);
   let scale=1;
   function fit(val){
     scale=Math.min(5,Math.max(1,val));el.style.width=percent(scale);$('magnify').textContent=percent(scale);
     $('smaller').disabled=scale<=1;$('larger').disabled=scale>=5;
   }
   fit(1);on('smaller',()=>fit(scale-.5));on('larger',()=>fit(scale+.5));
   on('hideLines',()=>el.classList.toggle('reverse'));
   try{await paint(el,r,undefined,true);}catch(e){if(stamp===zoomId&&modal.open)report(e);}
 }
 on('zoom',enlarge);
 function filters(){
   const names={all:t('全部原页','All pages'),risk:t('留白不足','Too close'),original:t('原页居中时不足','Before adjustment'),near:t('接近边界','Near guide'),empty:t('疑似空白','No ink'),odd:t('尺寸不同','Other sizes'),changed:t('挪位或缩小','Adjusted'),marked:t('另起正面','Front starts'),notes:t('批注或表单','Notes or forms')};
   $('show').innerHTML=Object.entries(allRows()).map(([k,arr])=>opt(k,names[k]+' · '+arr.length,k===filter)).join('');
 }
 function location(r){
   const tags=[];
   if(r.fail.length)tags.push(pill(t(r.fail.map(label).join('、')+'边不足',r.fail.map(label).join(', ')+' too close'),'orange'));
   if(r.close.length)tags.push(pill(t('接近边界','Near guide'),'pale'));
   if(!r.ink)tags.push(pill(t('未测到内容','No ink'),'pale'));
   if(r.marked&&z.duplex)tags.push(pill(t('另起正面','Front start')));
   if(r.source.notes)tags.push(pill(t('批注或表单','Annotations'),'orange'));
   if(r.turn)tags.push(pill(t('转向','Turned'),'pale'));
   if(r.crop)tags.push(pill(t('原边框超纸','Frame clipped'),'orange'));
   if(r.s<.99995)tags.push(pill(percent(r.s),'pale'));
   else if(r.shifted)tags.push(pill(t('挪位','Moved')));
   return tags.join('')||pill(t('留白足','Fits'),'green');
 }
 function ledger(){
   const entries=allRows()[filter],count=entries.length;
   block=Math.max(0,Math.min(block,Math.ceil(count/blockSize)-1));
   const offset=blockSize*block,segment=entries.slice(offset,offset+blockSize);
   const headers=[t('原页','Page'),t('印在','Print on'),t('原尺寸 mm','Source mm'),t('装订边 mm','Inner mm'),t('检查结果','Notes')];
   const head='<div class="entry labels">'+headers.map(s=>'<span>'+s+'</span>').join('')+'<span></span></div>';
   const html=segment.map(r=>{
     const blank=z.faces[r.side-2]?.before===r.n;
     const a=r.e.spine,inner=r.margin?mm(r.margin[a]):'—';
     const inside=(r.changed&&r.margin?mm(r.raw.margin[a])+' → ':'')+inner;
     const p=r.source;
     return '<button type="button" class="entry" data-go="'+r.n+'" aria-current="'+(r.n===chosen)+'">'+
       '<b>'+page(r.n)+'</b><span>'+faceInfo(r)+'</span><span>'+mm(p.w)+' × '+mm(p.h)+'</span>'+
       '<span class="distance">'+label(a)+' '+inside+'</span><span class="tags">'+
       (blank?pill(t('页前补白','Blank before'),'pale'):'')+location(r)+'</span>'+icon('right')+'</button>';
   }).join('');
   $('rows').innerHTML=html?head+html:'<p class="hint none">'+t('这一项没有原页。','No pages in this filter.')+'</p>';
   $('earlier').disabled=!block;$('later').disabled=offset+blockSize>=count;
   $('showing').textContent=fraction(count?(offset+1)+'–'+(offset+segment.length):0,count);
 }
 function visit(n,scroll=false){
   const pos=allRows()[filter].findIndex(r=>r.n===n);
   if(pos<0){filter='all';filters();}
   block=Math.floor((pos<0?n-1:pos)/blockSize);
   chosen=n;book();detail();ledger();
   if(scroll)document.querySelector('.preview').scrollIntoView({block:'start'});
 }
 function render(){
   totals();options();advice();notices();detail();filters();ledger();book();
 }
 $('show').onchange=()=>{filter=$('show').value;block=0;ledger();};
 $('rows').onclick=e=>{
   const target=e.target.closest('[data-go]');if(target)visit(+target.dataset.go,true);
 };
 on('earlier',()=>{block--;ledger();});
 on('later',()=>{block++;ledger();});
 $('jump').onsubmit=e=>{
   e.preventDefault();
   const raw=$('no').value.trim();
   if(!/^[1-9]\d*$/.test(raw)||+raw>z.rows.length){toast(t('原页范围为 1 至 ','Use a page from 1 to ')+z.rows.length);return;}
   visit(+raw,true);$('no').value='';
 };
 $('totals').onclick=e=>{
   const id=e.target.closest('button')?.dataset.filter;if(!id)return;
   if(id==='insert'){
     if(!z.duplex){toast(t('单面模式不补白','No blanks in single-sided mode'));return;}
     marks();return;
   }
   filter=id;block=0;filters();ledger();$('ledger').scrollIntoView();
 };
 $('options').onclick=e=>{
   const mode=e.target.closest('button')?.dataset.mode;
   if(!mode||placement()===mode)return;
   update({mode},mode==='smart'&&z.unsafe.length?z.unsafe[0].n:chosen);
 };
 $('sides').onclick=e=>{
   const flip=e.target.closest('button')?.dataset.side;
   if(flip&&flip!==z.c.flip)update({flip});
 };
 function settings(){
   const c=z.c;
   show(t('纸张与留白','Paper & margins'),'<form id="set">'+
     input('format',t('竖向纸张','Portrait paper'),'<select id="format">'+Object.entries(B.paper).map(([k,a])=>opt(k,k+' · '+a.join(' × ')+' mm',k===c.paper)).join('')+'</select>')+
     '<div class="fields">'+specs().map((k,i)=>input(k,specNames()[i]+' (mm)','<input type="number" min="0" max="80" step=".1" inputmode="decimal" required id="'+k+'" value="'+c[k]+'">')).join('')+'</div>'+
     input('land',t('横向原页的页首朝向','Top of landscape pages'),'<select id="land">'+
       ['left','right','none'].map((k,i)=>opt(k,[t('向左 · 逆时针转 90°','Left · turn counterclockwise'),t('向右 · 顺时针转 90°','Right · turn clockwise'),t('保持原方向并缩放','Keep upright and fit')][i],k===c.land)).join('')+'</select>')+
     line(t('单位为毫米，包括打印机边距。请按学校或打印店要求调整，默认值只供试用。','In millimeters, including printer margins. Check local requirements. Defaults are examples.'))+
     '<div class="between">'+button('defaults',t('示例参数','Example values'),'link')+'<button class="primary" id="apply">'+t('重新试排','Update layout')+'</button></div></form>');
   on('defaults',()=>{for(const k of specs())$(k).value=B.defaults[k];$('format').value='A4';$('land').value='left';});
   $('set').onsubmit=e=>{
     e.preventDefault();try{
       const next={paper:$('format').value,land:$('land').value};
       for(const k of specs())next[k]=$(k).valueAsNumber;
       update(next);close();
     }catch(err){report(err);}
   };
 }
 on('settings',settings);
 function marks(){
   const z0=z;
   show(t('哪些原页要另起正面？','Start these pages on a front'),line(t('用 PDF 文件里的页序，逗号分隔。仅在需要时补一面。第 1 页一定是正面。','Use comma-separated positions in the PDF. Blanks are inserted only when needed. Page 1 is always a front.'))+
     input('anchors',t('原页码','Source pages'),'<input id="anchors" autocomplete="off" maxlength="2000" value="'+z.c.starts.join(', ')+'" placeholder="2, 5, 11">')+
     '<div class="actions">'+(z.rows.length>1?button('cover',t('封面单独一张','Cover alone'),'soft'):'')+button('clear',t('清空','Clear'),'link')+'</div>'+
     '<div id="effect"></div>'+button('require',t('应用到试排','Apply starts'),'primary full'));
   let a=null;
   function check(){
     const s=$('anchors').value;
     $('warning').hidden=true;
     try{
       a=B.anchors(s,z0.rows.length);
       const plan=B.plan(src.pages,{...z0.c,starts:a});
       const added=plan.blanks.map(r=>r.before);
       $('effect').innerHTML=note(t('补白 '+added.length+' 面，居中时留白不足 '+plan.unsafe.length+' 页。','Adds '+countOf(added.length,'blank side')+'. '+total(plan.unsafe.length)+' too close when centered.')+
         (added.length?'<br>'+t('补在原页之前　',added.length===1?'Before page ':'Before pages ')+added.join(', '):''));
       $('require').disabled=false;
     }catch(e){a=null;$('effect').textContent='';$('require').disabled=true;report(e);}
   }
   $('anchors').oninput=check;
   on('cover',()=>{if(a){$('anchors').value=[...new Set([...a,2])].sort((a,b)=>a-b).join(', ');check();}});
   on('clear',()=>{$('anchors').value='';check();});
   on('require',()=>{if(a){const n=a.find(v=>!z0.c.starts.includes(v))||chosen;update({starts:a},n);close();}});
   check();
 }
 on('mark',marks);
 function csv(){
   const cols=['source_page','printed_side','sheet','face','inserted_before','front_required','paper','width_mm','height_mm',
     'source_width_mm','source_height_mm','turn_clockwise_deg','scale_percent','binding_edge','mode','marks_detected',
     ...B.sides.flatMap(s=>['target_'+s+'_mm','centered_'+s+'_mm','placed_'+s+'_mm']),
     'insufficient_sides','near_guide_sides','frame_clipped','links_omitted','other_annotations_omitted'];
   const data=z.faces.map(r=>{
     const item=[r.n||'',r.side,r.sheet,r.front?'front':'back',r.before||'',r.n?+(z.duplex&&r.marked):'',z.c.paper,z.c.w,z.c.h];
     if(!r.n)return item.concat(Array(cols.length-item.length).fill(''));
     const p=r.source;
     return item.concat([mm(p.w),mm(p.h),(r.turn+360)%360,+(r.s*100).toFixed(3),r.e.spine,z.c.mode,+!!r.ink],
       B.sides.flatMap(s=>[r.e[s],r.margin?r.raw.margin[s].toFixed(3):'',r.margin?r.margin[s].toFixed(3):'']),
       [r.fail.join(' '),r.close.join(' '),+r.crop,p.links,p.notes]);
   });
   download('CampusKit-binding.csv','\ufeff'+[cols,...data].map(a=>a.join(',')).join('\r\n')+'\r\n','text/csv;charset=utf-8');
 }
 on('csv',csv);
 const instructions=()=>t('选 '+z.c.paper+'、实际大小、每面一页。'+(z.duplex?'选双面长边翻转，关掉「跳过空白页」。':'选单面打印。')+'先试一张，核对字号、方向和留白。',
   'Select '+z.c.paper+', actual size and one page per side. '+(z.duplex?'Use long-edge duplex and turn off blank-page skipping.':'Use single-sided printing.')+'Check type, orientation and margins on one sheet first.');
 function exportDialog(test=false){
   const r=focus();
   show(t('另存印刷副本','Save a print copy'),'<div id="portion">'+
     button('sheet',t('试印第 '+r.sheet+' 张','Proof sheet '+r.sheet))+button('full',t('整份 PDF','Whole PDF'))+
     '</div><div id="fileSummary"></div><div id="consent"></div>'+
     line(t('保留页面底稿。链接、目录跳转、批注和表单不会带入。原稿的可见框外仍可能有隐藏内容，不能用它脱敏。请保留原文件，另外核对电子提交要求。',
       'Only the base page is placed. Links, navigation, notes and forms are omitted. Hidden material may remain. Keep the original and check electronic submission requirements separately.'))+
     button('compose',t('生成并复查','Build and check'),'primary full'));
   function list(){
     const sides=test?B.sheet(z,chosen):z.faces;
     const faceNames=sides.map(f=>f.n?page(f.n):t('新增空白','Added blank'));
     const shorts=sides.filter(f=>f.n&&f.fail.length);
     const risky=sides.filter(f=>f.n&&(f.crop||f.source.notes||!f.ink||f.source.sign||f.s<.78));
     const notes=[];
     const from=test?faceNames.join(' / '):t(sides.length+' 面，'+z.sheets+' 张纸，含 '+z.blanks.length+' 面补白。',
       countOf(sides.length,'side')+' on '+countOf(z.sheets,'sheet')+', including '+countOf(z.blanks.length,'inserted blank')+'.');
     if(shorts.length)notes.push(t('仍有 '+shorts.length+' 页留白不足，保留当前摆放。',total(shorts.length)+' still too close. Current positions will be used.'));
     if(risky.some(f=>f.crop))notes.push(t('原边框会超出纸面，浅色内容可能被裁。可改用「整页留边」。','The original frame will be clipped. Faint marks could be lost. Fit whole page keeps the entire frame.'));
     if(risky.some(f=>f.source.notes))notes.push(t('部分页面有批注或表单，不会出现在副本中。','Some annotations or form fields will be missing in this copy.'));
     if(risky.some(f=>!f.ink))notes.push(t('含未测到内容的原页，保留这些页。','Includes originals with no ink detected. They are kept.'));
     if(risky.some(f=>f.s<.78))notes.push(t('部分页面缩小到 78% 以下，请核查小字。','Some pages are reduced below 78%. Check small type.'));
     $('sheet').setAttribute('aria-pressed',test);$('full').setAttribute('aria-pressed',!test);
     $('fileSummary').innerHTML='<h3>'+mode(z.c.mode)+' · '+from+'</h3>'+note(instructions());
     $('consent').innerHTML=notes.length?note(notes.join('<br>'),true)+'<label class="proofConfirm"><input id="agree" type="checkbox">'+t('已查看以上提示，继续生成副本','I have reviewed these notes. Continue with this layout.')+'</label>':'';
     $('consent').hidden=!notes.length;
     $('compose').disabled=!!notes.length;
     if($('agree'))$('agree').onchange=()=>$('compose').disabled=!$('agree').checked;
   }
   on('sheet',()=>{test=true;list();});on('full',()=>{test=false;list();});
   list();
   on('compose',async()=>{
     const n=test?r.n:0,make=t('排印原页','Building pages'),check=t('重新打开副本并测量','Reopening and measuring');
     await task(make,async signal=>{
       const {data,list}=await BindPress.compose(await src.file.arrayBuffer(),z,n,{signal,tick:(i,max)=>progress(make,i,max)});
       progress(check);
       const review=await I.verify(data,list,z.c,{signal,tick:(i,max)=>progress(check,i,max)});
       return ()=>{
         const name='CampusKit-'+(n?'proof-'+r.sheet:'print')+'-'+z.c.paper+'.pdf';
         const headline=t('已复查 '+list.length+' 面 · ','Rechecked '+countOf(list.length,'side')+' · ')+(data.length/1024/1024).toFixed(2)+' MiB';
         const issues=list.filter(f=>f.n&&f.fail.length).length;
         show(headline,'<div class="summaryLine">'+name+'</div>'+note(instructions())+
           (issues?note(t('按原方案保留了 '+issues+' 页留白不足的内容。','The copy keeps '+total(issues)+' with short margins.'),true):'')+
           (review.length?note(t('复测时发现边界有变化。请特别比对原页 ','Check these originals for differences in their measured bounds ')+review.map(x=>x.n).join(', '),true):
            line(t('副本尺寸和测到的内容边界符合预览。不会逐字检查，请用阅读器复核后再印。','Sheet sizes and measured edges agree with the preview. Check content in a PDF viewer before printing.')))+
           button('save',icon('download')+t('下载 PDF','Download PDF'),'primary full')+
           (n?button('wholeAfter',t('再生成整份','Prepare the full copy'),'soft full'):''));
         on('save',()=>download(name,data,'application/pdf'));
         on('wholeAfter',()=>exportDialog(false));
       };
     });
   });
 }
 on('outputs',()=>exportDialog(false));
 on('help',()=>{
   show(t('双面装订前查什么？','Before you bind'),'<ol class="help">'+[
     t('选择未加密 PDF，最多 360 页、80 MiB。刷新页面会清空资料。仅在本机处理有权使用的文档。','Open an unencrypted PDF you may use, up to 360 pages and 80 MiB. Processing stays on this device. Refresh to clear.'),
     t('选择纸张、装订方向和留白目标。用 PDF 中的实际顺序指定另起正面的页面。试补白只比较页边位置，不识别章节。可撤回上一步。','Set the paper, binding and margins. Specify fronts by their position in the PDF. Suggestions compare margins without reading chapters. You can undo the last edit.'),
     t('浅绿色是装订边，橙色表示某一边留白不足。点单页看读数，再点可以放大。左右键或滑动翻页。','Mint indicates the binding edge. Orange marks a short margin. Select a page for its measurements, again to enlarge. Use arrows or swipe to turn.'),
     t('先试着补白，再决定是否挪动或缩小。原页居中也会把超大的原稿缩到纸内。补白面不加印刷标记，不删原页，不重编号。','Try a blank before reducing pages. Centering also fits oversize originals. Added blanks have no labels. Existing pages and printed numbers stay intact.'),
     t('估计值来自渲染后的非白像素，包括页码、图案和阴影。很淡的线、大图、图层或缺字可能造成误差。照片与扫描稿宜用整页留边。请另查原文件。','Bounds include page numbers, artwork and shadows. Faint lines, very large images, layers or missing fonts may affect estimates. Use Fit whole page for scans.'),
     t('摊开时通常看到前一张的反面与后一张的正面。试印取同一张纸的两面。实际大小、双面长边翻转、保留空白页，先印一张确认。','An open book shows adjoining sheets. A proof uses both sides of the same sheet. Use actual size, long-edge duplex and keep blanks. Test one sheet first.')
   ].map(s=>'<li>'+s+'</li>').join('')+'</ol>'+line('PDF.js · Apache-2.0 &nbsp; / &nbsp; pdf-lib · MIT'));
 });
 on('language',()=>{toggle();if(src)render();});
 on('reset',()=>{prior={c:z.c,n:chosen};const a=B.plan(src.pages);apply(a,a.risk[0]?.n||1);});
 on('demo',()=>open());on('example',()=>open());on('upload',()=>$('file').click());
 $('file').onchange=()=>{const file=$('file').files[0];$('file').value='';if(file)open(file);};
 for(const type of ['dragover','drop'])window.addEventListener(type,e=>{
   e.preventDefault();
   if(type==='drop'&&!working&&!modal.open){
     const files=e.dataTransfer.files;
     if(files.length===1)open(files[0]);else toast(t('一次选择一份 PDF','Choose one PDF at a time'));
   }
 });
 open();
})();
