'use strict';
(()=>{
 const {$,h,icon,toast,download}=Kit;
 const L=ExamLanguage,C=ChangeSet,X=ExamSheet,{tr,t,lang}=L;
 const modal=$('modal'),pageSize=30;
 const action=(id,cn,eg,cls='')=>'<button type="button" id="'+id+'" class="'+cls+'">'+tr(cn,eg)+'</button>';
 const opt=(v,title,on)=>'<option value="'+v+'"'+(on?' selected':'')+'>'+h(title)+'</option>';
 const content=(id,value)=>{$(id).textContent=value;$(id).hidden=!value;};
 let inputs={},fields=[],result,decisions=[],kind='diff',page=0,loose=false,demo=false,session=0;
 const side=k=>inputs[k]?.table;
 const trimmed=s=>h(C.width(s));
 const lines=(arr,limit=3)=>arr.slice(0,limit).map(r=>r.line).join(', ')+(arr.length>limit?'…':'');
 const lineLabel=n=>tr('第 '+n+' 行','Row '+n);
 const rowCount=n=>tr(n+' 条',n+' rows');
 const labelCol=(name,j)=>X.colName(j)+' · '+C.width(name);
 function dialog(title,body,wide=false){
   session++;modal.classList.toggle('wide',wide);$('dialogTitle').textContent=title;
   $('details').innerHTML=body;content('error','');
   if(!modal.open)modal.showModal();modal.scrollTop=0;
 }
 function close(){session++;modal.close();$('details').replaceChildren();}
 function err(e){content('error',L.describe(e));}
 function source(k){
   const data=inputs[k],table=data?.table,selected=!!table;
   const title=selected?data.name:tr('打开表格或粘贴','Open or paste a table');
   const detail=selected?[t(k),data.sheet,rowCount(table.rows.length),tr('表头第 '+table.headerLine+' 行','Header '+table.headerLine)].filter(Boolean).join(' · '):t(k)+' · XLSX / CSV / TSV';
   const symbol='<svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="3"/><path d="M3 9h18M3 15h18M9 9v12M15 9v12"/></svg>';
   $(k==='x'?'old':'new').innerHTML='<span class="glyph">'+symbol+'</span><span class="grow"><span class="title"><span title="'+h(title)+'">'+h(title)+'</span>'+
    (demo?'<span class="type">'+tr('示例','Demo')+'</span>':'')+'</span><span class="meta">'+h(detail)+'</span></span><span class="change">'+icon('upload',15)+tr('选表','Open')+'</span>';
 }
 function sample(reset=true){
   const values=ExamExamples.example(lang()),reversed=!reset&&inputs.x?.sampleIndex===1;
   inputs={};demo=true;
   for(const [j,k] of (reversed?['y','x']:['x','y']).entries()){
     const raw=X.delimited(values[j]),head=C.header(raw);
     const names=lang()?['Finals · v1','Finals · v2']:['期末考试安排 · 初版','期末考试安排 · 更新版'];
     inputs[k]={raw,head,fill:true,table:X.layout(raw,head),name:names[j],sheet:'',sampleIndex:j};
   }
   if(reset)remap();else compute();
 }
 function clearFilter(){kind='diff';page=0;$('find').value='';}
 function remap(){
   decisions=[];loose=false;clearFilter();
   fields=side('x')&&side('y')?C.suggest(side('x'),side('y')):[];
   compute();
 }
 function labels(){
   const active=fields.filter(f=>f.role!=='skip'),keys=active.filter(f=>f.role==='key');
   const skipped=side('x').names.length+side('y').names.length-2*active.length;
   $('rule').innerHTML='<span>'+tr('按','Match on')+'</span>'+keys.map(f=>'<span class="tag">'+trimmed(side('x').names[f.x])+'</span>').join(' + ')+
    '<span class="more">'+tr('对齐 · 核对 '+(active.length-keys.length)+' 列','· Compare '+(active.length-keys.length)+' fields')+(loose?tr(' · 统一宽度和空格',' · Normalized'):'')+'</span>';
   const warnings=[];
   if(skipped)warnings.push(tr('两表共 '+skipped+' 列未参与比较，请看列设置。',skipped+' column(s) across the tables excluded. Check mapping.'));
   for(const k of ['x','y']){
     const note=L.notes(side(k).notes);
     if(note)warnings.push(t(k)+' · '+note);
   }
   content('warnings',warnings.join('  /  '));
 }
 function compute(){
   source('x');source('y');
   $('manual').textContent=tr('手动核对 '+decisions.length,'Manual '+decisions.length);$('manual').hidden=!decisions.length;
   const ok=!!(side('x')&&side('y'));
   $('swap').disabled=$('settings').disabled=!ok;
   $('report').hidden=true;$('export').disabled=true;$('list').replaceChildren();$('filters').replaceChildren();
   content('issue','');content('warnings','');result=null;
   if(!ok){
     $('rule').textContent=tr('打开两张表，选择用来匹配同一场考试的列。','Load both tables and choose the key columns.');
     if(side('x')||side('y'))content('issue',L.describe({code:'missing'}));
     return;
   }
   labels();
   try{
     result=C.diff(side('x'),side('y'),fields,loose,decisions);
   }catch(e){content('issue',L.describe(e));return;}
   $('report').hidden=false;draw();
 }
 function titleOf(e){
   const k=e.x.length?'x':'y',row=e[k][0];
   const subject=result.active.find(f=>f.kind==='course');
   const name=subject&&row.values[subject[k]];
   const key=result.keys.map(f=>row.values[f[k]]).filter(Boolean);
   const fallback=e.review?tr('需核对记录','Check source rows'):tr('未命名','Untitled');
   return {name:name||key.join(' / ')||fallback,code:name?key.filter(v=>v!==name).join(' · '):''};
 }
 function value(s,cls){
   const part=C.width(s);
   return '<span class="v '+cls+'">'+(s?h(part)+(part.length<s.length?'…':''):'<span class="nil">—</span>')+'</span>';
 }
 function detail(e){
   if(e.review)return '<div class="needs"><strong>'+t(e.review)+'</strong><small>'+tr('原表 '+e.x.length+' 条 / 新表 '+e.y.length+' 条','Original '+e.x.length+' / Revised '+e.y.length)+'</small></div>';
   const a=e.x[0],b=e.y[0];
   if(!e.changed.length){
     const desc=k=>e[k].length?result.checks.filter(f=>['date','time','room','campus'].includes(f.kind))
       .map(f=>e[k][0].values[f[k]]).filter(Boolean).join(' · ')||tr('已记录','Listed'):'';
     return '<div class="diffrow"><span class="field">'+tr('场次','Exam')+'</span>'+value(desc('x'),'left')+'<span class="arrow">'+icon('arrow',15)+'</span>'+value(desc('y'),'right')+'</div>';
   }
   return e.changed.slice(0,4).map(f=>'<div class="diffrow"><span class="field">'+trimmed(side('x').names[f.x])+'</span>'+
     value(a.values[f.x],'left')+'<span class="arrow">'+icon('arrow',15)+'</span>'+value(b.values[f.y],'right')+'</div>').join('')+
    (e.changed.length>4?'<small>'+tr('另有 '+(e.changed.length-4)+' 列，见详情','Plus '+(e.changed.length-4)+' more fields')+'</small>':'');
 }
 function card(e){
   const {name,code}=titleOf(e);
   const src=[e.x.length?tr('原 ','Old ')+lines(e.x):'',e.y.length?tr('新 ','New ')+lines(e.y):''].filter(Boolean).join(' → ');
   return '<article class="result '+e.kind+'" data-id="'+e.id+'"><div class="info">'+
    '<div class="line"><span class="tag '+e.kind+'">'+t(e.kind)+'</span>'+(e.manual?'<span class="tag manual">'+tr('手动','Manual')+'</span>':'')+
    '<small>'+src+'</small></div><span class="subject">'+trimmed(name)+'</span>'+(code?'<small>'+trimmed(code)+'</small>':'')+
    '</div><div class="changes">'+detail(e)+'</div><button data-show="'+e.id+'" class="open '+(e.review?'soft':'')+'">'+(e.review?tr('核对','Review'):tr('详情','Details'))+icon('right',13)+'</button></article>';
 }
 const visible=()=>C.find(result,kind,$('find').value);
 function draw(){
   const list=visible(),n=Math.ceil(list.length/pageSize);
   const counts={diff:result.entries.length-result.totals.same,...result.totals};
   $('filters').innerHTML=['diff','changed','review','added','removed','same'].map(k=>
    '<button data-kind="'+k+'" aria-pressed="'+(kind===k)+'">'+t(k)+'<span>'+counts[k]+'</span></button>').join('');
   page=Math.min(Math.max(0,n-1),Math.max(0,page));$('pages').hidden=n<2;
   $('prev').disabled=page===0;$('next').disabled=page>=n-1;$('pageNum').textContent=(page+1)+' / '+n;
   $('export').disabled=!list.length;
   $('list').innerHTML=list.slice(page*pageSize,(page+1)*pageSize).map(card).join('')||
    '<p class="empty muted">'+(!counts.diff&&kind==='diff'?tr('所选字段没有变化。','The selected fields match.'):tr('没有符合条件的记录。','No matching records.'))+'</p>';
   $('count').textContent=tr('当前显示 '+list.length+' 项，按场次或待核对组计。',list.length+' exams or review groups in this filter.');
 }

 const resetHint=()=>decisions.length?'<p class="note">'+tr('重新设置将清除已手动核对的 '+decisions.length+' 项。','This will clear '+decisions.length+' manual decision(s).')+'</p>':'';
 function tableHTML(k,table,rows,cols=table.names.map((_,i)=>i)){
   const legend=cols.map(j=>'<th scope="col">'+h(labelCol(table.names[j],j))+'</th>').join('');
   return '<div class="preview" tabindex="0" role="region" aria-label="'+t(k)+'"><table><thead><tr><th scope="col">'+t(k)+'</th>'+legend+'</tr></thead><tbody>'+
    rows.map(row=>'<tr><td class="lineNo">'+row.line+'</td>'+cols.map(j=>{
      const txt=h(row.values[j]);
      return '<td class="'+(row.bad.includes(j)?'bad':row.inherited.includes(j)?'filled':'')+'" title="'+txt+'">'+txt+'</td>';
    }).join('')+'</tr>').join('')+'</tbody></table></div>';
 }
 function openSource(k){
   dialog(tr('选择','Choose ')+t(k),'<div class="actions">'+action('browse','打开文件','Open file','soft')+
    '<input type="file" hidden id="file" accept=".xlsx,.csv,.tsv,.txt"><span class="hint">XLSX · CSV · TSV · UTF-8</span></div>'+
    '<div><label for="paste">'+tr('或从表格中复制，连同列名一起粘贴','Or paste cells here, including column headers')+'</label>'+
    '<textarea id="paste" autocomplete="off" spellcheck="false" rows="3"></textarea></div>'+
    '<div class="actions">'+action('parse','预览粘贴内容','Preview paste')+'<span id="status" role="status" class="muted"></span></div>'+
    '<div id="config" class="revision" hidden></div><div id="preview" class="revision" hidden></div>'+
    (demo?'<p class="hint">'+tr('使用自己的表格后，两份示例都会清除。','Using your own data clears both demo sheets.')+'</p>':'')+
    resetHint()+'<div class="buttons">'+action('use','使用这张表','Use this sheet','primary')+'</div>',true);
   const start=session;
   let seq=0,candidate=null;
   function clear(remove=true){
     seq++;candidate=null;
     $('use').disabled=true;
     if(remove){$('config').innerHTML='';$('config').hidden=true;}
     $('preview').hidden=true;$('preview').innerHTML='';
     content('status','');content('error','');
     return seq;
   }
   function preview(data){
     $('preview').hidden=false;
     const list=data.raw.rows;
     const headOpts=list.slice(0,100).map(({line,cells},i)=>
       opt(i,lineLabel(line)+' · '+C.width(cells.filter(Boolean).slice(0,5).join(' / ')),i===data.head)).join('');
     $('preview').innerHTML='<label>'+tr('表头行','Header row')+'<select id="head">'+headOpts+'</select></label>'+
       (data.raw.merges.length?'<label><input id="fill" type="checkbox"'+(data.fill?' checked':'')+'>'+tr('补全纵向合并的单元格（黄色标记）','Fill vertically merged cells (yellow)')+'</label>':'')+
       '<div id="view" class="revision"></div>';
     function update(){
       content('error','');candidate=null;$('use').disabled=true;$('view').innerHTML='';
       try{
         const head=+$('head').value,fill=!!$('fill')?.checked;
         const table=X.layout(data.raw,head,fill);
         candidate={...data,head,fill,table};
         const note=L.notes(table.notes);
         $('view').innerHTML='<p class="muted">'+rowCount(table.rows.length)+' · '+tr('预览前 4 条，左侧为行号','First 4 rows with source line numbers')+'</p>'+
           tableHTML(k,table,table.rows.slice(0,4))+(note?'<div class="note">'+h(note)+'</div>':'');
         $('use').disabled=false;
       }catch(e){err(e);}
     }
     $('head').onchange=update;if($('fill'))$('fill').onchange=update;
     update();
   }
   const active=n=>n===seq&&start===session&&modal.open;
   async function selectSheet(name,book,index){
     const n=clear(false);
     content('status',tr('读取中…','Reading…'));
     try{
       const raw=await book.read(index);
       if(!active(n))return;
       content('status',name);
       preview({name,book,index,sheet:book.sheets[index].name,raw,head:C.header(raw),fill:true});
     }catch(e){if(active(n)){content('status',name);err(e);}}
   }
   function config(name,book,index){
     if(!book)return;
     $('config').hidden=false;
     $('config').innerHTML='<label>'+tr('工作表','Worksheet')+'<select id="sheet">'+book.sheets.map((s,i)=>
       opt(i,s.name+(s.hidden?tr('（隐藏）',' (hidden)'):''),i===index)).join('')+'</select></label>';
     $('sheet').onchange=()=>selectSheet(name,book,+$('sheet').value);
   }
   function parse(name,str,sep){
     const raw=X.delimited(str,sep);
     content('status',name);preview({name,raw,sheet:'',head:C.header(raw),fill:false});
   }
   clear();
   if(inputs[k]&&!demo){
     const data=inputs[k];
     content('status',data.name);config(data.name,data.book,data.index);preview(data);
   }
   $('browse').onclick=()=>$('file').click();
   $('paste').oninput=()=>clear();
   $('parse').onclick=()=>{
     clear();
     try{parse(tr('粘贴的','Pasted · ')+t(k),$('paste').value);}
     catch(e){err(e);}
   };
   $('file').onchange=async()=>{
     const file=$('file').files[0];if(!file)return;
     $('file').value='';$('paste').value='';
     const n=clear();content('status',tr('读取中…','Reading…'));
     try{
       if(/\.xlsx$/i.test(file.name)){
         const book=await X.workbook(file);if(!active(n))return;
         const index=Math.max(0,book.sheets.findIndex(s=>!s.hidden));
         config(file.name,book,index);
         await selectSheet(file.name,book,index);
       }else{
         if(file.size>12*1048576)X.fail('big');
         const bytes=new Uint8Array(await file.arrayBuffer());if(!active(n))return;
         parse(file.name,X.decode(bytes),/\.csv$/i.test(file.name)?',':/\.tsv$/i.test(file.name)?'\t':'');
       }
     }catch(e){if(active(n)){content('status',file.name);err(e);}}
   };
   $('use').onclick=()=>{
     if(!candidate)return;
     if(demo)inputs={};
     demo=false;inputs[k]=candidate;remap();close();
   };
 }
 function mapping(){
   const left=side('x'),right=side('y'),newTitles=right.names.map(labelCol);
   const rows=fields.map(f=>{
     const label=labelCol(left.names[f.x],f.x);
     return '<div data-row="'+f.x+'" class="mapping"><span>'+h(label)+'</span>'+
      '<select class="match" aria-label="'+h(t('y')+' · '+label)+'">'+opt(-1,tr('无对应','Unmapped'),f.y===-1)+
       newTitles.map((name,j)=>opt(j,name,j===f.y)).join('')+'</select>'+
      '<select class="role" aria-label="'+h(tr('用途 · ','Role · ')+label)+'">'+['key','check','skip'].map(k=>opt(k,t(k),f.role===k)).join('')+'</select></div>';
   });
   dialog(tr('核对列设置','Map columns'),'<p class="muted">'+
    tr('用不变的课程号、教学班等配对。若同班分多个考场，可把分组列也设为配对依据。','Match by stable fields like course code and section. Add a group key for sections split across rooms.')+'</p>'+
    '<div class="mapping map-label"><b>'+t('x')+'</b><b>'+t('y')+'</b><b>'+tr('用途','Role')+'</b></div>'+
    '<div class="map-list" id="mapList">'+rows.join('')+'</div><div class="muted" id="omitted"></div>'+
    '<label><input type="checkbox" id="loose"'+(loose?' checked':'')+'>'+tr('两表都转换全角英文、数字与标点，连续空白合为一个空格','Normalize full-width ASCII and collapse whitespace in both tables')+'</label>'+
    resetHint()+'<div class="buttons">'+action('auto','重新识别','Auto map')+action('apply','应用设置','Apply','primary')+'</div>',true);
   const divs=Array.from($('mapList').children);
   const edit=()=>fields.map((f,i)=>({...f,y:+divs[i].querySelector('.match').value,role:divs[i].querySelector('.role').value}));
   function update(){
     const next=edit();
     const used=new Set(next.filter(f=>f.role!=='skip').map(f=>f.y));
     const omitted=newTitles.filter((_,i)=>!used.has(i));
     content('omitted',omitted.length?tr('新表未核对列 · ','Excluded revised columns · ')+omitted.join(' / '):'');
     for(const [i,f] of next.entries())divs[i].classList.toggle('is-key',f.role==='key');
     try{C.validate(left,right,next);content('error','');$('apply').disabled=false;}
     catch(e){err(e);$('apply').disabled=true;}
   }
   $('mapList').onchange=e=>{
     const el=e.target;
     if(el.classList.contains('match')){
       const role=el.parentElement.querySelector('.role');
       if(+el.value<0)role.value='skip';
       else if(role.value==='skip')role.value='check';
     }
     update();
   };
   $('auto').onclick=()=>{
     C.suggest(left,right).forEach((f,i)=>{
       divs[i].querySelector('.match').value=f.y;divs[i].querySelector('.role').value=f.role;
     });
     $('loose').checked=false;update();
   };
   $('apply').onclick=()=>{
     const next=edit();try{C.validate(left,right,next);}catch(e){err(e);return;}
     decisions=[];fields=next;loose=$('loose').checked;clearFilter();compute();close();
   };
   update();
 }

 const colList=k=>result.active.map(f=>f[k]);
 function sideName(k,r){return t(k)+(r?' · '+h([inputs[k].sheet,lineLabel(r.line)].filter(Boolean).join(' · ')):'');}
 function pairedTable(x,y){
   const cells=result.active.map(f=>{
     const a=x?.values[f.x],b=y?.values[f.y];
     const diff=!!(x&&y&&C.tidy(a,loose)!==C.tidy(b,loose));
     const title=side('x').names[f.x],second=side('y').names[f.y];
     const label=h(title)+(title===second?'':' / '+h(second))+(f.role==='key'?' <small>'+t('key')+'</small>':'');
     const td=(v,row,col)=>'<td class="'+(diff?'chg':row?.inherited.includes(col)?'filled':'')+'">'+(v?h(v):v===''?'<span class="muted">'+tr('（空）','(blank)')+'</span>':'—')+'</td>';
     return '<tr><td>'+label+'</td>'+td(a,x,f.x)+td(b,y,f.y)+'</tr>';
   });
   return '<table class="long"><thead><tr><th>'+tr('字段','Field')+'</th><th>'+sideName('x',x)+'</th><th>'+sideName('y',y)+'</th></tr></thead><tbody>'+cells.join('')+'</tbody></table>';
 }
 function inspect(e){
   const {name}=titleOf(e);
   if(!e.review){
     dialog(t(e.kind)+' · '+C.width(name),pairedTable(e.x[0],e.y[0])+
       '<p class="muted">'+tr('绿色为差异，黄色为合并单元格沿用的值。','Green marks differences. Yellow marks values from merged cells.')+'</p>',true);
     return;
   }
   const can=e.review!=='cell';
   const sides=['x','y'];
   const intro=can?tr('先看分组、座位段等信息，确认同一场再配对。也可以回到列设置里添加配对依据。','Check groups or seat ranges before pairing. You can also add a key in Map columns.'):
    tr('请先在表格软件中重新计算、确认并保存结果，或直接粘贴确认过的值。整组留待核对。','Recalculate and verify the results in your spreadsheet, then save or paste verified values. This group stays unresolved.');
   const per=12,places={x:0,y:0};
   const controls=sides.map(k=>{
     const rows=e[k];
     return '<label>'+t(k)+'<select id="pick'+k+'">'+(rows.length?opt(-1,tr('请选择行号','Select a row'),true):'')+
       opt(0,tr('无对应行','No matching row'),!rows.length)+rows.map(r=>opt(r.line,lineLabel(r.line),false)).join('')+'</select></label>';
   });
   dialog(t('review')+' · '+t(e.review),'<p class="muted">'+intro+'</p><div id="datax" class="revision"></div><div id="datay" class="revision"></div>'+
     (can?'<div class="split">'+controls.join('')+'</div><div id="pairCheck"></div>'+
       '<div class="buttons">'+action('reviewPair','确认配对','Confirm pair','primary')+'</div>':''),true);
   function drawSide(k){
     const rows=e[k],start=places[k]*per;
     if(!rows.length){$('data'+k).hidden=true;return;}
     $('data'+k).innerHTML='<div class="between wrap"><b>'+t(k)+' · '+rowCount(rows.length)+'</b>'+
       (rows.length>per?'<div class="actions">'+action('back'+k,'上页','Previous')+'<small>'+(places[k]+1)+' / '+Math.ceil(rows.length/per)+'</small>'+action('more'+k,'下页','Next')+'</div>':'')+'</div>'+
       tableHTML(k,side(k),rows.slice(start,start+per),colList(k));
     if(rows.length>per){
       $('back'+k).disabled=start===0;$('more'+k).disabled=start+per>=rows.length;
       $('back'+k).onclick=()=>{places[k]--;drawSide(k);};
       $('more'+k).onclick=()=>{places[k]++;drawSide(k);};
     }
   }
   sides.forEach(drawSide);
   if(!can)return;
   const pick=()=>({x:+$('pickx').value,y:+$('picky').value});
   function check(){
     const d=pick(),ok=d.x>=0&&d.y>=0&&!!(d.x||d.y);
     const x=e.x.find(r=>r.line===d.x),y=e.y.find(r=>r.line===d.y);
     $('reviewPair').disabled=!ok;
     $('pairCheck').innerHTML=ok?pairedTable(x,y):'<p class="muted">'+tr('只在确认新增或移除时，选择一侧「无对应行」。未选中的行仍会保留。','Choose “No matching row” only for a confirmed addition or removal. Unselected rows remain for review.')+'</p>';
     $('reviewPair').textContent=!ok||x&&y?tr('确认配对','Confirm pair'):x?tr('确认移除','Confirm removal'):tr('确认新增','Confirm addition');
   }
   $('pickx').onchange=$('picky').onchange=check;
   check();
   $('reviewPair').onclick=()=>{
     const next=decisions.concat(pick());
     try{C.diff(side('x'),side('y'),fields,loose,next);}catch(e){err(e);return;}
     decisions=next;compute();close();toast(tr('已记录，可在「手动核对」撤销。','Saved. Undo under Manual.'));
   };
 }
 function manual(){
   const list=decisions.map(({x,y},i)=>'<div class="manual-pair"><span>'+
     t('x')+' '+(x||'—')+' → '+t('y')+' '+(y||'—')+'</span><button data-undo="'+i+'">'+tr('撤销','Undo')+'</button></div>');
   dialog(tr('手动核对记录','Manual matches'),'<p class="muted">'+tr('按原始行号记录，撤销后回到待核对。','These are source row numbers. Undo returns the rows to Review.')+'</p><div class="map-list" id="history">'+list.join('')+'</div>');
   $('history').onclick=e=>{
     const b=e.target.closest('[data-undo]');if(!b)return;
     decisions.splice(+b.dataset.undo,1);kind='review';page=0;$('find').value='';compute();close();
   };
 }
 function exportCSV(){
   const list=visible();if(!list.length)return;
   const unresolved=list.filter(e=>e.review);
   const n=list.length+unresolved.reduce((sum,e)=>sum+e.x.length+e.y.length-1,0);
   dialog(tr('导出当前清单','Export filtered results'),'<strong>'+t(kind)+' · '+list.length+tr(' 项，共 ',' items, ')+rowCount(n)+'</strong>'+
    '<p class="muted">'+tr('包含当前筛选的所有页。CSV 仅列出已映射并启用的字段、变化和行号。','All pages of the current filter. CSV contains source row numbers, changes and active mapped fields only.')+'</p>'+
    (unresolved.length?'<p class="note">'+tr('待核对的 '+unresolved.length+' 组会逐行单列。搜索命中一行时会包含整组。',unresolved.length+' unresolved group(s) are exported one source row at a time. A search match includes the entire group.')+'</p>':'')+
    '<p class="muted">'+tr('分享前请先删除不必要的个人信息。用表格软件打开时，将编号列按文本导入以保留前导零。','Remove personal data before sharing. Import IDs as text to preserve leading zeros.')+'</p>'+
    '<div class="buttons">'+action('save','下载 CSV','Download CSV','primary')+'</div>');
   $('save').onclick=()=>{download('exam-changes.csv',C.csv(list,side('x'),side('y'),result,lang()),'text/csv;charset=utf-8');close();};
 }
 function reset(){
   dialog(tr('清除或换回示例','Reset or try the demo'),'<p>'+tr('会清除当前两张表、设置和手动记录。需要留底请先导出。','Both sheets, settings and manual matches will be cleared. Export your results first if needed.')+'</p>'+
    '<div class="buttons">'+action('blank','全部清空','Clear both')+action('example','载入示例','Load demo','primary')+'</div>');
   $('blank').onclick=()=>{inputs={};demo=false;remap();close();};
   $('example').onclick=()=>{sample();close();};
 }
 function swap(){
   const apply=()=>{const {x,y}=inputs;inputs={x:y,y:x};remap();};
   if(!decisions.length){apply();return;}
   dialog(tr('交换两表','Swap sheets'),resetHint()+'<div class="buttons">'+action('yes','交换','Swap','primary')+'</div>');
   $('yes').onclick=()=>{apply();close();};
 }
 function help(){
   dialog(tr('怎样看变化','Read a comparison'),'<ol>'+[
     tr('各选一张普通 XLSX / UTF-8 CSV、TSV，或直接粘贴含列名的数据。每行代表一个场次。在预览里确认工作表、表头和纵向合并值。','Open an ordinary XLSX or UTF-8 CSV/TSV on each side, or paste cells with headers. Use one row per exam. Check the sheet, headers and inherited values.'),
     tr('打开列设置。用不变的课程号、班级等配对，核对时间、教室等可能变化的列。配对依据本身变更通常会显示为移除和新增。','Map columns. Use stable course and section IDs to match rows. Compare dates, rooms and times. A key change can appear as a removal and an addition.'),
     tr('有空白、重复或错误的组合保留在待核对。试试给示例加上「分组」配对依据，找到机房从 301 改到 306 的那一组。','Missing or duplicate keys and cell errors need review. In the demo, add Group as a key to find the move from Lab 301 to Lab 306.'),
     tr('忽略首尾空白，默认区分大小写、日期文本格式和前导零。公式只读上次保存的值，含隐藏数据。日期和时间仅处理常见格式。','Outer whitespace is trimmed. Case, date text and leading zeros matter. Cached formula results and hidden cells are included. Only common date and time formats are recognized.'),
     tr('仅在本页处理。关闭或刷新会清除数据。读入上限为每表 10,000 个非空行（含表头）、120 列、21 万格。','This page processes your data locally. Reloading clears it. Each table supports 10,000 nonempty rows including headers, 120 columns and 210,000 cells.')
   ].map(s=>'<li>'+s+'</li>').join('')+'</ol>');
 }
 L.header();
 $('lang').onclick=()=>{L.change();if(demo)sample(false);else compute();};
 $('close').onclick=close;modal.oncancel=e=>{e.preventDefault();close();};
 $('help').onclick=help;$('reset').onclick=reset;$('export').onclick=exportCSV;
 $('old').onclick=()=>openSource('x');$('new').onclick=()=>openSource('y');
 $('swap').onclick=swap;$('settings').onclick=mapping;$('manual').onclick=manual;
 $('find').oninput=()=>{page=0;draw();};
 $('filters').onclick=e=>{
   const b=e.target.closest('[data-kind]');if(!b)return;
   kind=b.dataset.kind;page=0;draw();
   $('filters').querySelector('[data-kind="'+kind+'"]').focus({preventScroll:true});
 };
 $('list').onclick=e=>{
   const b=e.target.closest('[data-show]');if(!b)return;
   const row=result.entries.find(a=>a.id===+b.dataset.show);if(row)inspect(row);
 };
 const move=n=>{page+=n;draw();$('report').scrollIntoView({block:'start'});};
 $('prev').onclick=()=>move(-1);$('next').onclick=()=>move(1);
 $('all').onclick=()=>{clearFilter();draw();};
 sample();
})();
