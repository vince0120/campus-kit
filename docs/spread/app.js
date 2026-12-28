'use strict';
(()=>{
 const {$,h,icon,toast,download}=Kit,D=SpreadPdf,S=SplitPlan,W=SpreadWords,{t,label}=W;
 const pct=x=>String(Number((100*x).toFixed(2)));
 const state=()=>book.rows[current];
 const split=p=>['both','left','right'].includes(p.mode);
 const pending=()=>book.rows.map((p,i)=>p.pending?i:-1).filter(i=>i>=0);
 const sheet=i=>t('原件第 '+(i+1)+' 张','Sheet '+(i+1));
 const partTitle=s=>s==='whole'?t('整张','Full'):s==='left'?t('左页','Left'):t('右页','Right');
 const total=n=>t(n+' 页',n+(n===1?' page':' pages'));
 const btn=(a,body,style='',value='')=>'<button data-do="'+a+'" class="'+style+'" data-value="'+value+'">'+body+'</button>';
 const back=()=>btn('close',t('返回','Back'));
 let book=null,current=0,items=[],rtl=false,last=[],job=null,painting=null,reading=null,preview=null;
 let drag=null,moving=false,at=0,zoom=1,slide=null;
 const failure=text=>{
   const target=$($('box').open?'notice':'error');
   target.hidden=!text;target.textContent=text;
   if(text)target.scrollIntoView({block:'nearest'});
 };
 function dialog(title,body,cls=''){
   $('boxTitle').textContent=title;$('box').className=cls;
   $('pane').innerHTML=body;$('notice').hidden=true;
   $('box').showModal();$('box').scrollTop=0;
 }
 function close(){
   if($('pane').contains($('frame')))$('strip').before($('frame'));
   $('box').close();
 }
 $('box').addEventListener('cancel',()=>{if($('pane').contains($('frame')))$('strip').before($('frame'));});
 $('box').onclose=()=>{if(!$('box').open)$('pane').replaceChildren();};
 function progress(text,i,n){
   $('status').textContent=text+(n?'　'+i+' / '+n:'');
   if(n){$('progress').max=n;$('progress').value=i;}
   else $('progress').removeAttribute('value');
 }
 async function running(fn){
   if(job)return;
   close();failure('');job=new AbortController();
   $('loading').hidden=false;$('desk').inert=$('headActions').inert=true;
   $('help').disabled=true;$('loading').scrollIntoView({block:'nearest'});
   try{await fn(job.signal);}
   catch(e){
     if(job.signal.aborted||e?.code==='cancel')toast(t('已取消','Stopped'));
     else failure(W.reason(e));
   }finally{
     job=null;$('loading').hidden=true;
     $('desk').inert=$('headActions').inert=false;$('help').disabled=false;
   }
 }
 function remember(){
   last.push({rows:book.rows.slice(),current,rtl});
   if(last.length>35)last.shift();
 }
 function open(file=null){
   return running(async signal=>{
     progress(t('正在打开 PDF…','Opening PDF…'));
     const input=file||await SpreadSample.create();
     const src=await D.open(input,(i,n)=>progress(t('逐张找书脊和留白','Finding gutters and gaps'),i,n),signal);
     if(signal.aborted){await Reader.close(src.doc);throw {code:'cancel'};}
     const old=book;
     painting?.abort();reading?.abort();
     book={...src,demo:!file};current=file?0:1;rtl=false;last=[];items=[];at=0;drag=null;moving=false;
     $('desk').hidden=false;
     render(true,true);
     if(old)await Reader.close(old.doc);
   });
 }
 function setPage(i,reveal=true){
   if(!Number.isInteger(i)||i<0||i>=book.rows.length)return;
   current=i;render(true,reveal);
 }
 function rotate(step){
   return running(async signal=>{
     progress(t('重算当前页…','Checking the rotated sheet…'));
     const out=await D.inspect(book.doc,current,(state().turn+step+360)%360,signal);
     if(signal.aborted)return;
     remember();book.rows[current]=out;render(true,true);
   });
 }
 function visibleRange(){
   const row=items.filter(x=>x.source===current);
   return row.length?row.length===1?t('输出第 '+row[0].n+' 页','Page '+row[0].n):t('输出第 '+row[0].n+'–'+row[1].n+' 页','Pages '+row[0].n+'–'+row[1].n):t('此张将跳过','Skipped');
 }
 function film(reveal){
   const list=$('strip');
   if(list.children.length!==book.rows.length){
     list.innerHTML=book.rows.map((_,i)=>'<button data-do="goto" data-value="'+i+'"><img alt=""><span></span></button>').join('');
   }
   for(const [i,b] of [...list.children].entries()){
     const p=book.rows[i],img=b.firstChild,x=i===current;
     if(img.getAttribute('src')!==p.url)img.src=p.url;
     b.setAttribute('aria-current',String(x));
     b.className=(p.pending?'needs ':'')+(p.mode==='skip'?'omit':'');
     b.setAttribute('aria-label',sheet(i)+' · '+(p.pending?t('待确认','Check'):label(p.mode)));
     b.lastChild.textContent=(i+1)+' · '+(p.pending?t('待看','Check'):p.mode==='skip'?t('跳过','Skip'):p.mode==='both'?t('拆开','Split'):p.mode==='whole'?t('整张','Full'):partTitle(p.mode));
   }
   if(reveal){
     const b=list.children[current];
     if(b.offsetLeft-list.offsetLeft<list.scrollLeft||b.offsetLeft+b.offsetWidth-list.offsetLeft>list.scrollLeft+list.clientWidth){
       list.scrollLeft=b.getBoundingClientRect().left-list.getBoundingClientRect().left+list.scrollLeft-15;
     }
   }
 }
 function lineBounds(p){
   const [l,,r]=S.crop(p);return [Math.max(l+.04,.15),Math.min(r-.04,.85)];
 }
 function layout(p=state()){
   const [l,u,r,b]=S.crop(p),height=p.h/p.w;
   const box=$('trimBox');
   box.hidden=!p.box;
   Object.assign(box.style,{left:pct(l)+'%',right:pct(1-r)+'%',top:pct(u)+'%',bottom:pct(1-b)+'%'});
   const dim=$('dim');
   dim.hidden=!['skip','left','right'].includes(p.mode);
   dim.style.left=p.mode==='left'?pct(p.cut)+'%':'0';dim.style.right=p.mode==='right'?pct(1-p.cut)+'%':'0';
   const handle=$('split'),active=split(p);
   handle.hidden=!active;handle.style.left=pct(p.cut)+'%';
   const [lo,hi]=lineBounds(p);
   for(const [key,val] of [['min',lo],['max',hi],['now',p.cut]])handle.setAttribute('aria-value'+key,pct(val));
   for(const id of ['line','percent']){
     $(id).min=pct(lo);$(id).max=pct(hi);$(id).value=pct(p.cut);
   }
   for(const id of ['line','percent','center','detected'])$(id).disabled=!active;
   const out=items.filter(v=>v.source===current);
   $('labels').innerHTML=out.map(v=>{
     const x=v.side==='whole'?(l+r)/2:v.side==='left'?(l+p.cut)/2:(r+p.cut)/2;
     return '<span style="left:'+pct(x)+'%">'+v.n+'</span>';
   }).join('');
   $('preview').style.setProperty('--aspect',String(1/height));
 }
 async function paint(){
   painting?.abort();const ctrl=painting=new AbortController();
   const p=state(),where=current;
   const img=document.createElement('img');img.alt='';img.src=p.url;
   D.free(preview);preview=null;
   $('original').replaceChildren(img);
   $('preview').setAttribute('aria-busy','true');
   try{
     const canvas=await D.show(book.doc,where,p.turn,null,1710,ctrl.signal);
     if(ctrl.signal.aborted){D.free(canvas);return;}
     preview=canvas;$('original').replaceChildren(canvas);
   }catch(e){
     if(!ctrl.signal.aborted)failure(W.reason(e));
   }finally{if(!ctrl.signal.aborted)$('preview').setAttribute('aria-busy','false');}
 }
 function render(draw=false,reveal=false){
   if(!book)return;
   items=S.pages(book.rows,rtl);
   const p=state(),n=book.rows.length,needs=pending();
   $('demo').hidden=!book.demo;
   $('name').innerHTML=icon('grids',16)+'<bdi>'+h(book.file.name.slice(0,120))+'</bdi>';
   if($('box').classList.contains('wide'))$('boxTitle').textContent=sheet(current);
   $('sheetTitle').textContent=sheet(current);
   $('position').textContent=(current+1)+' / '+n;
   $('dest').textContent=visibleRange();
   $('prev').disabled=current===0;$('next').disabled=current===n-1;
   $('decision').textContent=label(p.confirmed?'manual':p.kind);
   $('modes').innerHTML=S.modes.map(key=>btn('mode',label(key),'',key)).join('');
   for(const b of $('modes').children)b.setAttribute('aria-pressed',String(b.dataset.value===p.mode));
   $('order').value=rtl?'rtl':'ltr';
   $('stats').textContent=t(n+' 张',n+(n===1?' sheet':' sheets'))+' → '+total(items.length);
   $('undo').disabled=!last.length;
   $('output').disabled=$('read').disabled=!items.length;
   $('review').disabled=!items.length&&!needs.length;
   $('review').className='full '+(needs.length?'confirm':'soft');
   $('review').textContent=p.pending?t('确认这张，继续查看','Confirm and continue'):needs.length?
     t('查看 '+needs.length+' 张待确认页','Check '+needs.length+' uncertain '+(needs.length===1?'sheet':'s')):t('打开单页阅读','Start reading');
   $('trim').textContent=p.box?t('调整裁边 ✓','Crop set ✓'):t('裁边','Crop border');
   $('trim').disabled=p.mode==='skip';
   $('detected').textContent=t('建议位置 ','Suggested ')+pct(p.hint.cut)+'%';
   $('map').disabled=!items.length;
   film(reveal);layout();
   if(draw)paint();
 }
 function change(options,save=true){
   const row={...state(),...options,pending:false,confirmed:true};
   S.validate(row);if(save)remember();book.rows[current]=row;
   render();
 }
 function selectCut(value){
   const v=S.round(value/100);change({cut:v});
 }
 function setMode(mode){
   const p=state(),[lo,hi]=lineBounds(p);
   if(split({mode})&&!split(p)&&(p.cut<lo||p.cut>hi)){
     // The user may have cropped a full sheet past its previous divider.
     // Start inside the new box if possible, so the handle can be adjusted.
     change({mode,cut:S.round((lo+hi)/2)});
   }else change({mode});
 }
 function review(){
   if(state().pending)change({});
   const list=pending();
   if(list.length)setPage(list.find(i=>i>current)??list[0]);
   else toast(t('待确认页已核对完。','No flagged sheets left.'));
 }

 function focus(){
   dialog(sheet(current),'','wide');
   $('pane').append($('frame'));
   $('pane').insertAdjacentHTML('beforeend','<p class="hint">'+t('按住中线拖动，或用方向键微调。若要切换处理方式，请回到主页面。','Drag the line or use arrow keys. Change the mode in the main view.')+'</p>');
 }
 function map(){
   dialog(t('页码对照','Page map'),'<p class="hint">'+t('点一行回到对应的原件。CSV 的位置单位为磅，从已旋正的左上角量起。','Select a row to inspect that sheet. CSV coordinates are in points from the rotated top left.')+'</p>'+
     btn('csv',icon('download')+t('下载页码表 CSV','Save page map CSV'),'soft')+
     '<div class="map">'+items.map(v=>btn('locate','<b>'+totalTip(v.n)+'</b><span>'+sheet(v.source)+' · '+partTitle(v.side)+'</span>','',v.source)).join('')+'</div>');
 }
 const totalTip=n=>t('第 '+n+' 页','Page '+n);
 function batch(){
   dialog(t('批量设置','Apply to a range'),'<p class="hint">'+t('填写原件页码，可写 1-4,7,9。批量拆页使用当前分割百分比。旋转角度不变。','Use original sheet numbers such as 1-4,7,9. Batch splits use the current cut percentage. Rotations stay unchanged.')+'</p>'+
     '<label class="field">'+t('原件范围','Source sheets')+'<input id="range" value="'+(book.rows.length>1?'1-'+book.rows.length:'1')+'"></label>'+
     '<label class="field">'+t('处理方式','Action')+'<select id="batchMode">'+S.modes.concat(['auto']).map(m=>'<option value="'+m+'" '+(state().mode===m?'selected':'')+'>'+
       (m==='auto'?t('恢复每张的自动建议','Reset each to its suggestion'):label(m)+(split({mode:m})?' · '+pct(state().cut)+'%':''))+'</option>').join('')+'</select></label>'+
     '<label><input type="checkbox" id="batchTrim"> '+t('同时使用当前页的裁边比例','Also copy the current margins')+'</label>'+
     '<div class="actions">'+btn('applyBatch',t('批量应用','Apply'),'primary')+back()+'</div>');
 }
 function applyBatch(){
   const selected=S.range($('range').value,book.rows.length),mode=$('batchMode').value;
   const rows=book.rows.slice();
   for(const i of selected){
     const old=rows[i];
     const op=mode==='auto'?{...old.hint,confirmed:false}:{mode,pending:false,confirmed:true,...(split({mode})?{cut:state().cut}:{})};
     const v={...old,...op,box:$('batchTrim').checked?state().box:old.box};
     S.validate(v);rows[i]=v;
   }
   remember();book.rows=rows;close();render();
   toast(t('已更新 '+selected.length+' 张，可撤销。','Updated '+selected.length+' sheets. Undo is available.'));
 }
 const margins=box=>[box[0],box[1],1-box[2],1-box[3]];
 function cropView(){
   const v=Array.from($('trims').querySelectorAll('input'),el=>el.valueAsNumber/100);
   const [l,u,r,b]=v;
   const box=[l,u,1-r,1-b].map(S.round);
   const active=v.some(x=>x!==0);
   const row={...state(),box:active?box:undefined};S.validate(row);
   Object.assign($('trimRect').style,{left:pct(l)+'%',right:pct(r)+'%',top:pct(u)+'%',bottom:pct(b)+'%'});
   return row.box;
 }
 function setMargins(box){
   const v=margins(box);
   [...$('trims').querySelectorAll('input')].forEach((el,i)=>el.value=pct(v[i]));
   cropView();
 }
 function trim(){
   const p=state(),fields=[t('左','Left'),t('上','Top'),t('右','Right'),t('下','Bottom')];
   dialog(t('裁掉扫描边框','Trim the scan border'),
    '<div id="trimView" style="--aspect:'+p.w/p.h+'"><canvas id="trimImage"></canvas><div id="trimRect"></div></div>'+
    '<div id="trims">'+fields.map((text,i)=>'<label class="field">'+text+' %<input type="number" id="margin'+i+'" min="0" max="82" step=".1"></label>').join('')+'</div>'+
    '<div class="actions">'+btn('full',t('整张范围','Full sheet'))+
    (p.frame?btn('suggest',t('试用纸张边界','Try paper edges'),'soft'):'')+'</div>'+
    '<p class="hint">'+t('按整个页面宽高填百分比。请检查四边，别切掉字或图。可以在批量设置中把比例应用到其他页。','Use percentages of the whole sheet. Check the edges for missing text. Apply these margins to other sheets using the range tool.')+'</p>'+
    '<div class="actions">'+btn('applyTrim',t('确认裁边','Apply crop'),'primary')+back()+'</div>','trimDialog');
   const img=$('trimImage'),src=preview||$('original').firstElementChild;
   img.width=Math.round(1050*p.w/Math.max(p.w,p.h));img.height=Math.round(1050*p.h/Math.max(p.w,p.h));
   const copy=()=>{if(img.isConnected&&src.width&&src.height)img.getContext('2d').drawImage(src,0,0,img.width,img.height);};
   if(!preview&&!src.complete)src.addEventListener('load',copy,{once:true});else copy();
   setMargins(S.crop(p));
   $('trims').oninput=guard(cropView);
 }
 function save(){
   const n=pending().length,skips=book.rows.filter(x=>x.mode==='skip').length;
   const empty=book.rows.flatMap((p,i)=>p.mode!=='skip'&&p.hint.kind==='blank'?[i+1]:[]);
   dialog(t('导出阅读版 PDF','Export a reading PDF'),
    '<p><b>'+$('stats').textContent+'</b> · '+t('跳过 '+skips+' 张','Skipped sheets '+skips)+'</p>'+
    (n?'<p class="note">'+t('还有 '+n+' 张待确认，将按当前预览保留整张。','Still uncertain about '+n+' sheet(s). These will stay whole as previewed.')+'</p>':'')+
    (empty.length?'<label class="option note"><input type="checkbox" id="emptyOK"><span><b>'+t('确认原件中这些页确实接近空白','Confirm these sheets really are nearly blank')+'</b>'+empty.join(', ')+
      t('。超大图片也可能没有显示，导出前请对照原件。','. Large images can fail to display. Compare with the original first.')+'</span></label>':'')+
    '<label class="option"><input type="radio" name="format" value="source" checked><span><b>'+t('原内容版','Original content')+'</b>'+
      t('尽量保留原有矢量和文字。只裁显示范围，被裁掉的另一半可能仍能被搜索、复制或恢复。','Keep original vectors and text where possible. Clipped content may still be searchable, copied or recovered.')+'</span></label>'+
    '<label class="option"><input type="radio" name="format" value="image"><span><b>'+t('图像版','Image only')+'</b>'+
      t('把各页可见区域转成 JPEG。没有可搜索文字，画质和文件大小会改变。','Render only each visible panel as JPEG. Searchable text is lost. Quality and size change.')+'</span></label>'+
    '<p class="hint">'+t('批注、表单、链接、目录等不会随页迁移。此功能不能代替文档脱敏。请核对输出文件，原件保持不变。','Annotations, forms, links and bookmarks are not transferred. This is not a redaction tool. Check the export. The source stays unchanged.')+'</p>'+
    '<div class="actions">'+btn('download',icon('download')+t('下载 PDF','Save PDF'),'primary')+btn('csv',t('下载页码表','Page map CSV'))+back()+'</div>');
   if(empty.length){
     const b=$('pane').querySelector('[data-do="download"]');
     b.disabled=true;$('emptyOK').onchange=e=>{b.disabled=!e.target.checked;};
   }
 }
 function write(){
   const bitmap=$('pane').querySelector('input[name=format]:checked').value==='image';
   return running(async signal=>{
     const progressText={write:t('正在生成阅读页','Building pages'),save:t('正在保存…','Saving…'),verify:t('逐页复查尺寸','Checking page sizes')};
     const tick=(key,i,n)=>progress(progressText[key],i,n);
     tick('write',0,items.length);
     const blob=await D.write(book,items,bitmap,tick,signal);
     if(signal.aborted)return;
     download('CampusKit-read-'+(bitmap?'image':'original')+'.pdf',blob,'application/pdf');
     toast(t('已复查页数和尺寸。请打开文件核对分割位置。','Count and page sizes checked. Verify each split in your file.'));
   });
 }

 async function readPage(i,keepZoom=true){
   if(!Number.isInteger(i)||i<0||i>=items.length)return;
   at=i;
   const item=items[at],el=$('sheet'),frame=$('pageFrame');
   if(!keepZoom)zoom=1;
   $('back').disabled=at===0;$('ahead').disabled=at===items.length-1;
   $('jump').max=items.length;$('jump').value=item.n;
   $('total').textContent='/ '+items.length;
   $('from').textContent=sheet(item.source)+' · '+partTitle(item.side);
   $('zoom').textContent=zoom+'×';
   $('reader').classList.toggle('rightFirst',rtl);
   $('back').textContent=rtl?'›':'‹';$('ahead').textContent=rtl?'‹':'›';
   reading?.abort();
   const ctrl=reading=new AbortController();
   const prior=el.querySelector('canvas');D.free(prior);
   el.textContent=t('正在绘制…','Drawing…');
   el.style.setProperty('--aspect',String(item.width/item.height));
   el.style.setProperty('--zoom',zoom);
   frame.scrollTop=0;frame.scrollLeft=0;
   try{
     const canvas=await D.show(book.doc,item.source,item.turn,item,zoom===1?1840:2880,ctrl.signal);
     if(ctrl.signal.aborted){D.free(canvas);return;}
     canvas.setAttribute('aria-label',$('from').textContent);
     el.replaceChildren(canvas);frame.scrollTop=0;frame.scrollLeft=0;
   }catch(e){
     if(!ctrl.signal.aborted)el.textContent=W.reason(e);
   }
 }
 function read(){
   const first=items.findIndex(v=>v.source>=current);
   $('bookTitle').textContent=t('单页阅读','Read pages');
   $('reader').showModal();$('pageFrame').focus();
   readPage(first===-1?items.length-1:first,false);
 }
 $('exit').onclick=()=>$('reader').close();
 $('reader').onclose=()=>{
   reading?.abort();slide=null;D.free($('sheet').querySelector('canvas'));$('sheet').replaceChildren();
   if(items[at])setPage(items[at].source);
 };
 $('reader').onkeydown=e=>{
   if(e.target===$('jump')||e.ctrlKey||e.altKey||e.metaKey)return;
   if(e.key==='ArrowRight'||e.key==='ArrowLeft'){
     e.preventDefault();readPage(at+((e.key==='ArrowRight')!==rtl?1:-1));
   }
 };
 $('jump').onchange=()=>{
   const n=$('jump').valueAsNumber;
   if(Number.isInteger(n)&&n>=1&&n<=items.length)readPage(n-1);else $('jump').value=at+1;
 };
 $('jump').onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();$('jump').blur();}};
 $('zoom').onclick=()=>{zoom=zoom===1?1.5:zoom===1.5?2:1;readPage(at);};
 $('back').onclick=()=>readPage(at-1);
 $('ahead').onclick=()=>readPage(at+1);
 const frame=$('pageFrame');
 frame.addEventListener('touchstart',e=>{slide=e.touches.length===1&&zoom===1?e.touches[0]:null;},{passive:true});
 frame.addEventListener('touchend',e=>{
   if(!slide||e.touches.length||zoom!==1||!e.changedTouches.length)return;
   const dx=e.changedTouches[0].clientX-slide.clientX,dy=e.changedTouches[0].clientY-slide.clientY;slide=null;
   if(Math.abs(dx)>52&&Math.abs(dx)>2*Math.abs(dy))readPage(at+((dx<0)!==rtl?1:-1));
 },{passive:true});
 frame.addEventListener('touchcancel',()=>{slide=null;},{passive:true});

 const handle=$('split');
 const moved=(ev)=>{
   if(ev.pointerId!==drag?.id)return;
   const [lo,hi]=lineBounds(state());
   const cut=S.round(S.clamp(drag.cut+(ev.clientX-drag.start)/drag.width,lo,hi));
   if(Math.abs(cut-drag.cut)>.0001)drag.moved=true;
   layout({...state(),cut});drag.last=cut;
 };
 handle.onpointerdown=e=>{
   if(drag||e.button!==0||job)return;
   drag={id:e.pointerId,start:e.clientX,cut:state().cut,width:$('preview').getBoundingClientRect().width};
   handle.setPointerCapture(e.pointerId);
 };
 handle.onpointermove=moved;
 function stopDrag(e){
   if(e.pointerId!==drag?.id)return;
   const {moved,last}=drag;drag=null;
   if(moved&&e.type==='pointerup')change({cut:last});else layout();
 }
 for(const k of ['pointerup','pointercancel','lostpointercapture'])handle.addEventListener(k,stopDrag);
 handle.onkeydown=e=>{
   if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;
   e.preventDefault();
   const [lo,hi]=lineBounds(state()),step=e.shiftKey ? .01 : .001;
   const value=e.key==='Home'?lo:e.key==='End'?hi:state().cut+(e.key==='ArrowLeft'?-step:step);
   change({cut:S.round(S.clamp(value,lo,hi))});
 };
 function guard(fn){
   return e=>{
     if(job)return;
     try{failure('');fn(e);}
     catch(err){failure(W.reason(err));}
   };
 }
 $('percent').onchange=guard(()=>{
   try{selectCut($('percent').valueAsNumber);}
   catch(e){layout();throw e;}
 });
 $('percent').onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();$('percent').blur();}};
 $('line').oninput=guard(()=>{
   if(!moving){remember();moving=true;}
   const cut=S.round($('line').valueAsNumber/100);
   change({cut},false);
 });
 $('line').onchange=$('line').onblur=()=>{moving=false;};
 $('center').onclick=guard(()=>change({cut:.5}));
 $('detected').onclick=guard(()=>change({cut:state().hint.cut}));
 $('order').onchange=guard(()=>{remember();rtl=$('order').value==='rtl';render();});
 $('review').onclick=guard(()=>pending().length?review():read());
 $('trim').onclick=guard(trim);
 $('batch').onclick=guard(batch);
 $('focus').onclick=focus;
 $('read').onclick=read;
 $('output').onclick=save;
 $('map').onclick=map;
 $('help').onclick=()=>dialog(t('使用说明','Guide'),W.guide(),'help');
 $('prev').onclick=()=>setPage(current-1);
 $('next').onclick=()=>setPage(current+1);
 $('ccw').onclick=()=>rotate(-90);
 $('cw').onclick=()=>rotate(90);
 $('undo').onclick=guard(()=>{
   const v=last.pop();if(!v)return;
   book.rows=v.rows;current=v.current;rtl=v.rtl;render(true,true);
 });
 $('close').onclick=close;
 $('language').onclick=()=>{W.toggle();failure('');render();};
 $('sample').onclick=()=>open();
 $('choose').onclick=()=>{$('file').value='';$('file').click();};
 $('file').onchange=()=>{const f=$('file').files[0];if(f)open(f);};
 $('cancel').onclick=()=>job?.abort();
 window.addEventListener('dragover',e=>e.preventDefault());
 window.addEventListener('drop',e=>{
   e.preventDefault();
   if(job||$('reader').open||$('box').open)return;
   const fs=e.dataTransfer.files;
   if(fs.length===1)open(fs[0]);else failure(W.reason({code:'file'}));
 });
 document.addEventListener('click',e=>{
   const b=e.target.closest('button[data-do]');
   if(!b||b.disabled||job)return;
   const v=b.dataset.value;
   guard(()=>{
     switch(b.dataset.do){
       case 'close':close();break;
       case 'mode':setMode(v);break;
       case 'goto':setPage(Number(v));break;
       case 'locate':close();setPage(Number(v));break;
       case 'applyBatch':applyBatch();break;
       case 'applyTrim':change({box:cropView()});close();break;
       case 'full':setMargins([0,0,1,1]);break;
       case 'suggest':setMargins(state().frame);break;
       case 'download':write();break;
       case 'csv':download('CampusKit-page-map.csv',S.csv(items),'text/csv;charset=utf-8');break;
     }
   })();
 });
 W.header();open();
})();
