'use strict';
(()=>{
 const {$,h,toast,download,icon}=Kit,A=CiteAudit;
 const demo=[
   {name:'reading.bib',source:[
    '@article{Lin2026,',
    '  title = {Open seats in a campus library},',
    '  author = {Lin, Kai and Li, Ning},',
    '  year = {2026}, journal = {Example Notes},',
    '  doi = {10.0000/example.seats}',
    '}',
    '',
    '@book{Chen2025,',
    '  title = {A guide to field notes}, author = {Chen, Mu},',
    '  year = {2025}, publisher = {Demo Press}',
    '}'
   ].join('\n')},
   {name:'group.bib',source:[
    '@inproceedings{Lin2026,',
    '  title = {Teaching with shared notebooks},',
    '  author = {Lin, Yu}, year = {2026},',
    '  booktitle = {Demo Proceedings}, doi = {10.0000/example.notes}',
    '}',
    '',
    '@article{SeatsCopy,',
    '  title = {{Open seats} in a campus library},',
    '  author = {Lin, Kai and Li, Ning}, year = {2026},',
    '  doi = {https://doi.org/10.0000/EXAMPLE.SEATS}',
    '}',
    '',
    '@book{Wen2024, title={Counting campus trees},',
    '  author={Wen, Kun}, year={2024}, publisher={Demo Press}}'
   ].join('\n')},
   {name:'main.tex',source:[
    '\\documentclass{article}','\\begin{document}',
    'We track empty seats in the library \\cite{Lin2026}.',
    'Shared notebooks are useful in class \\cite{Lin2026}.',
    'The field guide \\cite{chen2025} describes observation.',
    'A second team also cited the library study \\cite{SeatsCopy}.',
    '\\bibliographystyle{plain}','\\bibliography{reading,group}','\\end{document}'
   ].join('\n')}
 ];
 const kinds={collision:'键冲突',missing:'缺失引用',similar:'相似题录',unused:'暂未引用',notice:'解析提醒'};
 const dialog=$('dialog');
 const cut=(s,n=130)=>s.length>n?s.slice(0,n)+'…':s;
 let files,z,sample,stack=[],log=[],active=-1,group='',limit=50,cache=[];
 const show=(id,v)=>$(id).hidden=!v;
 const where=o=>z.docs[o.file].name+' · 第 '+o.line+' 行';
 const locationRef=r=>where(r)+' · '+(r.parent===null?'\\'+r.cmd:r.cmd);
 const code=r=>{
   const {before,focus,after}=A.context(z,r);
   return '<code>'+h(before.trimStart())+'<mark>'+h(focus)+'</mark>'+h(after.trimEnd())+'</code>';
 };
 const flag=k=>'<span class="tag '+k+'">'+kinds[k]+'</span>';
 const alert=msg=>{$('problem').textContent=msg;show('problem',!!msg);};
 function modal(title,body,ok='关闭',fn,wide=false){
   dialog.classList.toggle('wide',wide);
   dialog.innerHTML='<form><div class="between"><h2 id="dlgTitle">'+title+'</h2><button type="button" id="close" aria-label="关闭" class="close">'+icon('close')+'</button></div>'+body+
      '<div role="alert" class="error" id="error" hidden></div><button type="submit" id="confirm" class="primary">'+ok+'</button></form>';
   const form=dialog.querySelector('form');
   form.onsubmit=e=>{
     e.preventDefault();
     try{fn?.();if(form.isConnected)dialog.close();}
     catch(err){$('error').textContent=err.message;show('error',true);$('error').scrollIntoView({block:'nearest'});}
   };
   $('close').onclick=()=>dialog.close();dialog.setAttribute('aria-labelledby','dlgTitle');
   if(!dialog.open)dialog.showModal();
   dialog.scrollTop=0;
 }
 function load(next,isExample=false,keep=false){
   const analyzed=A.analyze(next);files=next;z=analyzed;sample=isExample;
   if(!keep){stack=[];log=[];}
   cache=z.issues.map(q=>A.lower([q.title,q.detail,
     ...q.records.map(e=>[e.key,z.docs[e.file].name,cut(A.title(e),700),cut(A.field(e,'author'),600),A.doi(e)].join(' ')),
     ...q.tokens.slice(0,100).map(r=>z.docs[r.file].name)].join(' ')));
   group='';active=-1;limit=50;$('find').value='';alert('');
   $('files').textContent=files.length+' 份文件';
   $('scope').textContent=z.entries.length+' 条题录 · '+z.refs.filter(r=>r.parent===null).length+' 处正文引用 · '+z.refs.filter(r=>r.parent!==null).length+' 处关联';
   $('changes').textContent=log.length?log.length+' 次修改':'未修改';$('changes').disabled=!log.length;$('back').disabled=!stack.length;
   show('demo',sample);paint();
 }
 function paint(){
   const counts=new Map();
   for(const q of z.issues)counts.set(q.kind,(counts.get(q.kind)||0)+1);
   $('counts').innerHTML=Object.entries(kinds).map(([k,v])=>'<button data-kind="'+k+'" aria-pressed="'+(group===k)+'">'+v+'<b>'+(counts.get(k)||0)+'</b></button>').join('');
   const search=A.lower($('find').value.trim());
   const keys=Object.keys(kinds),found=z.issues.filter(q=>(group===''||group===q.kind)&&(!search||cache[q.id].includes(search)))
       .sort((a,b)=>keys.indexOf(a.kind)-keys.indexOf(b.kind));
   $('category').textContent=(kinds[group]||'待核对')+' · '+found.length;
   if(!found.slice(0,limit).some(q=>q.id===active))active=found[0]?.id??-1;
   $('items').innerHTML=found.slice(0,limit).map(q=>{
      const n=q.records.length?q.records.length+' 条题录':q.tokens.length?q.tokens.length+' 处引用':'';
      return '<button data-id="'+q.id+'" aria-pressed="'+(active===q.id)+'"><span class="label">'+flag(q.kind)+'<small>'+n+'</small></span><strong>'+h(cut(q.title))+'</strong></button>';
   }).join('')||'<p class="emptyMsg">没有匹配项</p>';
   show('more',found.length>limit);
   detail();
 }
 const excerpt=entry=>z.docs[entry.file].source.slice(entry.start,entry.end);
 function entryHtml(e,records){
   const author=A.field(e,'author'),year=A.field(e,'year')||A.field(e,'date'),journal=A.field(e,'journal')||A.field(e,'booktitle');
   const meta=[author,year,journal].filter(Boolean).map(x=>'<span>'+h(cut(x,320))+'</span>').join('');
   const targets=records.filter(x=>A.canMerge(e,x));
   return '<article class="entry"><div class="between wrap"><div class="row wrap"><strong>'+h(e.key)+'</strong><span class="tag unused">'+h(e.type)+'</span></div>'+
      '<small>'+h(where(e))+'</small></div><h3>'+h(cut(A.title(e)||'题名未填写或含宏',350))+'</h3><div class="meta">'+meta+'</div>'+
      (A.field(e,'doi')?'<small>DOI　'+h(cut(A.field(e,'doi'),180))+'</small>':'')+
      '<div class="actions"><button class="soft" data-rename="'+e.id+'">为此条改键</button>'+
      (targets.length?'<button data-merge="'+e.id+'">将此条合并到…</button>':'')+
      '<button class="link" data-raw="'+e.id+'">查看原文</button></div></article>';
 }
 function detail(){
   const q=z.issues[active],panel=$('details');
   if(!q){
     panel.innerHTML='<div class="emptyMsg"><h2>'+(z.issues.length?'当前筛选没有匹配项':'已检查范围内未发现问题')+'</h2><p>'+(z.issues.length?'换一个类型或清空搜索。':'请继续检查未导入的章节、宏定义与引用格式。建议在原工程副本中编译。')+'</p></div>';
     return;
   }
   let html='<div class="between wrap"><h2>'+h(cut(q.title,180))+'</h2>'+flag(q.kind)+'</div><p class="hint">'+h(q.detail)+'</p>';
   if(q.kind==='missing')html+='<button data-missing="1" class="soft">选择已有题录，修复引用</button>';
   if(q.records.length){
     html+='<div class="records">'+q.records.slice(0,20).map(e=>entryHtml(e,q.records)).join('')+'</div>';
     if(q.records.length>20)html+='<div class="note">仅展示前 20 条，完整位置见核对报告。可以按文件分批核对。</div>';
   }
   if(q.tokens.length)html+='<h3>引用位置 · '+q.tokens.length+'</h3><div class="refs">'+q.tokens.slice(0,15).map(r=>'<article><small>'+h(locationRef(r))+'</small>'+code(r)+'</article>').join('')+'</div>'+
     (q.tokens.length>15?'<small>先显示 15 处，报告中列出全部位置。</small>':'');
   if(q.source){
     const lines=z.docs[q.source.file].source.split(/\r\n|\r|\n/);
     html+='<pre>'+h(cut(lines[q.source.line-1]||'',1000))+'</pre>';
   }
   panel.innerHTML=html;
 }
 $('counts').onclick=e=>{
   const b=e.target.closest('[data-kind]');if(!b)return;
   group=group===b.dataset.kind?'':b.dataset.kind;limit=50;active=-1;$('items').scrollTop=0;paint();
 };
 $('reset').onclick=()=>{group='';$('find').value='';limit=50;active=-1;paint();};
 $('find').oninput=()=>{limit=50;active=-1;paint();};
 $('more').onclick=()=>{limit+=50;paint();};
 $('items').onclick=e=>{
   const b=e.target.closest('[data-id]');if(!b)return;
   active=+b.dataset.id;
   for(const row of $('items').children)row.setAttribute('aria-pressed',String(row===b));
   detail();
   if(innerWidth<741)$('details').scrollIntoView({block:'start'});
 };

 function preview(request){
   const ops=A.edits(z,request),out=A.apply(z,ops);
   const hasRemoval=request.action==='merge';
   const showValue=s=>h(cut(s,320));
   const rows=ops.slice(0,180).map(o=>'<p><small>'+h(where(o))+' · '+o.reason+'</small><code><del>'+showValue(o.before)+'</del>'+
     (o.after?' → <ins>'+showValue(o.after)+'</ins>':'')+'</code></p>').join('');
   const line='将修改 '+new Set(ops.map(x=>x.file)).size+' 份文件中的 '+ops.length+' 处。只写入浏览器中的副本，可以撤销。';
   modal('预览修改','<p>'+line+'</p><div class="review">'+rows+'</div>'+
     (ops.length>180?'<p class="hint">仅预览前 180 处。应用后可在修改记录核对每一行。</p>':'')+
     (hasRemoval?'<label class="alt"><input type="checkbox" id="verified" required>我已对照两条原文，确认保留目标整条内容。被移除条目的独有字段不会自动补入。</label>':'')+
     '<p class="hint">宏、别名和未导入的文件不会随之改写。应用后请重新编译核对。</p>',
     '应用到副本',()=>{
       const note=ops.map(o=>where(o)+' · '+o.reason+' · '+cut(o.before,170).replace(/\s+/g,' ')+(o.after?' → '+o.after:'')).join('\r\n');
       const previous=files;load(out,sample,true);
       stack.push(previous);log.push(note);
       if(stack.length>30)stack.shift();
       while(stack.length>1&&stack.reduce((n,group)=>n+group.reduce((s,f)=>s+f.source.length,0),0)>16000000)stack.shift();
       $('changes').disabled=false;$('back').disabled=false;$('changes').textContent=log.length+' 次修改';
       toast('已更新副本，并重新核对');
     },true);
 }
 function refChecks(refs,automatic=false){
   if(!refs.length)return '<p class="hint">没有找到使用这个键的引用。</p>';
   if(automatic)return '<p class="note">该键只有一条定义，将同步改写已识别的 '+refs.length+' 处正文或关联引用。</p>';
   return '<div class="between wrap"><b>勾选应改写的引用</b><button type="button" id="selectRefs" class="soft">全选</button></div>'+
     '<div class="review">'+refs.map(r=>'<label><input type="checkbox" value="'+r.id+'" class="ref"><span><small>'+h(locationRef(r))+'</small>'+code(r)+'</span></label>').join('')+'</div>';
 }
 function wire(){
   if(!$('selectRefs'))return;
   $('selectRefs').onclick=()=>{
     const items=[...dialog.querySelectorAll('.ref')],all=items.every(x=>x.checked);
     for(const x of items)x.checked=!all;
     $('selectRefs').textContent=all?'全选':'取消全选';
   };
 }
 const selected=()=>[...dialog.querySelectorAll('.ref:checked')].map(x=>+x.value);
 const desc=e=>e.key+' · '+cut(A.title(e)||'未识别题名',90)+' · '+where(e);
 function rename(e){
   const shared=z.byKey.get(e.key).length>1;
   const refs=z.usedBy.get(e.key)||[];
   modal('为此条改键','<p>'+h(desc(e))+'</p><label class="field">新的引用键<input id="newKey" maxlength="100" required value="'+h(A.fresh(z,e))+'"></label>'+
     (shared?'<p class="note">有其他条目也使用这个键。只勾选指向当前条目的引用，未勾选的保留原键。</p>':'')+
     refChecks(refs,!shared),
     '预览改动',()=>preview({action:'rename',from:e.id,to:$('newKey').value.trim(),refs:selected()}),true);
   wire();
 }
 function missing(q){
   const unique=z.entries.filter(e=>z.byKey.get(e.key).length===1);
   if(!unique.length){toast('没有可用的唯一文献键，请先导入正确的文献库或解决键冲突');return;}
   const candidates=unique.map(e=>({e,search:A.lower(desc(e)),same:A.lower(e.key)===A.lower(q.title)}))
     .sort((a,b)=>Number(b.same)-Number(a.same));
   modal('修复缺失的引用键','<p>待修复的键　<b>'+h(q.title)+'</b></p>'+
     '<label class="field">查找目标键或题名<input id="lookup" type="search" autocomplete="off"></label>'+
     '<label class="field">替换为<select id="target" required></select></label><p id="current" class="hint"></p>'+refChecks(q.tokens),
     '预览改动',()=>preview({action:'missing',from:q.title,to:$('target').value,refs:selected()}),true);
   const options=()=>{
     const query=A.lower($('lookup').value.trim());
     const matches=candidates.filter(x=>x.search.includes(query));
     $('target').innerHTML='<option value="">请选择已核实的条目</option>'+matches.slice(0,300).map(({e,same})=>'<option value="'+h(e.key)+'">'+(same?'近似键 · ':'')+h(desc(e))+'</option>').join('');
     $('current').textContent=matches.length>300?'仅显示前 300 项，请继续缩小范围。':'找到 '+matches.length+' 个唯一的键。';
   };
   $('lookup').oninput=options;
   $('target').onchange=()=>{
     const entry=z.byKey.get($('target').value)?.[0];
     $('current').textContent=entry?desc(entry):'请选择目标。';
   };
   options();wire();
 }
 function merge(e,q){
   const candidates=q.records.filter(x=>A.canMerge(e,x));
   modal('选定要保留的原文','<p class="note">这会从导出副本中移除下面一条，改用你选定的目标条目。两条的字段不会拼在一起。</p>'+
     '<details open><summary>将移除 · '+h(where(e))+'</summary><pre>'+h(excerpt(e))+'</pre></details>'+
     '<label class="field">保留并改引到<select id="target">'+candidates.map(x=>'<option value="'+x.id+'">'+h(desc(x))+'</option>').join('')+'</select></label>'+
     '<pre id="rawTarget"></pre>','预览改动',()=>preview({action:'merge',from:e.id,to:+$('target').value}),true);
   $('target').onchange=()=>$('rawTarget').textContent=excerpt(z.entries[+$('target').value]);
   $('target').onchange();
 }
 $('details').onclick=e=>{
   const d=e.target.dataset;
   try{
     if(d.missing)missing(z.issues[active]);
     if(d.rename!=null)rename(z.entries[+d.rename]);
     if(d.merge!=null)merge(z.entries[+d.merge],z.issues[active]);
     if(d.raw!=null){const item=z.entries[+d.raw];modal('条目原文','<p>'+h(where(item))+'</p><pre>'+h(excerpt(item))+'</pre>','关闭',null,true);}
   }catch(err){toast(err.message);}
 };
 $('back').onclick=()=>{
   if(!stack.length)return;
   log.pop();load(stack.pop(),sample,true);toast('已撤销最近一次修改');
 };
 $('changes').onclick=()=>modal('修改记录','<p class="hint">行号为每次修改前的位置。当前可撤销最近 '+stack.length+' 次操作。</p><pre>'+h(log.map((line,i)=>(i+1)+'. '+line).join('\n\n'))+'</pre>','关闭',null,true);
 $('files').onclick=()=>modal('已导入的文件','<div class="review">'+z.docs.map(f=>'<p><b>'+h(f.name)+'</b><small>'+
    (f.type==='bib'?z.entries.filter(x=>x.file===f.id).length+' 条题录':z.refs.filter(x=>x.file===f.id).length+' 处引用')+
    ' · '+f.source.length+' 字符</small></p>').join('')+'</div><p class="hint">可在“导入文件”中选择保留这些文件，再添加其他章节。文件名需要互不相同。</p>');
 $('list').onclick=()=>download('引文核对.txt',A.report(z,log));
 $('export').onclick=async()=>{
   const name='CampusKit-reference-report.txt';
   $('export').disabled=true;
   try{
     const entries=files.map(f=>({name:f.name,file:new Blob([f.source])}));
     entries.push({name,file:new Blob([A.report(z,log)])});
     const zip=await Packet.archive(entries);
     download('引文核对-副本.zip',zip,'application/zip');toast('已导出全部副本与核对报告。请先解压到新目录检查');
   }catch(err){alert(err.message);}
   finally{$('export').disabled=false;}
 };
 $('load').onclick=()=>$('input').click();
 $('input').onchange=async e=>{
   const list=[...e.target.files];e.target.value='';if(!list.length)return;
   alert('');$('load').disabled=true;const before=z;
   try{
     if(list.length>60||list.reduce((n,f)=>n+f.size,0)>12*1024*1024)throw Error('请选择最多 60 份、合计 12 MB 以内的 UTF-8 文本');
     const decoder=new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}),incoming=[];
     for(const f of list){
       if(!CiteScan.formatOf(f.name))throw Error('只接受 .bib 和 .tex 纯文本');
       try{incoming.push({name:f.name,source:decoder.decode(await f.arrayBuffer())});}
       catch{throw Error(f.name+' 无法以 UTF-8 读取，请先检查编码。');}
     }
     if(before!==z||dialog.open)throw Error('当前内容已改变，请重新选择文件');
     modal('导入 '+list.length+' 份文件','<p>'+h(incoming.map(x=>x.name).join('、'))+'</p>'+
       (sample?'<p class="hint">将替换虚构示例。</p>':'<label class="alt"><input type="checkbox" id="append" checked>保留当前文件副本，追加其他章节和文献库</label>')+
       '<p class="hint">请不要导入同名文件。导入后将重置撤销和修改历史，可先导出当前副本。</p>','开始核对',
       ()=>load($('append')?.checked?[...files,...incoming]:incoming));
   }catch(err){alert(err.message);}
   finally{$('load').disabled=false;}
 };
 $('paste').onclick=()=>modal('粘贴文献库和正文',
   '<label class="field">文献库 · references.bib<textarea id="bib" rows="7" required placeholder="@article{key, title={Example}, year={2026}}"></textarea></label>'+
   '<label class="field">正文 · main.tex（可选）<textarea id="tex" rows="5" placeholder="See \\cite{key}."></textarea></label>'+
   '<p class="hint">将替换全部当前文件和修改记录，仅适合粘贴小段 UTF-8 文本。要保留原始文件名与换行符，请使用导入文件。</p>','开始核对',()=>{
     const next=[{name:'references.bib',source:$('bib').value}];
     if($('tex').value.trim())next.push({name:'main.tex',source:$('tex').value});
     load(next);
   },true);
 $('example').onclick=()=>modal('恢复示例','<p>将替换当前文件与修改记录，请先导出需要保留的副本。</p>','恢复示例',()=>load(demo,true));
 $('help').onclick=()=>modal('核对流程',
   '<p>一起导入 .bib 文献库和 .tex 章节。先看同名键，结合题名和正文位置，为不同论文分配不同键。再检查缺失引用和相似题录。</p>'+
   '<p>只有 DOI 一致，或一方没有 DOI 且题名、作者、年份一致时，才提供人工合并入口。两篇文章即使共用一个键，也不会被自动移除。</p>'+
   '<p>识别常见 cite、citep、citet、parencite、textcite、nocite 等命令以及 crossref、xdata 等字段。忽略普通注释和部分代码环境，不展开 TeX 宏和 BibTeX 字符串，不检查网络来源。</p>'+
   '<p>可能存在未扫描的动态引用、别名、未导入章节和自定义环境。暂未引用不等于可以删除。请对照正文、原论文及编译日志核对。</p>'+
   '<p class="note">页面不会运行 TeX，也不自动保存。ZIP 包含当前所有副本和报告，不含图片等其他工程文件。请解压到新目录自行检查，避免直接覆盖原稿。</p>');
 load(demo,true);
})();
