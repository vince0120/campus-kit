'use strict';
const LineMenus=(()=>{
 const {$,h,copy,download}=Kit,{t,en}=LineWords,D=LineData,S=LineShape,F=LineFiles,V=LineDraw;
 const {btn,row,between,note,field,input,select,state,enable,on,show,ready}=LineUI;
 const modal=$('modal');
 function examples(load){
   const item=(id,label,detail)=>btn(id,'<b>'+label+'</b><span>'+detail+'</span>','example');
   show(t('换个例子','Try an example'),
     item('air',t('同样是 83，哪条中间断过？','Two stations end at 83. Which has a gap?'),
       t('北京逐小时 PM₂.₅ · 六个站点 · 宽表','Hourly PM₂.₅ in Beijing · six stations · wide table'))+
     item('lab',t('93% 是最后一步的成绩吗？','Is 93% a score at the final step?'),
       t('模拟训练记录 · 提前停止 · 长表','Practice runs · early stopping · long table'))+
     note(t('换例子会替换当前图表。离开前请保存工程。','Changing examples replaces this chart. Save a project first.')));
   for(const id of ['air','lab'])on(id,()=>load(id));
 }
 function source(load,text='',sep=''){
   show(t('导入数据','Import data'),
     note(t('支持 CSV、TSV、分号表格和本工具的 JSON 工程。只在本机处理。','Open CSV, TSV, semicolon tables or a saved project. Files stay on this device.'),'note')+
     field(t('本地文件 · UTF-8','Local file · UTF-8'),'<input id="file" type="file" accept=".csv,.tsv,.txt,.json">')+
     field(t('或粘贴含列名的表格','Or paste a table including headings'),
       '<textarea id="raw" spellcheck="false" rows="7" placeholder="step,Run A,Run B&#10;0,52,58&#10;1,55,&#10;2,60,61"></textarea>')+
     between(field(t('分隔符','Separator'),select('sep',sep,[['',t('自动','Auto')],[',',t('逗号','Comma')],['\t','Tab'],[';',t('分号','Semicolon')]]))+
       row(btn('sampleWide',t('填宽表','Wide example'),'soft')+btn('sampleLong',t('填长表','Long example'),'soft'))) +
     note(t('横轴用数字或 YYYY-MM-DD。缺测处明确留空或填 NA。长表未列出的坐标不会自动补空。每张图用同一种纵轴单位。','Use numeric x or YYYY-MM-DD. Mark gaps with a blank or NA. Unlisted long-table positions do not break a line. Use one y unit per figure.')),
     btn('compare',t('比较多次实验','Compare runs'),'soft')+btn('columns',t('选择列','Map columns'),'primary'),'wide');
   on('compare',()=>compare(load,$('raw').value,$('sep').value));
   $('raw').value=text;
   let loading=false;
   for(const [id,raw] of [['sampleWide','step,Run A,Run B\n0,52,58\n1,55,\n2,60,61'],
     ['sampleLong',LineExamples.lab(en()).raw]])on(id,()=>{$('raw').value=raw;$('sep').value='';});
   on('file',async()=>{
     const file=$('file').files[0];if(!file)return;
     if(file.size>12*1024*1024)throw Error('size');
     const area=$('raw'),submit=$('columns');
     submit.disabled=area.disabled=loading=true;
     try{
       const data=new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer());
       if($('raw')!==area||!modal.open||$('file').files[0]!==file)return;
       if(/\.json$/i.test(file.name)){load(F.restore(data));return;}
       area.value=data;
     }finally{loading=submit.disabled=area.disabled=false;}
   },'change');
   on('columns',()=>{
     if(loading)return;
     const data=$('raw').value,sep=$('sep').value;
     if(/^\s*\{/.test(data)){load(F.restore(data));return;}
     const table=D.read(data,sep);
     columns(load,data,sep,table);
   });
 }
 function compare(load,text,sep){
   show(t('一个实验一份表','One table per run'),
     note(t('同时选择 2 至 12 份 UTF-8 表格，总计最多 12 MiB。每份都要有相同的步数列名，例如 step 或 epoch。','Choose 2–12 UTF-8 tables up to 12 MiB combined. Use the same step column name such as step or epoch.'),'note')+
     field(t('CSV 或 TSV，可选多份','CSV or TSV files'),'<input type="file" multiple id="runs" accept=".csv,.tsv,.txt">')+
     note(t('支持 step,tag,value 长表或 step 后接若干指标的宽表。这里只按名称找共有指标，请确认单位、尺度和训练步数含义相同。','Use step,tag,value or one column per metric after step. Matching names do not guarantee comparable units, scales or steps.'))+
     '<div id="metric"></div><div id="runNames"></div>'+
     note(t('文件名只在这里核对，图表默认用 A、B 等代号。请按需要改名。','File names are visible here only. Replace the default letters as needed.')),
     btn('back',t('返回','Back'))+btn('compareDraw',t('绘制','Draw'),'primary','disabled'),'wide');
   let tables;
   on('back',()=>source(load,text,sep));
   on('runs',async e=>{
     const picker=e.currentTarget,files=Array.from(picker.files);
     $('compareDraw').disabled=true;$('metric').replaceChildren();$('runNames').replaceChildren();
     if(files.length<2||files.length>12||files.reduce((s,f)=>s+f.size,0)>12*1024*1024)throw Error('runs');
     picker.disabled=true;
     try{
       const decoder=new TextDecoder('utf-8',{fatal:true});
       const parsed=[];
       for(const f of files)parsed.push(D.read(decoder.decode(await f.arrayBuffer())));
       if(!modal.open||picker!==$('runs'))return;
       const meta=LineRuns.common(parsed);
       tables=parsed;
       $('metric').innerHTML=field(t('共有指标','Common metric')+' · '+h(meta.x),
         select('tag',meta.names[0],meta.names.map(name=>[name,name])));
       $('runNames').innerHTML=files.map((f,i)=>field(h(f.name),input('alias'+i,String.fromCharCode(65+i),60))).join('');
       $('compareDraw').disabled=false;
     }finally{picker.disabled=false;}
   },'change');
   on('compareDraw',()=>{
     const d=LineRuns.combine(tables,$('tag').value,tables.map((_,i)=>$('alias'+i).value));
     const cfg={...S.defaults,x:d.xName.slice(0,80),y:d.yName.slice(0,80),size:innerWidth<600?'narrow':'paper'};
     load({cfg,d,notes:''});
   });
 }
 function columns(load,data,sep,table){
   const keys=table.cols.map((v,i)=>[i,v]),draft=D.guess(table);
   const example=table.data.slice(0,3);
   const cell=s=>h(s.length>45?s.slice(0,44)+'…':s);
   const mini='<div class="scroll"><table><thead><tr>'+keys.map(v=>'<th>'+cell(v[1])+'</th>').join('')+
     '</tr></thead><tbody>'+example.map(r=>'<tr>'+r.cells.map(s=>'<td>'+cell(s)+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';
   show(t('哪列画在哪儿？','Choose columns'),
     row(field(t('数据格式','Format'),select('kind',draft.mode,[['wide',t('宽表 · 每组一列','Wide · one column per group')],
       ['long',t('长表 · 每个点一行','Long · one row per point')]]))+
       field(t('横轴','X axis'),select('x',draft.x,keys)),'fields')+
     row(field(t('序列名','Line name'),select('group',draft.group,keys))+field(t('数值','Value'),select('y',draft.y,keys)),'fields groups')+
     mini+between('<b>'+t('绘制的曲线','Lines to draw')+'</b>'+row(btn('chooseAll',t('前 12 条','First 12'),'link')+btn('none',t('清空','Clear'),'link')))+
     '<div id="choices"></div>'+note(t('选 1 到 12 条。每组的横坐标必须唯一。空整列只报告名称，不画成零。','Select 1–12. One observation per x in each group. A completely blank series is reported, never plotted as zero.')),
     btn('back',t('返回表格','Back to table'))+btn('draw',t('绘制','Draw'),'primary'),'wide');
   let names=[];
   function change(){
     draft.mode=$('kind').value;draft.x=Number($('x').value);draft.group=Number($('group').value);draft.y=Number($('y').value);
     draft.wide=keys.map(([i])=>i).filter(i=>i!==draft.x);
     document.querySelector('.groups').hidden=draft.mode==='wide';$('choices').replaceChildren();
     $('draw').disabled=true;
     names=D.choices(table,draft);
     $('choices').innerHTML=names.map((v,i)=>'<label><input type="checkbox" '+(i<12?'checked':'')+'><span>'+h(v)+'</span></label>').join('');
     $('draw').disabled=false;
   }
   const options=()=>Array.from($('choices').querySelectorAll('input'));
   for(const id of ['kind','x','group','y'])on(id,change,'change');
   on('chooseAll',()=>options().forEach((el,i)=>{el.checked=i<12;}));on('none',()=>options().forEach(el=>{el.checked=false;}));
   on('back',()=>source(load,data,sep));
   on('draw',()=>{
     const choices=options();
     const d=D.parse(table,draft,names.filter((_,i)=>choices[i].checked));
     const cfg={...S.defaults,title:'',x:d.xName.slice(0,80),y:d.yName.slice(0,80),size:innerWidth<600?'narrow':'paper'};
     load({cfg,d,notes:''});
   });
   ready(change)();
 }
 function edit(s,apply){
   const {cfg,notes}=s;
   show(t('标题、单位和图注','Title, units and caption'),
     field(t('标题','Title'),input('caption',cfg.title))+
     row(field(t('横轴与单位','X and unit'),input('xText',cfg.x))+field(t('纵轴与单位','Y and unit'),input('yText',cfg.y)),'fields')+
     field(t('来源或脚注','Source or footnote'),input('credit',cfg.credit,148))+
     field(t('图的主要发现 · 写入图文版','Key takeaway · included in HTML'),
       '<textarea id="notes" maxlength="1200" rows="4"></textarea>')+
     note(t('可写趋势、异常和重要比较。导出前核对数字和单位，删除不适合分享的信息。','Describe trends, anomalies or useful comparisons. Check values and units and remove any private details.')),
     btn('apply',t('更新图表','Update figure'),'primary'),'wide');
   $('notes').value=notes;
   if(s.source==='air')$('credit').readOnly=true;
   on('apply',()=>apply({title:$('caption').value,x:$('xText').value,y:$('yText').value,credit:$('credit').value},$('notes').value));
 }
 function output(s){
   const {d,m,svg,notes}=s;
   const {width,height}=F.pixels(m);
   const size=m.mm+' × '+(m.mm*m.height/m.w).toFixed(1)+' mm';
   const desc=F.description(d,m,en(),notes);
   const choose=(id,title,more)=>btn(id,'<b>'+title+'</b><span>'+more+'</span>','example');
   const giant=height*width>16000000||height>14400;
   show(t('导出图表','Export figure'),
     note('<b>'+size+'</b> · '+t('按此宽度插入。会导出全部已选曲线，不带临时高亮或光标。','Set this width when inserting. Exports all selected lines without highlights or cursor.'),'note')+
     row(choose('svg','SVG',t('矢量图，文字可选','Scalable, selectable text'))+
       choose('png','PNG',giant?t('图片太大，请用 SVG','Too large. Use SVG.'):(width+' × '+height+' px'))+
       choose('html',t('图文版 HTML','Figure HTML'),t('图、说明和逐列数值表','Figure, caption and tables'))+
       choose('csv',t('所画数据 CSV','Plotted data CSV'),t('长表，保留缺测行','Long form with explicit gaps'))+
       choose('project',t('工程 JSON','Project JSON'),t('再导入可继续编辑','Reopen to edit later'))+
       choose('copy',t('复制说明','Copy description'),t('首末值与手写图注','End values and notes')),'fields')+
     '<details><summary>'+t('查看说明','Read description')+'</summary>'+note(h(desc),'hint long')+'</details>'+
     note(t('图文版、CSV 和工程含全部选中组，包括整组空值。PNG 按上方宽度每英寸 300 像素换算。SVG 使用本机字体，换机后请核对换行。','HTML, CSV and JSON include every selected group, even blank groups. PNG targets 300 pixels per inch at this width. SVG uses local fonts. Check line breaks on other devices.')),
     '', 'wide');
   $('png').disabled=giant;
   on('svg',()=>download('CampusKit-lines.svg',svg,'image/svg+xml;charset=utf-8'));
   on('html',()=>download('CampusKit-figure.html',F.webpage(d,m,en(),svg,notes),'text/html;charset=utf-8'));
   on('project',()=>download('CampusKit-lines.json',F.save(d,m,notes),'application/json'));
   on('csv',()=>download('CampusKit-series.csv','\ufeff'+D.csv(d),'text/csv;charset=utf-8'));
   on('copy',()=>copy(desc,t('已复制图表说明','Figure description copied')));
   on('png',async e=>{
     const target=e.currentTarget;
     target.disabled=true;
     try{download('CampusKit-lines.png',await F.png(m,svg),'image/png');}
     finally{target.disabled=false;}
   });
 }
 function help(){
   show(t('怎样做一张能打印的折线图','Prepare a printable line chart'),
     note(t('先选合适的宽度。让名字尽量贴近最后一个读数，必要时图会增高。横轴必须是数字或日期，数据按横轴排序，纵轴不强制从零开始。','Choose a width. Labels stay near the last observation and the chart grows taller if necessary. Numeric or date x values are sorted. The y axis can start above zero.'))+
     note(t('点一个名字单独追线。拖动横轴查原值。切到黑白打印并缩到目标尺寸再看，仍分不清时改用同刻度分图。','Select a name to trace that line. Move the slider for values. Check in black ink at the target size. Switch to panels if lines still overlap.'))+
     note(t('空值、NA、N/A、null 和短横线会断开曲线。长表不同步采样时，没有这一行不代表缺测。若确实漏测，请补一行空值。','A blank, NA, N/A, null or a dash breaks the line. For irregular sampling, absent rows have no implied meaning. Insert an explicit blank to show a missed reading.'))+
     note(t('末值后有 @ 时，后面的横坐标是该组最后一次有记录的位置，右端不画引线。标签排开不能让重合的数据分开，请看分图和数值表。','After @ comes the last observed x of a series that ends early. It has no right-edge leader. Coincident traces may still hide one another. See panels and tables.'))+
     note(t('使用无障碍替代文字时，还要写清最重要的趋势。逐组起止值只是写作起点。报告提供原值表，没有自动判断图表是否合格。','Add the main takeaway to your text alternative. Start and end values are just a starting point. The HTML report includes data tables. It does not certify accessibility.')));
 }
 return {source,examples,edit,output,help};
})();
