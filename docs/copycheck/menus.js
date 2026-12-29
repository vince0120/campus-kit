'use strict';
const CopyMenus=(()=>{
 const {t,btn,row,note,disabled,show,close,files,size,path,on}=CopyUI;
 const {$,icon,download}=Kit;
 function pick(letter='A'){
   const dest=letter==='B';
   const folder='webkitdirectory' in $('folderA');
   function option(id,title,info,off=false){
     return btn(id,'<span><b>'+title+'</b><small>'+info+'</small></span>'+icon('right'),'choose',disabled(off));
   }
   show(dest?t('B · 选择拷贝','B · Select the copy'):t('A · 选择原件','A · Select the source'),
     note(t('在本机读取，不上传文件。选择后会替换这一边。首次导入会退出练习。','Files stay on this device. A successful selection replaces this side and exits the example.'))+
     option('chooseFolder',t('选一个文件夹','Choose a folder'),folder?t('保留下层目录，忽略最外层的名称。','Keep subfolders. Ignore the outer folder name.'):t('此浏览器不支持文件夹。','Folder selection unavailable.'),!folder)+
     option('chooseFiles',t('多选文件','Select files'),t('只比较文件名和内容，忽略所在目录。','Use file names only. Subfolders are lost.'))+
     option('chooseList',t('导入清单','Load a list'),t('另一台电脑上的 JSON 或 SHA256SUMS.txt。','A Copy Check JSON or SHA256SUMS.txt file.'))+
     note(t('每侧最多 20,000 个文件。浏览器只会提供它能看到的文件，不含空目录。','Up to 20,000 files per side. Only files the picker returns are checked. Empty folders are omitted.')),
     btn('other',dest?t('改选 A','Choose A instead'):t('改选 B','Choose B instead'),'link'));
   on('other',()=>pick(dest?'A':'B'));
   for(const kind of ['Folder','Files','List'])on('choose'+kind,()=>$(kind.toLowerCase()+letter).click());
 }
 function save(side,letter){
   const {list}=side;
   show(t('保存 '+letter+' 的清单','Save list '+letter),
     (side.title?'<strong>'+path(side.title)+'</strong>':'')+
     note(files(list.rows.length)+(list.failed?t(' · 有 '+list.failed+' 项未读到',' · '+list.failed+' unreadable'):''),'decision')+
     btn('inspect',t('预览清单和未读项','Preview files and failed reads'),'soft')+
     note(t('在另一台电脑打开此工具，导入本清单，再选另一边。建议将清单存在待核对文件夹之外。','Open Copy Check on the other device. Load this list on one side and choose the other. Store the list outside the folder you plan to check.'))+
     note(t('清单包含相对路径和内容摘要，可能暴露姓名、题目等信息。请只与可信的人分享。','Lists include paths and digests. File names can reveal personal information. Share only with people you trust.'),'note')+
     btn('saveJSON','<span><b>'+t('保存 JSON','Save JSON')+'</b><small>'+t('保留已知大小与读取失败记录。','Keeps known sizes and failed reads.')+'</small></span>'+icon('download'),'choose')+
     btn('saveSums','<span><b>SHA256SUMS.txt</b><small>'+(list.failed?t('有未读项，请用 JSON。','Some reads failed. Use JSON.'):t('每行一个摘要和路径，适用于常见校验工具。','One digest and relative path per line.'))+'</small></span>'+icon('download'),'choose',disabled(list.failed)));
   on('inspect',()=>inspect(side,letter));
   on('saveJSON',()=>download('CopyCheck-'+letter+'.json',CopyList.json(list),'application/json'));
   on('saveSums',()=>download('SHA256SUMS.txt',CopyList.sums(list)));
 }
 function inspect(side,letter){
   const {list}=side,per=20;
   let first=0,items=list.rows;
   show(t('核对清单 ','File list ')+letter,
     '<input id="findPath" type="search" maxlength="160" autocomplete="off" aria-label="'+t('搜索路径','Search path')+'" placeholder="'+t('搜索路径','Search path')+'">'+
     (list.failed?'<label><input type="checkbox" id="onlyBad"> '+t('只看未读项','Only unreadable')+' · '+list.failed+'</label>':'')+
     '<div id="entries"></div><div class="between">'+btn('less',t('上页','Back'))+'<small id="chunk"></small>'+btn('more',t('下页','Next'))+'</div>',
     btn('backSave',t('返回保存清单','Back to export'),'primary'),'wide');
   function render(){
     $('entries').innerHTML=items.slice(first,first+per).map(r=>
       '<div>'+path(r.path)+'<small>'+(r.sha256?size(r.size):t('未读到','Unreadable'))+'</small></div>').join('')||note(t('没有匹配项','No matches'));
     $('entries').scrollTop=0;
     $('chunk').textContent=items.length?first+1+'–'+Math.min(first+per,items.length)+' / '+items.length:'0';
     $('more').disabled=first+per>=items.length;$('less').disabled=!first;
   }
   function search(){
     const q=$('findPath').value.toLowerCase(),bad=$('onlyBad')?.checked;
     items=list.rows.filter(r=>(!bad||!r.sha256)&&CopyList.visible(r.path).toLowerCase().includes(q));
     first=0;render();
   }
   render();
   on('less',()=>{first-=per;render();});on('more',()=>{first+=per;render();});
   on('findPath',search,'input');on('onlyBad',search,'change');
   on('backSave',()=>save(side,letter));
 }
 async function job(title,run){
   const ctrl=new AbortController();
   const signal=ctrl.signal;
   show(title,'<progress id="bar" value="0" max="1"></progress><p id="progress" role="status"></p>'+
     note(t('请保持文件可读。取消会保留之前的结果。','Keep files available. Cancel to keep the last result.')),
     btn('cancel',t('取消','Cancel')),'',()=>ctrl.abort());
   on('cancel',close);
   function step(phase,v){
     if(signal.aborted)return;
     const read=phase==='read';
     $('bar').value=read&&v.total?v.completed/v.total:v.done/v.count;
     $('progress').textContent=(read?t('已核对 ','Checked '):t('已打包 ','Packed '))+v.done+' / '+v.count+
       (read?' · '+size(v.completed)+' / '+size(v.total):'');
   }
   try{
     const data=await run(signal,step);
     if(signal.aborted)throw Error('cancel');
     close();return data;
   }catch(e){
     if(signal.aborted)throw Error('cancel');
     close();throw e;
   }
 }
 async function read(files,kind,letter){
   const selected=Array.from(files);
   if(!selected.length)return;
   return job(t('正在读取 ','Reading ')+letter,async(signal,step)=>{
     if(kind==='list')return {mode:'manifest',title:selected[0].name,input:null,list:await CopyList.file(selected[0])};
     const folder=kind==='folder',input=CopyList.choose(selected,folder);
     const data=await CopyReader.scan(input,{signal,step:v=>step('read',v)});
     const list=CopyList.make(input.map(({path,size},i)=>({path,size,sha256:data[i].sha256})));
     return {mode:folder?'folder':'flat',title:folder?selected[0].webkitRelativePath.split('/')[0]:'',input,list};
   });
 }
 function packageMenu(x,source){
   const local=!!source.input,ok=x.eligible;
   if(!local||!ok.length){
     show(t('补拷包','Missing files ZIP'),
       note(!ok.length?t('没有可直接补拷的路径。两边同名的文件、未读项和有路径提醒的文件会留在核对表里。','No eligible missing paths. Existing paths, unreadable files and warnings stay in the report.'):
         t('清单里没有文件内容。请在 A 重新选择原件，再勾选需要补的路径。','A list contains no file bytes. Reselect the original files on A, then choose the paths to pack.'),'note'),
       !local&&ok.length?btn('originals',t('选择 A','Select A'),'primary'):'');
     on('originals',()=>pick('A'));return;
   }
   const ids=new Set();
   let start=0,visible=ok;
   const per=24;
   show(t('补拷包 · 只选 B 缺的路径','ZIP · Missing paths only'),
     note(t('按上次扫描的结果筛选。包含原件，请先解压到空目录核对。请勿直接覆盖现有资料。','Based on your last scan. The ZIP contains original files. Unzip into an empty folder and review before copying.'),'note')+
     note(t('即使 B 的别处已有相同内容，仍可按 A 的路径补一份。每包最多 2,000 个文件、256 MiB。','You can restore a missing path even if a copy exists elsewhere. Up to 2,000 files and 256 MiB per ZIP.'))+
     '<input id="pickSearch" type="search" autocomplete="off" aria-label="'+t('筛选缺失路径','Search missing paths')+'" placeholder="'+t('筛选缺失路径','Search missing paths')+'">'+
     row(btn('all',t('勾选筛选结果','Select filtered'),'soft')+btn('none',t('全部取消','Clear all'),'link')+'<span id="pickCount" class="hint"></span>')+
     '<div id="checks"></div><div id="walk" class="between">'+btn('earlier',t('上页','Back'))+'<small id="range"></small>'+btn('later',t('下页','Next'))+'</div>',
     '<strong id="picked" role="status"></strong>'+btn('download',icon('download')+t('核对并下载 ZIP','Recheck & download ZIP'),'primary'),'wide');
   function count(){
     const bytes=ok.reduce((n,r)=>ids.has(r.path)?n+r.a.size:n,0);
     const tooMany=ids.size>2000||bytes>256*1024*1024;
     $('picked').textContent=files(ids.size)+' · '+size(bytes)+(tooMany?t(' · 超出上限',' · Over limit'):'');
     $('picked').classList.toggle('warn',tooMany);
     $('download').disabled=tooMany||!ids.size;
   }
   function render(){
     $('checks').innerHTML=visible.slice(start,start+per).map((r,i)=>
       '<label><input type="checkbox" data-n="'+(i+start)+'" '+(ids.has(r.path)?'checked':'')+'><span>'+path(r.path)+
       '<small>'+size(r.a.size)+' · '+CopyView.summary(r)+'</small></span></label>').join('')||note(t('没有符合条件的路径。','No matches.'));
     $('walk').hidden=visible.length<=per;
     $('earlier').disabled=start===0;$('later').disabled=start+per>=visible.length;
     $('range').textContent=start+1+'–'+Math.min(start+per,visible.length)+' / '+visible.length;
     $('pickCount').textContent=visible.length+' / '+ok.length;
     $('checks').scrollTop=0;count();
   }
   render();
   on('checks',e=>{
     if(!e.target.matches('[data-n]'))return;
     const key=visible[Number(e.target.dataset.n)].path;
     if(e.target.checked)ids.add(key);else ids.delete(key);
     count();
   },'change');
   on('pickSearch',e=>{
     const q=e.target.value.toLowerCase();
     visible=ok.filter(r=>r.path.toLowerCase().includes(q));start=0;render();
   },'input');
   on('all',()=>{for(const r of visible)ids.add(r.path);render();});
   on('none',()=>{ids.clear();render();});
   on('earlier',()=>{start-=per;render();});
   on('later',()=>{start+=per;render();});
   on('download',async()=>{
     const blob=await job(t('复核原件并打包','Rechecking originals'),(signal,step)=>
       CopyOut.archive(x,source.input,ids,{signal,step}));
     download(source.mode==='demo'?'CopyCheck-example.zip':'CopyCheck-missing.zip',blob,'application/zip');
     Kit.toast(t('请解压到空目录，再核对一次。','Extract into an empty folder, then check again.'));
   });
 }
 function help(){
   show(t('如何核对','How to compare'),
     '<h3>'+t('同一台电脑','On the same computer')+'</h3>'+
     note(t('A 选原件，B 选拷贝。两边请选择同一层级，顶层目录名可以不同。用多选文件时只保留文件名。第一次成功导入会清掉两边的示例。','Choose the original on A and the copy on B at the same folder level. Top folder names may differ. Files mode keeps only file names. The first successful import clears both examples.'))+
     '<h3>'+t('跨电脑交接','Between computers')+'</h3>'+
     note(t('在原机只选 A，保存 JSON。在另一台导入到 A，再选 B。也可导入 UTF-8 SHA256SUMS，每行是摘要、两个空格和以 / 分隔的相对路径。请使用可信清单。','On the first computer, select A and save JSON. On the other computer, load that list on A and select B. UTF-8 SHA256SUMS works too, with a digest, two spaces and a / separated relative path on each line. Use a trusted list.'))+
     '<h3>'+t('原路径与内容分开看','Paths and copies')+'</h3>'+
     note(t('先按相对路径和 SHA-256 配对，区分大小写。剩余文件再按内容一一配对。相同内容有多份时，按路径排序分配，无法还原真实移动历史。','First match exact, case-sensitive relative paths and SHA-256. Then pair unused copies by digest in path order. A match elsewhere cannot tell you how a file moved.'))+
     note(t('仅核对选择器返回的文件，不检查空目录、权限、时间或链接关系。结果是扫描时的快照。两边要选不同来源，本工具无法验证文件出处。','Only files the picker returns are compared. Empty folders, permissions, timestamps and link relationships are outside the check. Results are snapshots. Choose distinct sources. Matching files do not verify their origin.'),'note')+
     note(t('页面不保存你的文件。刷新前可导出清单，内含相对路径和摘要。每侧 20,000 项以内，清单不超过 16 MiB。','Files are kept only for this session. Export lists before refreshing. They include relative paths and digests. Up to 20,000 files per side and 16 MiB per list.')),
     btn('start',t('选择 A','Select A'),'primary'));
   on('start',()=>pick('A'));
 }
 return {save,pick,read,packageMenu,help};
})();
