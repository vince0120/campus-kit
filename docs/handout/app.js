'use strict';
(()=>{
 const {$,h,icon,toast,download}=Kit,H=Handout,I=Imposition;
 const text=(id,s)=>{$(id).textContent=s;};
 const controls='main button, main input, main select';
 const opts=['paper','start','format','gutter','margin'],checks=['number','border','lines'];
 let docs=[],demo=false,plan=null,pdf=null,focus=1,task=null,paintId=0;
 const dialog=$('dialog');
 function error(s=''){
   $('error').hidden=!s;text('error',s);
 }
 function show(title,html){
   dialog.innerHTML='<div class="body"><div class="between"><h2 id="dialogTitle">'+h(title)+'</h2>'+
     '<button id="close" class="close" aria-label="关闭">'+icon('close')+'</button></div>'+html+'</div>';
   $('close').onclick=()=>dialog.close();
   dialog.showModal();
 }
 function ask(title,action){
   if(!docs.length||demo)return action();
   show(title,'<p>当前的讲义列表、页码和拼版将被替换。本机的原文件不会改动。</p>'+
     '<div class="actions"><button id="ok" class="primary">确定</button><button id="keep">返回</button></div>');
   $('ok').onclick=()=>{dialog.close();action();};
   $('keep').onclick=()=>dialog.close();
 }
 $('help').onclick=()=>show('打印前的三步检查',
   '<ol><li>导入 PDF。第一次导入会替换示例，以后追加。按文件中的实际位置选页，支持倒序，如 8-6, 2。资料字母随排序更新。</li>'+
   '<li>先看预计张数，再生成。右侧逐面预览来自生成的 PDF，可放大检查小字。保留原页模式可能连同不可见内容一起嵌入。图像模式把课件转为图片，无法检索原文。两种模式均忽略批注和交互表单。</li>'+
   '<li>选与拼版相同的纸型、每面一页、实际大小。双面采用长边翻转，并关闭跳过空白页。如需手动翻纸，点“拆分正反面”查看两轮打印说明。</li></ol>'+
   '<p class="hint">只处理你有权使用的资料。最多 10 份未加密 PDF，单份 40 MiB，合计 96 MiB，最多选 240 页。大文件建议分批。刷新即清空。</p>');
 $('pattern').innerHTML=Object.entries(H.layouts).map(([k,v])=>'<option value="'+k+'">'+v.title+'</option>').join('');
 function reset(){
   const c=H.defaults();
   for(const id of opts)$(id).value=c[id];
   for(const id of checks)$(id).checked=c[id];
   $('pattern').value=c.layout;$('duplex').value='double';
 }
 function config(){
   const c={layout:$('pattern').value,duplex:$('duplex').value==='double'};
   for(const id of opts)c[id]=['gutter','margin'].includes(id)?Number($(id).value):$(id).value;
   for(const id of checks)c[id]=$(id).checked;
   return c;
 }
 function restore(){
   if(task)return;
   document.querySelectorAll(controls).forEach(el=>{el.disabled=el.hasAttribute('data-stop');});
   $('clear').disabled=!docs.length;
   $('more').disabled=$('open').disabled=!demo&&docs.length>=H.limits.files;
   $('build').disabled=$('generate').disabled=!plan;
   $('generate').hidden=!plan;
   $('zoom').disabled=$('save').disabled=$('bottomSave').disabled=!pdf;
   $('split').disabled=!pdf||!plan.config.duplex;
   $('prev').disabled=!plan||focus<=1;
   $('next').disabled=!plan||focus>=plan.faces.length;
   $('jump').disabled=!plan;
   $('lines').disabled=!H.layouts[$('pattern').value].notes;
 }
 async function work(label,operation,canCancel=true){
   if(task)return;
   task=new AbortController();const {signal}=task;
   document.querySelectorAll(controls).forEach(el=>{el.disabled=true;});
   $('cancel').hidden=!canCancel;$('cancel').disabled=false;
   $('progress').hidden=false;text('message',label);error();
   try{await operation(signal);return true;}
   catch(e){
     const s=signal.aborted?'已取消操作':e.message||'操作未完成，请检查文件';
     if(!signal.aborted)error(s);
     toast(s);
   }finally{
     $('progress').hidden=true;task=null;restore();
     text('status',pdf?'可下载':plan?'待生成':docs.length?'检查页码':'待导入');
   }
 }
 $('cancel').onclick=()=>{task?.abort();$('cancel').disabled=true;text('message','取消中…');};
 function dropResult(){
   ++paintId;
   if(pdf)Reader.close(pdf.doc).catch(()=>{});
   pdf=null;
   $('page').hidden=true;$('page').width=$('page').height=1;
   $('placeholder').hidden=false;
   $('sheet').classList.remove('big');text('zoom','放大');
 }
 function list(){
   $('demo').hidden=!demo;
   $('list').innerHTML=docs.map(({file,count,range},i)=>{
     const tag=String.fromCharCode(65+i);
     const btn=(action,name,inner,stop)=>'<button data-action="'+action+'" class="'+action+'" aria-label="'+name+tag+
       '" title="'+name+'"'+(stop?' data-stop disabled':'')+'>'+inner+'</button>';
     return '<div class="item" data-i="'+i+'"><div class="row"><span class="tag">'+tag+'</span>'+
       '<span class="title grow" title="'+h(file.name)+'">'+h(file.name)+'</span><small>'+count+' 页</small></div>'+
       '<div class="row bottomrow"><label class="grow"><input maxlength="1999" aria-label="'+tag+' 的页码" placeholder="全部页" value="'+h(range)+'"></label>'+
       btn('up','上移','↑',i===0)+btn('down','下移','↓',i===docs.length-1)+btn('remove','移除',icon('close',15))+
       '</div><div class="sub"></div></div>';
   }).join('')||'<p class="hint">拖入或选择课程 PDF 开始。</p>';
   update(true);
 }
 function describe(f){
   return '第 '+f.sheet+' 张'+(plan.config.duplex?' · '+(f.back?'反面':'正面'):'');
 }
 function update(first=false){
   error();dropResult();plan=null;
   if(docs.length)try{plan=H.plan(docs,config());}catch(e){error(e.message);}
   focus=plan&&!first?Math.min(focus,plan.faces.length):1;
   const count=plan?.faces.length||0;
   text('status',plan?'待生成':docs.length?'检查页码':'待导入');
   text('advice',plan?plan.config.duplex?'长边翻转。'+(plan.blanks?'保留补白面，下一份从新纸开始。':'装订留白在正面左边、反面右边。'):'单面打印。装订留白在左边。':'');
   $('totals').innerHTML=[['选中原页',plan?.selected],['补白面',plan?.blanks],['输出面数',plan?.faces.length],['用纸张数',plan?.sheets]]
     .map(([name,n])=>'<div><strong>'+(n??'–')+'</strong><small>'+name+'</small></div>').join('');
   document.querySelectorAll('#list .sub').forEach((node,i)=>{
     const s=plan?.sources[i];
     node.textContent=s?'选中 '+s.pages.length+' 页  →  第 '+s.from+(s.from===s.to?'':'–'+s.to)+' 面':'';
   });
   $('nav').innerHTML=plan?plan.faces.map(f=>'<button data-face="'+f.number+'" class="'+(f.blank?'blank':'')+
     '"><span><b>第 '+f.number+' 面</b><em>'+describe(f)+'</em></span><small>'+H.summary(f)+'</small></button>').join(''):'';
   $('jump').max=count||1;
   text('note',plan?'排版已计算。生成后请逐面检查小字和原页码，再下载打印。':
     docs.length?$('error').textContent:'讲义和页码仅保留在当前页面，刷新后清空。');
   select(focus);restore();
 }
 function select(n){
   const f=plan?.faces[n-1];
   if(!f){
     $('jump').value=plan?focus:'';
     if(!plan){text('which','–');$('placeholder').firstElementChild.textContent=docs.length?'请先修正页码':'请先导入 PDF';}
     return;
   }
   focus=n;$('jump').value=n;
   $('placeholder').firstElementChild.textContent=describe(f)+'\n'+H.summary(f);
   text('which','第 '+focus+' / '+plan.faces.length+' 面'+(f.blank?' · 补白':''));
   const wrap=$('nav');
   for(const el of wrap.children){
     const current=+el.dataset.face===n;
     el.setAttribute('aria-pressed',String(current));
     if(current){
       const a=el.getBoundingClientRect(),b=wrap.getBoundingClientRect();
       if(a.left<b.left||a.right>b.right)wrap.scrollLeft+=a.left-b.left-3;
       if(a.top<b.top||a.bottom>b.bottom)wrap.scrollTop+=a.top-b.top-3;
     }
   }
   restore();
   if(pdf)return paint(n);
 }
 async function paint(n){
   const id=++paintId,canvas=document.createElement('canvas');
   $('page').hidden=true;$('placeholder').hidden=false;$('generate').hidden=true;
   try{
     await Reader.render(pdf.doc,n,canvas,1);
     if(id!==paintId)return;
     const old=$('page');canvas.id='page';
     canvas.setAttribute('aria-label','第 '+n+' 面，'+H.summary(plan.faces[n-1]));
     old.replaceWith(canvas);old.width=old.height=1;
     $('placeholder').hidden=true;$('sheet').scrollTo(0,0);
   }catch{
     if(id!==paintId)return;
     dropResult();restore();
     text('status','需重新生成');
     const msg='第 '+n+' 面预览失败，请核对文件或切换输出模式。';
     text('note',msg);error(msg);
   }
 }
 $('nav').onclick=e=>{
   const btn=e.target.closest('[data-face]');
   if(btn&&!task)select(+btn.dataset.face);
 };
 $('jump').onchange=()=>select(Number($('jump').value));
 $('jump').onkeydown=e=>{if(e.key==='Enter')$('jump').blur();};
 $('prev').onclick=()=>select(focus-1);$('next').onclick=()=>select(focus+1);
 $('zoom').onclick=()=>text('zoom',$('sheet').classList.toggle('big')?'适应':'放大');
 $('settings').onchange=()=>update();
 $('list').oninput=e=>{
   const group=e.target.closest('.item');
   if(!task&&group&&e.target.matches('input')){docs[+group.dataset.i].range=e.target.value;update(true);}
 };
 $('list').onclick=e=>{
   const b=e.target.closest('button');if(!b||task)return;
   const i=Number(b.closest('.item').dataset.i),action=b.dataset.action;
   if(action==='remove')docs.splice(i,1);
   else{
     const j=i+(action==='up'?-1:1);
     if(!docs[j])return;
     [docs[i],docs[j]]=[docs[j],docs[i]];
   }
   if(!docs.length)demo=false;
   list();
 };

 async function build(){
   if(!plan||task)return;
   dropResult();
   return work('准备排版…',async signal=>{
     text('status','生成中');
     const progress=(n,total)=>text('message','排版中 · '+n+' / '+total+' 页');
     const result=await I.compose(docs.map(d=>d.file),plan,{progress,signal});
     text('message','重新打开输出文件…');
     const doc=await Reader.open(new Blob([result.bytes],{type:'application/pdf'}));
     if(doc.numPages!==plan.faces.length||signal.aborted){
       await Reader.close(doc);throw Error('输出页数有误，请重新排版');
     }
     pdf={doc,bytes:result.bytes};
     const mode=plan.config.format==='vector'?'保留原页。请检查字体、裁切和内容。':'课件已转为图像，无法检索原文。';
     const warnings=result.annotated?'发现 '+result.annotated+' 页含批注或交互元素，已略过这些元素。':'不含批注或交互表单。';
     text('note','已重新打开输出 PDF，'+doc.numPages+' 面，'+
       Math.ceil(result.bytes.length/1024).toLocaleString('zh-CN')+' KiB。'+mode+warnings);
     await paint(focus);
     if(signal.aborted){dropResult();text('note','已取消生成，请重新排版。');throw Error();}
   });
 }
 $('build').onclick=$('generate').onclick=build;
 $('save').onclick=$('bottomSave').onclick=()=>{
   if(pdf&&!task)download('CampusKit-讲义拼印-'+plan.config.paper+'.pdf',pdf.bytes,'application/pdf');
 };
 $('split').onclick=()=>{
   if(!pdf||!plan.config.duplex||task)return;
   const parts=[['front','正面'],['back','反面顺序'],['back-reverse','反面倒序']];
   const seq=key=>H.subset(plan,key).map(n=>n||'空白');
   show('手动双面打印','<p>两轮都选单面、每面一页、实际大小，关闭跳过空白页和打印机自动倒序。先用一张纸确认进纸面和长边方向。</p>'+
    '<p>先打正面。翻纸后若最先送入第 1 张，下载反面顺序。若最先送入第 '+plan.sheets+' 张，选反面倒序。'+
    (plan.faces.length%2?'末张背面补一面空白，正反两份各 '+plan.sheets+' 页。':'两份各 '+plan.sheets+' 页。')+'</p>'+
    parts.filter(([key])=>key!=='back-reverse'||plan.sheets>1).map(([key,title])=>{
      const list=seq(key);
      return '<div><button class="full '+(key==='front'?'primary':'')+'" data-part="'+key+'">'+icon('download')+'下载'+title+'</button>'+
       '<small>原输出面序 · '+list.slice(0,8).join(' → ')+(list.length>8?' → …':'')+'</small></div>';
    }).join('')+'<p id="partMsg" role="status" class="hint"></p>');
   for(const b of dialog.querySelectorAll('[data-part]'))b.onclick=async()=>{
     const key=b.dataset.part,original=pdf,layout=plan;
     const controls=dialog.querySelectorAll('[data-part]');
     controls.forEach(el=>el.disabled=true);text('partMsg','正在拆分…');
     const msg=$('partMsg');
     try{
       const data=await I.split(original.bytes,layout,key);
       if(!dialog.open||msg!==$('partMsg')||pdf!==original)return;
       const title=parts.find(a=>a[0]===key)[1];
       download('CampusKit-'+title+'-'+layout.config.paper+'.pdf',data,'application/pdf');
       msg.textContent=title+'已生成，含 '+layout.sheets+' 页。';
     }catch{msg.textContent='拆分未完成，请减少页数后重试。';}
     finally{controls.forEach(el=>el.disabled=false);}
   };
 };
 async function importFiles(files,sample=false){
   if(task||!files.length)return;
   const base=sample||demo?[]:docs.slice();
   const ok=await work('检查文件…',async signal=>{
     const all=[...base.map(d=>d.file),...files];
     if(all.length>H.limits.files)throw Error('最多 10 份 PDF，请分批添加');
     if(files.some(f=>!f.size||f.size>H.limits.single))throw Error('请选择非空的 PDF，单份不超过 40 MiB');
     if(all.reduce((n,f)=>n+f.size,0)>H.limits.total)throw Error('文件合计超过 96 MiB，请分批排版');
     for(const [i,file] of files.entries()){
       if(signal.aborted)throw Error();
       text('message','正在检查第 '+(i+1)+' / '+files.length+' 份讲义…');
       let doc;
       try{
         doc=await Reader.open(file);
         if(doc.numPages<1||doc.numPages>10000)throw Error();
         base.push({file,count:doc.numPages,range:sample&&!i?'1-3':''});
       }catch(e){
         const why=e.name==='PasswordException'?'文件受密码保护，请先导出可用的副本':'请使用有效的 PDF，每份 1 至 10000 页';
         throw Error('第 '+(i+1)+' 份导入失败，'+why+'。原列表未改变。');
       }finally{if(doc)await Reader.close(doc);}
     }
     if(signal.aborted)throw Error();
     if(sample)reset();
     docs=base;demo=sample;list();
   });
   if(ok&&sample&&demo&&plan)await build();
 }
 function sample(){
   const files=SampleLectures.map(([name,b64])=>new File([Uint8Array.from(atob(b64),c=>c.charCodeAt(0))],name,{type:'application/pdf'}));
   return importFiles(files,true);
 }
 $('open').onclick=$('more').onclick=()=>$('file').click();
 $('file').onchange=()=>{const files=[...$('file').files];$('file').value='';importFiles(files);};
 document.addEventListener('dragover',e=>{if(e.dataTransfer.types.includes('Files'))e.preventDefault();});
 document.addEventListener('drop',e=>{
   if(!e.dataTransfer.types.includes('Files'))return;
   e.preventDefault();
   if(!dialog.open&&!task)importFiles([...e.dataTransfer.files]);
 });
 $('sample').onclick=()=>ask('重新载入示例？',sample);
 $('clear').onclick=()=>ask('清空当前列表？',()=>{docs=[];demo=false;reset();list();});
 sample();
})();
