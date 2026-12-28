'use strict';
(()=>{
 const {$,h,icon,toast,download}=Kit,W=StackWords,{t}=W,S=StackTable,A=StackPhotos,P=CardPackage;
 const dlg=$('modal'),busyBox=$('wait');
 const words=(id,s)=>$(id).textContent=s;
 const show=(id,v)=>$(id).hidden=!v;
 const note=(id,s)=>{words(id,s);show(id,!!s);};
 const warning=s=>note('warning',s);
 let entries=[],catalog=A.pool(),notes=[],audit=null,chosen=0,editing=false,answer=false,dirty=false,demo=false;
 let busy=false,controller=null,visible=[],offset=0,urls=new Map(),sqlite=null;
 const current=()=>entries[chosen];
 const batch=40;
 const changed=()=>{dirty=true;demo=false;show('demo',false);};
 const line=n=>t('第 ','Row ')+n+t(' 行','');
 function url(name){
   if(!urls.has(name))urls.set(name,URL.createObjectURL(catalog.media.get(name)));
   return urls.get(name);
 }
 function open(title,body){
   words('heading',title);$('body').innerHTML=body;
   dlg.classList.remove('photo');warning('');
   if(!dlg.open)dlg.showModal();
   dlg.scrollTop=0;
 }
 dlg.onclose=()=>{$('body').replaceChildren();warning('');};
 $('close').onclick=()=>dlg.close();
 function replace(action){
   if(!dirty)return action();
   open(t('替换当前卡片？','Replace these cards?'),
    '<p>'+t('当前的编辑还没导出。继续会清空这些内容。','Your edits have not been exported. Continuing discards them.')+'</p>'+
    '<div class="actions"><button id="stay">'+t('保留','Keep cards')+'</button><button class="danger" id="yes">'+t('继续替换','Replace')+'</button></div>');
   $('stay').onclick=()=>dlg.close();$('yes').onclick=()=>action();$('stay').focus();
 }
 async function run(title,task,after,fallback='read'){
   if(busy)return;
   busy=true;controller=new AbortController();
   const signal=controller.signal;
   warning('');note('notice','');
   const progress=(i,n)=>{
     $('meter').max=n;$('meter').value=i;
     words('activity',title+' · '+i+' / '+n);
   };
   words('activity',title);$('meter').removeAttribute('value');
   busyBox.showModal();
   let value,ok=false;
   try{
     value=await task(signal,progress);
     ok=!signal.aborted;
   }catch(e){
     if(!signal.aborted&&e.message!=='cancel'){
       const m=W.msg(e.message,fallback);
       if(dlg.open)warning(m);else note('notice',m);
     }
   }finally{
     busyBox.close();busy=false;controller=null;
   }
   if(ok)after(value);
 }
 $('cancel').onclick=()=>controller?.abort();
 busyBox.oncancel=e=>{e.preventDefault();controller?.abort();};
 function install(result){
   if(dlg.open)dlg.close();
   for(const u of urls.values())URL.revokeObjectURL(u);
   urls.clear();
   ({rows:entries,catalog,notes=[]}=result);
   demo=!!result.demo;dirty=!demo;
   $('name').value=result.name||'';
   $('filter').value='all';$('search').value='';offset=0;
   const check=S.audit(entries,catalog.media).problems.findIndex(p=>p.size);
   chosen=Math.max(check,0);editing=!!result.edit;answer=false;
   $('work').setAttribute('aria-busy','false');refresh(true);
   if(!result.name&&!editing)$('name').focus({preventScroll:true});
 }
 const imports=stackImport({open,run,install,warning,dirty:()=>dirty});
 $('fromTable').onclick=imports.table;
 $('fromMask').onclick=imports.mask;
 $('fresh').onclick=()=>replace(()=>install({catalog:A.pool(),rows:[S.blank()],edit:true}));
 const sample=()=>run(t('打开示例','Loading example'),StackSample.example,install);
 $('again').onclick=()=>replace(sample);
 $('help').onclick=$('tips').onclick=()=>open(t('口袋卡包使用说明','Using Flashcard Pack'),W.help());
 $('drafts').onclick=()=>{
   open(t('存取草稿','Local draft'),
     '<p>'+t('要下次接着改，请下载 ZIP 草稿。里面有全部卡片，包括跳过的卡、题号、未匹配的图片名和已经配上的图片。请自己保管。','Download a ZIP to edit later. It includes skipped cards, IDs, unresolved filenames and all attached pictures. Keep it private.')+'</p>'+
     '<button class="primary" id="saveDraft">'+t('下载可编辑草稿','Download draft ZIP')+'</button><hr class="rule">'+
     '<label class="field">'+t('打开原样保存的 ZIP 草稿','Choose a saved draft ZIP')+'<input type="file" id="draftFile" accept=".zip"></label>'+
     '<div class="hint">'+t('打开后会替换本页所有卡片。导入 Anki 请用 .apkg。','Opening replaces every card on this page. Use .apkg for Anki.')+'</div>'+
     '<button id="openDraft" disabled>'+t('替换为草稿内容','Replace with draft')+'</button>');
   $('saveDraft').onclick=()=>run(t('保存草稿','Saving draft'),(signal,progress)=>
     StackDraft.save($('name').value,entries,catalog.media,(i,n)=>{if(signal.aborted)throw Error('cancel');progress(i,n);}),blob=>{
       download('CampusKit-Flashcards.zip',blob,'application/zip');dirty=false;dlg.close();
     },'draft');
   $('draftFile').onchange=()=>$('openDraft').disabled=!$('draftFile').files[0];
   $('openDraft').onclick=()=>run(t('读取草稿','Opening draft'),(signal,progress)=>
     StackDraft.read($('draftFile').files[0],signal,progress),copy=>{install(copy);dirty=false;},'draft');
 };
 function chrome(){
   W.translate();words('identity',W.identity());
   $('search').placeholder=t('搜题面、答案、标签','Find a card');
   $('name').placeholder=t('输入专用牌组名','Choose a deck name');
   $('fromTable').innerHTML=icon('upload')+t('导入表格','Import table');
   $('pack').innerHTML=icon('download')+t('导出 .apkg','Save .apkg');
 }
 $('language').onclick=()=>{
   W.change();chrome();note('notice','');
   if(demo)sample();else refresh(true);
 };
 function summary(){
   audit=S.audit(entries,catalog.media);
   const {rows,count,images,ready,limit}=audit;
   words('counts',t(rows.length+' 张卡 · '+images.size+' 张图',rows.length+' cards · '+images.size+' images'));
   words('issues',count?t(count+' 待核对',count+' to check'):t('无待核对项','No issues'));
   $('issues').classList.toggle('warn',!!count);$('issues').disabled=!count;
   const name=P.deckName($('name').value);
   const valid=P.validName(name);
   $('name').setAttribute('aria-invalid',String(!!name&&!valid));
   note('limit',limit?W.msg(limit):name&&!valid?W.msg('name'):!rows.length?t('请至少选中一张卡。','Include at least one card.'):'');
   $('pack').disabled=!ready||!valid;
   show('demo',demo);
   note('results',notes.map(([z,e,v])=>t(z,e)+' '+v).join(' · '));
 }
 function list(follow=false){
   const q=S.base($('search').value),filter=$('filter').value;
   visible=[];
   for(const [i,r] of entries.entries()){
     if(filter==='in'&&r.exclude||filter==='out'&&!r.exclude||filter==='check'&&!audit.problems[i].size)continue;
     if(q&&![r.id,r.front,r.back,r.tags,r.source].some(v=>S.base(v).includes(q)))continue;
     visible.push(i);
   }
   const position=visible.indexOf(chosen);
   if(follow&&position>=0)offset=Math.floor(position/batch)*batch;
   if(offset>=visible.length)offset=0;
   const subset=visible.slice(offset,offset+batch),scroller=$('list');
   const top=scroller.scrollTop;
   scroller.innerHTML=subset.map(i=>{
     const r=entries[i],problem=audit.problems[i].size;
     const prompt=r.front.trim()||(r.frontImage?t('图片题','Image prompt'):t('未填题面','Untitled'));
     const meta=r.id||r.source||(r.line?line(r.line):'');
     return '<button class="item" data-index="'+i+'" aria-current="'+(i===chosen)+'"><span class="num">'+String(i+1).padStart(2,'0')+
       '</span><span class="entry"><b>'+h(prompt.slice(0,125))+'</b><small>'+h(meta.slice(0,48))+
       (r.frontImage||r.backImage?' · '+t('带图','Image'):'')+'</small></span>'+
       (r.exclude?'<span class="skip">'+t('跳过','Skip')+'</span>':problem?'<span class="warn" aria-label="'+t('待核对','Check')+'">!</span>':icon('check',15))+'</button>';
   }).join('')||'<p class="hint">'+t('没有匹配项。','No matching cards.')+'</p>';
   scroller.scrollTop=top;
   const item=scroller.querySelector('[aria-current=true]');
   if(item&&follow){
     const rect=item.getBoundingClientRect(),bounds=scroller.getBoundingClientRect();
     if(rect.top<bounds.top||rect.bottom>bounds.bottom)scroller.scrollTop+=rect.top-bounds.top-8;
   }
   show('paging',visible.length>batch);
   $('prevList').disabled=!offset;$('nextList').disabled=offset+batch>=visible.length;
   words('range',(offset+1)+'–'+(offset+subset.length)+' / '+visible.length);
   const include=visible.some(i=>entries[i].exclude);
   words('selected',t('当前 ','Showing ')+visible.length+t(' 张',''));
   words('bulk',include?t('选中筛选结果','Include results'):t('跳过筛选结果','Skip results'));
   $('bulk').disabled=!visible.length;
 }
 function detail(){
   const r=current(),issues=[...audit.problems[chosen]];
   words('position',(chosen+1)+' / '+entries.length);
   $('prev').disabled=chosen===0;$('next').disabled=chosen===entries.length-1;
   for(const id of ['edit','view'])$(id).setAttribute('aria-pressed',String(editing===(id==='edit')));
   show('frontView',!editing);show('editor',editing);
   $('keep').checked=!r.exclude;
   words('origin',r.line?line(r.line):'');
   note('problems',r.exclude?t('本张已跳过，不会导出。','This card will be skipped.'):issues.map(k=>W.msg(k)).join(' '));
   show('acceptRow',!!r.checks.length&&!r.exclude);
   if(r.checks.length){
     const names=[r.frontPicture,r.backPicture].filter(Boolean).map(p=>ExamSheet.colName(p.col)+p.line);
     words('acceptDetail',names.join(' / ')+(names.length?' · ':'')+
       (r.accept?t('已核对','Checked'):t('查看两面，必要时点编辑','Check both sides. Edit if needed.')));
     words('accept',r.accept?t('撤销确认','Undo check'):t('已核对本题','Mark checked'));
   }
   if(!editing)preview();
 }
 function zoom(name){
   open(t('查看配图','View picture'),'<div class="scroll"><img src="'+url(name)+'" alt="'+t('配图','Card image')+'"></div>'+
     '<button id="actual">'+t('原始像素 / 适合窗口','Actual pixels / fit')+'</button>');
   dlg.classList.add('photo');$('actual').onclick=()=>$('body').querySelector('img').classList.toggle('actual');
 }
 function preview(){
   const r=current();
   words('face',answer?t('答案','Answer'):t('题面','Question'));
   words('mark',r.id);words('question',r.front);words('answer',r.back);words('cite',r.source);
   for(const side of ['front','back']){
     const name=r[side+'Image'],b=$(side+'Picture');
     b.hidden=!name;b.replaceChildren();
     if(name){
       const el=new Image();el.src=url(name);el.alt=t('放大','Enlarge ')+W.title(side+'Image');
       b.append(el);b.onclick=()=>zoom(name);
     }else b.onclick=null;
   }
   show('solution',answer);
   $('labels').innerHTML=S.tagList(r.tags).slice(0,8).map(s=>'<small>'+h(s)+'</small>').join('');
   words('flip',answer?t('收起答案','Hide answer'):t('看答案','Show answer'));
   $('flip').setAttribute('aria-expanded',String(answer));
 }
 function pictureEditor(side){
   const r=current(),name=r[side+'Image'],missing=r.need[side];
   const label=W.title(side+'Image');
   return '<div class="attach">'+
     (name?'<button class="thumb" id="zoom-'+side+'"><img src="'+url(name)+'" alt="'+h(label)+'"></button>':'')+
     '<div class="grow">'+(missing?'<small class="danger">'+h(label+' · '+missing)+'</small>':'')+
     '<div class="actions"><button id="pick-'+side+'">'+(name?t('换图','Replace'):t('加图','Attach'))+'</button>'+
     '<input type="file" id="local-'+side+'" accept="image/png,image/jpeg,image/webp" hidden>'+
     (catalog.choices.length?'<button id="select-'+side+'">'+t('图库','Choose')+'</button>':'')+
     (name||missing?'<button class="link danger" id="clear-'+side+'">'+t('移除','Clear')+'</button>':'')+'</div></div></div>';
 }
 function choose(side){
   const choices=catalog.choices;
   open(W.title(side+'Image'),'<p class="hint">'+t('选择工作表坐标或本机图片。','Choose by cell address or local image.')+'</p><div class="images" id="images"></div>');
   let cursor=0;
   function more(){
     $('more')?.remove();
     const end=Math.min(cursor+36,choices.length);
     for(;cursor<end;cursor++){
       const {name,label}=choices[cursor],b=document.createElement('button');
       b.innerHTML='<img loading="lazy" src="'+url(name)+'" alt=""><span>'+h(label)+'</span>';
       b.onclick=()=>{dlg.close();setImage(side,name);};$('images').append(b);
     }
     if(cursor<choices.length){
       const b=document.createElement('button');b.id='more';b.textContent=t('更多','More');b.onclick=more;$('body').append(b);
     }
   }
   more();
 }
 function setImage(side,name){
   const r=current();
   r[side+'Image']=name;r.need[side]='';r.accept=false;
   r[side+'Picture']=null;
   changed();refresh();
 }
 function editor(){
   const r=current();
   const field=k=>'<label class="field">'+W.title(k)+'<input id="f-'+k+'" autocomplete="off" maxlength="'+(k==='id'?128:12000)+'"></label>';
   $('editor').innerHTML='<div class="pair">'+['front','back'].map(k=>'<div><label class="field">'+W.title(k)+
     '<textarea rows="4" maxlength="12000" id="f-'+k+'"></textarea></label>'+pictureEditor(k)+'</div>').join('')+
     '</div><div class="pair">'+field('id')+field('tags')+'</div>'+field('source')+
     '<p class="hint">'+t('题号建议在同一牌组内保持唯一。标签用空格分开。题图和答案图各一张。','Keep IDs unique in this deck. Separate tags with spaces. One image per side.')+'</p>'+
     '<button class="soft" id="done">'+t('回到预览','Preview card')+'</button>';
   for(const k of ['front','back','id','tags','source']){
     const el=$('f-'+k);el.value=r[k];
     el.oninput=()=>{r[k]=el.value;changed();summary();list();detail();};
   }
   $('done').onclick=()=>$('view').click();
   for(const side of ['front','back']){
     const local=$('local-'+side);
     $('pick-'+side).onclick=()=>local.click();
     local.onchange=()=>{
       const file=local.files[0];local.value='';
       if(!file)return;
       run(t('读取图片','Loading image'),async signal=>catalog.add(await A.encode(file,signal),file.name,signal),name=>setImage(side,name));
     };
     if($('zoom-'+side))$('zoom-'+side).onclick=()=>zoom(r[side+'Image']);
     if($('select-'+side))$('select-'+side).onclick=()=>choose(side);
     if($('clear-'+side))$('clear-'+side).onclick=()=>setImage(side,'');
   }
 }
 function refresh(follow=false){
   summary();list(follow);detail();
   if(editing)editor();else $('editor').replaceChildren();
   $('add').disabled=entries.length>=2000;
 }
 function select(i,edit=false,scroll=false){
   if(i<0||i>=entries.length)return;
   chosen=i;answer=false;editing=edit;
   refresh(true);
   if(scroll&&matchMedia('(max-width:800px)').matches)$('desk').scrollIntoView({block:'start'});
 }
 $('name').oninput=()=>{changed();summary();};
 $('name').onchange=()=>{$('name').value=P.deckName($('name').value);summary();};
 $('list').onclick=e=>{
   const item=e.target.closest('button[data-index]');
   if(item)select(Number(item.dataset.index),false,true);
 };
 $('search').oninput=$('filter').onchange=()=>{offset=0;list();};
 $('nextList').onclick=()=>{offset+=batch;list();$('list').scrollTop=0;};
 $('prevList').onclick=()=>{offset=Math.max(0,offset-batch);list();$('list').scrollTop=0;};
 $('prev').onclick=()=>select(chosen-1,editing);
 $('next').onclick=()=>select(chosen+1,editing);
 $('edit').onclick=()=>{editing=true;refresh();};
 $('view').onclick=()=>{editing=false;answer=false;refresh();};
 $('flip').onclick=()=>{answer=!answer;preview();};
 $('keep').onchange=()=>{current().exclude=!$('keep').checked;changed();refresh();};
 $('issues').onclick=()=>{
   $('search').value='';$('filter').value='check';
   select(audit.problems.findIndex(p=>p.size),false,true);
 };
 $('accept').onclick=()=>{
   current().accept=!current().accept;changed();refresh();
 };
 $('bulk').onclick=()=>{
   const exclude=!visible.some(i=>entries[i].exclude);
   for(const i of visible)entries[i].exclude=exclude;
   changed();refresh();
 };
 $('swap').onclick=()=>{
   const r=current();
   for(const suffix of ['','Image','Picture']){
     const f='front'+suffix,b='back'+suffix;
     [r[f],r[b]]=[r[b],r[f]];
   }
   [r.need.front,r.need.back]=[r.need.back,r.need.front];
   changed();answer=false;refresh();
 };
 $('add').onclick=()=>{
   if(entries.length>=2000)return;
   entries.push(S.blank());changed();$('search').value='';$('filter').value='all';
   select(entries.length-1,true,true);$('f-front').focus();
 };
 $('pack').onclick=()=>{
   const name=P.deckName($('name').value);
   summary();
   if(!audit.ready||!P.validName(name))return;
   run(t('打包 Anki 卡片','Preparing package'),async(signal,progress)=>{
     sqlite??=await initSqlJs();
     if(signal.aborted)throw Error('cancel');
     return P.archive({sqlite,namespace:name,name,rows:audit.rows,media:catalog.media,
       progress:(i,n)=>{if(signal.aborted)throw Error('cancel');progress(i,n);}});
   },blob=>{
     download('CampusKit-'+name.replace(/[\\/?*|]/g,'-').slice(0,54)+'.apkg',blob,'application/octet-stream');
     dirty=false;
     toast(t('已生成卡包。请在 Anki 中导入。','Deck ready. Open it in Anki.'));
   },'export');
 };
 document.addEventListener('keydown',e=>{
   if(busy||dlg.open||editing||e.shiftKey||e.ctrlKey||e.metaKey||e.altKey||/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName))return;
   if(e.key==='ArrowRight'||e.key==='ArrowLeft'){
     e.preventDefault();select(chosen+(e.key==='ArrowRight'?1:-1));
   }else if(e.key===' '&&e.target===document.body){e.preventDefault();$('flip').click();}
 });
 window.addEventListener('beforeunload',e=>{if(dirty){e.preventDefault();e.returnValue=true;}});
 chrome();sample();
})();
