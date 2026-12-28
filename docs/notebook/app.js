'use strict';
(()=>{
 const {$,h,icon,copy,download,toast}=Kit,W=BookWords,{t,cell,ref,label}=W;
 const P=BookPaths,D=BookDocument,K=BookPack;
 const btn=(doWhat,value,cls='',k='')=>'<button type="button" data-action="'+doWhat+'" class="'+cls+'" data-k="'+k+'">'+value+'</button>';
 const size=n=>n<1024?n+' B':n<1048576?(n/1024).toFixed(1)+' KiB':(n/1048576).toFixed(1)+' MiB';
 const count=(n,one,more=one+'s')=>n+' '+(n===1?one:more);
 const bdi=x=>'<bdi>'+h(x)+'</bdi>';
 const speaker=r=>ref(r)+' · '+h(r.reader);
 const rowKey=k=>plan.rows.find(v=>v.key===k);
 const title=(cn,en)=>'<h3>'+t(cn,en)+'</h3>';
 const per=7;
 let doc,plan,state,selected,result,active=0,which=null,busy=false,demo=false;
 function problem(msg){
   $('error').textContent=msg;$('error').hidden=!msg;
   if(msg)$('error').scrollIntoView({block:'nearest'});
 }
 function lock(on,text=''){
   busy=on;
   for(const id of ['work','open','sample','notes','language'])$(id).inert=on;
   $('notes').disabled=!doc;$('status').hidden=!on;$('status').textContent=text;
 }
 async function open(file,example=false){
   if(busy||!file)return;
   lock(true,t('正在本机读取代码单元…','Reading cells locally…'));problem('');
   try{
     const book=await D.load(file),files=K.plan(book);
     doc=book;plan=files;demo=example;active=0;selected=new Map();which=null;
     $('clear').checked=true;refresh();
   }catch(e){problem(W.reason(e)+(doc?t(' 仍显示上一份作业。',' Previous notebook still shown.'):''));}
   finally{lock(false);}
 }
 function popup(name,html){
   $('boxTitle').textContent=name;$('pane').innerHTML=html;
   if(!$('box').open)$('box').showModal();
   $('box').scrollTop=0;
 }
 const close=()=>$('box').close();
 function mask(row){
   if(demo||row.source===row.name)return row.source;
   return '…/'+row.name;
 }
 function overview(){
   const n=state.unmatched.length,m=state.manual;
   const text=n?t('还差 '+n+' 个输入文件',count(n,'input file')+' to add'):m?t('还有 '+m+' 处要核对',count(m,'item')+' to review'):
     selected.size?t('已选齐识别到的文件','All listed inputs selected'):t('未找到可打包的输入文件','No supported inputs found');
   const lead=plan.rows.find(r=>r.mode==='move'&&!r.block)||plan.rows.find(r=>!r.block);
   let summary='';
   if(lead){
     const isMove=lead.mode==='move',set=selected.has(lead.key);
     summary='<div class="example"><div><small>'+t('原路径','Source path')+'</small><code>'+bdi(mask(lead))+'</code></div><span>'+icon('arrow',21)+'</span><div>'+
       '<small>'+t(set?'ZIP 内位置':'选入后的 ZIP 位置',set?'Inside ZIP':'In ZIP if added')+'</small><code>'+bdi(lead.path)+'</code></div></div>'+
       '<p class="explain">'+(isMove?t(cell(lead.uses[0].cell)+' 用了本机路径。选入原文件后，只在副本里改成相对路径。',
         cell(lead.uses[0].cell)+' uses a local path. Choose the file to make the path relative in the copy.'):
         t('原来的相对路径可以保留。压缩包会按代码预期放置文件。','This relative path can stay as written. The ZIP will mirror the expected folders.'))+'</p>';
   }else summary='<p class="explain">'+t('请另查项目里的自定义函数、动态路径和网络资源。没有列出文件，也可能仍需外部数据。','Check custom functions, dynamic paths and remote data manually. Additional files may still be required.')+'</p>';
   $('result').innerHTML='<div class="bar">'+icon('grids',16)+'<bdi>'+h(plan.notebook)+'</bdi><span>· '+t(doc.cells.length+' 个代码单元',count(doc.cells.length,'code cell'))+'</span></div><h2>'+text+'</h2>'+summary;
 }
 const counter=c=>'<span class="counter '+(c.flags.length?'flag':'')+'">'+(c.count===null?'[ ]':'['+c.count+']')+'</span>';
 function history(){
   const issues=doc.cells.filter(c=>c.flags.length),point=doc.cells.findIndex(c=>c.flags.includes('order')||c.flags.includes('error'));
   const start=Math.max(0,Math.min(point-2,doc.cells.length-5));
   const part=doc.cells.slice(start,start+5);
   let notice;
   if(point>=0&&doc.cells[point].flags.includes('order')){
     const c=doc.cells[point];
     notice=t('编号从 '+c.previous+' 回到 '+c.count+'。请重启内核，按页面顺序运行全部单元。',
       'Counter '+c.previous+' is followed by '+c.count+'. Restart the kernel and run all cells in order.');
   }else if(issues.length)notice=t('发现 '+issues.length+' 处需要检查的运行记录，点开看具体单元。',count(issues.length,'cell')+' to check. Open the run history for details.');
   else notice=t('没有发现明显跳号或报错记录。仍需使用新内核试跑。','No obvious gaps or saved errors. Still test from a clean kernel.');
   $('run').innerHTML='<div class="between wrap"><h2>'+t('原稿运行记录','Saved run order')+'</h2>'+btn('history',t('看全部','See all')+' '+icon('right',14),'link')+'</div>'+
     '<div class="trail">'+part.map(c=>'<div>'+counter(c)+'<small>'+cell(c.n)+'</small></div>').join('<i></i>')+'</div>'+
     '<p>'+notice+'</p>';
 }
 function fileRow(r){
   const f=selected.get(r.key),uses=r.uses.length;
   const tag=extension(r.name);
   const msg=f?t('已选','Added')+' '+bdi(f.name)+' · '+size(f.size):
    r.block?label(r.block):r.confirm?t('通配导入可能覆盖目录，请单独核对','Check the folder after a wildcard import'):r.mode==='move'?t('需改本机路径','Local path'):t('保留相对目录','Keep relative folder');
   const fill=r.block?'':f?btn('remove',t('撤下','Remove'),'link',r.key):
     btn('one',t(demo?'补入':'选文件',demo?'Add':'Choose'),'soft',r.key);
   return '<article class="inputRow'+(f?' added':'')+'"><div class="row"><b class="kind">'+h(tag)+'</b><div class="grow">'+
     '<h3>'+bdi(r.name)+'</h3><p class="hint">'+speaker(r.uses[0])+(uses>1?' · '+t(uses+' 处',count(uses,'use')):'')+'</p><p class="state">'+msg+'</p></div></div>'+
     '<div class="actions">'+btn('locate',t('对照','Compare'),'link',r.key)+fill+'</div></article>';
 }
 const extension=name=>P.extension(name).toUpperCase().slice(0,5);
 function table(){
   const rows=plan.rows,total=rows.length;
   $('hint').textContent=total?t('选入 '+selected.size+' / '+total+' 项。相同路径合并，重名文件请单独指定。',
     selected.size+' / '+total+' added. Assign duplicate names individually.'):t('没有可自动收集的文件。','No files to attach automatically.');
   $('match').hidden=!rows.some(r=>!r.block&&!r.confirm&&!selected.has(r.key));
   $('match').innerHTML=icon('plus',16)+(demo?t('补齐示例文件','Add sample inputs'):t('批量选文件','Match files'));
   $('table').innerHTML=rows.slice(active,active+per).map(fileRow).join('');
   $('pages').hidden=total<=per;
   $('pages').innerHTML='<small>'+(active+1)+'–'+Math.min(active+per,total)+' / '+total+'</small><div class="actions">'+
     (active?btn('prev',t('上一组','Previous')):'')+(active+per<total?btn('more',t('下一组','Next')):'')+'</div>';
   const n=state.manual+Number(doc.assumed);
   $('attention').hidden=!n;
   if(n)$('attention').innerHTML=btn('attention',t('需手动核对 '+n+' 处','Review '+count(n,'item'))+icon('right',16),'link')+'<p class="hint">'+
     t('可能还有未识别的依赖，打包前请另查。','Check any additional dependencies before packing.')+'</p>';
 }

 function bundle(){
   const list=state.parts.map(p=>p.path);
   $('size').textContent=t('附件 ','Inputs ')+size(state.size);
   $('tree').innerHTML='<div><b>'+icon('download',14)+h(basename())+'</b></div>'+
     [plan.notebook,...list].map((v,i)=>'<div class="branch '+(!i?'book':'')+'"><span aria-hidden="true">'+(i===list.length?'└':'├')+'─</span>'+bdi(v)+'</div>').join('')+
     (plan.depth?'<p class="hint">'+t('笔记本放在子目录中，以便原来的上级路径仍可用。请在该子目录启动内核。','The notebook sits in a subfolder to preserve parent paths. Start the kernel there.')+'</p>':'');
   $('carry').textContent=$('clear').checked?
     t('清空 '+size(doc.outputs)+' 的旧输出。若课程要求结果，重跑后再保存。','Remove '+size(doc.outputs)+' of saved output. Run again and save if results are required.'):
     t('旧输出和运行编号会保留，可能与新文件不一致。','Kept outputs and counters may not match the new files.');
   $('build').innerHTML=icon('download',17)+(state.open?t('生成 ZIP 草稿','Build draft ZIP'):t('生成重跑包','Build ZIP'));
   $('next').textContent=state.open?t('还有 '+state.open+' 项未处理，仅打包已选文件。','Only selected inputs are included. '+count(state.open,'item')+' still to check.'):
     t('核对输入文件和修改范围后，生成副本。','Review selected inputs and proposed edits first.');
 }
 function basename(){return P.bare(plan.notebook).slice(0,-6)+'-run.zip';}
 function saved(){
   $('save').hidden=!result;
   if(!result)return;
   $('save').innerHTML='<div><h2>'+t('已核对 ZIP 内的文件与路径','ZIP contents verified')+'</h2><p>'+
     t('附带 '+result.added+' 个文件，修改 '+result.changed+' 处路径。','Included '+count(result.added,'file')+' and changed '+count(result.changed,'path')+'. ')+
     (result.open?t('仍有 '+result.open+' 项需处理。','Remaining checks '+result.open+'. '):'')+
     t('请解压后用新内核运行。','Extract first and run in a fresh kernel.')+'</p></div>'+
     btn('download',icon('download')+t('下载 ZIP','Download ZIP')+' · '+size(result.zip.size),'primary');
 }
 function paint(){
   $('work').hidden=false;$('demo').hidden=!demo;$('sample').hidden=demo;
   overview();history();table();bundle();saved();
 }
 function refresh(next=selected){
   state=K.preview(doc,plan,next);selected=next;result=null;paint();
 }
 function locate(r){
   const source=demo?bdi(r.source):'<details><summary>'+t('查看原路径，可能含个人信息','Reveal original path, possibly private')+'</summary><code>'+bdi(r.source)+'</code></details>';
   popup(r.name,(r.confirm?'<p class="error">'+t('请检查通配导入是否改变了目录变量。这个候选不会自动匹配或改写。','A wildcard import could have replaced the directory variable. No automatic matching or editing.')+'</p>':'')+'<section>'+title('原稿','Original')+source+'</section>'+
     '<section>'+title('选入后的 ZIP','When included')+(r.block?'<p class="error">'+label(r.block)+'</p>':
     '<code>'+bdi(r.path)+'</code><p class="hint">'+(r.mode==='move'?t('仅替换下面读取调用中的路径字面量。','Only replace the path literal in these reads.'):
       t('保留代码，按它原来的相对目录放文件。','Keep the source as is and recreate the relative folders.'))+'</p>')+'</section>'+
     '<div class="locations">'+r.uses.map(v=>'<p>'+speaker(v)+'</p>').join('')+'</div>'+
     (selected.has(r.key)?'<div class="note">'+t('已选文件','Selected file')+' · '+bdi(selected.get(r.key).name)+'</div>':''));
 }
 function attention(){
   const rows=[...doc.notices.filter(x=>x.kind!=='inline'),...plan.manual].sort((a,b)=>a.cell-b.cell);
   popup(t('需要手动核对','Check by hand'),(doc.assumed?'<p>'+label('assumed')+'</p>':'')+
     '<p class="hint">'+t('以下引用和语法不会被自动修改。请在原软件中检查文件、运行环境和工作目录。','No automatic edits here. Check dependencies, environment and working directory in Jupyter.')+'</p>'+
     '<div class="locations">'+rows.map(r=>'<p><b>'+ref(r)+'</b><br>'+label(r.kind)+(r.reader?' · '+h(r.reader):'')+
       (r.writer?' · '+ref(r.writer):'')+
       (r.value?'<details><summary>'+t('显示原值，可能含隐私','Reveal potentially private value')+'</summary><code>'+bdi(r.value)+'</code></details>':'')+'</p>').join('')+'</div>');
 }
 function log(){
   popup(t('原稿运行记录','Saved run order'),'<p>'+t('按笔记本页面位置列出代码单元，计入前面的 Markdown。跳号不一定是错误，也可能是重复运行后保存的结果。','Positions count all cells including Markdown. Rerunning a cell can leave a gap without an error.')+'</p>'+
     '<div class="history">'+doc.cells.map(c=>'<div class="row">'+counter(c)+'<strong>'+cell(c.n)+'</strong><span>'+(c.flags.map(label).join(' · ')||'—')+'</span></div>').join('')+'</div>'+
     '<section>'+title('顶层导入名','Top-level imports')+'<code>'+h(doc.modules.join(', ')||'—')+'</code><p class="hint">'+
       t('含标准库和本地模块。不能据此直接推断安装包和版本。','Includes standard and local modules. These names do not determine packages or versions.')+'</p></section>');
 }
 function notes(){
   const todo=state.unmatched.flatMap(v=>v.uses.map(u=>u.cell));
   const other=[...doc.notices.filter(x=>x.kind!=='inline'),...plan.manual].map(u=>u.cell);
   const ids=a=>[...new Set(a)].sort((a,b)=>a-b).join(', ')||'—';
   const text=[
     t('作业重跑清单','Notebook checklist')+' · CampusKit',
     t('按笔记本位置编号，计入 Markdown。','Positions include Markdown cells.'),
     t('未选附件所在单元','Inputs not attached')+' · '+ids(todo),
     t('手动核对单元','Manual review')+' · '+ids(other),
     ...['gap','order','unrun','error'].map(k=>label(k)+' · '+ids(doc.cells.filter(c=>c.flags.includes(k)).map(c=>c.n))),
     '',
     '[ ] '+t('解压到一个空目录，核对路径、依赖版本和数据授权。','Extract in an empty folder. Check paths, environment versions and permission to share.'),
     '[ ] '+t('以笔记本所在文件夹为工作目录，重启内核并运行全部。','Use the notebook folder as the working directory. Restart the kernel and run all cells.'),
     '[ ] '+t('逐项核对结果和题目要求，保存后再提交。','Review the results and course requirements. Save before submitting.'),
     '[ ] '+t('检查输出、元数据、附件和代码中是否仍有隐私内容。','Inspect outputs, metadata, attachments and code for private content.')
   ].join('\n');
   popup(t('作业重跑清单','Notebook checklist'),'<p>'+t('这份清单只列单元编号和检查项。','This list includes cell numbers and checks only.')+'</p>'+
     '<textarea rows="12" id="list" readonly aria-label="'+t('重跑清单','Checklist')+'"></textarea>'+
     '<div class="actions">'+btn('copy',icon('copy')+t('复制清单','Copy'),'primary')+btn('saveText',t('下载 TXT','Save TXT'))+'</div>');
   $('list').value=text;
 }

 function include(files,specific){
   if(!files.length||busy)return;
   problem('');
   try{
     const next=new Map(selected);
     if(specific){
       K.validate(specific,files[0]);next.set(specific.key,files[0]);
       refresh(next);if(specific.confirm||files[0].name!==specific.name)locate(specific);
     }else{
       const {matches,skipped}=K.suggest(plan,files,selected);
       P.check(matches.size,'none');
       for(const [k,f] of matches)next.set(k,f);
       refresh(next);
       if(skipped)toast(t(skipped+' 个文件未使用。重名请单选。',count(skipped,'file')+' left out. Assign duplicates by hand.'));
     }
   }catch(e){problem(W.reason(e));}
 }
 function pick(item){
   if(demo){
     const files=BookSample.data();
     include(item?files.filter(f=>f.name===item.name):files,item);
   }else{
     which=item;$('files').multiple=!item;$('files').value='';$('files').click();
   }
 }
 function review(){
   const {parts,moves,open}=state;
   const list=parts.map(v=>'<div class="mapping"><span>'+bdi(v.file.name)+' · '+size(v.file.size)+'</span><b>'+icon('arrow',15)+bdi(v.path)+'</b></div>').join('');
   popup(t('确认副本内容','Review your copy'),
     (open?'<p class="error">'+t('还有 '+open+' 项待核对，本次只生成草稿。','This is a draft. Remaining items to check '+open+'.')+'</p>':'')+
     '<p>'+t('将保存 '+bdi(plan.notebook)+' 和下列 '+parts.length+' 个附件。修改 '+moves.length+' 处路径。',
       'Save '+bdi(plan.notebook)+' with '+count(parts.length,'input')+' and update '+count(moves.length,'path')+'.')+'</p>'+
     '<div class="locations">'+list+'</div>'+
     (moves.length?'<div class="locations">'+title('拟改动的代码位置','Proposed path edits')+
       moves.map(({read,path})=>'<div class="mapping"><span>'+speaker(read)+'</span><b>'+icon('arrow',15)+bdi(path)+'</b></div>').join('')+'</div>':'')+
     '<p>'+($('clear').checked?t('清空旧输出和运行编号。','Reset saved outputs and execution counts. '):t('保留旧输出和运行编号，可能含旧路径。','Keep saved results and counters, including any old paths. '))+
       t('保留元数据、注释和其他代码。只打包可分享的材料。','Metadata, comments and other code remain. Include only files you can share.')+'</p>'+
     '<div class="actions">'+btn('confirm',open?t('生成草稿','Build draft'):t('确认生成','Confirm and build'),'primary')+btn('cancel',t('返回','Back'))+'</div>');
 }
 async function generate(){
   if(busy)return;
   close();problem('');lock(true,t('正在核对路径和附件内容','Checking paths and files'));
   try{
     result=await K.build(doc,plan,selected,$('clear').checked,(n,m)=>{
       $('status').textContent=t('写入并复查','Writing and verifying')+' · '+n+' / '+m;
     });
     saved();$('save').scrollIntoView({block:'center'});
   }catch(e){problem(W.reason(e));}
   finally{lock(false);}
 }
 document.addEventListener('click',e=>{
   const el=e.target.closest('button[data-action]');if(!el||busy)return;
   const key=el.dataset.k;
   switch(el.dataset.action){
     case 'one':pick(rowKey(key));break;
     case 'remove':{const next=new Map(selected);next.delete(key);problem('');refresh(next);break;}
     case 'locate':locate(rowKey(key));break;
     case 'attention':attention();break;
     case 'history':log();break;
     case 'more':case 'prev':active+=el.dataset.action==='more'?per:-per;table();$('hint').scrollIntoView();break;
     case 'confirm':generate();break;
     case 'cancel':close();break;
     case 'download':if(result)download(basename(),result.zip,'application/zip');break;
     case 'copy':{const text=$('list').value;close();copy(text,t('已复制清单','Checklist copied'));break;}
     case 'saveText':download('rerun-checklist.txt','\ufeff'+$('list').value);break;
   }
 });
 $('files').onchange=()=>include([...$('files').files],which);
 $('match').onclick=()=>pick(null);
 $('book').onchange=()=>open($('book').files[0]);
 $('open').onclick=()=>{$('book').value='';$('book').click();};
 $('clear').onchange=()=>refresh();
 $('language').onclick=()=>{W.toggle();problem('');if(doc)paint();};
 $('sample').onclick=()=>open(BookSample.original(),true);
 $('help').onclick=$('limits').onclick=()=>popup(t('重跑包说明','Using Notebook Pack'),W.guide());
 $('close').onclick=close;
 $('box').addEventListener('close',()=>$('pane').replaceChildren());
 $('build').onclick=review;$('notes').onclick=notes;
 window.addEventListener('dragover',e=>e.preventDefault());
 window.addEventListener('drop',e=>{
   e.preventDefault();
   if(busy||$('box').open)return;
   if(e.dataTransfer.files.length!==1)return problem(W.reason({code:'book'}));
   open(e.dataTransfer.files[0]);
 });
 W.header();open(BookSample.original(),true);
})();
