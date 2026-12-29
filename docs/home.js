'use strict';
(()=>{
 const {$,h,icon}=Kit;
 const E=CampusEnglish;
 let en=new URL(location.href).searchParams.get('lang')==='en';
 const t=(cn,eng)=>en?eng:cn;
 const linkBase=()=>Directory.base+(en?'?lang=en':'');
 const switcher=document.createElement('button');
 switcher.id='langHome';switcher.className='link';document.querySelector('nav').prepend(switcher);
 const hints={meet:'组会 投票 约时间 课表 匹配 排期 日历 ics',due:'ddl 课表 备忘 截止日期 微信 QQ ics',bind:'作业照片 扫描 合并 图片 裁剪 打码 隐私 体积',rota:'宿舍 卫生 打扫 清洁 排班 值班 ics',folio:'搜索 页码 查找 考试 期末 讲义 课件',replay:'背书 录音 课程视频 时间戳 英语 srt vtt 闪卡'};
 const tiles=Array.from(document.querySelectorAll('.tile'));
 const packed=document.documentElement.hasAttribute('data-pack');
 const groups={
   study:['选课复习','plan','replay','folio','views','due','cite','pair','review','credits','survey','grade','handout','bubble','dedupe','screen','vote','uncertainty','sync','changes','board','plot','links','mix','delta','audit','rooms','cue','calibrate','shuttle','deck','notebook','fit','spread','ocr','grid','mask','stack','duo','notes','swap','poster','gap','xref','rank','gutter','curve','hours','split','mend','lines','notice','copycheck','backrow','loop','quote','shelf'],
   lab:['作业实验','bind','motion','views','collect','folio','cite','pair','survey','handout','peer','dedupe','screen','uncertainty','board','plot','calibrate','notebook','fit','circuit','ocr','xref','gutter','curve','swing','duplex','split','lines','copycheck','backrow','quote','shelf'],
   team:['组队汇报','meet','pitch','due','share','collect','cite','pair','scrub','survey','peer','dedupe','screen','vote','receipt','slots','links','mix','burst','deck','circuit','swap','poster','rank','hours','mend','lines','notice','copycheck','backrow','loop','shelf','rally'],
   life:['校园生活','rota','share','meet','plan','due','review','credits','scrub','grade','receipt','slots','links','rooms','burst','shuttle','grid','swap','poster','dorm','apply','flow','meter','notice','copycheck','rally']
 };
 groups.english=['中英双语',...Object.keys(E.cards).filter(E.available)];
 const groupNames={'':'All',study:'Study',lab:'Labs & work',team:'Teams',life:'Campus',english:'English UI'};
 const category=()=>Object.hasOwn(groups,location.hash.slice(1))?location.hash.slice(1):'';
 const choices=[['','全部'],...Object.entries(groups).map(([k,v])=>[k,v[0]])];
 const bar=$('categories');
 bar.hidden=false;
 if(packed){
   $('downloadAll').hidden=true;
   document.querySelector('.lead p').textContent='离线工具包 · 直接打开下方工具。分享链接、反馈和 GitHub 需要联网。';
 }
 const lower=s=>s.normalize('NFKC').toLowerCase();
 const index=tiles.map(t=>{
   const slug=t.getAttribute('href').split('/')[0];
   if(packed)t.setAttribute('href','CampusKit-'+slug+'.html');
   else if(location.protocol==='file:')t.setAttribute('href',slug+'/index.html');
   const cn=[t.querySelector('h2').firstChild.textContent.trim(),t.querySelector('.caption p').textContent,t.querySelector('.caption .tag').textContent];
   const eng=E.cards[slug]||[cn[0],cn[1],''];
   return {slug,name:cn[0],node:t,href:t.getAttribute('href'),cn,eng,
     text:lower([t.querySelector('.caption').textContent,slug,hints[slug],t.dataset.keys,...eng.slice(0,3),E.available(slug)?'双语 English':''].join(' '))};
 });
 const known=new Map(index.map(entry=>[entry.slug,entry]));
 const tools=document.querySelector('.tools');
 const compact=matchMedia('(max-width: 640px)');
 let manualLayout=false,active=null,chosen=[],lastOrder='';
 function layout(value){
   tools.classList.toggle('compact',value);
   const shapes=value?'<path d="M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z"/>':
     '<path d="M3 5h2m4 0h12M3 12h2m4 0h12M3 19h2m4 0h12"/>';
   const name=value?t('卡片','Cards'):t('列表','List');
   $('mode').innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24" width="17" height="17" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round">'+shapes+'</svg>'+name;
   $('mode').setAttribute('aria-label',t('切换到'+name+'布局','Show '+name.toLowerCase()));
 }
 layout(compact.matches);
 $('mode').onclick=()=>{manualLayout=true;layout(!tools.classList.contains('compact'));};
 compact.addEventListener('change',e=>{if(!manualLayout)layout(e.matches);});
 function loadSet(){
   $('badSet').hidden=true;
   try{active=Directory.decode(location.hash,known);}
   catch{active=null;$('badSet').hidden=false;}
   $('setBanner').hidden=!active;
   $('downloadAll').hidden=packed||!!active;
   $('buildSet').hidden=!!active;$('shareHome').hidden=!!active;
   if(active){
     $('setName').textContent=Directory.title(active,en);
     $('setText').textContent=active.map(slug=>known.get(slug).name).join(' → ');
   }
 }
 // Place the suggested cards first in the document as well as visually.
 // Clearing the query restores the current kit or language order.
 function arrange(first){
   const key=first.join(',');
   if(key===lastOrder)return;
   const nodes=first.map(slug=>known.get(slug).node);
   tools.replaceChildren(...nodes,...ordered().filter(e=>!first.includes(e.slug)).map(e=>e.node));
   lastOrder=key;
 }
 function filter(){
   const query=lower($('find').value).trim(),words=query.split(/\s+/);
   const group=category();
   for(const button of bar.children)button.setAttribute('aria-pressed',String(!active&&button.dataset.group===group));
   $('shareHome').textContent=group?t('分享分类','Share group'):t('分享目录','Share');
   const scope=index.filter(({slug})=>(!active||active.includes(slug))&&(!group||groups[group].includes(slug)));
   const shown=new Set(scope.filter(({text})=>words.every(w=>text.includes(w))).map(e=>e.slug));
   const matches=shown.size?[]:CampusFind.suggest(query,new Set(scope.map(e=>e.slug)));
   const related=matches.map(m=>m.slug);
   for(const slug of related)shown.add(slug);
   arrange(matches.length?related:(active||[]));
   for(const {slug,node} of index)node.hidden=!shown.has(slug);
   $('quick').hidden=!!(query||active||group);
   $('suggestion').hidden=!matches.length;
   $('suggestion').textContent=matches.length?t('按用途推荐 · ','Suggested for this task · ')+matches.map(m=>t(...m.labels)).join(' / '):'';
   $('expand').hidden=!(group||active);
   const n=shown.size;
   const total=active?active.length:tiles.length;
   $('total').textContent=matches.length?t('推荐 '+n+' 款工具',n+(n===1?' suggestion':' suggestions')):
     t((n===total?'共 '+n:'找到 '+n+' / '+total)+' 款工具',(n===total?n:n+' of '+total)+' tools');
   document.querySelector('.empty').hidden=!!n;
 }
 // Each link opens a built-in, bilingual sample. Reuse the localized tile
 // address so the exact same actions work in a downloaded offline kit.
 const samples=[
   [['board','补全板书','Recover notes'],['cue','定位录屏','Find a slide'],['loop','解题接龙','Play a loop']],
   [['views','搭三视图','Build in 3D','#TV1-2-22-22-f'],['mix','轮换分组','Rotate groups','#class=32-8-10'],['vote','举卡投票','Scan cards']],
   [['plot','曲线取数','Read a plot'],['calibrate','标定反算','Fit a sensor','#curve'],['uncertainty','误差传播','Shared error','#example=gum']],
   [['delta','对比讲义','Diff slides'],['audit','检查漏课','Check classes'],['rooms','找自习室','Find a room']],
   [['dorm','挪动挑战','Move a trunk','?challenge=1'],['gap','听力挑战','Listening quiz','?listen=1'],['curve','验证高分','Trace a peak']],
   [['backrow','后排试读','See the slides'],['copycheck','拷贝核对','Check a copy'],['burst','对比连拍','Pick a shot']]
 ];
 let demoPage=0;
 function demoLinks(){
   $('demos').replaceChildren(...samples[demoPage].map(([slug,zh,eng,hash])=>{
     const a=document.createElement('a'),item=known.get(slug);
     const address=item.node.getAttribute('href');
     a.href=address+(hash?.startsWith('?')&&address.includes('?')?'&'+hash.slice(1):hash||'');
     a.textContent=t(zh,eng);a.title=item.name;
     return a;
   }));
 }
 $('nextDemo').onclick=()=>{demoPage=(demoPage+1)%samples.length;demoLinks();};
 document.querySelector('.finder').hidden=false;
 $('shareHome').onclick=()=>Kit.copy(linkBase()+(category()?'#'+category():''),t('链接已复制，不含搜索词或个人数据','Copied without search terms or personal data.'));
 function selectGroup(id){
   if(id!==location.hash.slice(1)){
     if(!id)history.pushState(null,'',location.href.split('#')[0]);
     else location.hash=id;
   }
   loadSet();filter();
 }
 bar.onclick=e=>{if(e.target.dataset.group!=null)selectGroup(e.target.dataset.group);};
 $('find').oninput=filter;
 $('expand').onclick=()=>{selectGroup('');$('find').focus();};
 $('unfilter').onclick=()=>{$('find').value='';selectGroup('');$('find').focus();};
 function refresh(){loadSet();filter();}
 window.addEventListener('pageshow',refresh);
 window.addEventListener('hashchange',refresh);
 window.addEventListener('popstate',()=>{
   const language=new URL(location.href).searchParams.get('lang')==='en';
   if(en!==language){en=language;translate();}else refresh();
 });
 const applyLabels=E.controls(packed);
 const brand=document.querySelector('.brand'),originalHome=brand.getAttribute('href');
 const dialog=$('custom');
 const selected=(slug,verb,value,disabled)=>'<button data-action="'+verb+'" data-slug="'+slug+'" aria-label="'+h(known.get(slug).name)+' '+value[0]+'" '+(disabled?'disabled':'')+'>'+value[1]+'</button>';
 function ordered(){
   return en?index.slice().sort((a,b)=>Number(E.available(b.slug))-Number(E.available(a.slug))):index;
 }
 function translate(){
   applyLabels(en);
   brand.setAttribute('href',originalHome+(en?'?lang=en':''));
   $('tourLink').setAttribute('href','tour.html'+(en?'?lang=en':''));
   $('tourLink').textContent=t('看操作图解','See examples');
   switcher.textContent=t('English','中文');switcher.lang=t('en','zh-CN');
   bar.innerHTML=choices.map(([k,label])=>'<button data-group="'+k+'">'+t(label,groupNames[k])+'</button>').join('');
   for(const item of index){
     const {node,slug,cn,eng,href}=item;
     item.name=t(cn[0],eng[0]);
     node.querySelector('h2').firstChild.textContent=item.name+' ';
     node.querySelector('.caption p').textContent=t(cn[1],eng[1]);
     node.querySelector('.caption .tag').textContent=t(cn[2],E.available(slug)?'English + 中文':'Chinese UI');
     node.setAttribute('href',href+(en?(E.available(slug)?'?lang=en':'?directory=en'):''));
     node.classList.toggle('cnOnly',en&&!E.available(slug));
   }
   $('presets').innerHTML=Directory.presets.map(([label],i)=>'<button data-preset="'+i+'">'+t(label,Directory.translations[label])+'</button>').join('');
   $('inventory').innerHTML=ordered().map(({slug,name})=>'<button data-action="toggle" data-slug="'+slug+'"><span>'+h(name)+'</span><b aria-hidden="true"></b></button>').join('');
   demoLinks();
   lastOrder=null;
   layout(tools.classList.contains('compact'));refresh();
 }
 switcher.onclick=()=>{
   en=!en;
   const url=new URL(location.href);
   if(en)url.searchParams.set('lang','en');else url.searchParams.delete('lang');
   try{history.replaceState(null,'',url.href);}catch{}
   translate();
 };
 translate();
 function redraw(){
   $('limit').textContent=chosen.length+' / '+Directory.max;
   $('clearSet').disabled=$('previewSet').disabled=$('shareSet').disabled=!chosen.length;
   if($('saveSet'))$('saveSet').disabled=!chosen.length;
   for(const button of $('presets').children){
     const [,items]=Directory.presets[Number(button.dataset.preset)];
     button.setAttribute('aria-pressed',String(chosen.join()===items.join()));
   }
   $('picked').innerHTML=chosen.length?chosen.map((slug,i)=>'<li><span class="tag">'+(i+1)+'</span><b class="grow">'+h(known.get(slug).name)+'</b>'+
     selected(slug,'up',[t('上移','Move up'),'↑'],i===0)+selected(slug,'down',[t('下移','Move down'),'↓'],i===chosen.length-1)+
     selected(slug,'toggle',[t('移除','Remove'),icon('close',15)],false)+'</li>').join(''):'<li class="hint">'+t('选择一个预设，或从全部工具添加。','Choose a preset or add tools below.')+'</li>';
   for(const button of $('inventory').children){
     const on=chosen.includes(button.dataset.slug);
     button.setAttribute('aria-pressed',String(on));
     button.querySelector('b').innerHTML=on?icon('check',15):icon('plus',15);
     button.disabled=!on&&chosen.length>=Directory.max;
   }
 }
 $('buildSet').onclick=$('editSet').onclick=()=>{
   chosen=active?.slice()||[];
   redraw();dialog.showModal();
   document.querySelector('.set-lists').scrollTop=0;
   $('inventory').scrollTop=0;
 };
 $('closeSet').onclick=()=>dialog.close();
 $('clearSet').onclick=()=>{chosen=[];redraw();};
 $('presets').onclick=e=>{
   const b=e.target.closest('[data-preset]');if(!b)return;
   chosen=Directory.presets[Number(b.dataset.preset)][1].slice();redraw();
 };
 dialog.addEventListener('click',e=>{
   const b=e.target.closest('[data-action]');if(!b||b.disabled)return;
   const {slug,action}=b.dataset;
   const fromPicked=$('picked').contains(b);
   chosen=Directory.change(chosen,slug,action);redraw();
   if(fromPicked){
     const btn=$('picked').querySelector('[data-slug="'+slug+'"][data-action="'+action+'"]:not(:disabled)')||
       $('picked').querySelector('[data-slug="'+slug+'"]:not(:disabled)')||
       $('inventory').querySelector('[data-slug="'+slug+'"]');
     btn?.focus();
   }else if(chosen.includes(slug)){
     $('picked').scrollTop=$('picked').scrollHeight;
   }
 });
 function share(list){return Kit.copy(linkBase()+Directory.encode(list,known),t('已复制工具单，链接只含 '+list.length+' 个工具代号','Copied a link containing only the selected tool IDs.'));}
 function apply(copy){
   const hash=Directory.encode(chosen,known);
   dialog.close();
   $('find').value='';location.hash=hash;
   refresh();
   if(copy)share(chosen);
 }
 $('shareSet').onclick=()=>apply(true);
 $('previewSet').onclick=()=>apply(false);
 $('copySet').onclick=()=>share(active);
 $('kitCode').onclick=()=>{
   if(active)location.href=known.get('links').href+(en?'?lang=en':'')+Directory.encode(active,known);
 };
 // Load the builder only when requested. The full offline ZIP embeds
 // the components and its own inventory at the same location.
 const zipDialog=$('kitZip');
 if(!zipDialog||!Directory.packer)return;
 const eligible=packed||location.protocol==='https:'||location.protocol==='http:';
 $('zipSet').hidden=$('saveSet').hidden=!eligible;
 const loaded=new Map();
 function script(path){
   if(!loaded.has(path))loaded.set(path,new Promise((resolve,reject)=>{
     const node=document.createElement('script');
     node.src=path;node.referrerPolicy='no-referrer';
     node.onload=resolve;
     node.onerror=()=>{loaded.delete(path);node.remove();reject(Error('network'));};
     document.head.append(node);
   }));
   return loaded.get(path);
 }
 let packing;
 async function packKit(slugs){
   if(!eligible||!slugs?.length)return;
   const list=slugs.slice();
   Directory.encode(list,known);
   packing?.abort();
   const scope=packing=new AbortController();
   const panel=$('zipBody');
   $('zipTitle').textContent=t('离线工具单','Offline kit');
   $('zipClose').ariaLabel=t('关闭','Close');
   panel.innerHTML='<p class="hint" role="status">'+t('正在准备打包工具…','Opening the packer…')+'</p>';
   if(!zipDialog.open)zipDialog.showModal();
   zipDialog.scrollTop=0;
   try{
     if(!packed)await Promise.all(Directory.packer.map(script));
     if(scope.signal.aborted||!zipDialog.open)return;
     await KitPicker.open(list,known,en,scope.signal);
   }catch{
     if(scope.signal.aborted||!zipDialog.open)return;
     panel.innerHTML='<p class="error" role="alert">'+t('无法打开打包工具，请检查网络。','Could not load the packer. Check your connection.')+
       '</p><button class="primary" id="zipAgain">'+t('重试','Retry')+'</button>';
     $('zipAgain').onclick=()=>packKit(list);
   }
 }
 $('zipSet').onclick=()=>packKit(active);
 $('saveSet').onclick=()=>packKit(chosen);
 $('zipClose').onclick=()=>{packing?.abort();zipDialog.close();};
 function leaveKit(){
   if(zipDialog.open){packing?.abort();zipDialog.close();}
   if(dialog.open)dialog.close();
 }
 window.addEventListener('hashchange',leaveKit);
 window.addEventListener('popstate',leaveKit);
 zipDialog.addEventListener('close',()=>{
   if(zipDialog.open)return;
   packing?.abort();packing=null;$('zipBody').replaceChildren();
 });
})();
