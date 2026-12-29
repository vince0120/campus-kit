'use strict';
(()=>{
 const {$,icon,h,toast,download}=Kit,U=Measurement,Ex=LabExamples,L=LabLanguage;
 const {tr}=L,{pretty:f}=U,modal=$('modal');
 const btn=(id,txt,cls='',disabled=false)=>'<button type="button" id="'+id+'" class="'+cls+'"'+(disabled?' disabled':'')+'>'+txt+'</button>';
 const label=(tag,value)=>'<span class="hint">'+tag+'</span><strong>'+value+'</strong>';
 const names=()=>state.inputs.map(x=>x.name.trim());
 const size=()=>state.inputs.length;
 const value=x=>h(String(x??''));
 const opt=(k,t,v)=>'<option value="'+k+'"'+(k===v?' selected':'')+'>'+t+'</option>';
 const field=(id,label,v,extra='')=>'<input id="'+id+'" aria-label="'+h(label)+'" value="'+value(v)+'" autocomplete="off" spellcheck="false" '+extra+'>';
 const number='type="text" inputmode="decimal" maxlength="40"',symbol='maxlength="12" class="sym"';
 const unitField='list="units" maxlength="64" placeholder="—"';
 const xbtn=(cls,i,label)=>'<button class="close '+cls+'" data-i="'+i+'" aria-label="'+h(label)+'">'+icon('close')+'</button>';
 const match=/^#example=([a-z]+)$/.exec(location.hash);
 let example=match&&Ex.ids.includes(match[1])?match[1]:'ruler';
 let state=Ex.load(example),dirty=false,model=null,selected=0,revision=0;
 const lang=document.createElement('button');lang.id='lang';lang.className='link';document.querySelector('nav').prepend(lang);
 $('units').innerHTML=['mm','cm','m','s','ms','m/s','m/s^2','g','kg','cm^3','g/cm^3','V','mA','Ω','deg','rad','mL','1','%'].map(x=>opt(x,x)).join('');
 function show(title,body,cls=''){
   if(modal.open)modal.close();
   modal.className=cls;
   modal.innerHTML='<div class="body"><div class="between"><h2 id="dialogTitle">'+h(title)+'</h2>'+btn('close',icon('close',20),'close')+'</div>'+body+'</div>';
   modal.setAttribute('aria-labelledby','dialogTitle');$('close').ariaLabel=tr('关闭','Close');
   $('close').onclick=()=>modal.close();
   modal.showModal();modal.scrollTop=0;
 }
 const changed=()=>{dirty=true;revision++;};
 const confirmReplace=()=>!dirty||confirm(tr('当前输入已修改。继续会替换本页内容。','Replace the current edits?'));
 function load(next,id='',edited=false){
   if(modal.open)modal.close();
   state=next;dirty=edited;revision++;selected=0;example=id;
   try{history.replaceState(null,'',location.href.split('#')[0]+(id&&id!=='new'?'#example='+id:''));}catch{}
   render();
 }
 function updateTitle(){
   $('examples').innerHTML='<span class="hint">'+tr('例题','Examples')+'</span>'+Ex.ids.map(k=>'<button data-example="'+k+'" aria-pressed="'+(k===example)+'">'+L.example(k)+'</button>').join('')+
     (example==='gum'?'<a class="hint" target="_blank" rel="noopener" href="https://www.bipm.org/documents/20126/2071204/JCGM_100_2008_E.pdf/cb0ef43f-baa5-11cf-3f85-4dcd86f77bd6#page=98">JCGM 100 · H.2 ↗</a>':'');
   $('share').hidden=!Ex.ids.includes(example);
 }
 function render(){
   L.header();updateTitle();
   const canDrop=size()>1;
   $('variables').innerHTML=state.inputs.map((x,i)=>{
     const id=i+1;
     return '<div class="inputBlock"><div class="varLine">'+
       '<label><span>'+tr('变量','Name')+'</span>'+field('x'+i,'X '+id,x.name,symbol)+'</label>'+
       '<label class="obs"><span>'+tr('读数','Readings')+'</span><textarea aria-label="'+tr('读数','Readings')+' '+id+'" maxlength="50000" rows="1" spellcheck="false" id="obs'+i+'">'+h(x.data)+'</textarea></label>'+
       '<label><span>'+tr('单位','Unit')+'</span>'+field('u'+i,tr('单位','Unit')+' '+id,x.unit,unitField)+'</label>'+
       (canDrop?xbtn('dropInput',i,tr('移除变量','Remove input')+' '+id):'')+'</div>'+
       '<div class="between wrap stat"><span class="hint" id="stat'+i+'"></span>'+btn('edit'+i,icon('edit',14)+' '+(x.group?tr('组 ','Group ')+x.group+' · ':'')+(x.type==='none'?tr('设置','Settings'):h(L.type(x.type))),'link')+'</div></div>';
   }).join('');
   state.inputs.forEach((x,i)=>{
     $('x'+i).oninput=e=>{x.name=e.target.value;refreshSources();recalc();};
     $('u'+i).oninput=e=>{x.unit=e.target.value;refreshSources();recalc();};
     $('obs'+i).oninput=e=>{x.data=e.target.value;recalc();};
     $('edit'+i).onclick=()=>settings(i);
   });
   $('addInput').disabled=size()>=U.limits.inputs;
   for(const b of document.querySelectorAll('.dropInput'))b.onclick=()=>{
     const i=+b.dataset.i;
     if(state.inputs[i].data&&!confirm(tr('移除此列及其共享分量？','Remove this input and its source values?')))return;
     state.inputs.splice(i,1);for(const s of state.common)s.effects.splice(i,1);
     changed();render();
   };
   refreshSources();
   $('functions').innerHTML=state.outputs.map((y,i)=>'<div class="varLine expression">'+
     '<label><span>'+tr('结果','Name')+'</span>'+field('y'+i,'Y '+(i+1),y.name,symbol)+'</label>'+
     '<label class="obs"><span>'+tr('表达式','Expression')+'</span>'+field('expr'+i,tr('公式','Formula')+' '+(i+1),y.formula,'maxlength="240" class="formula"')+'</label>'+
     '<label><span>'+tr('单位','Unit')+'</span>'+field('out'+i,tr('目标单位','Target unit')+' '+(i+1),y.unit,unitField)+'</label>'+
     (state.outputs.length>1?xbtn('dropOutput',i,tr('删除结果','Remove output')+' '+(i+1)):'')+'</div>').join('');
   state.outputs.forEach((y,i)=>{
     for(const [id,key] of [['y','name'],['expr','formula'],['out','unit']]){
       $(id+i).oninput=e=>{y[key]=e.target.value;selected=i;recalc();};
     }
   });
   for(const b of document.querySelectorAll('.dropOutput'))b.onclick=()=>{
     state.outputs.splice(+b.dataset.i,1);selected=0;changed();render();
   };
   $('k').value=state.k;
   $('k').oninput=e=>{state.k=e.target.value;recalc();};
   $('addOutput').disabled=state.outputs.length>=U.limits.outputs;
   calculate();
 }
 function refreshSources(){
   $('shared').innerHTML=state.common.map((s,i)=>'<div class="source"><label class="sname"><span>'+tr('来源','Source')+'</span>'+
     field('source'+i,tr('共享来源','Source')+' '+(i+1),s.name,'maxlength="30"')+'</label>'+
     state.inputs.map((x,j)=>'<label><span>'+h(x.name)+' '+h(x.unit)+'</span>'+field('s'+i+'x'+j,'Δ '+x.name,s.effects[j],number+' placeholder="0"')+'</label>').join('')+
     xbtn('dropCommon',i,tr('移除来源','Remove source')+' '+(i+1))+'</div>').join('');
   state.common.forEach((s,i)=>{
     $('source'+i).oninput=e=>{s.name=e.target.value;recalc();};
     state.inputs.forEach((_,j)=>$('s'+i+'x'+j).oninput=e=>{s.effects[j]=e.target.value;recalc();});
   });
   for(const b of document.querySelectorAll('.dropCommon'))b.onclick=()=>{
     state.common.splice(+b.dataset.i,1);changed();refreshSources();calculate();
   };
   $('addSource').disabled=state.common.length>=U.limits.common;
 }
 function unique(prefix,used){
   let n=1;while(used.includes(prefix+n))n++;
   return prefix+n;
 }
 const free=key=>unique(key,names().concat(state.outputs.map(y=>y.name)));
 $('addInput').onclick=()=>{
   state.inputs.push(U.empty(free('x')));
   state.common.forEach(s=>s.effects.push('0'));
   changed();render();$('obs'+(size()-1)).focus();
 };
 $('addOutput').onclick=()=>{
   selected=state.outputs.length;state.outputs.push({name:free('y'),formula:'',unit:''});
   changed();render();$('expr'+selected).focus();
 };
 $('addSource').onclick=()=>{
   state.common.push({name:unique('S',state.common.map(s=>s.name)),effects:state.inputs.map(()=>'0')});
   changed();refreshSources();calculate();$('source'+(state.common.length-1)).select();
 };
 function settings(i){
   const x=state.inputs[i];
   show(tr('变量设置','Input settings')+' · '+x.name,
     '<label class="field">'+tr('配对组','Paired trials')+'<select id="group">'+U.groups.map(g=>opt(g,g?tr('组 ','Group ')+g:tr('各列独立','Independent'),x.group)).join('')+'</select></label>'+
     '<p class="hint">'+tr('只有同一次实验里同时读到的量才放在同一组。组内每列读数数量和顺序必须一致，且至少测两次。','Group only simultaneous series. Keep at least two trials in matching order and all columns the same length.')+'</p>'+
     '<label class="field">'+tr('独立的仪器或其他 B 类分量','Independent instrument or Type B term')+'<select id="type">'+U.types.map(k=>opt(k,L.type(k),x.type)).join('')+'</select></label>'+
     '<div class="settings"><label id="amountBox" class="field"><span id="quantity"></span>'+field('amount',tr('大小','Magnitude'),x.amount,number)+'</label>'+
     '<label id="factorBox" class="field">'+tr('来源的包含因子','Source factor k')+field('sourceK','k',x.factor,number)+'</label></div>'+
     '<p class="note" id="definition"></p><p id="settingsError" class="error" hidden></p>'+btn('apply',tr('应用设置','Apply'),'primary'));
   function toggle(){
     const t=$('type').value;
     $('amountBox').hidden=t==='none';$('factorBox').hidden=t!=='expanded';
     $('quantity').textContent=(({standard:'u',step:'Δ',half:'a',expanded:'U'})[t]||'')+' '+x.unit;
     const rule={none:'',standard:'u',step:'Δ / √12',half:'a / √3',expanded:'U / k'}[t];
     $('definition').textContent=(rule?'uB = '+rule+' · ':'')+
       tr('独立分量作用于均值，不再除以 √n。仪器分辨力按均匀舍入处理。避免与重复读数或共享项重复计算。','This term applies once to the mean. Display steps assume uniform rounding. Avoid counting the same effect again in trials or shared terms.');
   }
   $('type').onchange=toggle;toggle();
   $('apply').onclick=()=>{
     const next={...x,group:$('group').value,type:$('type').value,amount:$('amount').value,factor:$('sourceK').value};
     try{U.input({...next,data:'0'});}
     catch(e){$('settingsError').hidden=false;$('settingsError').textContent=L.error(e);return;}
     state.inputs[i]=next;modal.close();changed();render();
   };
 }

 function recalc(){changed();calculate();}
 function calculate(){
   model=null;
   state.inputs.forEach((x,i)=>{
     let text='';
     try{
       const v=U.input(x);
       text='n = '+v.n+'  ·  '+tr('均值 ','Mean ')+f(v.average)+'  ·  uA '+f(v.uA,4)+'  ·  uB '+f(v.uB,4);
     }catch(e){text=L.error(e);}
     $('stat'+i).textContent=text;
   });
   try{model=U.model(state);}
   catch(e){$('err').textContent=L.error(e);}
   $('err').hidden=!!model;
   $('export').disabled=$('save').disabled=!model;
   for(const id of ['summary','budget','audit']){
     $(id).hidden=!model;
     if(!model)$(id).replaceChildren();
   }
   if(model)results();
   else $('mini').textContent=$('err').textContent;
   $('mini').classList.toggle('bad',!model);
 }
 $('mini').onclick=()=>{
   const target=document.querySelector('.results');
   target.focus({preventScroll:true});target.scrollIntoView({block:'start'});
 };
 function valueText(y){
   if(!y.u)return f(y.value,9)+' '+y.unit;
   return U.label(y.value,y.u)+' '+y.unit;
 }
 function results(){
   selected=Math.min(selected,model.results.length-1);
   const y=model.results[selected];
   $('mini').textContent=y.name+' = '+valueText(y)+'　'+tr('看结果 ↓','Results ↓');
   const tab=model.results.length>1?'<div class="actions resultTabs">'+model.results.map((v,i)=>'<button data-pick="'+i+'" aria-pressed="'+(i===selected)+'">'+h(v.name)+'</button>').join('')+'</div>':'';
   $('summary').innerHTML='<div class="card report">'+
     '<div class="between wrap"><span class="kicker">'+tr('测量结果','ESTIMATE')+' · '+h(y.name)+'</span><span>'+tr('一阶合成','First order')+'</span></div>'+
     tab+'<div class="answer">'+h(valueText(y))+'</div>'+
     '<p class="formula">'+h(y.name)+' = '+h(y.formula)+'</p>'+
     '<div class="metrics"><div>'+label(tr('标准 u','Standard u'),f(y.u,5))+'</div><div>'+label('U (k = '+model.k+')',f(y.expanded,5))+'</div><div>'+
       label(tr('相对 u','Relative u'),y.value?f(100*y.u/Math.abs(y.value),4)+'%':'—')+'</div></div></div>'+
     (y.warnings.length?'<p class="error">'+y.warnings.map(L.warning).join(' ')+'</p>':'');
   for(const b of document.querySelectorAll('[data-pick]'))b.onclick=()=>{selected=+b.dataset.pick;results();};
   const max=Math.max(y.u,y.independent,y.doubleN,1e-300);
   const compare=[[tr('当前模型','Current model'),y.u],[tr('假设各列独立','If uncorrelated'),y.independent],
     [tr('假设重复次数翻倍','Twice the trials'),y.doubleN]];
   const bars=compare.map(([t,a])=>'<div class="compare"><span>'+t+'</span><div><i style="width:'+100*a/max+'%"></i></div><b>'+f(a,4)+'</b></div>').join('');
   const partName=p=>h(p.name)+' · '+L.kind(p.type);
   const parts=y.parts.slice().sort((a,b)=>b.u-a.u);
   const detail=p=>{
     const paired=p.type==='paired';
     let hint='';
     if(p.signed)hint='<div class="sum">'+p.inputs.map(i=>h(model.vars[i].name)+' '+(p.signed[i]>=0?'+':'')+f(p.signed[i],4)).join('　')+' → '+f(p.u)+'</div>';
     if(paired)hint='<div class="sum">'+p.inputs.map(i=>h(model.vars[i].name)).join(' / ')+tr(' · 去掉组内协方差后 ',' · Without covariance ')+f(Math.sqrt(p.independent),4)+'</div>';
     return '<div class="part"><div class="between wrap"><strong>'+partName(p)+'</strong><span>'+f(p.u,5)+' <em>'+(y.u?f(100*p.variance/y.u**2,3)+'%':'—')+'</em></span></div>'+
       '<div class="lineBar"><i style="width:'+(y.u?Math.min(100,100*p.variance/y.u**2):0)+'%"></i></div>'+hint+'</div>';
   };
   const latest=parts.filter(p=>p.signed&&p.independent>0);
   const focus=latest.find(p=>Math.abs(p.independent-p.variance)>1e-12*Math.max(p.variance,p.independent));
   const key=focus?'<p id="sharedHint" class="note">'+h(focus.name)+
     (focus.variance<focus.independent*1e-20?tr(' 的影响在这条公式中抵消了。',' cancels out in this formula.'):
       focus.variance<focus.independent?tr(' 的不同影响部分抵消。',' partly cancels out.'):tr(' 的影响在这条公式中叠加。',' reinforces across inputs.'))+'</p>':'';
   $('budget').innerHTML='<section class="card pad"><div class="between wrap"><h2>'+tr('改变假设','What changes?')+'</h2>'+btn('why',tr('怎么算','Method'),'link')+'</div>'+
     '<p class="hint">'+tr('标准不确定度 u','Standard uncertainty u')+' · '+h(y.unit)+'</p><div class="comparisons">'+bars+'</div>'+key+
     '<p class="hint">'+tr('翻倍时假设每次观测的离散程度不变，仪器和共享分量不变。','Doubling assumes unchanged trial scatter and unchanged instrument and shared terms.')+'</p></section>'+
     '<section class="card pad"><div class="between wrap"><h2>'+tr('来源贡献','By source')+'</h2><small>'+tr('标准分量 · 方差占比','Standard u · variance share')+'</small></div>'+
     (parts.length?parts.map(detail).join(''):'<p class="hint">'+tr('尚未包含不确定度来源。','No uncertainty sources entered.')+'</p>')+'</section>';
   $('why').onclick=method;
   audit(y);
 }
 function table(header,rows){
   return '<div class="scroll" tabindex="0"><table><thead><tr>'+header.map(x=>'<th scope="col">'+h(x)+'</th>').join('')+'</tr></thead><tbody>'+
     rows.map(r=>'<tr><th scope="row">'+h(r[0])+'</th>'+r.slice(1).map(v=>'<td>'+h(v)+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';
 }
 function audit(y){
   const exact=model.vars.filter(v=>v.n===1&&!v.u).map(v=>v.name);
   const matrix=(items,values)=>table(['r',...items.map(x=>x.name)],values.map((r,i)=>[items[i].name,...r.map(n=>f(n,4))]));
   const rows=model.vars.map((v,i)=>[v.name,v.unit.name,v.n,v.group||'—',f(v.average,8),f(v.sd),f(v.uA),f(v.uB),f(v.u),f(y.gradient[i])]);
   const labels=[tr('变量','Input'),tr('单位','Unit'),'n',tr('配对','Pair'),tr('均值','Mean'),tr('样本 s','Sample s'),'uA','uB',tr('含共享 u','Total u'),'∂'+y.name+'/∂x'];
   const hint=tr('后两列给出包含共享影响的标准不确定度和灵敏度。灵敏度按所选输出单位除以输入单位表示。','The last columns show total input uncertainty and sensitivity in output units per input unit.');
   const notes=[];
   if(exact.length)notes.push(tr('单次读数未提供不确定度，按常量处理','Single reading treated as exact')+' · '+exact.join(', '));
   if(model.unused.length)notes.push(tr('没有被公式使用','Unused inputs')+' · '+model.unused.join(', '));
   if(state.common.some(s=>s.effects.filter(x=>Number(x)).length<2))notes.push(tr('有共享项对不足两个变量生效，请检查系数。','A shared source affects fewer than two inputs. Check its effects.'));
   const details=[$('icorr')?.open,$('ocorr')?.open];
   $('audit').innerHTML='<div class="between wrap"><h2>'+tr('复算明细','Calculation details')+' · '+h(y.name)+'</h2>'+btn('detail',tr('查看推导','Show steps'),'soft')+'</div>'+
     (notes.length?'<p class="note">'+notes.map(h).join('<br>')+'</p>':'')+table(labels,rows)+'<p class="hint">'+hint+'</p>'+
     (rows.length>1?'<details id="icorr"'+(details[0]?' open':'')+'><summary>'+tr('输入相关系数','Input correlations')+'</summary>'+matrix(model.vars,model.correlation)+'</details>':'')+
     (model.results.length>1?'<details id="ocorr"'+(details[1]?' open':'')+'><summary>'+tr('结果相关系数','Output correlations')+'</summary>'+matrix(model.results,model.outCorrelation)+'</details>':'');
   $('detail').onclick=steps;
 }

 function method(){
   show(tr('如何合成','How the budget works'),[
     tr('每列先求算术平均数。至少两个独立试次时，样本标准差 s 使用 n−1 作分母，均值的标准不确定度 uA = s / √n。单个数不估计散布。','Each input uses its arithmetic mean. For at least two independent trials, the sample standard deviation s uses n−1. The mean has uA = s / √n. One reading cannot estimate scatter.'),
     tr('同组各列第 j 个数来自同一次观测。组内均值的协方差是样本协方差除以 n。默认各列独立，不能只按长度判断配对。','Paired columns align by trial. Their mean covariance is sample covariance divided by n. Columns are independent unless explicitly grouped.'),
     tr('仪器分量独立作用于各列。共享来源每行是一项独立影响，填入它对各变量的带符号标准影响，按各自的输入单位填写。共用零点可填同号，反向影响填异号。不同来源之间假设不相关。','Each instrument term applies to one input. A shared row is one independent source. Enter signed standard effects in the respective input units. A common offset has equal signs. Opposing effects have opposite signs. Different sources are uncorrelated.'),
     tr('在均值处对公式求偏导数，得到灵敏度向量 c。用输入协方差矩阵 Σ 合成 u² = cᵀΣc。假设各列独立时将 Σ 的非对角项置零。同一变量重复出现仍是同一个量。','Derivatives at the means give sensitivities c. The input covariance matrix Σ gives u² = cᵀΣc. The uncorrelated comparison removes off-diagonal entries. Repeated references to a single input remain the same variable.'),
     tr('如果试次数翻倍且每次观测的协方差不变，均值的方差和协方差会减半。仪器和共享项按原值保留。这是试算，不保证下一次实验一定达到。','With twice as many trials and unchanged single-trial covariance, mean variances and covariances halve. Instrument and shared effects stay fixed. This is a planning scenario.'),
     tr('± 后为标准不确定度，显示两位有效数字。扩展不确定度 U = k u。k = 2 不自动等于 95% 置信度。计算使用未按显示位数舍入的值。','The ± term is standard uncertainty, shown to two significant digits. Expanded uncertainty is U = k u. A factor of 2 alone does not establish 95% coverage. Calculations use unrounded values.'),
     tr('一阶近似只反映局部斜率。曲率警告使用二阶导数矩阵 H，以 ½√tr(HΣHΣ) 超过约 0.1 u 作提示。它是局部检查，不计入结果，也无法排除所有非线性问题。','First-order propagation uses local slopes. The curvature check compares ½√tr(HΣHΣ) with about 0.1 u, using the Hessian H. It does not adjust the result or rule out all nonlinear effects.')
   ].map(p=>'<p>'+p+'</p>').join('')+'<a target="_blank" rel="noopener" href="https://physics.nist.gov/cuu/Uncertainty/combination.html">NIST · Combining uncertainty components ↗</a>','wide');
 }
 function steps(){
   const y=model.results[selected];
   let html='<h3>1 · '+tr('把均值代入','Substitute the means')+'</h3><p class="math">'+h(y.name)+' = '+h(y.formula)+'</p>'+
     '<p>'+model.vars.map(v=>h(v.name)+' = '+f(v.average,9)+' '+h(v.unit.name)).join('　')+'</p><p class="note">'+h(y.name)+' = '+f(y.value,10)+' '+h(y.unit)+'</p>';
   html+='<h3>2 · '+tr('按来源计算方差','Variance by source')+'</h3>';
   for(const part of y.parts){
     html+='<div class="derivation"><b>'+h(part.name)+' · '+L.kind(part.type)+'</b>';
     if(part.signed){
       html+='<p>('+part.inputs.map(i=>f(y.gradient[i])+' × ('+f(+state.common.find(s=>s.name.trim()===part.name).effects[i])+')').join(' + ')+')² = '+f(part.variance)+'</p>';
     }else if(part.type==='paired'){
       const terms=[];
       for(const i of part.inputs)for(const j of part.inputs)if(i<=j){
         terms.push((i===j?'':'2 × ')+f(y.gradient[i])+' × '+f(y.gradient[j])+' × ('+f(model.vars[i].uA*model.vars[j].uA*(i===j?1:pairR(i,j)))+')');
       }
       html+='<p>'+terms.join(' + ')+' = '+f(part.variance)+'</p>';
     }else{
       const i=part.inputs[0],u=part.type==='repeat'?model.vars[i].uA:model.vars[i].uB;
       html+='<p>('+f(y.gradient[i])+' × '+f(u)+')² = '+f(part.variance)+'</p>';
     }
     html+='</div>';
   }
   html+='<h3>3 · '+tr('合成与扩展','Combine and expand')+'</h3><p class="math">u = √('+(y.parts.map(p=>f(p.variance,5)).join(' + ')||'0')+') = '+f(y.u,9)+' '+h(y.unit)+
     '<br>U = '+model.k+' × u = '+f(y.expanded,9)+' '+h(y.unit)+'</p><p class="hint">'+
     tr('配对块中交叉项的系数为 2。各项按显示精度列出，原计算未做中间舍入。','Cross terms in a paired block have a factor of two. Displayed terms are rounded after computation.')+'</p>';
   if(y.warnings.length)html+='<p class="error">'+y.warnings.map(L.warning).join(' ')+'</p>';
   show(tr('公式推导','Calculation steps')+' · '+y.name,html,'wide');
 }
 function pairR(i,j){
   const a=model.vars[i],b=model.vars[j];
   if(!a.uA||!b.uA)return 0;
   return a.deviations.reduce((s,v,k)=>s+v*b.deviations[k],0)/(a.n*(a.n-1)*a.uA*b.uA);
 }
 $('syntax').onclick=()=>{
   show(tr('函数与单位','Functions & units'),
     '<p>'+tr('只引用输入变量，区分大小写。用 * 显式相乘。整数次幂 −12 到 12。先乘方再处理负号。','Refer to input names only. Names are case sensitive. Use * for multiplication. Integer powers −12 to 12 bind before a minus sign.')+'</p>'+
     '<p class="math">a + b　x - y　m / (pi * (d/2)^2 * h)<br>sqrt　abs　sin　cos　tan　exp　ln　log　log10</p>'+
     '<p>'+tr('log 与 ln 都是自然对数。三角函数默认使用弧度。角度变量填 deg 会自动换为 rad。开方后各基本量纲指数需为整数。','Both log and ln are natural logarithms. Trigonometry uses radians. Set the input unit to deg for conversion. Square roots must leave integer dimensions.')+'</p>'+
     '<p class="math">kg*m/s^2　m/s^2　g/cm^3　V　mA　kΩ　1　%</p>'+
     '<p>'+tr('单位内用 *、/ 和整数次幂，不支持括号。无量纲可填 1 或留空。角度视为无量纲。温度使用 K。相同量纲不代表相同物理意义，请核对变量。','Use *, / and integer powers in units. Unit parentheses are unsupported. Blank input or 1 means dimensionless. Angles count as dimensionless. Use K for temperature. Check the meaning as well as dimensions.')+'</p>'+
     '<details><summary>'+tr('支持的单位','Supported units')+'</summary><p class="math">'+h(MeasureMath.names.join('  '))+'</p></details>','wide');
 };
 $('help').onclick=()=>show(L.title(),[
   tr('先试「同尺测距」。读出两个位置 a、b，求 b − a。把共享来源第二格从 0.20 改为 0，看看结果如何变化。','Try Ruler. Two positions a and b give b − a. Change the second shared effect from 0.20 to 0 and watch the result.'),
   tr('把每个变量的重复读数放在同一列。粘贴多列表时，用 L[cm]、t[s] 这样的表头。只有同轮测得的列才应配对。','Keep repeats in one column. For pasted tables use headers like L[cm] and t[s]. Pair columns only for simultaneous trials.'),
   tr('在各列设置独立分量。共享来源填有正负号的标准影响。请先修正已知偏差，不要重复计入同一来源。','Set instrument terms per input. Give shared sources their signed standard effects. Correct known offsets first and avoid counting an effect twice.'),
   tr('点结果名切换输出。查看推导，核对配对与单位，再导出汇总。保存副本会包含原始读数。','Select an output name to inspect its calculation. Review units and pairs before export. Saved project copies contain raw readings.')
 ].map(t=>'<p>'+t+'</p>').join('')+btn('learn',tr('查看计算方法','See method'),'soft'));
 modal.addEventListener('click',e=>{if(e.target.id==='learn')method();});

 $('paste').onclick=()=>{
   show(tr('导入读数表','Import readings'),
     '<p class="hint">'+tr('粘贴 Excel 表或打开 UTF-8 文件。首行用变量名和可选的方括号单位。支持制表符、逗号或分号，使用小数点。不得留空。','Paste a spreadsheet or open UTF-8 text. Start with names and optional [units]. Use tabs, commas or semicolons, a decimal point and complete rows.')+'</p>'+
     '<textarea id="text" rows="7" aria-label="CSV / TSV" placeholder="d[mm],h[mm]&#10;24.6,52.1&#10;24.7,52.0" spellcheck="false"></textarea>'+
     '<div class="actions">'+btn('loadCsv',icon('upload')+'CSV / TSV')+btn('try',tr('试用示例表','Fill sample'),'link')+'</div>'+
     '<label><input type="checkbox" id="paired"> '+tr('所有列都是同轮观测，设为配对组 A','All columns were measured simultaneously. Pair as A.')+'</label>'+
     '<p class="note">'+tr('将替换现有实验，先用第一列作为结果。请重新设置公式和来源。','This replaces the experiment. The first column becomes a starting output. Set your formula and sources afterwards.')+'</p><p class="error" id="csvError" hidden></p>'+
     btn('useTable',tr('使用这些读数','Use these readings'),'primary'),'wide');
   $('try').onclick=()=>{$('text').value='d[mm],h[mm]\n24.6,52.1\n24.7,52.0\n24.5,52.2';};
   $('loadCsv').onclick=()=>$('csv').click();
   $('useTable').onclick=()=>{
     try{
       const inputs=U.columns($('text').value,$('paired').checked);
       const name=unique('y',inputs.map(x=>x.name));
       if(confirmReplace())load({schema:U.schema,k:'2',inputs,outputs:[{name,formula:inputs[0].name,unit:inputs[0].unit}],common:[]},'',true);
     }catch(e){$('csvError').hidden=false;$('csvError').textContent=L.error(e);}
   };
 };
 async function textFile(file){
   if(file.size>U.limits.bytes)throw Error();
   return new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer());
 }
 $('csv').onchange=async()=>{
   const file=$('csv').files[0];$('csv').value='';
   const target=$('text');
   if(!file||!target)return;
   try{target.value=await textFile(file);}
   catch{if(target.isConnected){$('csvError').hidden=false;$('csvError').textContent=tr('请使用 500 kB 内的 UTF-8 文本。','Choose UTF-8 text up to 500 kB.');}}
 };
 $('open').onclick=()=>$('json').click();
 $('json').onchange=async()=>{
   const file=$('json').files[0],token=revision;$('json').value='';
   if(!file)return;
   try{
     const restored=U.restore(await textFile(file));
     if(token===revision&&confirmReplace())load(restored);
   }catch(e){toast(L.error(e));}
 };
 $('save').onclick=()=>{
   const s=JSON.stringify(state,null,2);
   if(new TextEncoder().encode(s).length>U.limits.bytes){toast(tr('文件大于 500 kB，请缩短读数。','Project exceeds 500 kB. Shorten the input.'));return;}
   download('CampusKit-Uncertainty.json',s,'application/json');dirty=false;
 };
 const report=()=>[L.title()+' · CampusKit',tr('在各列均值处一阶合成。± 表示标准不确定度，扩展因子 k = ','First-order evaluation at the means. ± is standard uncertainty. Coverage factor k = ')+model.k,'',
   ...model.results.flatMap(y=>[
     y.name+' = '+y.formula,y.name+' = '+valueText(y),
     'u = '+f(y.u,10)+' '+y.unit+'    U = '+f(y.expanded,10)+' '+y.unit,
     tr('假设各列独立时 u = ','Assuming independent columns, u = ')+f(y.independent,8)+' '+y.unit,
     ...y.parts.map(p=>'  '+p.name+' · '+L.kind(p.type)+'    u = '+f(p.u,8)+' '+y.unit),
     ...y.warnings.map(L.warning),'']),
   tr('只报告当前模型的结果。包含因子本身不指定置信水平。','Results depend on the model. A coverage factor alone does not specify a confidence level.')
 ].join('\n');
 $('export').onclick=()=>{
   show(tr('导出结果','Export results'),
     '<p class="hint">'+tr('含全部结果。CSV 另含均值、灵敏度与相关系数，不含逐次原始读数。单次读数的均值就是原值，请在分享前检查。','Includes all outputs. CSV adds means, sensitivities and correlations without the list of trials. A one-reading mean still reveals that reading. Review before sharing.')+'</p>'+
     '<textarea readonly aria-label="Report" id="preview" rows="10"></textarea><div class="actions">'+btn('copy',icon('copy')+tr('复制文本','Copy text'))+
     btn('txt',tr('下载文本','Save text'))+btn('summaryCsv',icon('download')+'CSV','primary')+'</div>'+
     (model.results[selected].u?'<hr class="rule"><div class="between wrap"><h3>'+tr('当前结果的来源贡献','Current variance budget')+'</h3>'+
     btn('svg',icon('download')+'SVG','soft')+'</div><div id="chart">'+LabPlot.chart(model.results[selected],L.en())+'</div>':''),'wide');
   if($('svg'))$('svg').onclick=()=>download('CampusKit-'+model.results[selected].name+'-budget.svg',LabPlot.chart(model.results[selected],L.en()),'image/svg+xml;charset=utf-8');
   const text=report();$('preview').value=text;
   $('copy').onclick=async()=>{
     try{await navigator.clipboard.writeText(text);/* browser event */document.dispatchEvent(new Event('campuskit:output'));modal.close();toast(tr('结果已复制','Copied'));}
     catch{$('preview').select();$('copy').textContent=tr('请手动复制','Copy selection');}
   };
   $('txt').onclick=()=>download('CampusKit-Uncertainty.txt',text);
   $('summaryCsv').onclick=()=>download('CampusKit-Uncertainty.csv',U.csv(model),'text/csv;charset=utf-8');
 };
 $('share').onclick=()=>{
   if(!Ex.ids.includes(example))return;
   const link='https://vince0120.github.io/campus-kit/uncertainty/'+(L.en()?'?lang=en':'')+'#example='+example;
   show(tr('分享原始例题','Share original example'),
     '<p>'+tr('只分享内置例题。你的读数、公式和修改不会写入链接。','Only the built-in example is linked. Your data, formulas and edits are excluded.')+'</p>'+
     '<textarea id="link" rows="3" readonly aria-label="URL"></textarea>'+btn('copyLink',tr('复制链接','Copy link'),'primary'));
   $('link').value=link;
   $('copyLink').onclick=async()=>{
     try{await navigator.clipboard.writeText(link);modal.close();toast(tr('例题链接已复制','Example link copied'));}
     catch{$('link').select();$('copyLink').textContent=tr('请手动复制','Copy selection');}
   };
 };
 $('examples').onclick=e=>{
   const id=e.target.closest('[data-example]')?.dataset.example;
   if(id&&confirmReplace())load(Ex.load(id),id);
 };
 $('reset').onclick=()=>{if(confirmReplace()){load(Ex.load('new'),'new');$('obs0').focus();}};
 lang.onclick=()=>{L.toggle();render();};
 render();
})();
