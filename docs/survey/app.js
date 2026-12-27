'use strict';
(()=>{
 const {$,h,icon,download,toast}=Kit;
 const {report,detail,notes,fmt,colors,chart}=SurveyFiles;
 const dialog=$('dialog');
 const pageSize=10;
 let data=null,rule=null,analysis=null,chosen=new Set(),page=0,filter='review',demo=false,revision=0;
 $('open').insertAdjacentHTML('afterbegin',icon('upload',16));
 $('report').insertAdjacentHTML('afterbegin',icon('download',15));
 function show(title,body){
   dialog.innerHTML='<div class="body"><div class="between"><h2 id="dialogTitle">'+h(title)+'</h2>'+
     '<button id="close" class="close" aria-label="关闭">'+icon('close')+'</button></div>'+body+'<p id="message" role="alert" class="error" hidden></p></div>';
   $('close').onclick=()=>dialog.close();
   dialog.showModal();
 }
 dialog.onclose=()=>{if(!dialog.open)dialog.replaceChildren();};
 function error(text){
   const box=dialog.open?$('message'):$('error');
   box.textContent=text;box.hidden=!text;
 }
 function clear(take=true){
   if(take)revision++;
   data=rule=analysis=null;chosen.clear();filter='review';page=0;
   $('file').value=$('rulesFile').value=$('search').value='';
   for(const id of ['pool','identifier','stats','range','chartBody','auditTabs','entries','selected','source','invalid','reasons'])$(id).replaceChildren();
   $('demo').hidden=true;$('reset').hidden=true;$('app').hidden=true;$('empty').hidden=false;error('');
 }
 function open(source,isDemo=false,format='auto'){
   const input=PairInput.table(source,format);
   clear();data=input;rule=Survey.suggest(data);demo=isDemo;
   if(demo)rule.items.find(t=>t.name===SurveyDemo.reverse).reverse=true;
   $('app').hidden=false;$('empty').hidden=true;$('demo').hidden=!demo;$('reset').hidden=demo;
   $('source').textContent=data.format+' · '+data.rows.length+' 份 · '+data.headers.length+' 列';
   $('search').hidden=data.headers.length<10;
   $('identifier').innerHTML='<option value="-1">不按编号查重</option>'+data.headers.map((k,i)=>'<option value="'+i+'">'+h(k)+'</option>').join('');
   refresh();
 }
 function pool(){
   const q=$('search').value.trim().toLowerCase();
   const items=new Map(rule.items.map(t=>[t.name,t.reverse]));
   $('pool').innerHTML=data.headers.map((name,i)=>{
     if(name===rule.id||!name.toLowerCase().includes(q))return '';
     const dir=!items.has(name)?'off':items.get(name)?'back':'forward';
     return '<label><span class="'+(dir==='off'?'muted':'')+'">'+h(name)+'</span><select data-col="'+i+'" class="'+dir+'" aria-label="'+h(name)+' 计分">'+
       [['off','不计'],['forward','正向'],['back','反向']].map(([v,t])=>'<option value="'+v+'" '+(dir===v?'selected':'')+'>'+t+'</option>').join('')+'</select></label>';
   }).join('')||'<p class="hint">没有匹配的题目列</p>';
 }
 function refresh(){
   error('');
   $('identifier').value=String(data.headers.indexOf(rule.id));
   pool();calculate();
 }
 function calculate(){
   revision++;
   const n=rule.items.length;
   const back=rule.items.filter(t=>t.reverse).length;
   $('range').innerHTML='<b>'+rule.low+' 到 '+rule.high+' 分</b><small>反向分 = '+(rule.low+rule.high)+' − 原分</small>';
   $('selected').textContent='已选 '+n+' 题，反向 '+back+' 题。'+(demo?'':'请对照原问卷核实方向。');
   try{
     analysis=Survey.score(data,rule,chosen);
     $('invalid').hidden=true;$('results').hidden=false;$('saveRule').disabled=false;
     display();
   }catch(e){
     analysis=null;$('invalid').textContent=e.message+'。可按列选正向或反向，也可以读取已存的规则。';
     $('invalid').hidden=false;$('results').hidden=true;$('saveRule').disabled=true;
   }
 }
 function display(){
   const z=analysis,{result:r,records,counts:c}=z;
   const stat=(title,value,sub,main=false)=>'<section class="card'+(main?' active':'')+'"><span>'+title+'</span><b class="'+(value.replace(/<[^>]+>/g,'').length>=8?'small':'')+'">'+value+'</b><small>'+sub+'</small></section>';
   $('stats').innerHTML=stat('纳入答卷',r.n+'<i>/ '+records.length+'</i>','暂不纳入 '+z.excluded+' 份',true)+
     stat('全体平均分',fmt(r.mean,2),'个人均分标准差 '+fmt(r.sd,2))+
     stat('原始 α',fmt(r.alpha),'共 '+r.k+' 题 · 反向 '+z.reverse)+
     stat('题间平均相关',fmt(r.meanR),r.pairCount+' / '+r.maxPairs+' 题对');
   const palette=colors(rule.high-rule.low+1);
   $('legend').innerHTML=palette.map((color,i)=>'<span><i style="background:'+color+'"></i>'+(i+rule.low)+'</span>').join('');
   $('cohort').textContent=r.n?'基于 '+r.n+' 份完整答卷 · 每行合计 100%':'暂无符合所选规则的完整答卷';
   $('plot').disabled=!r.n;
   const number=(label,value)=>'<span class="number'+(value<0?' neg':'')+'" data-label="'+label+'">'+fmt(value)+'</span>';
   const head='<div class="statrow head"><span>题目</span><span>各得分占比</span><span>均值</span><span>题余相关</span><span>去题 α</span></div>';
   $('chartBody').innerHTML=head+r.items.map((item,i)=>{
     const col=z.cols[i];
     const amounts=item.counts.map((value,j)=>(j+rule.low)+' 分 '+value+' 人').join('，');
     const band='<button class="band" data-distribution="'+i+'" aria-label="'+col.code+'，'+amounts+'" title="'+amounts+'">'+item.counts.map((value,j)=>
       !value?'':'<i style="background:'+palette[j]+';width:'+100*value/r.n+'%"></i>').join('')+'</button>';
     return '<div class="statrow"><span class="title"><small>'+col.code+'</small>'+h(col.name)+(col.reverse?'<em>反</em>':'')+'</span>'+band+
       number('均值',item.mean)+number('题余相关',item.rest)+number('去题 α',item.without)+'</div>';
   }).join('');
   $('pending').textContent='暂不纳入 '+z.excluded+' 份';
   const counts='含缺答 '+c.missing+' 份，值异常 '+c.invalid+' 份，重复编号 '+c.groups+' 组。';
   $('reasons').textContent=counts+notes(z).join(' ');
   audit();
 }
 function audit(){
   const rows=analysis.records;
   const sets={review:['核对记录',rows.filter(r=>!r.used||r.group)],dup:['重复编号',rows.filter(r=>r.group)],
     used:['已纳入',rows.filter(r=>r.used)],all:['全部',rows]};
   $('auditTabs').innerHTML=Object.entries(sets).map(([key,[label,list]])=>
     '<button aria-pressed="'+(key===filter)+'" data-filter="'+key+'">'+label+' '+list.length+'</button>').join('');
   const filtered=sets[filter][1];
   const pages=Math.max(1,Math.ceil(filtered.length/pageSize));
   page=Math.min(page,pages-1);
   const list=filtered.slice(page*pageSize,(page+1)*pageSize);
   $('entries').innerHTML=list.map(r=>{
     const action=r.group&&r.eligible?'<button data-keep="'+r.line+'" class="'+(r.selected?'soft':'')+'">'+(r.selected?'撤销选择':'只留这份')+'</button>':'';
     const reason=r.used?(r.selected?'重复组 '+r.group+' 已选定 · ':'')+'均分 '+fmt(r.mean,2):r.problems.join(' · ');
     return '<div class="entry"><strong>第 '+r.line+' 行</strong><span class="grow">'+reason+'</span><div class="actions">'+action+
       '<button class="link" data-view="'+r.line+'">逐题查看</button></div></div>';
   }).join('')||'<p class="hint">此筛选下没有记录</p>';
   $('pages').hidden=pages===1;
   $('prev').disabled=!page;$('next').disabled=page+1===pages;
   $('pageNum').textContent=(page+1)+' / '+pages;
 }
 $('chartBody').onclick=e=>{
   const button=e.target.closest('[data-distribution]');if(!button)return;
   const n=Number(button.dataset.distribution),col=analysis.cols[n],r=analysis.result;
   show(col.code+' · 计分后分布','<p>'+h(col.name)+(col.reverse?'（已反向）':'')+'</p><div>'+
     r.items[n].counts.map((value,i)=>'<div class="answer"><span>'+(rule.low+i)+' 分</span><strong>'+value+' 人 · '+(r.n?fmt(100*value/r.n,1)+'%':'—')+'</strong></div>').join('')+'</div>');
 };
 $('search').oninput=pool;
 $('pool').onchange=e=>{
   const select=e.target.closest('[data-col]');
   if(!select)return;
   const name=data.headers[Number(select.dataset.col)];
   const row=rule.items.find(t=>t.name===name);
   if(select.value==='off')rule.items=rule.items.filter(t=>t!==row);
   else if(row)row.reverse=select.value==='back';
   else{
     const selected=new Map(rule.items.map(x=>[x.name,x]));
     selected.set(name,{name,reverse:select.value==='back'});
     rule.items=data.headers.filter(k=>selected.has(k)).map(k=>selected.get(k));
   }
   select.className=select.value;
   select.parentElement.firstElementChild.classList.toggle('muted',select.value==='off');
   chosen.clear();page=0;calculate();
 };
 $('identifier').onchange=()=>{
   rule.id=data.headers[Number($('identifier').value)]??null;
   rule.items=rule.items.filter(t=>t.name!==rule.id);chosen.clear();page=0;refresh();
 };
 $('none').onclick=()=>{rule.items=[];chosen.clear();refresh();};
 $('config').onclick=()=>{
   show('量尺与缺答码','<form id="applySettings">'+
     '<div class="pair"><label class="field">最低分<input required id="low" type="number" step="1" value="'+rule.low+'"></label>'+
     '<label class="field">最高分<input required id="high" type="number" step="1" value="'+rule.high+'"></label></div>'+
     '<label class="field">缺答码（空白始终算缺答）<input id="missing" maxlength="500"></label>'+
     '<label class="field">选项文字（可选，从低分到高分）<textarea rows="3" id="labels" maxlength="1000" placeholder="非常不同意，不同意，中立，同意，非常同意"></textarea></label>'+
     '<p class="hint">用逗号分隔。文字需与原表对应，仍可同时读取整数分值。按规则处理后再反向计分。修改规则后要重新选择重复答卷。</p>'+
     '<button class="primary" type="submit">应用量尺</button></form>');
   $('missing').value=rule.missing;$('labels').value=rule.labels;
   $('applySettings').onsubmit=e=>{
     e.preventDefault();
     try{
       const candidate={...rule,low:$('low').valueAsNumber,high:$('high').valueAsNumber,missing:$('missing').value,labels:$('labels').value};
       const testItems=data.headers.slice(0,2).map(name=>({name,reverse:false}));
       Survey.prepare(data,{...candidate,id:null,items:testItems});
       rule=candidate;chosen.clear();page=0;dialog.close();refresh();
     }catch(err){error(err.message);}
   };
 };
 $('auditTabs').onclick=e=>{
   const key=e.target.dataset.filter;if(!key)return;
   filter=key;page=0;audit();
 };
 $('prev').onclick=()=>{if(page)page--;audit();};
 $('next').onclick=()=>{page++;audit();};
 $('entries').onclick=e=>{
   const view=Number(e.target.dataset.view),keep=Number(e.target.dataset.keep);
   if(view){
     const record=analysis.byLine.get(view),source=data.rows.find(row=>row.line===view).cells;
     show('源表第 '+view+' 行','<p class="hint">原分或选项 → 计入分值。只显示所选题目，不展示编号和其他列。</p>'+
       '<div>'+analysis.cols.map((item,i)=>{
         const raw=source[item.index];
         const v=record.values[i];
         const value=v!==null?v:record.missing.includes(item.code)?'缺答':'值异常';
         return '<div class="answer"><span>'+item.code+' '+h(item.name)+(item.reverse?'（反）':'')+'</span><strong>'+h(raw.length>50?raw.slice(0,50)+'…':raw||'空白')+' → '+value+'</strong></div>';
       }).join('')+'</div><p class="note">'+(record.used?'纳入 · 总分 '+record.sum+' · 均分 '+fmt(record.mean):record.problems.join('，'))+'</p>');
   }else if(keep){
     chosen=Survey.choose(analysis,chosen,keep);calculate();
     toast(chosen.has(keep)?'该组仅纳入第 '+keep+' 行':'该组已恢复为待选');
   }
 };

 $('report').onclick=()=>download('CampusKit-问卷汇总.md',report(analysis),'text/markdown;charset=utf-8');
 $('plot').onclick=()=>download('CampusKit-题目分布.svg',chart(analysis),'image/svg+xml;charset=utf-8');
 $('detail').onclick=()=>{
   show('下载逐行明细','<p>含源行号、是否纳入、待核原因、重复组号和题目计分。未纳入行也保留可计分的单题分值，总分和均分留空。</p>'+
     '<p class="error">明细可与原表重新对应，请妥善保存。给小组展示建议使用汇总报告或图表。</p><button class="primary" id="downloadRows">下载 CSV 明细</button>');
   $('downloadRows').onclick=()=>{download('CampusKit-答卷核分.csv',detail(analysis),'text/csv;charset=utf-8');dialog.close();};
 };
 $('saveRule').onclick=()=>{
   show('下载计分规则','<p>包含题目列名、编号列名、量尺范围、选项文字、缺答码和计分方向。不含答卷和重复组选择。</p>'+
     '<p class="note">如果题目或选项涉及隐私，请在分享规则前检查内容。</p><button class="primary" id="downloadRule">下载 JSON 规则</button>');
   $('downloadRule').onclick=()=>{download('CampusKit-问卷规则.json',JSON.stringify(analysis.rules,null,2),'application/json');dialog.close();};
 };
 $('loadRule').onclick=()=>$('rulesFile').click();
 async function read(input,isRules){
   const file=input.files[0];input.value='';if(!file)return;
   const token=++revision;
   try{
     if(file.size>(isRules?65536:8000000))throw Error(isRules?'规则文件需小于 64 KiB':'请导入 8 MB 以内的 UTF-8 表格');
     const bytes=await file.arrayBuffer();
     if(token!==revision||dialog.open)return;
     let source;
     try{source=new TextDecoder('utf-8',{fatal:true}).decode(bytes);}
     catch{throw Error('无法按 UTF-8 解码，请重新导出 UTF-8 格式');}
     if(isRules){
       let obj;
       try{obj=JSON.parse(source);}catch{throw Error('规则文件应为有效 JSON');}
       const next=Survey.prepare(data,obj);
       rule=next.rules;chosen.clear();page=0;refresh();toast('已根据列名应用计分规则，重复提交请重新核对');
     }else{
       open(source,false,/\.tsv$/i.test(file.name)?'tsv':'auto');
       toast('已读取表格，请核实题目列、编号和反向计分');
     }
   }catch(e){if(token===revision)error(e.message);}
 }
 $('rulesFile').onchange=()=>read($('rulesFile'),true);
 $('file').onchange=()=>read($('file'),false);
 $('open').onclick=$('emptyOpen').onclick=()=>$('file').click();
 $('paste').onclick=()=>{
   show('粘贴问卷表格','<p class="hint">粘贴带表头的 CSV 或从电子表格复制。建议只保留必要列。成功后将替换当前答卷和设置。</p>'+
    '<textarea id="raw" rows="8" aria-label="问卷文本" placeholder="编号,Q1,Q2,Q3&#10;A01,4,2,4&#10;A02,2,5,1"></textarea>'+
    '<button class="primary" id="accept">读取表格</button>');
   $('accept').onclick=()=>{try{open($('raw').value);dialog.close();}catch(e){error(e.message);}};
 };
 $('reset').onclick=()=>{
   show('清空当前问卷？','<p>本页中的答卷、规则和重复选择将被清空，原表保持不变。</p><button id="confirm" class="danger">确认清空</button>');
   $('confirm').onclick=()=>{dialog.close();clear();};
 };
 $('help').onclick=()=>show('问卷核分怎么用',
   '<ol><li>每列一道题，每行一份答卷。可粘贴表格，或导入 UTF-8 CSV、TSV。最多 12,000 行、160 列和 50 万个单元格，建议先移除个人信息。</li>'+
   '<li>一次只选同一维度的 2 至 60 道题。Q1、Item1 等列会预选正向。请根据原计分规则指定方向，反向分等于上下限之和减去原分。文字选项可在修改量尺里从低到高设置。</li>'+
   '<li>可选编号列按去掉首尾空白的文字精确匹配。重复组全部待选，请核对原始问卷后只留一份。缺答、异常值和空编号暂不纳入，不填补。改规则会清空重复选择。</li>'+
   '<li>原始 α 按各题方差与总分方差计算。题余相关为每题与其余题总分的 Pearson 相关。去题 α 保持同一批样本。题间平均相关仅计有定义的题对。</li>'+
   '<li>总分无变化时无法计算 α。小样本估计可能波动很大。高 α 也无法证明题目只测一个维度，请依据原设计解释。</li></ol>'+
   '<p class="note">汇总和图表按当前规则顺序编号，不含原题名。逐行明细含计分和源行号，分享时请用汇总。</p>');
 $('example').onclick=()=>open(SurveyDemo.text,true);
 open(SurveyDemo.text,true);
})();
