'use strict';
(()=>{
 const M=CreditPlan,F=CreditFiles,A=CreditAudit;
 const {$,h,icon,download,toast,randomId}=Kit,{show:amt}=M;
 let z=A.analyze(M.example()),sample=true,level=2,history=[],filter='all',limit=40,lookup;
 const dialog=$('dialog'),set=(id,v)=>{$(id).textContent=v;},show=(id,on)=>{$(id).hidden=!on;};
 const has=(s,q)=>M.canonical(s).includes(q);
 const tag=(s,kind='')=>'<span class="tag '+kind+'">'+h(s)+'</span>';
 const issue=msg=>{set('message',msg);show('message',!!msg);if(msg)$('message').scrollIntoView({block:'nearest'});};
 const options=(pairs,chosen)=>pairs.map(([key,text])=>'<option value="'+h(key)+'"'+(key===chosen?' selected':'')+'>'+h(text)+'</option>').join('');
 const measure=(id,label,v,step='0.01',max=999.99)=>'<label class="field">'+label+'<input type="number" min="0" max="'+max+'" step="'+step+'" id="'+id+'" value="'+v+'" required></label>';
 function modal(title,content,ok='关闭',onSubmit,wide=false){
   dialog.classList.toggle('wide',wide);
   dialog.innerHTML='<form><div class="between"><h2 id="dlg">'+title+'</h2><button id="close" class="close" type="button" aria-label="关闭">'+icon('close')+'</button></div>'+
       content+'<p class="error" id="error" role="alert" hidden></p><button type="submit" class="primary" id="confirm">'+ok+'</button></form>';
   dialog.setAttribute('aria-labelledby','dlg');
   const form=dialog.querySelector('form');
   $('close').onclick=()=>dialog.close();
   form.onsubmit=e=>{
     e.preventDefault();
     try{onSubmit?.();if(form.isConnected)dialog.close();}
     catch(err){set('error',err.message);show('error',true);$('error').scrollIntoView({block:'nearest'});}
   };
   if(!dialog.open)dialog.showModal();dialog.scrollTop=0;
 }
 function update(next,msg,newLevel=level,example=sample,reset=false){
   const newZ=A.analyze(next);
   if(reset){history=[];filter='all';$('find').value='';limit=40;}
   else{history.push({p:z.p,sample,level});if(history.length>25)history.shift();}
   z=newZ;level=newLevel;sample=example;issue('');render();
   if(msg)toast(msg);
 }
 function change(edit,msg,newLevel=level){
   const next=M.validate(z.p);edit(next);update(next,msg,newLevel);
 }
 function render(){
   const {p,stages}=z,s=stages[level];
   lookup=new Map(p.modules.map(m=>[m.id,m]));
   show('demo',sample||p.title.includes('虚构示例'));set('demo',sample?'虚构示例':'示例要求');
   set('title',p.title);$('undo').disabled=!history.length;
   $('stages').innerHTML=stages.map((g,i)=>{
     const pending=g.groups.filter(x=>!x.ok).length;
     const fraction=p.target?g.total/p.target:p.count?g.count/p.count:p.modules.length?(g.groups.length-pending)/g.groups.length:0;
     return '<button data-l="'+i+'" aria-pressed="'+(i===level)+'"><div class="between wrap"><span>'+M.stages[i]+'</span><b>'+g.count+' 门</b></div>'+
       '<div class="amount"><strong>'+amt(g.total)+'</strong> <small>'+(p.target?'/ '+amt(p.target)+' 学分':'学分')+'</small></div>'+
       '<div class="line"><i style="width:'+Math.min(100,100*fraction)+'%"></i></div>'+
       '<small>'+(!g.defined?'未设要求':pending?pending+' 项模块待补':g.ok?'所列项满足':'总量或课号待补')+'</small></button>';
   }).join('');
   show('limited',s.limited);
   const pending=s.groups.filter(g=>!g.ok);
   const desc=[];
   if(s.need||s.fewer)desc.push('总量差 '+F.gap(s));
   if(s.missing.length)desc.push('还缺 '+s.missing.length+' 门指定课');
   for(const g of pending.slice(0,3))desc.push(g.m.name+' 差 '+F.gap(g));
   if(pending.length>3)desc.push('另有 '+(pending.length-3)+' 项未满足');
   const title=!s.defined?'先填写培养要求':s.ok?'本次试算满足已填要求':s.need||s.fewer?'总量未满':p.target||p.count?'总量达到，仍有缺口':'仍有未满足项';
   const notice=!s.defined?'在“修改要求”设置总量或课号，再按培养方案添加模块。':desc.join('，')||(level?'以所选课程全部通过为前提，请向教务核实。':'请继续核实替代关系、先修和其他校规。');
   $('summary').className='note '+(s.ok?'ok':s.defined?'attention':'');
   $('summary').innerHTML='<strong>'+h(title)+'</strong><span>'+h(notice)+'</span>'+
     (z.similar.length?'<span>存在同名不同课号，请核对替代关系。</span>':'')+
     (!sample&&p.title.includes('虚构示例')?'<span>仍在使用示例要求，请按自己的培养方案调整。</span>':'');
   $('modules').innerHTML=s.groups.map((g,i)=>{
     const m=g.m;
     const percent=Math.round(100*Math.min(1,m.units?g.units/m.units:1,m.count?g.count/m.count:1));
     const amount=amt(g.units)+(m.units?' / '+amt(m.units):'')+' 学分';
     return '<article class="mod '+(g.ok?'':'short')+'"><button class="details" data-show="'+i+'"><span class="between wrap">'+
       '<span class="label">'+h(m.name)+tag(M.kinds[m.kind],m.kind)+'</span><span class="amount">'+amount+'<small>'+g.count+(m.count?' / '+m.count:'')+' 门</small></span></span>'+
       '<span class="info"><span class="track"><i style="width:'+percent+'%"></i></span><em>'+(g.ok?'满足':'差 '+F.gap(g))+'</em></span></button>'+
       '<button class="link" data-mod="'+i+'" aria-label="编辑'+h(m.name)+'">编辑</button></article>';
   }).join('')||'<p class="empty">按培养方案添加模块，或只填总量和必修课号。</p>';
   $('must').innerHTML='<div class="between wrap"><h3>指定课号</h3><small>'+(p.required.length?p.required.length-s.missing.length+' / '+p.required.length+' 门':'未设置')+'</small></div>'+
      '<div class="chips">'+p.required.map(k=>tag((s.missing.includes(k)?'缺 ':'✓ ')+k,s.missing.includes(k)?'absent':'complete')).join('')+'</div>';
   $('plans').innerHTML=p.courses.map((r,i)=>r.status!=='plan'?'':'<div class="option"><label><input type="checkbox" data-plan="'+i+'" '+(r.chosen?'checked':'')+'><span><b>'+h(r.name)+' · '+amt(r.units)+' 学分</b><small>'+h(r.code)+' · '+h(r.eligible.map(id=>lookup.get(id).name).join(' / ')||'仅总量')+'</small></span></label>'+
     '<button class="link" data-edit="'+i+'">编辑</button></div>').join('')||'<p class="empty">添加想选的课程，逐门比较能补上哪些要求。</p>';
   const check=(key,v)=>'<div><span>'+key+'</span><b>'+v+'</b></div>';
   const proj=z.stages[2];
   const gaps=proj.groups.filter(g=>!g.ok).map(g=>g.m.name+' 差 '+F.gap(g));
   if(proj.missing.length)gaps.push('缺 '+proj.missing.length+' 门指定课');
   if(proj.need||proj.fewer)gaps.unshift('总量差 '+F.gap(proj));
   set('projection','选中 '+(proj.count-stages[1].count)+' 门，共增加 '+amt(proj.total-stages[1].total)+' 学分。'+
     (gaps.length?gaps.slice(0,2).join('，')+(gaps.length>2?' 等 '+gaps.length+' 项。':'。'):proj.ok?'拟选后满足已填要求。':'请先设置培养要求。')+
     (proj.limited?' 搜索已达上限。':''));
   $('checks').innerHTML=check('同名不同课号',z.similar.length+' 组')+check('只计总量的课程',s.rows.filter(x=>!x.eligible.length).length+' 门')+
      check('分配相对前一列变化',s.moved.length+' 门')+check('已锁定归属',s.rows.filter(x=>x.lock).length+' 门');
   renderRows();
 }
 const listOf=(arr)=>arr.map(id=>lookup.get(id).name).join('、');
 function renderRows(){
   const {p}=z,s=z.stages[level],q=M.canonical($('find').value.trim());
   const filters=[['all','全部'],...Object.entries(M.statuses),['uncat','无模块']];
   $('filters').innerHTML=filters.map(([k,label])=>'<button data-filter="'+k+'" aria-pressed="'+(k===filter)+'">'+label+'</button>').join('');
   const found=p.courses.flatMap((r,i)=>{
     if(filter!=='all'&&(filter==='uncat'?r.eligible.length>0:r.status!==filter))return [];
     return q&&![r.name,r.code,listOf(r.eligible)].some(x=>has(x,q))?[]:[i];
   });
   $('courses').innerHTML=found.slice(0,limit).map(i=>{
     const r=p.courses[i],result=s.results.get(r.code);
     const one=r.eligible.filter(id=>lookup.get(id).kind==='one');
     const chips=result?result.selected.map(id=>tag(lookup.get(id).name)).join('')||tag('仅总量'):'<small>本列不计入</small>';
     const select=one.length>1?'<select data-lock="'+i+'" aria-label="调整 '+h(r.code)+' 的归属">'+options([['','自动归属'],...one.map(id=>[id,'锁定 · '+lookup.get(id).name])],r.lock)+'</select>':
       '<small>'+h(r.lock?'已锁定 · '+lookup.get(r.lock).name:!result&&r.eligible.length?'可计入 · '+listOf(r.eligible):r.eligible.length?'固定归属':'未设模块')+'</small>';
     return '<article class="record"><div><b>'+h(r.name)+'</b><p><small>'+h(r.code)+'</small></p></div><div>'+amt(r.units)+' 学分<p><small class="status">'+M.statuses[r.status]+'</small></p></div>'+
      '<div class="chips">'+chips+'</div><div class="attribution">'+select+'</div><button class="link edit" data-edit="'+i+'">编辑</button></article>';
   }).join('')||'<p class="empty">'+(p.courses.length?'没有匹配的课程。':'可以直接加课程，也可以从表格粘贴。')+'</p>';
   set('shown','显示 '+Math.min(found.length,limit)+' / '+found.length+' 门 · 归属按「'+M.stages[level]+'」显示');show('more',found.length>limit);
 }
 function details(i){
   const s=z.stages[level],g=s.groups[i],m=g.m;
   const other=s.rows.filter(r=>r.eligible.includes(m.id)&&!g.codes.includes(r.code));
   const def=m.kind==='union'?'汇总 '+listOf(m.members)+'。重复计入已扣除 '+g.saved+' 次，共 '+amt(g.savedUnits)+' 学分。':
     m.kind==='also'?'有资格的每门课都可以同时满足此项和其他要求。':'每门课在所有单选模块中只取一个归属。下面会列出分到其他模块的候选课。';
   const line=(row,here)=>{
     const x=s.results.get(row.code);
     return '<article><div class="between wrap"><b>'+h(row.name)+' · '+amt(row.units)+' 学分</b><button type="button" class="soft" data-open="'+z.p.courses.indexOf(row)+'">改归属</button></div>'+
       '<small>'+h(row.code)+'　'+M.statuses[row.status]+'　'+(here?'计入本项':'归入其他模块')+'　'+h(listOf(x.selected))+'</small></article>';
   };
   modal('模块明细','<h3>'+h(m.name)+' · '+M.stages[level]+'</h3><p class="fine">'+h(def)+'</p>'+
      '<p class="note">计入 '+g.count+' 门、'+amt(g.units)+' 学分。'+(g.ok?'本项满足。':'还差 '+F.gap(g)+'。')+'</p>'+
      '<div class="dialog-list">'+s.rows.filter(r=>g.codes.includes(r.code)).map(r=>line(r,true)).join('')+
       (other.length?'<h3>已归入其他模块</h3>'+other.map(x=>line(x,false)).join(''):'')+'</div>','关闭',null,true);
   for(const b of dialog.querySelectorAll('[data-open]'))b.onclick=()=>course(+b.dataset.open);
 }
 $('inspect').onclick=()=>{
   const s=z.stages[level];
   const rows=[];
   const add=(title,body)=>rows.push('<article><b>'+title+'</b><small>'+h(body)+'</small></article>');
   for(const codes of z.similar)add('同名不同课号，请核对替代关系',codes.join('、')+'。尚未合并，必要时将其中一门标为不计入。');
   for(const x of s.moved)add('试算归属变化',x.code+' 从 '+lookup.get(x.was).name+' 调整至 '+lookup.get(x.now).name);
   for(const r of s.rows){
     if(!r.eligible.length)add('仅计总量',r.code+' · '+r.name);
     if(r.lock)add('锁定归属',r.code+' · '+r.name+' → '+lookup.get(r.lock).name);
   }
   modal('归属核对','<p>同名提醒覆盖全部候选课程。其余记录按“'+M.stages[level]+'”统计。不同列可以重新分配单选归属。</p>'+
     '<div class="dialog-list">'+(rows.join('')||'<p>本次没有额外提醒。</p>')+'</div><p class="fine">正式认定以教务记录为准。存在多个单选去向时，可在下方课程记录手工锁定。</p>','关闭',null,true);
 };

 function goals(fresh=false){
   const p=fresh?M.empty():z.p;
   modal(fresh?'新建培养方案':'修改培养要求',
    (fresh?'<p class="fine">新建会替换当前计划。请先保存已有记录。可先填总量，再加分项要求。</p>':'')+
    '<label class="field">方案名称<input id="planName" value="'+h(p.title)+'" maxlength="45" required></label>'+
    '<div class="two">'+measure('target','总学分下限',amt(p.target))+measure('amount','总门数下限',p.count,1,500)+'</div>'+
    '<label class="field">须通过的课号 · 可空白<textarea id="required" rows="3" placeholder="CS101、M102">'+h(p.required.join('、'))+'</textarea></label>'+
    '<p class="fine">不限制学分或门数时填 0。课号用逗号、换行或顿号分隔。课号会统一大小写和全角半角，请使用唯一课号。</p>'+
    (fresh?'<label class="field">一次创建多个单选模块 · 可留空<textarea id="quick" rows="4" placeholder="模块名,最低学分,最低门数&#10;专业基础,20,0&#10;人文通识,4.5,2"></textarea></label>'+
    '<p class="fine">每行一个模块，按名称、学分、门数填写，逗号或制表符分隔，无需表头。共享和汇总要求可在新建后添加。</p>':''),
    fresh?'建立方案':'保存要求',()=>{
      const plan=M.validate(p);plan.title=$('planName').value;plan.target=M.units($('target').value);plan.count=Number($('amount').value);
      plan.required=$('required').value.split(/[,，;；、\r\n|]/).map(s=>s.trim()).filter(Boolean);
      if(fresh){
        for(const line of $('quick').value.split(/\r?\n/).filter(s=>s.trim())){
          const parts=line.split(/[，,\t]/).map(x=>x.trim());
          if(parts.length!==3||!/^\d+$/.test(parts[2]))throw Error('请按“模块名,最低学分,最低门数”填写每一行');
          plan.modules.push({id:randomId(),name:parts[0],units:M.units(parts[1]),count:+parts[2],kind:'one',members:[]});
        }
      }
      update(plan,fresh?'请添加模块或导入课程':'要求已更新',fresh?0:level,fresh?false:sample,fresh);
    },true);
 }
 const selected=selector=>[...dialog.querySelectorAll(selector+':checked')].map(x=>x.value);
 const box=(list,isSelected,cls)=>list.map(m=>'<label class="check"><input type="checkbox" class="'+cls+'" value="'+m.id+'" '+(isSelected.includes(m.id)?'checked':'')+'><span>'+h(m.name)+'<small> · '+M.kinds[m.kind]+'</small></span></label>').join('');
 function editModule(index=-1){
   const edit=index>=0,m=z.p.modules[index]||{id:randomId(),name:'',kind:'one',units:0,count:0,members:[]};
   const list=z.p.modules.filter(x=>x.kind!=='union'&&x.id!==m.id);
   const connected=z.p.courses.filter(r=>r.eligible.includes(m.id));
   const parents=z.p.modules.filter(x=>x.members.includes(m.id));
   modal(edit?'修改模块':'新模块',
     '<label class="field">名称<input id="modName" required maxlength="32" value="'+h(m.name)+'"></label>'+
     '<div class="two">'+measure('min','最低学分',amt(m.units))+measure('count','最低门数',m.count,1,500)+'</div>'+
     '<label class="field">计入方式<select id="kind">'+options(Object.entries(M.kinds),m.kind)+'</select></label>'+
     '<p class="note" id="kindNote"></p>'+
     '<div class="choices" id="parts">'+(box(list,m.members,'member')||'<p class="fine">请先建立两个普通模块。</p>')+'</div>'+
     (edit?'<div class="between wrap"><button type="button" id="delete" class="danger">删除模块</button><small>关联 '+connected.length+' 门课程和 '+parents.length+' 个汇总</small></div>':''),
     '保存模块',()=>{
       const kind=$('kind').value;
       if(kind==='union'&&(connected.length||parents.length))throw Error('请先在课程记录和汇总要求里移除该模块，才能改成汇总');
       if(kind!=='one'&&connected.some(r=>r.lock===m.id))throw Error('请先解除该模块的归属锁定');
       const item={id:m.id,kind,name:$('modName').value,units:M.units($('min').value),count:+$('count').value,members:selected('.member')};
       change(p=>{if(edit)p.modules[index]=item;else p.modules.push(item);},'模块要求已更新');
     });
   const refresh=()=>{
     const kind=$('kind').value;
     set('kindNote',kind==='one'?'每门课最多归到一个单选模块，支持手工锁定。':kind==='also'?'符合条件的课程可同时满足此项和其他模块，毕业总量按课号只算一次。':'把选中的模块合在一起检查。多处出现的课号只计一门和一份学分。');
     show('parts',kind==='union');
   };
   $('kind').onchange=refresh;refresh();
   if(edit)$('delete').onclick=()=>{
     if(parents.length){set('error','请先从汇总项中解除关联。'+parents.map(x=>x.name).join('、'));show('error',true);return;}
     modal('删除模块','<p>移除“'+h(m.name)+'”及 '+connected.length+' 门课程中对应的归属与锁定。课程记录仍会保留。</p>','删除模块',
       ()=>change(p=>{
         p.modules.splice(index,1);
         for(const r of p.courses){r.eligible=r.eligible.filter(id=>id!==m.id);if(r.lock===m.id)r.lock='';}
       },'已删除模块，可以撤销'));
   };
 }
 function course(index=-1,status='pass'){
   const edit=index>=0,x=z.p.courses[index]||{code:'',name:'',units:200,status,eligible:[],lock:'',chosen:true};
   const sub=z.p.modules.filter(m=>m.kind!=='union');
   modal(edit?'修改课程':'新课程',
     '<div class="two"><label class="field">课号<input id="code" required maxlength="48" value="'+h(x.code)+'"></label>'+
     '<label class="field">课程名称<input id="cname" required maxlength="72" value="'+h(x.name)+'"></label></div>'+
     '<div class="two">'+measure('credits','课程学分',amt(x.units),'0.01',99.99)+
     '<label class="field">修读状态<select id="status">'+options(Object.entries(M.statuses),x.status)+'</select></label></div>'+
     '<label id="choiceBox" class="check"><input type="checkbox" id="choice" '+(x.chosen||x.status!=='plan'?'checked':'')+'>勾选后纳入拟选试算</label>'+
     '<div class="fields"><h3>教务允许计入哪些模块？</h3><div class="choices" id="choices">'+box(sub,x.eligible,'eligible')+'</div>'+
     '<p class="fine">留空时只计总量。可勾选多个单选模块作为候选，最终只会归入一个。汇总项自动计算。</p></div>'+
     '<label class="field">锁定单选归属<select id="lock"></select></label>'+
     (edit?'<div><button type="button" class="danger" id="delete">删除此课</button></div>':''),
     '保存课程',()=>{
       const item={code:$('code').value,name:$('cname').value,units:M.units($('credits').value,9999),status:$('status').value,
         eligible:selected('.eligible'),lock:$('lock').value,chosen:$('choice').checked};
       change(p=>{if(edit)p.courses[index]=item;else p.courses.push(item);},'课程已更新',item.status==='plan'?2:level);
     },true);
   function locks(before){
     const choices=selected('.eligible').filter(id=>lookup.get(id).kind==='one');
     $('lock').innerHTML=options([['','自动归属'],...choices.map(id=>[id,lookup.get(id).name])],choices.includes(before)?before:'');
   }
   $('status').onchange=()=>show('choiceBox',$('status').value==='plan');
   $('choices').onchange=()=>locks($('lock').value);
   $('status').onchange();locks(x.lock);
   if(edit)$('delete').onclick=()=>modal('删除课程','<p>从当前方案中移除 '+h(x.code)+' · '+h(x.name)+'。如有对应的指定课号要求，该要求会保留。</p>',
       '确认删除',()=>change(p=>{p.courses.splice(index,1);},'课程已移除，可以撤销'));
 }

 function importForm(value=''){
   const p=z.p;
   modal('从课程表格导入',
     '<p class="fine">复制带表头的区域，或读取 UTF-8 CSV、TSV。列名为课号、课程名、学分、状态。还可填可计模块、锁定模块和纳入拟选。请先移除个人信息及无关列。</p>'+
     '<div class="actions"><button type="button" id="choose">选择文件</button><button id="template" class="soft" type="button">下载示例 CSV</button></div>'+
     '<textarea id="raw" required rows="7" aria-label="课程数据" placeholder="课号,课程名,学分,状态,可计模块&#10;CS101,程序设计,4,已通过,专业基础|实践能力">'+h(value)+'</textarea>'+
     '<p class="fine">状态使用已通过、在修、拟选、未通过、不计入。多个模块用 | 分隔，留空只计总量。拟选课默认纳入，可填“否”。请先建立对应的模块。</p>'+
     '<label class="check"><input type="checkbox" id="append" '+(sample?'':'checked')+'><span>保留当前课程并追加。关闭时将替换全部课程，保留模块和要求。</span></label>',
     '检查导入',()=>{
       const raw=$('raw').value,append=$('append').checked;
       const x=F.parse(p,raw,append);
       const repeated=x.repeated.length?'<p class="note">重复课号 '+h(x.repeated.join('、'))+'。同课号只保留一条，按已通过、在修、拟选、未通过的顺序取最靠前状态。请确认属于同一门课。</p>':'';
       modal('确认导入',
        '<p>本次有 '+x.rows+' 行。'+(append?'追加到当前课程':'替换原有课程')+'后共 '+x.p.courses.length+' 门，沿用“'+h(p.title)+'”中的要求。</p>'+
        (sample?'<p class="error">当前是虚构培养方案，导入后请修改模块和要求。</p>':'')+repeated+
        (x.ignored.length?'<p class="fine">以下列会被忽略。'+h(x.ignored.join('、'))+'</p>':'')+
        '<button type="button" id="again">返回修改</button>','确认载入',()=>{
          update(x.p,'已导入课程，请核对每门课的归属',0,false);
          filter='all';$('find').value='';limit=40;renderRows();
        });
       $('again').onclick=()=>{importForm(raw);$('append').checked=append;};
     },true);
   $('choose').onclick=()=>$('table').click();
   $('template').onclick=()=>download('学分示例.csv',F.csv(M.example()),'text/csv;charset=utf-8');
 }
 $('table').onchange=async e=>{
   const f=e.target.files[0];e.target.value='';if(!f)return;
   const node=$('raw');
   try{
     if(f.size>2*1024*1024)throw Error('请只选择 2 MiB 以内的文本课程表');
     const text=new TextDecoder('utf-8',{fatal:true}).decode(await f.arrayBuffer());
     if(node?.isConnected){node.value=text;show('error',false);}
   }catch{if(node?.isConnected){set('error','请将表格保存为 2 MiB 以内的 UTF-8 CSV 或 TSV。');show('error',true);}}
 };
 $('rules').onclick=()=>modal('下载规则模板',
     '<p>包含方案名“'+h(z.p.title)+'”、总量、指定课号和 '+z.p.modules.length+' 个模块的定义。不含个人课程表及其修读状态。</p>'+
     '<p class="fine">下载前请确认名称和指定课号适合分享。同学用“打开文件”载入规则后，即可添加自己的课程。</p>',
     '下载规则 JSON',()=>download('学分规则.json',F.serialize(z.p,true),'application/json'));
 $('save').onclick=()=>download('学分盘点.json',F.serialize(z.p),'application/json');
 $('csv').onclick=()=>download('修读记录.csv',F.csv(z.p),'text/csv;charset=utf-8');
 $('report').onclick=()=>download('学分核对单.txt',F.report(z));
 $('open').onclick=()=>$('file').click();
 $('file').onchange=async e=>{
   const f=e.target.files[0];e.target.value='';if(!f)return;
   const old=z;
   try{
     if(f.size>3*1024*1024)throw Error('计划 JSON 超过 3 MiB');
     let raw;
     try{raw=new TextDecoder('utf-8',{fatal:true}).decode(await f.arrayBuffer());}
     catch{throw Error('无法读取计划文件，请检查编码');}
     if(old!==z||dialog.open)throw Error('内容已改变，请重新选择文件');
     const next=F.restore(raw);
     modal('打开学分方案','<p>'+h(next.title)+' 包含 '+next.modules.length+' 个模块和 '+next.courses.length+' 门课程。打开后将替换原有方案和撤销记录。</p>',
       '打开并试算',()=>update(next,'方案已打开',0,false,true));
   }catch(err){issue(err.message);}
 };
 $('stages').onclick=e=>{
   const b=e.target.closest('[data-l]');if(b){level=+b.dataset.l;render();$('stages').children[level].focus({preventScroll:true});}
 };
 $('modules').onclick=e=>{
   const b=e.target.closest('button');if(!b)return;
   if(b.dataset.mod!=null)editModule(+b.dataset.mod);
   if(b.dataset.show!=null)details(+b.dataset.show);
 };
 $('filters').onclick=e=>{
   if(!e.target.dataset.filter)return;
   filter=e.target.dataset.filter;limit=40;renderRows();
 };
 $('plans').onchange=e=>{
   const i=+e.target.dataset.plan;
   change(p=>{p.courses[i].chosen=e.target.checked;},'已更新拟选试算',2);
   $('plans').querySelector('[data-plan="'+i+'"]')?.focus({preventScroll:true});
 };
 $('courses').onchange=e=>{
   const i=+e.target.dataset.lock;
   change(p=>{p.courses[i].lock=e.target.value;},'所有试算列已重新核对');
   $('courses').querySelector('[data-lock="'+i+'"]')?.focus({preventScroll:true});
 };
 $('plans').onclick=$('courses').onclick=e=>{if(e.target.dataset.edit!=null)course(+e.target.dataset.edit);};
 $('new').onclick=()=>goals(true);
 $('goal').onclick=()=>goals();
 $('import').onclick=()=>importForm();
 $('candidate').onclick=()=>course(-1,'plan');
 $('addCourse').onclick=()=>course();
 $('addModule').onclick=()=>editModule();
 $('find').oninput=()=>{limit=40;renderRows();};
 $('more').onclick=()=>{limit+=40;renderRows();};
 $('undo').onclick=()=>{
   if(!history.length)return;
   const old=history.pop();z=A.analyze(old.p);sample=old.sample;level=old.level;render();toast('已撤销上一步');
 };
 $('example').onclick=()=>modal('恢复示例','<p>当前方案及撤销历史将被替换。需要保留时请先保存。</p>','恢复示例',()=>update(M.example(),'',2,true,true));
 $('help').onclick=()=>modal('用培养方案核对课程',
   '<p>示例中第三列总学分达到 17.5，但人文通识仍差 1.5。勾选“技术写作”看看变化。点“专业课合计”可查看重复计入的部分。</p>'+
   '<p>先新建或打开同学分享的规则。按自己的年级、专业和培养方案设置总量、指定课号和模块。每门课程只有一个课号，确认不同课号是否属于重修、互认或替代课。</p>'+
   '<p>每门课在全部单选模块中选一项，可同时满足所有允许共享的模块。去重汇总按实际归属把多个模块合并，同一课号只算一次。未指定模块的课程仍计入总量。不计入和未通过的课程不计学分或门数。</p>'+
   '<p>单选归属可手工锁定。自动分配优先让更多模块满足要求，再减少各模块学分缺口之和，最后减少缺少的门数。不同列可能得到不同去向。重叠的模块缺口不能直接相加推算还需修读的学分。</p>'+
   '<p class="note">仅试算输入的学分、门数和指定课号，不查询学校系统。成绩门槛、替代课程、转学分、复杂的多层规则等需另行核实。页面无自动保存，完整 JSON 和核对单含个人修读记录。</p>','关闭',null,true);
 render();
})();
