'use strict';
const KitPicker=(()=>{
 const local=/* local inventory */null;
 const {$,h,icon}=Kit;
 async function open(list,known,en,scope){
   // Dynamic scripts may finish in any order. Read peers only after the
   // directory loader has awaited the whole set, including retries.
   const {size}=KitShelf;
   const dialog=$('kitZip'),panel=$('zipBody');
   const t=(zh,eng)=>en?eng:zh;
   const title=Directory.title(list,en);
   let recipe,shelf,source,step,attempt=0,assetUrl;
   const cache=new Map(),parts=new Map();
   const live=()=>!scope.aborted&&dialog.open;
   scope.addEventListener('abort',()=>{
     step?.abort();cache.clear();parts.clear();
     if(assetUrl)URL.revokeObjectURL(assetUrl);
   },{once:true});
   const hint=t('解压后打开 index.html。','Extract all files and open index.html.');
   const errorText=key=>({
     abort:t('已取消，未生成 ZIP。','Canceled. No ZIP was created.'),
     network:t('文件没能取全。保留窗口重试，可以复用已校验的文件，并尝试从大文件中断处继续。','Keep this dialog open and retry. Verified files will be reused. Large files may resume where they stopped.'),
     version:local?t('所选文件与这个目录版本不同或已损坏。请使用解压此目录时的原始整包。','The files do not match this directory. Choose the original full ZIP it came from.'):
       t('有文件与清单不符，可能正在更新。重试可以重新取清单。','Some files do not match the catalog. Retry to check for an update.'),
     zip:t('请重新选择下载的 CampusKit-offline.zip 整包，保留原有格式。','Select the original CampusKit-offline.zip in its downloaded format.'),
     crypto:t('这个浏览器不能校验文件，请在较新版浏览器中打开 HTTPS 网址或整包。','Verification is unavailable. Use a current browser over HTTPS or open the full offline package.')
   }[key]||t('打包未完成。请刷新后重试，或减少选择的工具。','Could not finish. Refresh and retry, or choose fewer tools.'));
   function fail(key){
     if(!live())return;
     const tip=errorText(key);
     if(!$('zipStep')){
       panel.innerHTML='<p class="error" role="alert">'+h(tip)+'</p><button class="primary" id="zipRetry">'+t('重试','Retry')+'</button>';
       $('zipRetry').onclick=()=>prepare();
     }else{
       $('zipStep').textContent=tip;
       $('zipStep').className=key==='abort'?'hint':'error';
       $('zipProgress').hidden=true;$('zipStop').hidden=true;
       $('zipStart').hidden=false;$('zipStart').textContent=local?t('重新选择整包','Choose full ZIP'):t('重试','Retry');
       $('zipStart').onclick=local?choose:()=>prepare(true);
       $('zipStart').focus({preventScroll:true});
     }
   }
   function display(){
     const length=KitPack.layout(recipe,shelf.index,shelf.start);
     const label=size(length);
     const info=local?
       t('选择解压当前目录时用的 CampusKit-offline.zip。只在本机读取选中的工具与许可。','Choose the original CampusKit-offline.zip used for this directory. Only selected tools and licenses are copied locally.'):
       t('只读取本站的工具文件。共 '+size(recipe.total)+' 源文件，公用组件只取一次。','Only this site’s tool files will be read. '+size(recipe.total)+' of source files before transfer compression. Shared files load once.');
     panel.innerHTML='<section class="zipOverview"><div><span>'+h(title)+'</span><strong>'+h(label)+'</strong></div>'+
       '<p>'+h(t('含离线目录、'+list.length+' 款工具和所需许可。','Includes a directory, '+list.length+(list.length===1?' tool':' tools')+' and licenses.'))+'</p></section>'+
       '<ol id="zipList">'+recipe.sources.map((file,i)=>'<li><span>'+String(i+1).padStart(2,'0')+'</span>'+
         '<b>'+h(known.get(file.id).name)+'</b><small>'+size(file.size+KitPack.count('data-subset="'+list.join(',')+'" '))+'</small></li>').join('')+'</ol>'+
       '<div class="zipFoot"><p id="zipStep" role="status" class="hint">'+h(info)+'</p>'+
       '<progress id="zipProgress" max="1000" aria-label="'+t('打包进度','Packing progress')+'" hidden></progress>'+
       '<input id="zipSource" type="file" accept=".zip,application/zip" hidden>'+
       '<button class="primary" id="zipStart">'+icon(local?'upload':'download')+
       (local?t('选择整包并提取','Choose full ZIP'):t('生成离线包','Prepare ZIP'))+'</button>'+
       '<button class="soft" id="zipStop" hidden>'+t('取消打包','Cancel')+'</button>'+
       '<a class="btn primary" id="zipSave" hidden>'+icon('download')+t('保存 ZIP','Save ZIP')+' · '+label+'</a></div>';
     $('zipStart').onclick=local?choose:build;
     $('zipSource').onchange=()=>{
       const f=$('zipSource').files[0];if(!f)return;
       source=f;build();
     };
     $('zipStop').onclick=()=>step?.abort();
   }
   function choose(){
     $('zipSource').value='';$('zipSource').click();
   }
   async function prepare(force=false){
     if(!live())return;
     panel.innerHTML='<p class="hint" role="status">'+t('正在核对工具清单…','Checking the file list…')+'</p>';
     try{
       if(!globalThis.crypto?.subtle)throw Error('crypto');
       const book=local||await KitFetch.manifest(scope);
       if(!live())return;
       recipe=KitPack.plan(book,list);
       shelf=KitShelf.render(recipe,known,en);
       display();
       if(force&&!local)await build();
     }catch(e){fail(e.message);}
   }
   async function build(){
     if(step||!live())return;
     const me=step=new AbortController(),{signal}=me;
     $('zipStart').hidden=true;$('zipStop').hidden=false;$('zipProgress').hidden=false;
     $('zipStep').className='hint';
     $('zipStop').focus({preventScroll:true});
     const set=(value,label)=>{
       if(!live()||signal.aborted)return;
       $('zipProgress').value=Math.round(value*1000);
       $('zipStep').textContent=label;
     };
     try{
       let packed;
       if(local){
         packed=await KitPack.extract(source,recipe,(n,total)=>set(.88*n/total,t('校验本地文件','Checking local files')+' · '+n+' / '+total),signal);
       }else{
         const files=await KitFetch.collect(recipe,cache,signal,(loaded,total,n,count)=>{
           set(.8*loaded/total,t('读取并校验','Loading and checking')+' · '+size(loaded)+' / '+size(total)+' · '+n+' / '+count);
         },attempt++>0,parts);
         packed=await KitPack.assemble(recipe,files,(n,total)=>set(.8+.1*n/total,t('生成离线页面','Building pages')+' · '+n+' / '+total),signal);
       }
       const zip=await KitPack.bundle(recipe,packed,shelf.index,shelf.start,Packet.archive,(n,total)=>{
         set(.9+.1*n/total,t('合并文件','Packing files')+' · '+n+' / '+total);
       },signal);
       if(!live())return;
       if(signal.aborted)throw Error('abort');
       cache.clear();parts.clear();
       $('zipStop').hidden=true;$('zipProgress').hidden=true;
       const save=$('zipSave');
       assetUrl=URL.createObjectURL(zip);
       save.href=assetUrl;save.download='CampusKit-'+list.length+(list.length===1?'-tool':'-tools')+'.zip';
       save.hidden=false;
       $('zipStep').textContent=t('离线包已生成。','Ready to save. ')+hint;
       save.focus({preventScroll:true});
     }catch(e){fail(e.message);}
     finally{source=null;step=null;}
   }
   await prepare();
 }
 return {open};
})();
