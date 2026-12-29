'use strict';
(()=>{
 const {t,en,btn,row,note,files,size,choices,show,close,on}=CopyUI;
 const {$,icon}=Kit;
 let sides,report,example=0,answer=null,filter='check',page=0,ids=[];
 const per=20;
 const folder=letter=>'<svg width="54" height="43" viewBox="0 0 54 43" aria-hidden="true"><path d="M2 9Q2 3 8 3h12l6 6h20q6 0 6 6v18q0 6-6 6H8q-6 0-6-6Z" fill="currentColor"/><rect x="7" y="12" width="40" height="23" rx="3" fill="white"/><path d="M1 21q-1-5 5-5h42q6 0 5 5l-3 15q-1 5-6 5H10q-5 0-6-5Z" fill="var(--face)"/><text x="27" y="35" text-anchor="middle" font-size="17" font-weight="700" fill="currentColor">'+letter+'</text></svg>';
 function side(letter,data){
   const source=letter==='A';
   const label=source?t('原件','Original'):t('拷贝','Copy');
   const mode={folder:t('文件夹','Folder'),flat:t('多选文件','Files'),manifest:t('清单','List'),demo:t('练习','Example')};
   const list=data?.list;
   const line=list?files(list.rows.length)+(list.unknown?t(' · 部分大小未知',' · Sizes unavailable'):' · '+size(list.size))+
     (list.failed?'<b class="warn">'+t(' · '+list.failed+' 未读',' · '+list.failed+' unreadable')+'</b>':''):
     t('选择文件夹、文件或清单','Select a folder, files or list');
   $(letter.toLowerCase()).innerHTML=folder(letter)+'<div class="grow"><h2>'+label+
     (data?'<span class="tag">'+mode[data.mode]+'</span>':'')+'</h2>'+
     (data?.title?'<small class="root" title="'+CopyUI.text(data.title)+'">'+CopyUI.path(data.title)+'</small>':'')+'<small>'+line+'</small></div>'+
     row((list?btn('save'+letter,t('查清单','View list'),'link'):'')+
       btn('pick'+letter,icon('plus',15)+t('选 '+letter,'Select '+letter),'soft')+
       (list&&example===0?btn('clear'+letter,icon('close',15),'link x','aria-label="'+t('移除 ','Clear ')+letter+'"'):''));
   on('pick'+letter,()=>CopyMenus.pick(letter));
   on('save'+letter,()=>CopyMenus.save(data,letter));
   on('clear'+letter,()=>update(source?[null,sides[1]]:[sides[0],null]));
 }
 function quiz(){
   $('quiz').hidden=example!==1;
   if(example!==1){$('quiz').replaceChildren();return;}
   if(answer===null){
     $('quiz').innerHTML='<b>'+t('试一试','Try it')+'</b><span>'+t('补完 3 个缺失路径，答辩教室也会更新吗？','Will packing all 3 missing paths also fix the wrong room?')+'</span>'+
       row(btn('pick0',t('会','Yes'))+btn('pick1',t('不会','No')));
     on('pick0',()=>{answer=0;$('search').value='';quiz();select('changed');});
     on('pick1',()=>{answer=1;$('search').value='';quiz();select('changed');});
   }else{
     $('quiz').innerHTML='<b>'+(answer?t('答对了','Correct'):t('再看一眼','Look closer'))+'</b>'+
       '<span>'+t('两份答辩安排一样大，A 写 A305，B 写 A203。补拷包会跳过同路径的文件。','The schedules have the same size. A says A305 and B says A203. The ZIP skips paths already on B.')+'</span>'+
       btn('again',t('再试','Retry'));
     on('again',()=>{answer=null;quiz();select('check');});
   }
 }
 function render(){
   $('headline').innerHTML=CopyView.overview(report,filter);
   $('filter').value=filter;
   const set=ids.slice(page*per,page*per+per);
   $('list').innerHTML=set.map(i=>CopyView.item(report.rows[i],i)).join('')||
     note(t('没有匹配的路径。试着清空搜索或换一个筛选条件。','No paths found. Clear your search or change the filter.'),'empty');
   $('pages').hidden=ids.length<=per;
   $('page').textContent=page+1+' / '+Math.ceil(ids.length/per);
   $('prev').disabled=!page;$('next').disabled=(page+1)*per>=ids.length;
   $('total').textContent=t('当前 '+ids.length+' 条 · 每份只配一次 · 点详情查看摘要','Showing '+ids.length+' · Each copy pairs once · Details show the digest');
 }
 function select(k){
   filter=k;page=0;
   ids=CopyView.shown(report,k,$('search').value);
   render();
 }
 function draw(reset){
   side('A',sides[0]);side('B',sides[1]);
   $('swap').setAttribute('aria-label',t('交换两边','Swap sides'));
   $('swap').disabled=example!==0||!sides.some(Boolean);
   $('open').textContent=example||!sides.some(Boolean)?t('核对我的文件','Check my files'):
     !sides[0]?t('选择原件 A','Select A'):!sides[1]?t('选择拷贝 B','Select B'):t('重选文件','Reselect files');
   const flat=sides.some(d=>d?.mode==='flat');
   $('scope').textContent=example?t('虚构练习 · 选入自己的文件后，两边的示例都会清空。','Practice files · Importing your own files replaces both examples.'):
     flat?t('多选文件只保留文件名。核对下层路径时，请在两边选择相应的文件夹。','Files mode uses names only. To check subfolders, choose corresponding folders on both sides.'):
     t('仅核对本次选择器返回的文件。两边请选择不同来源的同一层级。','Only files returned by the picker are checked. Select the same level on two distinct sources.');
   if(sides.some(d=>d?.mode==='manifest'))$('scope').textContent+=t(' 清单只反映生成时的状态，请用实际文件确认当前版本。',' Lists capture past states. Check actual files for current results.');
   $('scope').classList.toggle('warn',flat);
   $('tips').innerHTML=note(icon('lock',14)+' '+t('文件留在本机。清单含路径和摘要，核对表含路径，补拷包内有原件。请妥善保管。','Files stay on this device. Lists contain paths and digests, reports include paths and ZIPs contain original files. Keep exports private.'))+
     btn('learn',t('配对规则与限制','Matching rules and limits')+icon('right',14),'link');
   on('learn',CopyMenus.help);
   $('board').hidden=!report;$('blank').hidden=!!report;
   if(reset)$('search').value='';
   quiz();
   if(!report){
     $('list').replaceChildren();$('headline').replaceChildren();
     const hasA=!!sides[0],hasB=!!sides[1];
     $('blank').innerHTML='<h2>'+(hasA?t('A 已就绪，接下来选 B','A is ready. Now select B.'):hasB?t('B 已就绪，接下来选 A','B is ready. Now select A.'):t('先选一边就可以存清单','One side is enough to save a list.'))+'</h2>'+
       note(t('跨电脑时，先在一台电脑保存清单，带到另一台导入。要补拷原始文件时，请在 A 选择原件。','Save a list on the first computer, then load it on the second. For a ZIP of missing files, choose the original files on A.'))+
       row(btn('chooseNext',t('选择 ','Select ')+(hasA?'B':'A'),'primary')+(hasA||hasB?btn('saveNow',t('保存当前清单','Save current list')):''));
     on('chooseNext',()=>CopyMenus.pick(hasA?'B':'A'));
     on('saveNow',()=>CopyMenus.save(sides[hasA?0:1],hasA?'A':'B'));
   }else{
     const label=t('筛选路径','Filter by status');
     $('filter').setAttribute('aria-label',label);
     $('filter').innerHTML=choices(filter,report.filterList.map(([k,l,n])=>[k,l+' · '+n]));
     $('search').placeholder=t('搜索路径','Search paths');
     $('search').setAttribute('aria-label',$('search').placeholder);
     $('patch').innerHTML=icon('download')+t('补拷包','Missing ZIP')+' · '+report.eligible.length;
     if(reset)select(report.filterList[0][0]);else render();
   }
   $('work').dataset.ready='yes';
 }
 function update(next,demo=0){
   const x=next.every(Boolean)?CopyView.preflight(CopyAudit.compare(next[0].list,next[1].list)):null;
   sides=next;report=x;example=demo;answer=null;draw(true);
 }
 function sample(n){update(CopyExample.demo(en(),n===2),n);}
 function replace(fn){
   if(example||!sides.some(Boolean)){close();fn();return;}
   show(t('移除本页核对记录？','Clear the current check?'),
     note(t('两边都将清空。原始文件不受影响。','Both sides will be cleared. Your original files remain unchanged.')),
     btn('keep',t('取消','Cancel'))+btn('confirm',t('移除记录','Clear results'),'primary'));
   on('keep',close);on('confirm',()=>{close();fn();});
 }
 on('open',()=>CopyMenus.pick(!example&&sides[0]&&!sides[1]?'B':'A'));
 on('swap',()=>update([sides[1],sides[0]]));
 on('reset',()=>replace(()=>update([null,null])));
 on('examples',()=>{
   show(t('选择练习','Try an example'),
     btn('example1',t('两边各六份，哪里没拷齐？','Six files each. What went missing?'),'choose')+
     btn('example2',t('大小写冲突、文件夹重名和未读项','Case conflicts, folders and unreadable files'),'choose')+
     note(t('练习采用虚构资料，第二组模拟读取失败。','Both sets use practice files. The second simulates a failed read.')));
   for(const n of [1,2])on('example'+n,()=>replace(()=>sample(n)));
 });
 for(const letter of ['A','B'])for(const kind of ['folder','files','list']){
   on(kind+letter,async e=>{
     const input=e.target,files=Array.from(input.files);
     input.value='';
     if(!files.length)return;
     const data=await CopyMenus.read(files,kind,letter);
     const next=example?[null,null]:sides.slice();
     next[letter==='A'?0:1]=data;
     update(next);
   },'change');
 }
 on('headline',e=>{
   const key=e.target.closest('[data-filter]')?.dataset.filter;
   if(key){$('search').value='';select(filter===key?report.filterList[0][0]:key);$('stat'+key)?.focus({preventScroll:true});}
 });
 on('list',e=>{
   const id=e.target.closest('[data-detail]')?.dataset.detail;
   if(id!==undefined)CopyView.detail(report.rows[id],example===1);
 });
 on('prev',()=>{page--;render();$('total').scrollIntoView({block:'start'});});
 on('next',()=>{page++;render();$('total').scrollIntoView({block:'start'});});
 on('filter',e=>select(e.target.value),'change');
 on('search',()=>select(filter),'input');
 on('csv',()=>downloadReport());
 function downloadReport(){
   Kit.download(example?'CopyCheck-example.csv':'CopyCheck.csv','\uFEFF'+CopyOut.csv(report),'text/csv;charset=utf-8');
 }
 on('patch',()=>CopyMenus.packageMenu(report,sides[0]));
 on('help',CopyMenus.help);
 on('language',()=>{
   CopyUI.language(true);
   if(example){
     const last=answer;sample(example);answer=last;quiz();
     if(last!==null)select('changed');
   }else draw(false);
 });
 sample(1);
})();
