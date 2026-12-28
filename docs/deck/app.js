'use strict';
(()=>{
 const {$,h,pad,icon,download,copy,toast}=Kit,W=DeckWords,{t,page}=W,S=DeckSummary;
 const term=k=>S.term(k,t),amt=(n,one,many=one+'s')=>n+' '+(n===1?one:many);
 const bytes=n=>n<1024?n+' B':n<1048576?(n/1024).toFixed(1)+' KiB':(n/1048576).toFixed(1)+' MiB';
 const num=(n,cn,en)=>t(n+' '+cn,amt(n,en));
 const btn=(k,label,css='',data='')=>'<button type="button" class="'+css+'" data-do="'+k+'" data-key="'+data+'">'+label+'</button>';
 const clean=name=>String(name).replace(/[\p{Cc}\p{Cf}]/gu,'').slice(0,160);
 const tag=(k,show=term(k))=>'<span class="tag '+k+'">'+h(show)+'</span>';
 const titleOf=s=>s.title?'<bdi>'+h(clean(s.title))+'</bdi>':t('未命名页','Untitled slide');
 const fields=['all','external','private','todo'];
 const perPage=10;
 let original,current,d,packed,demo=false,busy=false,mode='all',cursor=0,fileStart=0,target=null,url=null;
 let checks=new Set(),previousChecks=new Set(),selected=new Map(),items=new Map();
 const isCopy=()=>!!packed&&current===packed.output;
 function notify(msg){
   $('problem').textContent=msg;$('problem').hidden=!msg;
   if(msg)$('problem').scrollIntoView({block:'nearest'});
 }
 function lock(on){
   busy=on;
   for(const k of ['work','open','sample','checklist','language'])$(k).inert=on;
   $('checklist').disabled=!current;
   $('status').hidden=!on;
   if(!on)$('status').textContent='';
 }
 function progress(label){
   return (i,n)=>{$('status').textContent=label+' · '+i+' / '+n;};
 }
 const identify=()=>demo?t('教室试播示例','Classroom demo'):clean(original.zip.file.name);
 function use(r,remember=new Set()){
   current=r;d=S.describe(r);items=new Map(r.items.map(i=>[i.key,i]));
   checks=remember;mode='all';fileStart=0;cursor=0;
   paint();
 }
 async function open(file,example=false){
   if(busy||!file)return;
   notify('');lock(true);$('status').textContent=t('正在读取演示稿','Opening presentation');
   try{
     DeckPackage.check(/\.pptx$/i.test(file.name),'pptx');
     const r=await DeckInspect.analyze(file,progress(t('核对幻灯片','Checking slides')));
     demo=example;original=r;selected.clear();packed=null;target=null;previousChecks=new Set();
     use(original);
   }catch(e){notify(W.reason(e)+(current?t(' 下方仍是上一份报告。',' The previous report is still shown.'):''));}
   finally{lock(false);}
 }
 function diagram(n){
   return '<div class="figure '+(n?'loose':'packed')+'" aria-hidden="true"><div class="paper"><i></i><b></b><b></b><em>PPTX</em></div>'+
    '<div class="wire"><i></i><strong>'+(n?'!':icon('check',16))+'</strong><i></i></div>'+
    '<div class="movie">'+(n&&d.local[0].kind==='image'?icon('grids',24):'<svg width="28" height="28" viewBox="0 0 28 28"><path fill="currentColor" d="M8 3v22l17-11z"/></svg>')+
    '<small>'+h((d.local[0]?.suffix||t('素材','MEDIA')).toUpperCase())+'</small></div></div>';
 }
 function summary(){
   const n=d.paths;
   const headline=n?t('有 '+n+' 个文件依赖原电脑',amt(n,'local link')+' to check'):
     d.missing.length?t('有内部引用缺失','Missing internal references'):
     isCopy()?t('已补入 '+packed.added+' 个素材',amt(packed.added,'file')+' embedded'):t('未发现本机外链','No local slide links found');
   const localPages=[...new Set(d.local.map(i=>i.slide))];
   const line=n?t('第 '+S.ranges([...new Set(d.local.map(i=>i.slide))])+' 页指向本机。只拷演示稿，换台电脑可能打不开素材。',
       (localPages.length===1?page(localPages[0])+' refers':'Slides '+S.ranges(localPages)+' refer')+' to local files. Copying only the deck can leave them behind.'):
     d.missing.length?t('在原软件里核对缺失项，重新插入后再试。','Check missing parts in the original app and reinsert them.'):
     t('幻灯片内的引用已查完。请在目标电脑核对字体、画面和声音。','Slide references checked. Test fonts, picture and sound on the target computer.');
   const stats=[
     [current.slides.length,t('演示页','Slides')],
     [d.saved,t('内嵌素材','In file')],
     [d.missing.length,t('内部缺失','Missing')],
     [d.links,t('其他外链','Other links')]
   ];
   $('summary').innerHTML='<div class="overview"><div class="grow"><div class="filename">'+icon('grids',15)+'<bdi>'+h(identify())+'</bdi><span>· '+bytes(current.zip.file.size)+'</span></div>'+
      '<h2>'+headline+'</h2><p>'+line+'</p></div>'+diagram(n)+'</div><div class="metrics">'+stats.map(([v,k])=>'<div><strong>'+v+'</strong><span>'+k+'</span></div>').join('')+'</div>';
 }
 function follow(){
   const rows=[
     ['fonts',t('字体候选','Fonts'),t(d.fonts.length+' 种',amt(d.fonts.length,'family','families'))],
     ['notes',t('有讲者备注','Speaker notes'),num(d.notes,'页','slide')],
     ['hidden',t('放映时隐藏','Hidden'),num(d.hidden,'页','slide')],
     ['comments',t('带批注','Comments'),num(d.comments,'页','slide')]
   ];
   $('follow').innerHTML='<div class="between"><h2>'+t('上台前再看一眼','Before you present')+'</h2>'+icon('info',18)+'</div>'+
    rows.map(([k,l,v])=>btn(k,'<span>'+l+'</span><b>'+v+icon('right',15)+'</b>','review')).join('')+
    '<small>'+t('点开看页码。修复副本会保留这些内容。','View slide numbers. These items stay in the copy.')+'</small>';
 }

 function fileRow(i){
   const f=selected.get(i.key);
   const label=i.name||term(i.kind);
   const choices=f?btn('view',t('预览','Preview'),'soft',i.key)+btn('remove',t('撤下','Unselect'),'link',i.key):
     !i.canFix?tag('manual',t('需手动处理','Manual check')):
     demo?btn('demoClip',icon('plus',16)+t('补上示例视频','Add sample video'),'primary',i.key):btn('choose',t('选原文件','Choose file'),'soft',i.key);
   return '<div class="asset '+(f?'isReady':'')+'"><div class="row"><span class="pg">'+pad(i.slide)+'</span><div class="grow"><h3><bdi>'+h(label)+'</bdi></h3><div class="hint">'+
    term(i.kind)+' · '+(f?'<b>'+t('已选','Selected')+' <bdi>'+h(clean(f.name))+'</bdi> · '+bytes(f.size)+'</b>':page(i.slide)+' · '+t(i.ids.length+' 条引用',amt(i.ids.length,'reference')))+
    '</div></div></div><div class="actions">'+btn('detail',t('详情','Details'),'link',i.key)+choices+'</div></div>';
 }
 function extern(){
   const box=$('extern');
   const group=[...d.local,...d.missing,...d.external];
   const can=d.fixable.length>0&&!isCopy();
   const top=t('随稿素材','Linked files');
   const desc=can&&demo?t('同一段视频有两条引用，只需补一次。','One video has two references. Add it once.'):can?t('逐项补回原文件，或按文件名批量匹配。','Assign local files or match them by filename.'):
     isCopy()?t('此处为副本复查结果。如需调整，请返回原件。','This is the checked copy. Return to the original to make changes.'):
     group.length?t('在原软件中核对这些引用，必要时重新插入。','Inspect these links in the source app and reinsert if needed.'):
     t('未发现幻灯片上的外链或缺失引用。','No external or missing slide references found.');
   let out='<div class="between wrap assetHeading"><div><h2>'+top+'</h2><p class="hint">'+desc+'</p></div>'+
     (can&&!demo?btn('match',icon('plus',15)+t('批量选素材','Match files'),'soft'):'')+'</div>';

   if(current.other.length)out+='<div class="note">'+t('另外在页面之外发现 '+current.other.length+' 条外链。请手动检查母版、图表和备注。',
     'Found '+current.other.length+' external references outside slides. Check masters, charts and notes separately.')+
     btn('other',t('看分类','See types'),'link')+'</div>';
   if(d.missing.length)out+='<div class="error">'+t('原稿里有缺失引用。这里不能找回包内缺失的内容，补入外部文件后仍需手动检查。',
     'There are missing internal references. Adding external files will not recover missing parts.')+'</div>';
   const start=fileStart,subset=group.slice(start,start+perPage);
   out+=subset.map(i=>i.where==='local'&&!isCopy()?fileRow(i):
     '<div class="asset"><div class="row"><span class="pg">'+pad(i.slide)+'</span><div><h3>'+term(i.kind)+'</h3><small>'+page(i.slide)+' · '+term(i.where)+'</small></div></div>'+btn('detail',t('详情','Details'),'link',i.key)+'</div>').join('');
   if(group.length>perPage)out+='<div class="pages between wrap">'+paging(group.length,start,'batch')+'</div>';
   if(can&&selected.size){
     const count=new Set(selected.values()).size;
     out+='<div class="chosen between wrap"><p><strong>'+t('已选 '+count+' 个文件，覆盖 '+selected.size+' 项','Selected '+amt(count,'file')+' for '+amt(selected.size,'item'))+
       '</strong><br><small>'+t('确认内容无误再生成。未选的外链会保留。','Confirm the content. Unselected links remain.')+'</small></p>'+
       btn('build',icon('check',17)+t('生成修复副本','Make a copy'),'primary')+'</div>';
   }
   box.innerHTML=out;
 }
 function handover(){
   $('handover').hidden=!isCopy();
   if(!isCopy())return;
   const left=d.paths||d.missing.length?t('还有 '+d.paths+' 个本机链接、'+d.missing.length+' 处内部缺失。 ',
     'Local links '+d.paths+' · Missing parts '+d.missing.length+'. '):'';
   const changed=current.items.filter(i=>i.where==='inside'&&i.path.startsWith('ppt/media/campus-')&&
     !original.zip.entries.has(i.path)).reduce((n,i)=>n+i.ids.length,0);
   $('handover').innerHTML='<div class="between wrap"><div><h2>'+icon('check',21)+t('已复查修复副本','Copy verified')+'</h2><p>'+
     t('写入 '+packed.added+' 个文件，已核对 '+changed+' 条引用，素材内容与原文件一致。',
       'Checked '+amt(changed,'reference')+'. The '+amt(packed.added,'file')+' added matched the source bytes.')+
     '</p><p>'+left+t('原件未动，副本保留备注和文档信息。请到现场试播。',
       'Original unchanged. Notes and metadata retained. Test in the room.')+
     '</p></div><div class="actions">'+btn('back',t('返回原件','Back to original'),'link')+
     btn('save',icon('download')+t('下载 PPTX 副本','Download copy'),'primary')+'</div></div>';
 }
 function paging(total,start,key){
   return '<small>'+(start+1)+'–'+Math.min(total,start+perPage)+' / '+total+'</small><div class="actions">'+
    (start>0?btn(key,icon('left',15)+t('上一组','Previous'),'',start-perPage):'')+
    (start+perPage<total?btn(key,t('下一组','Next')+icon('right',15),'',start+perPage):'')+'</div>';
 }
 function slides(){
   const all=current.slides,privateRows=all.filter(s=>S.flags(s).length);
   const groups=[all,all.filter(s=>s.items.some(S.extra)),privateRows,all.filter(s=>!checks.has(s.num))];
   const labels=[t('全部','All'),t('外链或缺失','Links or missing'),t('备注等','Notes & more'),t('未试播','Untested')];
   const rows=groups[fields.indexOf(mode)];
   cursor=Math.min(cursor,Math.max(0,Math.floor((rows.length-1)/perPage)*perPage));
   $('meter').textContent=t('已核对 '+checks.size+' / '+all.length+' 页 · 到教室实际试过再打勾',
     checks.size+' / '+all.length+' tested · Tick after presenting in the room');
   $('filters').innerHTML=fields.map((k,i)=>'<button data-do="filter" data-key="'+k+'" aria-pressed="'+(mode===k)+'">'+labels[i]+' '+groups[i].length+'</button>').join('');
   $('slides').innerHTML=rows.slice(cursor,cursor+perPage).map(s=>{
     const names=[...new Set(s.items.filter(S.extra).map(i=>i.where)),...S.flags(s)];
     const embedded=s.items.filter(i=>i.where==='inside');
     if(embedded.length)names.push('inside');
     return '<article class="slide"><div class="row"><b class="no">'+pad(s.num)+'</b><div class="grow"><h3>'+titleOf(s)+'</h3>'+
       '<div class="badges">'+names.map(k=>tag(k,k==='inside'?t('内嵌 '+embedded.length,'In file '+embedded.length):term(k))).join('')+'</div></div></div>'+
       '<div class="actions">'+btn('slide',t('查看','Details'),'link',s.num)+'<label><input type="checkbox" data-num="'+s.num+'"'+(checks.has(s.num)?' checked':'')+'>'+t('已试播','Tested')+'</label></div></article>';
   }).join('')||'<p class="hint nothing">'+t('这组没有待查页。','No slides here.')+'</p>';
   $('pager').hidden=rows.length<=perPage;
   $('pager').innerHTML=paging(rows.length,cursor,'next');
 }
 function paint(){
   $('demo').hidden=!demo;$('sample').hidden=demo;$('work').hidden=false;
   summary();follow();handover();extern();slides();
 }

 function clearMedia(){
   const v=$('pane').querySelector('video,audio');
   if(v){v.pause();v.removeAttribute('src');v.load();}
   if(url)URL.revokeObjectURL(url);
   url=null;
 }
 function modal(title,html){
   clearMedia();
   $('boxTitle').textContent=title;$('pane').innerHTML=html;
   if(!$('box').open)$('box').showModal();
   $('box').scrollTop=0;
 }
 const close=()=>{clearMedia();$('box').close();};
 function review(k){
   if(k==='fonts'){
     const fonts=d.fonts.map(f=>{
       const pages=current.families.get(f),templates=current.layoutFonts.get(f),included=current.fontParts.get(f);
       return '<section class="typeface"><h3><bdi>'+h(clean(f))+'</bdi></h3>'+
         (pages?'<p>'+t('页面明确指定','Explicit on slides')+' · '+S.ranges(pages)+'</p>':'')+
         (templates?'<p>'+t('版式或主题候选','Layout or theme candidate')+' · '+S.ranges(templates)+'</p>':'')+
         '<small>'+(included?t('发现字体部件','Font parts found')+' · '+included.map(v=>h(clean(v))).join(', '):
            t('未找到同名字体部件','No matching font part found'))+'</small></section>';
     });
     modal(t('到教室核对字体','Check fonts in the room'),'<p>'+t('逐项对照原稿，留意换行和公式。这里只读取演示稿中的名称，不检查系统字体。版式中的字体可能没有用到，包内有字体部件也不保证字形齐全。',
       'Compare line breaks and equations with the original. These names come from the file. System fonts are never queried. Template fonts may be unused and embedded parts can contain only some glyphs.')+'</p>'+
       (fonts.join('')||'<p class="note">'+t('没有读到具体字体名称，仍请现场核对。','No literal typefaces found. Check in the room.')+'</p>'));
     return;
   }
   const notes={
     notes:t('讲者备注可能在共享文件时被读到。检查后再发送。','Speaker notes may be readable by anyone with the file.'),
     comments:t('批注关联可能包含评审意见或署名，发送前在 PowerPoint 中检查。','Comment parts can contain review text or names. Inspect them before sharing.'),
     hidden:t('这些页默认跳过，仍保存在演示稿中。','These slides are skipped during a normal show but retained in the file.')
   };
   const nums=current.slides.filter(s=>s[k]).map(s=>s.num);
   modal(term(k),'<p>'+notes[k]+'</p><p class="note">'+(nums.length?page(S.ranges(nums)):t('没有检测到这类页面。','None detected.'))+'</p>');
 }
 function inspectSlide(s){
   const list=s.items.map(i=>'<div class="between part"><span>'+term(i.kind)+' · '+term(i.where)+
     (i.size?' · '+bytes(i.size):'')+'</span>'+btn('detail',t('详情','Details'),'link',i.key)+'</div>').join('');
   modal(page(s.num),'<div><h3>'+titleOf(s)+'</h3><div class="badges">'+S.flags(s).map(k=>tag(k)).join('')+'</div></div>'+
     '<div>'+(list||t('本页没有检测到素材或外链。','No media or external links detected here.'))+'</div>'+
     (s.fonts.length?'<p class="hint">'+t('页面指定字体','Explicit typefaces')+' · '+s.fonts.map(v=>h(clean(v))).join(' / ')+'</p>':''));
 }
 function details(i){
   const desc={
     local:i.canFix?t('请选择你有权使用的原文件，预览后再生成副本。','Choose the original file you have rights to use. Preview before rebuilding.'):
       t('这类链接需在原软件手动检查。可重新插入文件，或带上附件并在教室更新链接。','Check this link in the source app. Reinsert the file or bring it along and update the link in the room.'),
     web:t('演示前另查网络和访问权限，准备离线备用内容。','Check network access and permissions. Bring an offline fallback.'),
     other:t('可能需要其他应用程序才能打开，在现场另查。','This link may need another app. Check in the room.'),
     broken:t('在文件内找不到对应内容，请回原稿检查缺图、断链或损坏的对象。','The target could not be found in the package. Check for missing images, references or objects in the source app.'),
     inside:t('包内存在这个部件。是否能解码、播放、显示，仍需现场测试。','This part is in the file. Decoding, display and playback still require testing.')
   };
   modal(page(i.slide)+' · '+term(i.kind),'<div class="badges">'+tag(i.where)+(i.size?tag('size',bytes(i.size)):'')+'</div>'+
    '<p>'+desc[i.where]+'</p><p class="hint">'+t('引用编号','Reference IDs')+' · '+i.ids.map(k=>h(clean(k))).join(', ')+
    (i.used===false?t(' · 未发现页内直接调用，可能是遗留项。',' · No direct use found on this slide. May be stale.'):'')+'</p>'+
    (i.target?'<details><summary>'+t('显示地址，可能含隐私','Show address, may be private')+'</summary><pre><bdi>'+h(i.target)+'</bdi></pre></details>':''));
 }
 function listChecks(){
   modal(t('换机试播清单','Presentation checklist'),'<p>'+t('只包含页码、数量和分类。不含你的标题、路径、文件名或备注原文。','Numbers, counts and categories only. No titles, paths, filenames or note text.')+
     '</p><textarea id="report" rows="10" aria-label="'+t('清单','Checklist')+'" readonly></textarea><div class="actions">'+
     btn('copy',icon('copy')+t('复制清单','Copy'),'primary')+btn('text',t('下载 TXT','Save TXT'))+'</div>');
   $('report').value=S.checklist(current,checks,t,isCopy());
 }
 function preview(i){
   const file=selected.get(i.key);if(!file)return;
   modal(t('核对素材','Check media')+' · '+page(i.slide),'<p><bdi>'+h(clean(file.name))+'</bdi> · '+bytes(file.size)+'</p><div id="play"></div>'+
     '<p class="hint">'+t('这里只预览本次选入的素材。教室播放器支持情况请现场确认。','This previews your selected file in the browser. Check playback in the room too.')+'</p>'+
     '<div class="actions">'+btn('done',t('返回','Back'),'soft')+btn('remove',t('撤下素材','Unselect'),'link',i.key)+'</div>');
   const node=document.createElement(i.kind==='image'?'img':i.kind);
   if(i.kind==='image')node.alt=t('补入图片','Selected image');
   else{node.preload='metadata';node.controls=true;node.playsInline=true;}
   node.onerror=()=>{if(node.isConnected&&node.hasAttribute('src'))$('play').textContent=t('浏览器不能预览，请在原软件确认内容。','Preview unavailable. Check in the original application.');};
   url=URL.createObjectURL(file.slice(0,file.size,DeckMedia.format(i)));
   node.src=url;$('play').append(node);
 }
 function choose(i=null){
   target=i;
   $('media').multiple=!i;
   $('media').accept=i?(['jpg','jpeg'].includes(i.suffix)?'.jpg,.jpeg':'.'+i.suffix):'.mp4,.m4a,.mp3,.wav,.png,.jpg,.jpeg';
   $('media').value='';$('media').click();
 }
 async function assign(files,one){
   if(!files.length||busy||isCopy())return;
   notify('');lock(true);$('status').textContent=t('检查素材','Checking media');
   try{
     DeckPackage.check(files.length<=120,'cap');
     const candidates=one?[{item:one,file:files[0]}]:DeckMedia.suggestions(d.fixable,files);
     const tmp=new Map(selected);let n=0,skipped=0;
     for(const {item,file} of candidates){
       if(!file||tmp.has(item.key)){skipped++;continue;}
       DeckPackage.check(tmp.size<120,'cap');
       await DeckMedia.verify(item,file);
       tmp.set(item.key,file);n++;
     }
     DeckPackage.check(n,'match');
     selected=tmp;extern();
     const msg=t('已选 '+n+' 项'+(skipped?'，跳过 '+skipped+' 项重名或已选项':'')+'。请核对后生成。',
       'Added '+amt(n,'item')+(skipped?'. Skipped '+skipped+' ambiguous or selected items':'')+'. Review before saving.');
     if(!one)toast(msg);
     if(one&&files[0].name!==one.name)preview(one);
   }catch(e){notify(W.reason(e));}
   finally{lock(false);}
 }
 async function build(){
   if(busy||isCopy())return;
   $('toast').hidden=true;
   notify('');lock(true);$('status').textContent=t('正在核对并打包','Checking and packing');
   try{
     packed=await DeckEmbed.build(current,selected,(n,total)=>{
       $('status').textContent=n<total?t('正在打包','Packing')+' · '+n+' / '+total:t('正在复查引用和文件内容','Checking references and added bytes');
     });
     previousChecks=checks;
     use(packed.output);$('handover').scrollIntoView({block:'center'});
   }catch(e){notify(W.reason(e));}
   finally{lock(false);}
 }

 function handle(e){
   const button=e.target.closest('button[data-do]');
   if(!button||busy)return;
   const k=button.dataset.key,i=items.get(k);
   switch(button.dataset.do){
     case 'fonts':case 'notes':case 'hidden':case 'comments':review(button.dataset.do);break;
     case 'detail':details(i);break;
     case 'slide':inspectSlide(current.slides[Number(k)-1]);break;
     case 'demoClip':assign([DeckSample.clip()],i);break;
     case 'match':choose();break;
     case 'choose':choose(i);break;
     case 'view':preview(i);break;
     case 'remove':if($('box').open)close();selected.delete(k);extern();notify('');break;
     case 'build':build();break;
     case 'save':
       if(isCopy())download('CampusKit-'+(demo?'classroom':clean(original.zip.file.name).replace(/\.pptx$/i,'').replace(/[\\/:*?"<>|]/g,'-').slice(0,90))+'-copy.pptx',packed.blob,packed.blob.type);
       break;
     case 'back':use(original,previousChecks);packed=null;notify('');break;
     case 'filter':mode=k;cursor=0;slides();document.querySelector('#filters [aria-pressed="true"]').focus();break;
     case 'batch':fileStart=Number(k);extern();$('extern').scrollIntoView();break;
     case 'next':cursor=Number(k);slides();$('tableTitle').scrollIntoView();break;
     case 'done':close();break;
     case 'copy':{const text=$('report').value;close();copy(text,t('已复制试播清单','Checklist copied'));break;}
     case 'text':download('slide-checklist.txt','\ufeff'+$('report').value);break;
     case 'other':{
       const counts=new Map();
       for(const x of current.other){
         const label=term(x.kind)+' · '+term(x.where);
         counts.set(label,(counts.get(label)||0)+1);
       }
       modal(t('其他位置的外链','External links outside slides'),[...counts].map(([k,n])=>'<p>'+k+' × '+n+'</p>').join(''));break;
     }
   }
 }
 document.addEventListener('click',handle);
 $('slides').onchange=e=>{
   const el=e.target,n=Number(el.dataset.num);
   if(!n)return;
   if(el.checked)checks.add(n);else checks.delete(n);
   slides();
   const focus=$('slides').querySelector('[data-num="'+n+'"]')||$('slides').querySelector('input')||$('checklist');
   focus.focus({preventScroll:true});
 };
 $('file').onchange=()=>open($('file').files[0]);
 $('media').onchange=()=>assign([...$('media').files],target);
 $('open').onclick=()=>{$('file').value='';$('file').click();};
 $('language').onclick=()=>{W.toggle();notify('');if(current)paint();};
 $('sample').onclick=()=>open(DeckSample.file(),true);
 $('help').onclick=$('limits').onclick=()=>modal(t('换机检查说明','Using Deck Check'),W.guide());
 $('checklist').onclick=listChecks;
 $('close').onclick=close;
 $('box').addEventListener('close',()=>{clearMedia();$('pane').replaceChildren();});
 window.addEventListener('dragover',e=>{e.preventDefault();});
 window.addEventListener('drop',e=>{
   e.preventDefault();
   if($('box').open||busy)return;
   const list=[...e.dataTransfer.files];
   if(list.length!==1||!list[0].name.toLowerCase().endsWith('.pptx'))return notify(W.reason({code:'pptx'}));
   open(list[0]);
 });
 W.header();open(DeckSample.file(),true);
})();
