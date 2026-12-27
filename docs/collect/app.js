'use strict';
(()=>{
 const {$,h,copy,toast,download,icon}=Kit, C=Collect;
 let people,items,files,matches,result,decisions=new Map(),tab='issues',page=0,demo;
 const modal=$('dialog'),size=12;
 const txtRoster=()=>people.map(p=>p.id+'\t'+p.name).join('\n');
 const txtRules=()=>items.map(r=>r.title+' '+r.types.join(' ')).join('\n');
 const who=i=>people[i]?people[i].id+' '+people[i].name:'待指定';
 const bytes=f=>f.size==null?'仅文件名':f.size>1048576?(f.size/1048576).toFixed(1)+' MiB':f.size>=1024?Math.ceil(f.size/1024)+' KiB':f.size+' B';
 function show(title,body,go,submit){
   modal.innerHTML='<form><div class="between"><h2>'+h(title)+'</h2><button type="button" class="close" aria-label="关闭" data-close>'+icon('close')+'</button></div>'+body+
     '<p id="err" class="error" role="alert" hidden></p>'+(go?'<button class="primary" id="accept">'+h(go)+'</button>':'')+'</form>';
   modal.querySelector('form').onsubmit=ev=>{
     ev.preventDefault();
     try{if(submit)submit();else modal.close();}
     catch(err){$('err').textContent=err.message;$('err').hidden=false;}
   };
   if(!modal.open)modal.showModal();
   modal.scrollTop=0;
 }
 function start(roster,rules,uploads,sample){
   const next=C.roster(roster),req=C.rules(rules),m=C.inspectAll(uploads,next,req);
   people=next;items=req;files=uploads;matches=m;
   decisions.clear();demo=sample;tab=files.length?'issues':'students';
   modal.close();render(true);
   if(files.length&&!result.unhandled.length)switchTab('students');
 }
 function example(){
   const people='001 林遥\n002 周澄\n003 张宇\n004 宋雨\n005 张宇\n006 陈夏\n007 许舟\n008 南乔\n009 苏言';
   const uploads=C.fileNames('001_林遥_作业.pdf\n002_周澄_报告.pdf\n002_周澄_修订版.pdf\n张宇_实验报告.docx\n004_陈夏.pdf\n007_许舟.docx\n008_南乔.pdf');
   start(people,'实验报告 pdf docx',uploads,true);
 }
 function edit(fresh,after){
   show(fresh?'新建核对':'编辑核对范围',
     '<label class="field">名单 · 每行一位同学<textarea id="roster" rows="7" placeholder="学号&#9;姓名&#10;001&#9;林遥&#10;002&#9;周澄" spellcheck="false">'+(fresh?'':h(txtRoster()))+'</textarea><small>可从表格复制两列。保留学号前的 0，重名同学用学号区分。</small></label>'+
     '<label class="field">必交材料 · 每行一项<textarea id="rules" rows="3" spellcheck="false">'+(fresh?'作业 pdf docx':h(txtRules()))+'</textarea><small>项目名后写可接受的后缀，空格分开。如需另交源码压缩包，新增一行“源码 zip”。</small></label>'+
     (!demo&&fresh?'<div class="error">新建会清空当前核对记录。请先自行保存需要的核对表。</div>':!fresh&&decisions.size?'<div class="error">修改名单或要求后会重新匹配，清除人工选择。</div>':''),
     fresh?'创建并开始收件':'应用并重新匹配',()=>{
       start($('roster').value,$('rules').value,fresh?[]:files,!fresh&&demo);
       if(after)after();
     });
 }
 function update(newFiles){
   if(!newFiles.length)throw Error('没有可核对的文件名');
   if(files.length+newFiles.length>2000)throw Error('一次最多核对 2000 份文件');
   const next=C.inspectAll(newFiles,people,items);
   files.push(...newFiles);matches.push(...next);modal.close();
   render(true);
   switchTab(result.unhandled.length?'issues':'students');
   toast('新增 '+newFiles.length+' 份，已保留之前的选择');
 }
 function add(real){
   if(!real.length)return;
   const use=()=>{try{update(real);}catch(e){toast(e.message);}};
   if(demo)edit(true,use);else use();
 }
 const paste=()=>show('粘贴文件名',
   '<label class="field">每行一个，含扩展名<textarea id="names" rows="9" spellcheck="false" placeholder="001_林遥.pdf&#10;002_周澄.docx"></textarea></label><p class="hint">可粘贴复制的文件路径，只取最后一段名称。不检查文件大小，也不能直接用于打包。如果准备打包，请选择真实文件。</p>',
   '加入核对',()=>update(C.fileNames($('names').value)));
 function switchTab(key){
   tab=key;page=0;$('search').value='';draw();
 }
 function render(reset=false){
   if(reset){page=0;$('search').value='';}
   result=C.summarize(files,people,items,matches,decisions);
   $('demo').hidden=!demo;
   $('reset').textContent=demo?'还原示例':'清空并返回示例';
   $('brief').innerHTML='<div class="between"><b>'+people.length+' 位同学</b><small>每人必交 '+items.length+' 项</small></div>'+
     items.map(r=>'<div class="between"><span>'+h(r.title)+'</span><small>'+h(r.types.join(' / ').toUpperCase())+'</small></div>').join('');
   $('number').textContent=demo?'拖入文件，开始核对':files.length?'已加入 '+files.length+' 份 · 可继续添加':'点击或拖入文件';
   const stats=Object.entries(result.counts).sort(([a],[b])=>['ok','review','open'].indexOf(a)-['ok','review','open'].indexOf(b));
   $('counts').innerHTML=stats.map(([k,n])=>'<div class="stat '+k+'"><b>'+n+'</b>'+C.title[k]+'</div>').join('')+
    '<div class="meter">'+stats.filter(([,n])=>n).map(([k,n])=>'<span class="'+k+'" style="flex:'+n+'"></span>').join('')+'</div>';
   $('pack').disabled=Boolean(result.why);
   $('why').textContent=(result.why||'将归档 '+result.packed.length+' 份已确认文件')+'。核对表和压缩包含个人信息，请妥善保管。';
   draw();
 }
 function fileRow(e){
   const known=e.kind==='ok'||e.kind==='duplicate';
   const manual=decisions.has(e.i);
   return '<div class="item '+e.kind+'"><span class="ext '+(['pdf','zip'].includes(e.ext)?e.ext:'')+'">'+h(e.ext.slice(0,4).toUpperCase()||'—')+'</span>'+
    '<div><div class="rowline"><b>'+h(e.file.name)+'</b><small>'+bytes(e.file)+'</small></div>'+
    '<p class="detail">'+h(e.reason)+(known?' · '+h(who(e.person))+' / '+h(items[e.item].title):'')+'</p></div>'+
    '<button data-file="'+e.i+'" class="'+(known&&!manual&&e.kind!=='duplicate'?'':'soft')+'">'+(manual?'更改':known&&e.kind==='ok'?'查看':'核对')+'</button></div>';
 }
 function studentRow(p){
   const k=result.status[p];
   return '<div class="item '+k+'"><span class="avatar">'+h(Array.from(people[p].name)[0])+'</span><div><div class="rowline"><b>'+h(who(p))+'</b><span class="badge">'+C.title[k]+'</span></div>'+
    '<p class="detail">'+result.grid[p].map((c,j)=>h(items[j].title)+' '+(c.kind==='ok'?'✓':c.kind==='open'?'暂无':C.title[c.kind])).join(' · ')+'</p></div>'+
    '<button data-student="'+p+'">明细</button></div>';
 }
 function draw(){
   const q=$('search').value.trim().toLowerCase();
   const ids=result.entries.filter(e=>(e.file.name+' '+matches[e.i].possible.concat(e.person).map(who).join(' ')).toLowerCase().includes(q));
   const rows=tab==='students'?people.map((_,i)=>i).filter(p=>who(p).toLowerCase().includes(q)||ids.some(e=>e.person===p||matches[e.i].possible.includes(p))):ids.filter(e=>tab==='all'||['duplicate','review'].includes(e.kind));
   const count=Math.ceil(rows.length/size);
   page=Math.max(0,Math.min(count-1,page));
   const msg=tab==='issues'?'每一份重交都会列出。选择保留的版本，或人工指定归属。':tab==='students'?'“未匹配齐”仅代表当前文件中未找到足够材料，请先联系本人确认。':'可撤销人工判断、找回忽略的文件。';
   $('caption').innerHTML=icon('info',16)+'<span>'+msg+'</span>';
   for(const btn of $('tabs').children){
     btn.setAttribute('aria-pressed',String(tab===btn.dataset.tab));
     if(btn.dataset.tab==='issues')btn.textContent='待核文件 '+result.unhandled.length;
   }
   $('list').innerHTML=rows.slice(page*size,page*size+size).map(tab==='students'?studentRow:fileRow).join('')||
    '<div class="empty"><h3>'+(q?'没有找到匹配项':!files.length?'还未添加文件':'当前没有待核文件')+'</h3><p class="hint">'+(q?'请调整搜索内容。':tab==='issues'?'切换到名单，核对每个人的提交情况。':'可选取本机文件，或直接粘贴文件名。')+'</p></div>';
   $('pager').innerHTML='<span>共 '+rows.length+' 条</span>'+(count>1?'<div class="row"><button data-shift="-1" '+(page?'':'disabled')+'>上一页</button>'+(page+1)+' / '+count+'<button data-shift="1" '+(page===count-1?'disabled':'')+'>下一页</button></div>':'');
 }

 function detail(p){
   const body=result.grid[p].map((c,j)=>'<div class="candidates"><strong>'+h(items[j].title)+'</strong>'+
    (c.hold.length+c.inbox.length?[...c.inbox,...c.hold].map(i=>'<button type="button" data-file="'+i+'">'+h(files[i].name)+' · '+h(result.entries[i].reason)+'</button>').join(''):'<small>还没有匹配的文件</small>')+'</div>').join('');
   show(who(p),body,'返回');
 }
 function decide(i,val){
   if(val===null)decisions.delete(i);
   else decisions.set(i,val);
   modal.close();render();
 }
 function review(i){
   const m=matches[i],e=result.entries[i],dups=e.kind==='duplicate'?result.grid[e.person][e.item].inbox.filter(x=>x!==i):[];
   const options=Array.from(new Set([...m.possible,...people.map((_,p)=>p)]));
   const pSel=e.kind==='review'&&m.reasons.some(r=>r.includes('冲突')||r.includes('多个'))?-1:e.person;
   const body='<div class="note"><div class="file">'+h(e.file.name)+'</div>'+bytes(e.file)+' · '+h(m.reasons.join(' · ')||'学号、姓名吻合')+'</div>'+
    (dups.length?'<div class="stack"><div class="error">另有 '+dups.length+' 份同项材料。请自行判断版本。</div><div class="preview">'+dups.map(t=>'<div>'+h(files[t].name)+' · '+bytes(files[t])+'</div>').join('')+'</div><button type="button" class="soft" id="retain">保留当前这份，忽略其余 '+dups.length+' 份</button></div>':'')+
    (m.blocked?'<p>空文件和不符合材料格式的文件不能归档。请先忽略，向本人收取正确版本。</p>':
     '<label class="field">归属同学<select id="person" required><option value="">请人工确认</option>'+options.map(p=>'<option value="'+p+'" '+(pSel===p?'selected':'')+'>'+h(who(p))+'</option>').join('')+'</select></label>'+
     '<label class="field">材料类别<select id="item" required><option value="">请选择</option>'+m.choices.map(j=>'<option value="'+j+'" '+(j===e.item?'selected':'')+'>'+h(items[j].title)+'</option>').join('')+'</select></label>')+
    '<div class="between wrap"><button type="button" id="skip" class="danger">忽略此文件</button>'+(decisions.has(i)?'<button type="button" id="undo" class="link">撤销人工判断</button>':'')+'</div>';
   show('核对文件',body,m.blocked?'返回':'确认归属',()=>{
     if(m.blocked){modal.close();return;}
     decide(i,{person:Number($('person').value),item:Number($('item').value)});
   });
   $('skip').onclick=()=>decide(i,'skip');
   if($('undo'))$('undo').onclick=()=>decide(i,null);
   if($('retain'))$('retain').onclick=()=>{
     for(const other of dups)decisions.set(other,'skip');
     decide(i,{person:e.person,item:e.item});
     toast('已保留当前版本，可在全部文件里撤销');
   };
 }
 function pack(){
   if(result.why)return toast(result.why);
   const {packed,total,counts}=result;
   show('确认归档内容',
    '<p>归档 '+packed.length+' 份 · '+bytes({size:total})+'。名单中有 '+counts.open+' 人暂未匹配齐。以下是打包后的文件名。</p>'+
    '<div class="preview">'+packed.map(x=>'<p>'+h(x.name)+'</p>').join('')+'</div>'+
    '<p class="error">包含学号、姓名和原始文件内容。请核对接收方。这里只检查文件名、后缀和大小，不能验证文件内容。</p>',
    '读取文件并下载 ZIP',async()=>{
     const submit=$('accept');
     submit.disabled=true;modal.querySelector('[data-close]').disabled=true;
     modal.oncancel=ev=>ev.preventDefault();
     try{
       const blob=await Packet.archive(packed,(a,b)=>{submit.textContent='正在读取 '+a+' / '+b;});
       download('班级材料.zip',blob,'application/zip');modal.close();toast('已打包 '+packed.length+' 份材料');
     }catch(err){$('err').textContent='打包失败。文件可能已移动或被修改。'+err.message;$('err').hidden=false;}
     finally{modal.oncancel=null;submit.disabled=false;submit.textContent='读取文件并下载 ZIP';modal.querySelector('[data-close]').disabled=false;}
    });
 }
 $('new').onclick=()=>edit(true);
 $('edit').onclick=()=>edit(false);
 $('reset').onclick=()=>demo?example():show('清空当前核对','<p>本页的名单、文件选择与人工判断都会清空，已下载的文件不受影响。</p>','确认清空',example);
 $('search').oninput=()=>{page=0;draw();};
 $('choose').onclick=()=>$('pick').click();
 $('folder').hidden= !('webkitdirectory' in $('directory'));
 $('folder').onclick=()=>$('directory').click();
 for(const input of [$('pick'),$('directory')])input.onchange=()=>{const f=Array.from(input.files);input.value='';add(f);};
 $('paste').onclick=()=>demo?edit(true,paste):paste();
 document.addEventListener('dragover',e=>{if(e.dataTransfer.types.includes('Files'))e.preventDefault();});
 document.addEventListener('drop',e=>{if(e.dataTransfer.types.includes('Files'))e.preventDefault();});
 $('drop').ondragover=ev=>{ev.preventDefault();$('drop').classList.add('active');};
 $('drop').ondragleave=()=>$('drop').classList.remove('active');
 $('drop').ondrop=ev=>{
   ev.preventDefault();$('drop').classList.remove('active');
   if(Array.from(ev.dataTransfer.items).some(f=>f.webkitGetAsEntry?.()?.isDirectory))return toast('如需核对整个目录，请使用“选文件夹”');
   add(Array.from(ev.dataTransfer.files));
 };
 document.addEventListener('click',ev=>{
   const btn=ev.target.closest('button');
   if(!btn)return;
   const d=btn.dataset;
   if(d.close!==undefined)modal.close();
   if(d.tab)switchTab(d.tab);
   if(d.file!==undefined)review(Number(d.file));
   if(d.student!==undefined)detail(Number(d.student));
   if(d.shift){page+=Number(d.shift);draw();$('tabs').scrollIntoView({block:'nearest'});}
 });
 $('group').onclick=()=>show('预览群提醒','<p class="note" id="message">'+h(C.notice(result))+'</p><p class="hint">只含统计信息。复制后由你决定是否发送。</p>','复制提醒',()=>{copy(C.notice(result));modal.close();});
 $('audit').onclick=()=>show('下载个人核对表','<p>包含名单、文件名与判断结果，仅供私下核对。按文本导入表格软件，学号前加单引号以保留前导零。</p>','下载 CSV',()=>{download('班级材料核对表.csv',C.csv(result,people,items),'text/csv;charset=utf-8');modal.close();});
 $('pack').onclick=pack;
 $('help').onclick=()=>show('用法与限制',
   '<p>新建后将表格中的学号、姓名两列粘贴到名单。每人每项交一份，后缀可多选。同一后缀用于多个项目时，文件名里请写清项目名。</p>'+
   '<p>仅凭姓名或仅凭学号不能直接确认。学号需独立于相邻英文字母和数字。建议用下划线分开学号、姓名和材料名。本人确认后，可手动调整归属或忽略错误文件。</p>'+
   '<p>支持最多 500 人、8 项材料和 2000 个文件。ZIP 限 256 MiB，原样存放，不压缩内容。只粘贴文件名可做统计，原件需另选。刷新页面会清空记录。</p>'+
   '<p class="hint">可选后缀 · '+C.allowed.join(' / ')+'</p>','知道了');
 example();
})();
