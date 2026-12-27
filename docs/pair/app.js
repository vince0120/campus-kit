'use strict';
(()=>{
 const {$,h,icon,download,toast}=Kit,I=PairInput,S=PairStats,O=PairOut;
 const dialog=$('dialog'),show=(id,on)=>{$(id).hidden=!on;};
 const text=(id,value)=>{$(id).textContent=value;};
 const cut=O.short;
 let data,c,z,methods,original,isDemo=true,current=0,limit=50,tab='all';
 const labels=ids=>ids.map(i=>data.headers[i]);
 const options=(items,selected)=>items.map(([id,label])=>'<option value="'+id+'"'+(selected===id?' selected':'')+'>'+h(cut(label,120))+'</option>').join('');
 const columns=(id,excluded=[],skip=false)=>options([...(skip?[[-1,'不筛选状态']]:[]),...data.headers.flatMap((k,i)=>excluded.includes(i)?[]:[[i,k]])],id);
 function modal(title,content,ok='关闭',action=null,wide=false){
   dialog.classList.toggle('wide',wide);
   dialog.innerHTML='<form><div class="between"><h2 id="heading">'+title+'</h2><button class="close" type="button" id="close" aria-label="关闭">'+icon('close')+'</button></div>'+
      content+'<div id="error" hidden class="error" role="alert"></div><button id="confirm" class="primary" type="submit">'+ok+'</button></form>';
   dialog.setAttribute('aria-labelledby','heading');
   $('close').onclick=()=>dialog.close();
   const form=dialog.querySelector('form');
   form.onsubmit=e=>{
     e.preventDefault();
     try{action?.();if(form.isConnected)dialog.close();}
     catch(err){text('error',err.message);show('error',true);$('error').scrollIntoView({block:'nearest'});}
   };
   if(!dialog.open)dialog.showModal();dialog.scrollTop=0;
 }
 function load(raw,demo,fmt='auto'){
   const next=I.parse(raw,fmt);
   data=next;original=raw;isDemo=demo;show('demo',demo);show('issue',false);
   c=I.suggest(data);text('source',data.format+' · '+data.rows.length+' 条');
   sync();
 }
 function sync(){
   $('method').innerHTML=columns(c.method,[c.status]);
   $('metric').innerHTML=columns(c.metric,[c.method,c.status]);
   $('dir').value=c.lower?'down':'up';
   methods=I.values(data,c.method);
   const items=methods.map((s,i)=>[i,s]);
   $('left').innerHTML=options(items,methods.indexOf(c.left));
   $('right').innerHTML=options(items,methods.indexOf(c.right));
   refresh();
 }
 function refresh(keep=false){
   if(!keep){c.ci=false;$('ci').checked=false;current=0;tab='all';limit=50;$('find').value='';}
   const rule=(key,list)=>'<div><span>'+key+'</span><div class="tags">'+list.map(x=>'<span class="tag">'+h(cut(x,60))+'</span>').join('')+'</div></div>';
   $('rules').innerHTML=rule('配对依据',c.keys.length?labels(c.keys):['待选择'])+
     rule('必须一致',c.controls.length?labels(c.controls):['未指定'])+
     rule('入选状态',c.status<0?['不筛选']:c.ok.length?[data.headers[c.status]+' = '+c.ok.join(' / ')]:['请指定状态']);
   z=null;
   try{z=S.compare(data,{...c});}catch(err){text('problem',err.message);}
   show('problem',!z);show('summary',!!z);show('audit',!!z);
   $('saveRule').disabled=!z;
   show('plot',!!z?.diff);show('empty',!!z&&!z?.diff);
   if(!z)return;
   text('basis','共 '+z.total+' 个有效编号');
   $('paired').innerHTML='纳入 <b>'+z.pairs.length+'</b> 对';
   text('unpaired',z.omitted?'未纳入 '+z.omitted+' 条 ↓':'全部配对');
   $('unpaired').disabled=!z.omitted;
   const unit=z.percent?'%':'';
   const box=(title,mean,note)=>'<div class="stat"><span title="'+h(title)+'">'+h(title)+'</span><strong>'+mean+'</strong><small>'+h(note)+'</small></div>';
   const msd=(label,stats)=>box(label,stats?S.fmt(stats.mean)+unit:'—','标准差 '+S.fmt(stats?.sd)+(stats?.sd==null?'':unit));
   $('figures').innerHTML=box('平均差值 · B − A',S.fmt(z.diff?.mean,true)+(z.percent?'<em>个百分点</em>':''),
     '标准差 '+S.fmt(z.diff?.sd))+msd('A · '+c.left,z.a)+msd('B · '+c.right,z.b);
   $('explain').innerHTML='<span>差值中位数 <b>'+S.fmt(z.diff?.median,true)+'</b>'+(z.percent?' 个百分点':'')+'</span><span>标准差均用配对样本计算</span>';
   show('interval',!!c.ci);
   if(c.ci)text('interval',z.interval95?'配对均值差的 95% t 置信区间为 ['+z.interval95.map(x=>S.fmt(x,true,5)).join(', ')+']'+O.suffix(z)+'，自由度 '+(z.pairs.length-1)+'。'+
     (z.interval95[0]<=0&&z.interval95[1]>=0?'区间覆盖零，注意结果的不确定性。':''):'少于两对或差值无波动，暂不显示区间。');
   draw();
   const legend=(color,s)=>'<span style="--color:'+color+'">'+s+'</span>';
   $('legend').innerHTML=legend('#0c835e','B 较优 '+z.wins)+legend('#70847e','持平 '+z.ties)+legend('#c76333','A 较优 '+z.losses);
   text('coverage','共 '+data.rows.length+' 条。选中两组 '+z.records.length+' 条，其中 '+z.pairs.length*2+' 条纳入计算，'+z.omitted+' 条未纳入。'+
      (z.other?'另有 '+z.other+' 条属于其他方案或未填方案。':'')+(z.unassigned.length?z.unassigned.length+' 条缺少配对值。':'')+
      (z.extra.length?z.extra.length+' 组未能配对。':'')+(c.status<0?'当前未筛选运行状态。':''));
   const varies=z.varies.slice(0,10).map(x=>cut(data.headers[x.col],40)+'（'+x.different+' 对）').join('、');
   text('extra',varies?'这些未核对列在配对中有差异，请确认是否影响可比性。'+varies+(z.varies.length>10?' 等 '+z.varies.length+' 列。':''):'');
   show('extra',!!varies);
   renderRows();
 }
 const narrow=matchMedia('(max-width: 560px)');
 function draw(){
   if(!z?.pairs.length)return;
   $('chart').innerHTML=O.chart(z,current,10,narrow.matches||$('plot').clientWidth<570);
   show('arrows',z.pairs.length>10);$('prev').disabled=current===0;$('next').disabled=current+10>=z.pairs.length;
 }
 addEventListener('resize',draw);
 $('prev').onclick=()=>{current=Math.max(0,current-10);draw();};
 $('next').onclick=()=>{if(current+10<z.pairs.length)current+=10;draw();};
 const names=[['all','全部'],['in','已纳入'],['out','未纳入']];
 function renderRows(){
   if(!z)return;
   const counts=[z.records.length,z.records.length-z.omitted,z.omitted];
   $('tabs').innerHTML=names.map(([id,title],i)=>'<button data-tab="'+id+'" aria-pressed="'+(tab===id)+'">'+title+' '+counts[i]+'</button>').join('');
   const query=$('find').value.toLowerCase().trim();
   const shown=z.records.filter(r=>(tab==='all'||!!r.reason===(tab==='out'))&&
     (!query||[String(r.line),r.reason,...r.cells].some(s=>s.toLowerCase().includes(query))));
   const extra=[...c.controls,...(c.status<0?[]:[c.status])];
   const hdr=['原'+data.unit+'号','结果',...labels(c.keys),'方案',data.headers[c.metric],'B − A',...labels(extra)];
   $('head').innerHTML='<tr>'+hdr.map(s=>'<th title="'+h(s)+'">'+h(s)+'</th>').join('')+'</tr>';
   const val=s=>'<td title="'+h(cut(s,400))+'">'+h(cut(s||'—',120))+'</td>';
   $('rows').innerHTML=shown.slice(0,limit).map(r=>'<tr><td><button class="link" data-line="'+r.index+'" aria-label="查看原表第 '+r.line+data.unit+'">'+r.line+' ↗</button></td>'+
     (r.reason?'<td class="reason">'+h(cut(r.reason,220))+'</td>':'<td><span class="tag">已纳入</span></td>')+
     c.keys.map(i=>val(r.cells[i])).join('')+val(r.side.toUpperCase()+' · '+r.cells[c.method])+val(r.cells[c.metric])+
     val(S.fmt(r.delta,true))+extra.map(i=>val(r.cells[i])).join('')+'</tr>').join('')||
     '<tr><td colspan="'+hdr.length+'">没有匹配项</td></tr>';
   text('shown','显示 '+Math.min(shown.length,limit)+' / '+shown.length+' 条，点编号可查看原始字段。');
   show('more',shown.length>limit);
 }
 function changeTab(id){
   tab=id;limit=50;renderRows();document.querySelector('.scroll').scrollTop=0;
 }
 $('tabs').onclick=e=>{if(e.target.dataset.tab)changeTab(e.target.dataset.tab);};
 $('find').oninput=()=>changeTab(tab);
 $('more').onclick=()=>{limit+=50;renderRows();};
 $('unpaired').onclick=()=>{$('find').value='';changeTab('out');$('audit').scrollIntoView({block:'start'});};
 $('rows').onclick=e=>{
   if(e.target.dataset.line==null)return;
   const r=z.records[+e.target.dataset.line];
   const lines=data.headers.map((k,i)=>k+'　'+(r.cells[i]||'（空）'));
   modal('第 '+r.line+' '+data.unit,'<p class="'+(r.reason?'error':'note')+'">'+h(r.reason||'已纳入')+'</p><pre>'+h(lines.join('\n'))+'</pre>','关闭',null,true);
 };
 $('source').onclick=()=>modal('原表预览','<p>共 '+data.rows.length+' 条，'+data.headers.length+' 列。以下仅预览开头 6,000 字符。</p><pre>'+h(original.slice(0,6000))+'</pre>','关闭',null,true);
 $('method').onchange=()=>{
   const before=c.method;c.method=+$('method').value;
   if(c.metric===c.method){c.metric=before;c.lower=I.lowerIsBetter(data.headers[c.metric]);}
   for(const k of ['keys','controls'])c[k]=c[k].filter(i=>i!==c.method);
   const methods=I.values(data,c.method);
   c.left=methods[0]||'';c.right=methods[1]||'';
   sync();
 };
 $('metric').onchange=()=>{
   c.metric=+$('metric').value;
   for(const k of ['keys','controls'])c[k]=c[k].filter(i=>i!==c.metric);
   c.lower=I.lowerIsBetter(data.headers[c.metric]);
   $('dir').value=c.lower?'down':'up';refresh();
 };
 $('dir').onchange=()=>{c.lower=$('dir').value==='down';refresh();};
 for(const id of ['left','right'])$(id).onchange=()=>{
   c[id]=methods[+$(id).value];refresh();
 };
 $('swap').onclick=()=>{[c.left,c.right]=[c.right,c.left];sync();};
 $('ci').onchange=()=>{c.ci=$('ci').checked;refresh(true);};
 $('reset').onclick=()=>{c=I.suggest(data);sync();toast('已按列名重新选择，请核对规则');};

 $('config').onclick=()=>{
   let status=c.status,ok=[...c.ok],states=[];
   const roles=data.headers.map((n,i)=>c.keys.includes(i)?1:c.controls.includes(i)?2:0);
   modal('配对与状态','<div class="settings"><p class="hint">配对依据用来找同一个样本或重复试验。必须一致的条件用于排除比较环境不同的两条记录。</p>'+
    '<label class="field">运行状态列<select id="status">'+columns(status,[c.method,c.metric],true)+'</select></label>'+
    '<div id="states"></div><hr class="rule"><div class="roleRows" id="roles"></div>'+
    '<p class="hint">所有编号和条件都按去除首尾空白后的文本比较。01 和 1 是不同的编号。</p></div>',
    '按新规则核对',()=>{
      if(status>=0)ok=[...dialog.querySelectorAll('.opt:checked')].map(el=>states[+el.value]);else ok=[];
      const ids=v=>roles.flatMap((x,i)=>x===v&&status!==i&&i!==c.metric&&i!==c.method?[i]:[]);
      const draft={...c,status,ok,keys:ids(1),controls:ids(2),ci:false};
      if(!draft.keys.length)throw Error('请至少选择一列作为配对依据');
      if(status>=0&&!ok.length)throw Error('请至少选择一种入选状态');
      c=draft;sync();
    },true);
   function list(){
     states=status<0?[]:I.values(data,status);
     $('states').innerHTML=status<0?'<p class="hint">将检查所有运行。若原表有失败或未完成记录，建议指定状态列。</p>':
       '<p class="hint">仅纳入下列勾选的状态</p><div class="statuses">'+states.map((s,i)=>'<label class="check"><input class="opt" type="checkbox" value="'+i+'"'+(ok.includes(s)?' checked':'')+'>'+h(cut(s,110))+'</label>').join('')+'</div>';
     $('roles').innerHTML=data.headers.map((name,i)=>[c.method,c.metric,status].includes(i)?'':
       '<label>'+h(name)+'<select data-role="'+i+'">'+options([[0,'允许不同'],[1,'配对依据'],[2,'必须一致']],roles[i])+'</select></label>').join('');
   }
   $('roles').onchange=e=>{roles[+e.target.dataset.role]=+e.target.value;};
   $('status').onchange=()=>{
     status=+$('status').value;
     ok=status<0?[]:I.values(data,status).filter(v=>I.accepted.includes(v.toLowerCase()));list();
   };
   list();
 };
 $('template').onclick=()=>download('配对实验示例.csv','\ufeff'+PairDemo,'text/csv;charset=UTF-8');
 $('saveRule').onclick=()=>modal('下载当前规则',
   '<p>保留列名、A 和 B 的方案名称、配对条件、指标方向及入选状态。文件不包含实验分数、具体配对编号或区间选项。请先检查名称是否适合分享。</p>'+
   '<pre>'+h(S.rule(data,c))+'</pre>','下载 JSON',()=>download('实验配对规则.json',S.rule(data,c),'application/json'));
 $('loadRule').onclick=()=>$('ruleFile').click();
 $('ruleFile').onchange=async e=>{
   const f=e.target.files[0];e.target.value='';if(!f)return;
   const before=data;
   try{
     if(f.size>3*1024*1024)throw Error('规则文件过大，请检查文件类型');
     const raw=await f.text();
     if(before!==data||dialog.open)throw Error('原表已改变，请重新选择规则');
     const next=S.loadRule(data,raw),preview=S.compare(data,next);
     modal('载入配对规则','<p>按列名对应到当前表格，可纳入 '+preview.pairs.length+' 对，有 '+preview.omitted+' 条未纳入。请检查本次数据的条件和单位。</p>'+
       '<pre>'+h(S.rule(data,next))+'</pre>','应用规则',()=>{c=next;sync();show('issue',false);});
   }catch(err){text('issue',err.message+'。当前设置未改变。');show('issue',true);$('issue').scrollIntoView({block:'nearest'});}
 };
 $('svg').onclick=()=>download('实验差值-'+(current/10+1)+'.svg',O.chart(z,current),'image/svg+xml;charset=utf-8');
 $('csv').onclick=()=>download('配对核对明细.csv',O.csv(z),'text/csv;charset=utf-8');
 $('report').onclick=()=>download('实验对照记录.md',O.report(z),'text/markdown;charset=utf-8');
 $('example').onclick=()=>modal('恢复示例','<p>当前记录会被虚构示例替换。请保留原始表格。</p>','恢复',()=>load(PairDemo,true));
 $('paste').onclick=()=>modal('粘贴实验记录',
   '<p class="hint">一行对应一个方案的一次测量。直接从表格连同表头复制，或粘贴 JSON 对象数组、每行一个 JSON 对象的日志。</p>'+
   '<textarea id="raw" rows="9" required aria-label="实验数据" placeholder="方案&#9;种子&#9;得分&#10;基线&#9;1&#9;82&#10;改进&#9;1&#9;83"></textarea>'+
   '<p class="hint">新的记录会替换当前数据。数值统一用小数或百分数，不能混用。载入后请核对自动选择的列。</p>',
   '载入数据',()=>load($('raw').value,false),true);
 $('load').onclick=()=>$('file').click();
 $('file').onchange=async e=>{
   const f=e.target.files[0];e.target.value='';if(!f)return;
   $('load').disabled=true;show('issue',false);
   const before=data;
   try{
     if(f.size>8*1024*1024)throw Error('请选择 8 MiB 以内的 UTF-8 文本');
     const type=f.name.split('.').at(-1).toLowerCase();
     if(!['csv','tsv','txt','json','jsonl','ndjson'].includes(type))throw Error('请选择 CSV、TSV、TXT、JSONL 或 JSON，也可直接粘贴表格');
     let source;
     try{source=new TextDecoder('utf-8',{fatal:true}).decode(await f.arrayBuffer());}
     catch{throw Error('读取失败，请先将表格保存为 UTF-8');}
     if(before!==data||dialog.open)throw Error('当前数据已变化，请重新选择文件');
     load(source,false,type==='txt'?'auto':type==='ndjson'?'jsonl':type);
     toast('已读取 '+data.rows.length+' 条，请核实配对条件和方向');
   }catch(err){text('issue',err.message+'。原表保持不变。');show('issue',true);}
   finally{$('load').disabled=false;}
 };
 $('help').onclick=()=>modal('先配对，再比较',
   '<p>导入两个方案的运行表。选择方案列、基线 A、方案 B 和同一指标。用“修改规则”指定配对依据和必须相同的条件。</p>'+
   '<p>例如以随机种子配对，要求数据集、测试划分、训练预算一致。如果每个种子在多项任务中重复，可把任务也设为配对依据。重复完成、条件不符、缺失和无效数值都会在明细中保留。</p>'+
   '<p>差值固定为 B 减 A。指标方向只影响哪一侧较优。带百分号时，差值用百分点。均值对每一对等权。样本标准差按 n − 1 计算。可选区间采用配对差值的 t 分布公式。</p>'+
   '<p>同编号不代表可比。交叉验证的折、多次测量和多个检查点通常有相关性，请勿直接当作独立配对。少量配对很难检验假设，缺跑也可能使结果偏斜。</p>'+
   '<p class="note">明细 CSV 包含当前两组的选定列及排除原因。Markdown 包含配对编号和全部已纳入的数值。图表每页最多十对。发送文件前先检查敏感字段。</p>');
 load(PairDemo,true);
})();
