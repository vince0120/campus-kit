'use strict';
const ShelfProject=(({en,t,on,ready,show,close,error,text,btn,note,field,choices,between,row},P,R,C,D)=>{
 const {$,icon}=Kit;
 const types=k=>({folder:t('文件夹','Folder'),zip:'ZIP',demo:t('示例','Sample')})[k];
 const git='git -c core.quotepath=false ls-files';
 function ask(S,fn,label){
   if(!S.edits.size)return fn();
   show(label,note(t('切换后会丢弃已经选择的修改。需要保留时请先下载修改稿。','Switching discards your selected edits. Save a copy first if you need it.'),'note'),
     btn('cancel',t('取消','Cancel'))+btn('continue',t('放弃修改并切换','Discard edits and switch'),'primary'));
   on('continue',fn);on('cancel',close);
 }
 async function connect(project,name,list){
   const work=await R.read(project,name);
   const tracked=list?.trim()?R.tracked(list):null;
   return {data:await C.report(work,tracked),list:list||''};
 }
 function docs(S,source,project,selected,prior){
   const group=p=>field(t('检查哪一份 Markdown','Document to check'),
     '<select id="doc">'+choices(selected,p.docs.map(x=>[x,x]))+'</select>');
   show(t('检查文档','Check a document'),note(types(source.type)+' · '+text(source.label)+' · '+t(project.files.size+' 个文件，已略过 '+source.skipped+' 个',project.files.size+' files, '+source.skipped+' skipped'))+
     (source.roots.length>1?field(t('仓库根目录','Repository root'),'<select id="root">'+choices(project.root,source.roots.map(k=>[k,k||t('ZIP 最外层','Top of ZIP')]))+'</select>')+
     note(t('GitHub 打包的项目通常带一层目录。请确认以 / 开头的地址从这里算起。','GitHub archives often have an outer folder. Links starting with / use the selected root.')):'')+
     '<div id="docField">'+group(project)+'</div>'+
     '<details id="tracking" '+(prior?'open':'')+'><summary>'+t('可选 · 对照 Git 清单','Optional · Compare a Git list')+'</summary>'+
      note(t('在仓库根目录运行下面的命令，粘贴输出。这样能查出本地有、清单里没有的文件。清单反映 Git 索引，不能证明已推送。','Run this at the repository root and paste the output to catch local files missing from the index. It does not verify a push.'))+
      row('<code>'+git+'</code>'+btn('git',icon('copy')+t('复制','Copy'),'soft'))+
      field(t('每行一条相对路径，留空则不比较','One relative path per line. Leave blank to skip.'),'<textarea rows="4" id="tracked" spellcheck="false" maxlength="2097152"></textarea>')+
      btn('clearList',t('清空清单','Clear list'),'link')+'</details>'+
     note(t('只读所选文档和涉及章节的 Markdown。图片预览需自行点开。','Reads the chosen document and Markdown for linked sections. Image previews are on demand.')),
     btn('cancel',t('取消','Cancel'))+btn('run',t('开始检查','Check now'),'primary'),'wide');
   $('tracked').value=prior||'';
   on('root',()=>{
     selected=$('doc').value;project=R.select(source,$('root').value);
     $('docField').innerHTML=group(project);$('tracked').value='';
   },'change');
   on('git',()=>Kit.copy(git,t('已复制命令','Copied command')));
   on('clearList',()=>{$('tracked').value='';});
   on('cancel',close);
   on('run',async()=>{
     const b=$('run');b.disabled=true;
     b.textContent=t('检查中…','Checking…');
     const pick=$('doc').value,list=$('tracked').value;
     try{
       const result=await connect(project,pick,list);
       if(!b.isConnected||!$('modal').open||$('doc').value!==pick||$('tracked').value!==list)return;
       close();S.use(result);
     }catch(e){if(b.isConnected&&$('modal').open)error(e);}
     finally{b.disabled=false;b.textContent=t('开始检查','Check now');}
   });
 }
 function open(S){
   show(t('打开项目','Open project'),note(t('请选择整个项目。文件留在本机，只在内存里生成修改稿。','Select the whole project. Files stay on your device. Changes are prepared in memory.'),'note')+
     '<div class="uploads">'+btn('folder',icon('grids')+t('选择文件夹','Choose folder'),'primary')+
     btn('zip',icon('upload')+t('选择 ZIP','Open ZIP'))+'</div>'+
     note(t('推荐检查准备提交的 ZIP。支持 UTF-8、无密码、单卷 ZIP，最多 320 MiB 和 9000 项。也可以直接选择本机文件夹。','For a final check, use the ZIP you plan to submit. UTF-8, no password, one volume, up to 320 MiB and 9,000 entries. A folder works too.'))+
     note(t('跳过 .git、node_modules 等目录。浏览器若显示「上传」提示，这是它让网页读取所选文件的确认框。本页不发送文件。','Skips .git, node_modules and similar folders. A browser may say “Upload” when asking to read a folder. No files are sent by this page.'))+
     '<hr class="rule">'+between('<span>'+t('用虚构的食堂调研项目练习','Try the fictional lunch project')+'</span>'+btn('example',t('下载示例 ZIP','Sample ZIP'),'link')),
     btn('cancel',t('取消','Cancel')),'wide');
   on('zip',()=>$('archive').click());on('folder',()=>$('picker').click());on('cancel',close);
   on('example',()=>D.download(en()));
   if(!('webkitdirectory' in $('picker')))$('folder').disabled=true;
 }
 function bind(S){
   on('open',()=>ask(S,()=>open(S),t('换项目','Switch project')));
   on('sample',()=>ask(S,()=>S.example(),t('打开示例','Load sample')));
   for(const k of ['picker','archive'])on(k,async()=>{
     const files=Array.from($(k).files);$(k).value='';if(!files.length)return;
     const b=$('zip');if(!b)return;
     b.disabled=$('folder').disabled=true;
     try{
       const source=k==='archive'?await R.archive(files[0]):R.folder(files);
       if(!b.isConnected||!$('modal').open)return;
       const p=R.select(source);
       docs(S,source,p,p.docs[0]);
     }catch(e){if(b.isConnected&&$('modal').open)error(e);}
     finally{if(b.isConnected){b.disabled=false;$('folder').disabled=!('webkitdirectory' in $('picker'));}}
   },'change');
 }
 function header(S){
   const {work,tracked,noDoc}=S.data,{project,file}=work,{source}=project;
   $('project').innerHTML='<div class="name">'+
     '<span class="tag">'+types(source.type)+'</span><bdi>'+text(source.label)+'</bdi><span>/</span><bdi class="path">'+text(file)+'</bdi></div>'+
     row('<span>'+t(project.files.size+' 个文件',project.files.size+' files')+' · '+
      (tracked?t('已对照清单','List checked'):t('未提供清单','No Git list'))+'</span>'+
      btn('document',t('换文档或清单','File or list')+icon('right',15),'link'));
   $('warning').hidden=!noDoc;
   $('warning').textContent=noDoc?t('Git 清单中没有这份文档。请先核对根目录、大小写和清单。','This document is missing from the Git list. Check the root, case and index.'):'';
   on('document',()=>ask(S,()=>docs(S,source,project,file,S.list),t('切换文档或文件清单','Change file or list')));
 }
 return {connect,bind,header};
})(ShelfUI,ShelfPaths,ShelfReader,ShelfCheck,ShelfDemo);
