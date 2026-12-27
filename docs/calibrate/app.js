'use strict';
(()=>{
 const {$,h,icon,download,toast}=Kit;
 const M=Calibration,R=CalibrationData,T=CalibrationText,G=CalibrationChart,P=CalibrationReport,X=ExamSheet;
 const {tr,fmt,word,label,explain,span,status,ptext}=T;
 const tag=(s,c='')=>'<span class="tag '+c+'">'+s+'</span>';
 const hint=s=>'<p class="hint">'+s+'</p>';
 const note=(s,c='note')=>'<p class="'+c+'">'+s+'</p>';
 const btn=(id,s,c='',disabled=false)=>'<button type="button" id="'+id+'" class="'+c+'"'+(disabled?' disabled':'')+'>'+s+'</button>';
 const select=(id,options,active,label)=>'<select id="'+id+'" aria-label="'+h(label)+'">'+options.map(([v,s])=>'<option value="'+h(v)+'"'+
   (v===active?' selected':'')+'>'+h(s)+'</option>').join('')+'</select>';
 const file=(id,s,accept)=>'<label class="btn soft choose">'+icon('upload')+s+'<input type="file" id="'+id+'" accept="'+accept+'"></label>';
 const table=(cols,rows)=>'<div class="scroll" tabindex="0"><table><thead><tr>'+cols.map(c=>'<th>'+c+'</th>').join('')+
   '</tr></thead><tbody>'+rows.map(r=>'<tr>'+r.map(v=>'<td>'+v+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';
 const field=(s,body)=>'<label class="field">'+s+body+'</label>';
 const text=(id,value,n)=>'<input id="'+id+'" value="'+h(value)+'" maxlength="'+n+'">';
 const cancel=()=>btn('cancel',word('cancel'));
 const modal=$('modal');
 let data,fits,view,compare=-1,focus=0,example='',page=0,stamp=0,last=null;
 const small=matchMedia('(max-width:580px)');
 function close(){
   stamp++;
   modal.close();$('content').replaceChildren();$('buttons').replaceChildren();
 }
 function show(title,body,actions='',wide=false){
   stamp++;
   $('dlgTitle').textContent=title;$('content').innerHTML=body;$('buttons').innerHTML=actions;
   $('error').hidden=true;modal.className=wide?'wide':'';
   if(!modal.open)modal.showModal();
   modal.scrollTop=0;
   if($('cancel'))$('cancel').onclick=close;
 }
 function fail(e){
   const target=modal.open?$('error'):$('notice');
   target.textContent=T.error(e);target.hidden=false;target.scrollIntoView({block:'nearest'});
 }
 function attempt(fn){
   $('error').hidden=true;
   try{fn();}catch(e){fail(e);}
 }
 function commit(next,ex='',remember=true){
   const computed=R.models(next.standards);
   if(remember&&data)last={data,example};
   data=next;fits=computed;example=ex;
   compare=fits.length>1?(data.active===0?1:0):-1;
   page=0;focus=0;render();
 }
 function demo(id){
   const apply=()=>{close();commit(R.demo(id,T.en()),id);};
   if(!data||example)return apply();
   show(tr('切换到模拟数据？','Use synthetic data?'),hint(tr('这会替换当前两张表。可先保存 JSON，或稍后撤销一次。','This replaces both tables. Save JSON first or undo the last change.')),
     cancel()+btn('backup','JSON')+btn('confirm',tr('切换','Switch'),'primary'));
   $('confirm').onclick=apply;$('backup').onclick=backup;
 }
 function cases(){
   const demos=[['linear',tr('线性标定','Linear')],['curve',tr('高 R² 陷阱','High R² trap')],['both',tr('往返行程','Two sweeps')]];
   $('cases').innerHTML='<div class="actions"><b>'+tr('试一试','Examples')+'</b><div class="tabs">'+
     demos.map(([k,s])=>'<button data-case="'+k+'" aria-pressed="'+(k===example)+'">'+s+'</button>').join('')+'</div></div>'+
     '<div class="actions">'+(last?btn('undo',tr('撤销上次替换','Undo replacement'),'link'):'')+
     tag(data.syntheticStandards?word('example'):word('custom'),data.syntheticStandards?'gold':'')+
     btn('axis',word('axis'),'link')+'</div>';
   $('cases').querySelectorAll('[data-case]').forEach(el=>el.onclick=()=>demo(el.dataset.case));
   if(last)$('undo').onclick=()=>{const prev=last;last=null;commit(prev.data,prev.example,false);};
   $('axis').onclick=axis;
 }
 function render(){
   view=P.context(data,fits,compare);
   const f=view.model;
   $('notice').hidden=true;
   T.header();cases();
   $('heading').textContent=tr('标定曲线','Calibration curve');
   $('series').innerHTML=(fits.length>1?select('active',fits.map((s,i)=>[i,s.name]),data.active,word('series')):'')+
     tag(f.levels.length+tr(' 个标准值',' levels')+' · '+f.n+tr(' 次读数',' readings'));
   if($('active'))$('active').onchange=e=>switchGroup(+e.target.value);
   $('legend').innerHTML='<span class="dot">'+tr('读数','Readings')+'</span><span class="dash">'+tr('拟合','Fit')+'</span>'+
     (!f.reason?'<span class="shade">'+tr('95% 预测带','95% prediction band')+' · m = '+(view.inv?.m||1)+'</span>':'')+
     (view.inv?.point!=null&&!view.inv.far?'<span class="dot target">'+tr('反算','Estimate')+'</span>':'')+
     (view.other?'<span class="dash duo">'+h(view.other.name)+'</span>':'');
   const peakIndex=f.levels.reduce((best,v,i,a)=>Math.abs(v.resid)>Math.abs(a[best].resid)?i:best,0);
   focus=Math.min(focus,f.levels.length-1);
   if(example==='curve')focus=peakIndex;
   inspect();chart();readout();diagnostics();duet();samples();details();raw();method();
   $('paper').replaceChildren();
 }
 function switchGroup(i){
   if(i===compare)compare=data.active;
   data={...data,active:i};focus=0;page=0;render();
 }
 function chart(){
   const out=G.render(view,{small:small.matches,focus});
   $('figure').innerHTML=out.svg;
   $('figure').onclick=e=>{
     const box=$('figure').firstElementChild.getBoundingClientRect();
     focus=out.nearest((e.clientX-box.left)/box.width);inspect();chart();
   };
 }
 function inspect(){
   const a=view.model.levels;
   $('level').innerHTML='<div class="between wrap"><div class="row"><b>'+tr('查看标准点','Inspect level')+'</b>'+
     '<input type="range" id="seek" min="0" max="'+(a.length-1)+'" value="'+focus+'" aria-label="'+tr('查看标准点','Inspect level')+'"></div>'+
     '<strong id="focusValue"></strong></div><div id="stats" aria-live="polite"></div>';
   function labelLevel(){
     const row=a[focus];
     $('focusValue').textContent='x = '+fmt(row.x,9)+' '+data.labels.xUnit;
     $('seek').setAttribute('aria-valuetext',String(row.x));
     $('stats').innerHTML='<span>n = '+row.n+'</span><span>'+word('mean')+' <b>'+fmt(row.mean)+'</b></span><span>SD <b>'+fmt(row.sd)+'</b></span>'+
       '<span>'+tr('平均残差','Mean residual')+' <b>'+fmt(row.resid)+'</b></span>';
   }
   $('seek').oninput=e=>{focus=+e.target.value;labelLevel();chart();};
   labelLevel();
 }
 function readout(){
   const {sample,all,inv:r,model:f}=view;
   const add=btn('addSamples',tr('输入读数 +','Quick reading +'),'pale');
   if(!sample){
     $('readout').innerHTML='<h2>'+tr('还差一组待测读数','Add a sample')+'</h2><p>'+tr('导入编号和读数，选填独立核查值，便可用这条直线反推 x。','Import IDs, readings and optional known x values to invert this line.')+'</p>'+add;
   }else{
     const real=r.interval&&!r.edge&&!r.refFar&&r.contains!==false;
     const u=h(data.labels.xUnit),yUnit=h(data.labels.yUnit);
     const warn=r.reason&&r.reason!==f.reason?explain(r.reason):'';
     $('readout').innerHTML='<div class="between wrap"><b>'+word('sample')+'</b>'+select('pick',all.map((s,i)=>[i,s.id]),data.current,word('sample'))+'</div>'+
       '<div class="big">'+fmt(r.point,6)+' <small>'+u+'</small></div>'+
       '<p class="readMean">'+tr('平均读数 ','Mean ')+fmt(r.mean)+' '+yUnit+' · m = '+r.m+'</p>'+
       '<div class="bounds"><span>'+word('interval')+'</span><strong>'+span(r.interval)+(r.interval?' '+u:'')+'</strong></div>'+
       '<div class="actions">'+tag(status(r),real?'lime':'gold')+(data.syntheticSamples&&(!data.syntheticStandards||!example)?tag(word('example'),'gold'):'')+'</div>'+
       (r.ref!=null?'<p>'+word('check')+' '+fmt(r.ref)+' · '+word('diff')+' '+fmt(r.delta)+' '+u+'</p>':'')+
       (warn?'<p>'+warn+'</p>':'')+
       (f.reason?'<p>'+tr('点估计只用于排查。请先看下方诊断。','Estimate for review only. See the diagnosis below.')+'</p>':'')+
       '<div class="between wrap">'+btn('inspect',tr('查看反算步骤','Show steps'),'pale')+add+'</div>';
     $('pick').onchange=e=>pick(+e.target.value,true);
     $('inspect').onclick=steps;
   }
   $('addSamples').onclick=quick;
 }
 function quick(){
   const clear=data.syntheticSamples,base=clear?R.blankSamples():data.unknowns;
   const ids=new Set(base.samples.map(s=>s.id));
   let n=1;
   while(ids.has('S'+n))n++;
   show(tr('输入一组新读数','Try a new reading'),
     hint(tr('同一样本的多次读数可用空格或逗号分开，使用小数点。','Separate repeats of one sample with spaces or commas. Use a decimal point.')+' · '+h(label(data,'y')))+
     field(word('y'),'<textarea rows="2" id="quickY" maxlength="20000" placeholder="235, 238, 235" autofocus></textarea>')+
     '<div class="two">'+field(word('id'),text('quickID','S'+n,60))+field(word('ref')+tr('（可空）',' (optional)'),text('quickX','',36))+'</div>'+
     '<div id="quickOut" aria-live="polite"></div>'+
     (data.syntheticStandards?note(tr('当前直线来自模拟数据。','The active line uses synthetic data.'),'error'):'')+
     (clear?hint(tr('保存后会清除模拟样本，保留当前标定。','Saving replaces all demo samples and keeps the standards.')):''),
     cancel()+btn('apply',tr('保存这个样本','Add sample'),'primary',true));
   let pending;
   function compute(){
     pending=null;$('apply').disabled=true;$('quickOut').replaceChildren();
     const raw=$('quickY').value.trim(),id=$('quickID').value.trim(),ref=$('quickX').value.trim();
     if(!raw)return;
     try{
       M.check(!ids.has(id),'existing');
       const values=raw.split(/[，,\s]+/);
       M.check(values.length+base.samples.reduce((n,s)=>n+s.values.length,0)<=R.limit.readings,'rowcount');
       M.check(ids.size<R.limit.samples,'manySamples');
       const rows=values.map((s,i)=>({line:i+1,cells:[id,s,ref]}));
       const s=R.importRows({mode:'sample',rows,names:['id','y','ref'],first:0,notes:{},digitized:false},['id','y','ref']).samples[0];
       const r=M.inverse(view.model,s.values.map(v=>v.y),s.ref);
       $('quickOut').innerHTML=note('x ≈ '+fmt(r.point)+' '+h(data.labels.xUnit)+' · '+word('interval')+' '+span(r.interval)+'<br>'+status(r),r.reason||r.refFar||r.contains===false?'error':'note');
       pending=s;$('apply').disabled=false;
     }catch(e){$('quickOut').innerHTML=note(h(T.error(e)),'error');}
   }
   for(const id of ['quickID','quickX','quickY'])$(id).oninput=compute;
   $('apply').onclick=()=>{
     compute();if(!pending)return;
     commit({...data,unknowns:{...base,samples:[...base.samples,pending]},current:base.samples.length,syntheticSamples:false});
     close();
   };
 }
 function pick(i,retain=false){
   data={...data,current:i};render();
   if(retain)$('pick').focus({preventScroll:true});
   else $('readout').scrollIntoView({block:'nearest'});
 }
 function diagnostics(){
   const f=view.model,t=f.test;
   $('diagnostic').innerHTML='<div class="between wrap"><h2>'+word('diag')+'</h2>'+tag(word(f.reason||t.why),f.reason?'gold':'')+'</div>'+
     '<div class="testNumbers"><div><small>F ('+t.df1+', '+t.df2+')</small><b>'+fmt(t.F,5)+'</b></div>'+
     '<div><small>'+tr('p 值','p-value')+'</small><b>'+h(ptext(t.p))+'</b></div><div><small>R²</small><b>'+fmt(f.r2,6)+'</b></div></div>'+
     '<p>'+explain(f.reason||t.why)+'</p>'+
     (f.reason&&f.reason!==t.why?hint(word('diag')+' · '+word(t.why)):'')+
     (example==='linear'?btn('trap',tr('对照另一条 R² > 0.999 的曲线 →','Compare another fit with R² > 0.999 →'),'link'):
      example==='curve'?btn('good',tr('对照线性标定 →','Compare the linear example →'),'link'):'');
   if($('trap'))$('trap').onclick=()=>demo('curve');
   if($('good'))$('good').onclick=()=>demo('linear');
 }

 function duet(){
   const {paired,other,name}=view;
   $('duet').hidden=!other;if(!other)return;
   const {peak,unmatched}=paired;
   const suffix=h(data.labels.yUnit);
   $('duet').innerHTML='<div class="between wrap"><h2>'+tr('同一标准值，两组读数差多少？','How far apart are the series?')+'</h2>'+
     '<div class="actions"><span>'+h(name)+' ↔</span>'+select('contrast',fits.flatMap((s,i)=>i===data.active?[]:[[i,s.name]]),compare,word('series'))+'</div></div>'+
     (peak?note(tr('同点均值差最大处','Largest absolute mean difference')+' · x = '+fmt(peak.x)+' '+h(data.labels.xUnit)+' · '+h(other.name)+' − '+h(name)+' = '+fmt(peak.diff)+' '+suffix):
       note(tr('两组没有完全相同的标准值。','No exactly matching standard values.'),'error'))+
     (peak?table([word('x'),h(name),h(other.name),tr('后者减前者','Second minus first')],paired.paired.slice(0,100).map(p=>[p.x,fmt(p.first),fmt(p.second),fmt(p.diff)])):'')+
     hint(tr('各组独立拟合。只在相同 x 比较均值，不做插值。未配对点数 ','Series are fit separately. Compare means at identical x values only. Unmatched levels ')+unmatched+
       (paired.paired.length>100?tr('。页面只列前 100 点，完整表见 Markdown。','. First 100 shown. See Markdown for all levels.'):''));
   $('contrast').onchange=e=>{compare=+e.target.value;render();};
 }
 function samples(){
   const {all,name}=view;
   const control=btn('adjust',tr('编辑读数','Edit readings'),'soft')+btn('newSample',tr('导入样本','Import samples'));
   $('samples').innerHTML='<div class="between wrap"><h2>'+tr('样本与独立核查','Samples and independent checks')+'</h2><div class="actions">'+control+'</div></div>'+
     (all.length?table(P.sampleCols(),all.map((s,i)=>{
       const cells=P.sampleRow(s).map(h);
       cells[0]='<button class="link" data-sample="'+i+'" aria-pressed="'+(i===data.current)+'">'+h(s.id)+'</button>';
       cells[7]=tag(cells[7],s.inv.reason||s.inv.contains===false||s.inv.refFar?'gold':'');
       return cells;
     })):hint(tr('没有样本。每行输入相同编号表示重复读数。','No samples. Repeat an ID to enter more readings.')))+
     hint((name?tr('所有样本使用当前组 ','All samples use ')+h(name)+' · ':'')+
       tr('偏差为反算值减去核查值。核查值不参与拟合。每组区间按单个新样本解释。','Difference is estimate minus known x. Known x is held out. Interpret each interval separately.'))+
     (T.en()?hint('Estimates and intervals use '+h(label(data,'x'))+'. Mean readings use '+h(label(data,'y'))+'.'):
       hint('反算值与区间使用 '+h(label(data,'x'))+'，平均读数使用 '+h(label(data,'y'))+'。'));
   $('adjust').onclick=()=>input('sample',true);$('newSample').onclick=()=>input('sample',false);
   $('samples').querySelectorAll('[data-sample]').forEach(el=>el.onclick=()=>pick(+el.dataset.sample));
 }
 function details(){
   const {model:f}=view,t=f.test;
   const stats=[[word('range'),span([f.x.min,f.x.max],8)+' '+data.labels.xUnit],['SE(b)',fmt(f.slopeSE)],['R²',fmt(f.r2,9)],[word('sd'),fmt(f.residualSD)+' '+data.labels.yUnit]];
   const testRow=(name,ss,df)=>[name,fmt(ss,8),df,df?fmt(ss/df,8):'—'];
   $('model').innerHTML='<div class="between wrap"><h2>'+tr('拟合与误差拆分','Fit and error components')+'</h2>'+
     '<div class="actions">'+btn('adjustX',tr('编辑标定点','Edit standards'),'soft')+btn('newX',tr('导入标定','Import standards'))+'</div></div>'+
     '<div class="between wrap"><h3 class="equation">'+P.formula(view,9)+'</h3><span class="hint">x · '+h(label(data,'x'))+' &nbsp; y · '+h(label(data,'y'))+'</span></div>'+
     '<div class="metrics">'+stats.map(([k,v])=>'<div><small>'+k+'</small><b>'+h(v)+'</b></div>').join('')+'</div>'+
     table([tr('来源','Source'),word('ss'),word('df'),tr('均方','Mean square')],[
       testRow(word('pure'),t.pure,t.df2),testRow(word('lack'),t.lack,t.df1),testRow(word('resid'),f.ss,f.df)])+
     hint(tr('F 为失拟均方除以纯误差均方。','F is the ratio of lack-of-fit to pure-error mean squares.')+' '+explain(t.why))+
     '<p class="provenance">'+h(P.note(view)).replace('\n','<br>')+'</p>';
   $('newX').onclick=()=>input('standard',false);$('adjustX').onclick=()=>input('standard',true);
 }
 function raw(){
   const rows=view.model.rows,n=25,pages=Math.ceil(rows.length/n);
   $('rawTitle').textContent=tr('逐行核对','Audit observations')+' · '+rows.length;
   $('log').innerHTML=table([tr('读数单元格','Source cell'),'x','y',word('pred'),word('resid'),tr('杠杆值','Leverage'),tr('内部学生化残差','Internally studentized')],
     rows.slice(page*n,(page+1)*n).map(p=>[X.colName(p.col)+p.line,p.x,p.y,fmt(p.yhat,9),fmt(p.resid),fmt(p.leverage,5),fmt(p.standard)]))+
     '<div class="actions">'+btn('prevPage',tr('上一页','Back'),'',!page)+'<b>'+(page+1)+' / '+pages+'</b>'+
     btn('nextPage',tr('下一页','Next'),'',page+1>=pages)+hint(tr('不自动剔除任何标定读数。','No automatic outlier removal.'))+'</div>';
   $('prevPage').onclick=()=>{page--;raw();};$('nextPage').onclick=()=>{page++;raw();};
 }
 function method(){
   const sections=[
     [tr('先预测读数','Fit readings first'),
       tr('把标准值 x 当作已知量，对每个单独的 y 读数做带截距的普通最小二乘。重复数多的标准点贡献更多。反算时求解 y = a + b x。交换坐标重新回归会改变误差假设。',
       'Fit y = a + b x by ordinary least squares with known standards x. Each reading counts once. Invert this line. Regressing x on y changes the error model.')],
     [tr('看残差里的形状','Look for structure'),
       tr('残差为读数减去拟合值。图中短横线表示同点平均残差。k 个不同标准值、n 次读数，将残差平方和拆为纯误差与失拟。k ≥ 3、n > k 且纯误差可估时才检验。p < 0.05 会暂停区间。',
       'Residuals equal observed minus fitted readings. A bar marks each repeated level’s mean residual. A lack-of-fit test needs at least 3 levels and replicate variation. Intervals are withheld when p < 0.05.')],
     [tr('把预测带反过来读','Invert the prediction band'),
       tr('m 为同一新样本的读数次数，s 为标定残差标准差，Sxx = Σ(xᵢ − x̄)²。t 取自由度 n − 2 的 97.5% 分位点。下面不等式给出与样本均值相容的 x。','m counts fresh readings on one sample. s is residual SD. Sxx = Σ(xᵢ − x̄)². Use the 97.5th t quantile with n − 2 df. Solve for x values compatible with the new mean.')],
     ['(ȳ* − a − bx)² ≤ t²s² [1/m + 1/n + (x − x̄)²/Sxx]',T.limitation()],
     [tr('结果何时要保留意见','When to pause'),
       tr('斜率不明、残差或纯误差消失、失拟明显或反算值超出标准范围时，不报区间。没有重复读数时无法检验失拟。请结合实验设计判断。经数据筛选后，覆盖率可能变化。','An uncertain slope, vanishing scatter, evidence of lack of fit or extrapolation can prevent a bounded report. Without replicates, lack of fit cannot be tested. Data-dependent selection can change coverage.')]
   ];
   $('method').innerHTML=sections.map(([title,body])=>'<div><h3>'+title+'</h3><p>'+body+'</p></div>').join('')+
     '<div class="actions"><a href="https://itl.nist.gov/div898/handbook/pmd/section5/pmd521.htm" target="_blank" rel="noreferrer">NIST · '+word('interval')+' ↗</a>'+
     '<a href="https://itl.nist.gov/div898/handbook/pmd/section4/pmd446.htm" target="_blank" rel="noreferrer">NIST · '+word('diag')+' ↗</a></div>';
 }

 function steps(){
   const {model:f,inv:r,sample}=view;
   const pairs=[
     [tr('同一样本的读数','Readings of one sample'),sample.values.slice(0,32).map(a=>a.y).join(' · ')+(r.m>32?' …':'')],
     [word('mean')+' ȳ*',fmt(r.mean,10)+' '+data.labels.yUnit+' · m = '+r.m],
     [tr('拟合直线','Fitted line'),P.formula(view,10)],
     ['x̂ = (ȳ* − a) / b',fmt(r.point,10)+' '+data.labels.xUnit],
     ['s · t ('+f.df+')',fmt(f.residualSD,8)+' · '+fmt(f.t,8)],
     ['x̄ · Sxx',fmt(f.x.mean,10)+' · '+fmt(f.Szz*f.x.span**2,9)],
     [word('interval'),span(r.interval,10)]
   ];
   const one=M.inverse(f,[r.mean]);
   const contrast=r.m>1&&r.interval&&one.interval?note(tr('如果只测 1 次且读数恰好仍是这个均值，区间会变为 ','If one reading equalled this same mean, the interval would be ')+span(one.interval)+' '+h(data.labels.xUnit)):'';
   show(h(sample.id)+' · '+tr('反算步骤','Inversion steps'),pairs.map(([k,v])=>'<div class="pair"><span>'+k+'</span><strong>'+h(v)+'</strong></div>').join('')+
     note(status(r),r.reason||r.refFar||r.contains===false?'error':'note')+contrast+hint(T.limitation()),btn('cancel',word('close')));
 }
 function axis(){
   const b=(k,title)=>field(title,text(k,data.labels[k],k.endsWith('Unit')?15:30));
   show(word('axis'),hint(tr('这里只改标签。导入前请自行统一单位。','Labels only. Convert units before importing.'))+
     '<div class="two">'+b('xName',word('x'))+b('xUnit',tr('x 的单位','x unit'))+b('yName',word('y'))+b('yUnit',tr('y 的单位','y unit'))+'</div>',
     cancel()+btn('apply',tr('应用','Apply'),'primary'));
   $('apply').onclick=()=>attempt(()=>{
     data={...data,labels:R.cleanLabels(Object.fromEntries(Object.keys(data.labels).map(k=>[k,$(k).value])))};
     example='';
     close();render();
   });
 }
 const backup=()=>download('CampusKit-calibration.json',R.save(data),'application/json');
 function edit(){
   const count=data.unknowns.samples.length;
   show(word('edit'),'<div class="stack choice">'+
     btn('newStandards',tr('导入标定数据','Import standards'),'primary')+
     btn('newSamples',tr('导入待测样本','Import samples'),'soft')+
     btn('fixStandards',tr('编辑现有标定','Edit current standards')+' · '+data.standards.points.length)+
     btn('fixSamples',tr('编辑现有样本','Edit current samples')+' · '+count)+
     btn('labels',word('axis'))+'</div>'+
     hint(tr('默认只替换所选表。新标定会清掉模拟样本。可在下一步改选是否保留原样本。','Replace one table. Importing standards clears demo samples by default. Choose what to keep in the next step.'))+
     '<hr class="rule"><div class="actions">'+file('backup',tr('恢复存档','Restore JSON'),'.json')+btn('save',tr('保存存档','Back up'))+'</div>'+
     hint(tr('恢复 JSON 会替换两张表和名称。原文件、未选列和文件名不会进入存档。','JSON restores both tables and labels. It omits original files, skipped columns and filenames.')));
   $('newStandards').onclick=()=>input('standard',false);
   $('newSamples').onclick=()=>input('sample',false);
   $('fixStandards').onclick=()=>input('standard',true);
   $('fixSamples').onclick=()=>input('sample',true);
   $('labels').onclick=axis;$('save').onclick=backup;
   const generation=stamp;
   $('backup').onchange=async e=>{
     const file=e.target.files[0];if(!file)return;
     try{
       M.check(file.size<=12*1024*1024,'backup');
       const next=R.restore(X.decode(new Uint8Array(await file.arrayBuffer())));
       if(generation!==stamp)return;
       commit(next);close();toast(tr('已重新计算存档数据','Recalculated from backup'));
     }catch(e){if(generation===stamp)fail(e);}
   };
 }
 function input(mode,editing){
   const standards=mode==='standard';
   const message=standards?tr('第一列填标准值，后面每列是一轮读数。也可用多行重复同一个 x。加 series 列区分行程，各组独立拟合。',
     'Put known x first, then one column per repeat. Or repeat x on multiple rows. A series column separates sweeps.'):
     tr('相同编号会合成一个样本。可在 ref 列填写独立核查值。若有多组标定，请确认使用的是对应组。','Identical IDs form one sample. Optional ref is an independent known x. Check the active series.');
   const exampleText=standards?'x,y1,y2,y3\n0,23,25,27\n2,109,111,107\n4,194,193,190':'id,y1,y2,ref\nA,235,237,\nB,319,320,7';
   const source=editing?R.tsv(data,mode):'';
   const toggle=(id,s,on=false)=>'<label class="check"><input id="'+id+'" type="checkbox"'+(on?' checked':'')+'><span>'+s+'</span></label>';
   const labels=standards?'<div class="axes">'+['xName','xUnit','yName','yUnit'].map((k,i)=>field(
     [word('x'),tr('x 单位','x unit'),word('y'),tr('y 单位','y unit')][i],
     text('axis'+i,editing||!data.syntheticStandards?data.labels[k]:'',i%2?15:30))).join('')+'</div>':'';
   const keep=standards&&data.unknowns.samples.length?toggle('keep',tr('保留现有样本，使用新标定重新计算','Retain current samples and recalculate')+
     (data.syntheticSamples?' · '+word('example'):''),editing||!data.syntheticSamples):'';
   show(word(mode),hint(message)+
     '<div class="actions">'+file('upload',tr('选择表格','Open file'),'.csv,.tsv,.txt,.xlsx')+
     btn('template',tr('下载示例 CSV','Example CSV'),'link')+'</div>'+
     '<div id="sheets"></div>'+
     field(tr('或粘贴逗号、制表符分隔的表格','Or paste comma or tab separated values'),
       '<textarea id="paste" rows="5" placeholder="'+h(exampleText)+'" spellcheck="false">'+h(source)+'</textarea>')+
     (editing?hint(tr('编辑稿已按读数展开。应用后行列号以这份新表为准。','Editing uses one row per reading. Source addresses will refer to the edited table.')):'')+
     '<div class="actions">'+btn('review',tr('检查粘贴内容','Review pasted table'),'soft')+
     toggle('headers',tr('有表头','Header row'),true)+'<span id="start"></span></div>'+
     '<div id="mapping" class="stack"></div>'+labels+keep+
     (!standards&&data.syntheticStandards?note(tr('当前使用模拟标定，请先导入自己的标准值。','Synthetic standards are active. Import your own standards before using the results.'),'error'):''),
     cancel()+btn('apply',tr('应用并计算','Apply and calculate'),'primary',true),true);
   let raw=null,first=0,seq=0,plan=null;
   const gen=stamp;
   const clear=()=>{
     seq++;raw=plan=null;first=0;
     $('mapping').replaceChildren();$('start').replaceChildren();$('apply').disabled=true;$('error').hidden=true;
   };
   const roles=()=>[...$('mapping').querySelectorAll('select')].map(s=>s.value);
   function preview(){
     $('checks').replaceChildren();$('apply').disabled=true;$('error').hidden=true;
     try{
       const contents=R.importRows(plan,roles(),true);
       const info=P.info(contents.metadata);
       const detail=standards?
         R.models(contents).map(a=>h(a.name||word('single'))+' · n = '+a.model.n+' · R² = '+fmt(a.model.r2)+' · '+word(a.model.reason||a.model.test.why)).join('<br>'):
         contents.samples.length+tr(' 个样本',' samples')+' · '+contents.samples.reduce((n,a)=>n+a.values.length,0)+tr(' 次读数',' readings');
       $('checks').innerHTML=note(detail)+(info?note(h(info),'error')+toggle('ack',tr('已核对以上导入说明','I checked these import notes')):'');
       $('apply').disabled=false;
     }catch(e){$('checks').innerHTML=note(h(T.error(e)),'error');}
   }
   function map(){
     $('apply').disabled=true;$('mapping').replaceChildren();$('error').hidden=true;
     const start=raw.rows.slice(0,51).map((r,i)=>[i,tr('从第 ','Start at row ')+r.line+tr(' 行','')]);
     $('start').innerHTML=select('first',start,first,tr('起始行','First row'));
     $('first').onchange=e=>{first=+e.target.value;attempt(map);};
     plan=R.table(raw,mode,first,$('headers').checked);
     const choices=(standards?['x','y','series','skip']:['id','y','ref','skip']).map(k=>[k,word(k)]);
     const hd=plan.names.map((s,i)=>'<b>'+X.colName(i)+' · '+h(s.slice(0,35))+'</b>'+select('col'+i,choices,plan.roles[i],X.colName(i)));
     $('mapping').innerHTML=hint(tr('按列指定用途，下方只预览前 4 行。','Assign each column. First four rows shown.'))+
       table(hd,plan.rows.slice(0,4).map(r=>hd.map((_,i)=>h((r.cells[i]||'').slice(0,38)))))+'<div id="checks" class="stack"></div>';
     $('mapping').querySelectorAll('select').forEach(s=>s.onchange=preview);
     preview();
   }

   const resetSource=()=>{$('sheets').replaceChildren();$('upload').value='';clear();};
   $('template').onclick=()=>download('CampusKit-'+mode+'.csv','\ufeff'+exampleText.replaceAll('\n','\r\n'),'text/csv;charset=utf-8');
   $('paste').oninput=resetSource;
   $('headers').onchange=()=>{if(raw)attempt(map);};
   $('review').onclick=()=>attempt(()=>{resetSource();raw=X.delimited($('paste').value);map();});
   $('upload').onchange=async e=>{
     const f=e.target.files[0];if(!f)return;
     clear();$('paste').value='';$('sheets').replaceChildren();
     const token=seq;
     try{
       if(/\.xlsx$/i.test(f.name)){
         const wb=await X.workbook(f);
         if(gen!==stamp||token!==seq)return;
         const idx=Math.max(0,wb.sheets.findIndex(s=>!s.hidden));
         $('sheets').innerHTML=field(tr('只读取选中的工作表','Read only this sheet'),select('sheet',wb.sheets.map((s,i)=>[i,s.name+(s.hidden?tr('（隐藏）',' (hidden)'):'')]),idx,'Sheet'));
         const load=async()=>{
           clear();
           const ticket=seq;
           try{
             const next=await wb.read(+$('sheet').value);
             if(stamp!==gen||ticket!==seq)return;
             raw=next;map();
           }catch(e){if(gen===stamp&&ticket===seq)fail(e);}
         };
         $('sheet').onchange=load;await load();
       }else{
         M.check(/\.(csv|tsv|txt)$/i.test(f.name)&&f.size<=R.limit.bytes,'size');
         const txt=X.decode(new Uint8Array(await f.arrayBuffer()));
         if(gen!==stamp||token!==seq)return;
         $('paste').value=txt;raw=X.delimited(txt);map();
       }
     }catch(e){if(gen===stamp&&token===seq)fail(e);}
   };
   $('apply').onclick=()=>attempt(()=>{
     const entries=R.importRows(plan,roles(),!!$('ack')?.checked);
     const next={...data};
     if(standards){
       next.standards=entries;next.syntheticStandards=editing&&data.syntheticStandards;next.active=0;
       next.labels=R.cleanLabels(Object.fromEntries(['xName','xUnit','yName','yUnit'].map((k,i)=>[k,$('axis'+i).value])));
       if(!$('keep')?.checked){next.unknowns=R.blankSamples();next.current=0;next.syntheticSamples=false;}
     }else{
       next.unknowns=entries;next.syntheticSamples=editing&&data.syntheticSamples;next.current=0;
     }
     commit(next);close();toast(tr('已按新表重新计算','Recalculated'));
   });
   if(editing&&source.split('\n').length>1)$('review').click();
 }
 function exportModal(){
   show(tr('带走实验记录','Export lab records'),
     hint(tr('核对标签和编号。反算表包含当前组的所有样本，标定表包含全部组。JSON 可在本页继续编辑。','Check labels and IDs. Sample results use the active series. The standards CSV includes all series. Reopen JSON here.'))+
     '<div class="two">'+btn('results',tr('反算表 CSV','Results CSV'),'primary',!view.all.length)+btn('points',tr('标定表 CSV','Standards CSV'))+
     btn('report',tr('报告 Markdown','Markdown report'))+btn('image',tr('矢量图 SVG','Chart SVG'))+
     btn('json',tr('存档 JSON','Backup JSON'))+btn('print',tr('打印当前样本','Print sample'))+'</div>'+
     note(h(P.note(view)).replace('\n','<br>'))+hint(T.limitation()));
   $('results').onclick=()=>download('CampusKit-samples.csv',P.result(view),'text/csv;charset=utf-8');
   $('points').onclick=()=>download('CampusKit-standards.csv',P.audit(view),'text/csv;charset=utf-8');
   $('report').onclick=()=>download('CampusKit-calibration.md',P.markdown(view),'text/markdown;charset=utf-8');
   $('image').onclick=()=>download('CampusKit-calibration.svg',G.render(view,{file:true}).svg,'image/svg+xml;charset=utf-8');
   $('json').onclick=backup;
   $('print').onclick=()=>{close();$('paper').innerHTML=P.sheet(view);window.print();};
 }
 $('close').onclick=close;
 modal.addEventListener('cancel',e=>{e.preventDefault();close();});
 $('edit').onclick=edit;$('export').onclick=exportModal;
 $('help').onclick=()=>show(tr('如何使用','Using Calibration Lab'),T.help()+note(T.limitation()),btn('cancel',word('close')));
 $('lang').onclick=()=>{
   T.toggle();
   if(example)data={...R.demo(example,T.en()),active:data.active,current:data.current};
   fits=R.models(data.standards);render();
 };
 small.addEventListener('change',()=>{if(view)chart();});
 window.addEventListener('beforeprint',()=>{$('paper').innerHTML=P.sheet(view);});
 const id=new URL(location.href).hash;
 commit(R.demo(id==='#curve'?'curve':id==='#sweeps'?'both':'linear',T.en()),id==='#curve'?'curve':id==='#sweeps'?'both':'linear');
})();
