'use strict';
const CalibrationText=(()=>{
 let english=new URL(location.href).searchParams.get('lang')==='en';
 const tr=(a,b)=>english?b:a;
 const {icon,$}=Kit;
 const fmt=(v,n=6)=>v==null||!Number.isFinite(v)?'—':Math.abs(v)>=1e7||(v!==0&&Math.abs(v)<1e-4)?v.toExponential(n-1):String(+v.toPrecision(n));
 const ptext=p=>p==null?'—':p<0.0001?'< 0.0001':p>0.9999?'> 0.9999':fmt(p,5);
 const span=(v,n=6)=>v?v.map(x=>fmt(x,n)).join(' – '):'—';
 const errors={
  count:['每个组需要 3 至 12,000 条标定读数。','Provide 3 to 12,000 readings per series.'],
  numbers:['请检查数值范围和单位。','Check values and units.'],
  levels:['同一组至少需要两个不同的标准值。','Each series needs at least two distinct standards.'],
  numeric:['这里应是普通数字或科学计数法，单位另填。至多 16 位有效数字，非零绝对值限 10⁻³⁰ 至 10³⁰。','Enter a number, optionally in scientific notation. Use at most 16 significant digits, magnitude 10⁻³⁰ to 10³⁰ or zero. Enter units separately.'],
  precision:['数值尺度相差过大。请改单位或先减去固定基准。','Very different scales. Change units or subtract a known baseline.'],
  sample:['样本编号必填，最多 60 个字符。','Supply a sample ID up to 60 characters.'],
  series:['分组名必填，最多 48 个字符。只有一组时可忽略分组列。','Supply a series name up to 48 characters, or skip the series column for one group.'],
  header:['请检查起始行和表头。','Check the first row and header.'],
  rowcount:['需要数据行。两张表各限 12,000 个读数。','Supply data rows, up to 12,000 readings per table.'],
  width:['请选 2 至 50 列，用逗号或制表符分开。','Use 2 to 50 columns separated by commas or tabs.'],
  roles:['需要一列标准值或编号、至少一列读数。分组或核查值最多一列。','Select one standard or ID, at least one reading and at most one series or check value.'],
  manyGroups:['最多 12 组。不同标定组分别拟合。','Use at most 12 series. Each has its own fit.'],
  manySamples:['最多 500 个不同编号。相同编号会合并为重复测量。','Use at most 500 distinct sample IDs. Repeated IDs are combined.'],
  existing:['此编号已用。请换个新编号，或用“编辑读数”追加重复读数。','ID already used. Use a new ID or add repeats under Edit readings.'],
  different:['同一编号有不同核查值，需先拆开编号。','Conflicting check values for the same ID. Split the samples.'],
  empty:['此行没有读数，请修正或移除该行。','This row lacks a reading. Fix or remove it.'],
  ack:['请先核对上面的导入说明并勾选确认。','Review and acknowledge the import notes first.'],
  labels:['名称最多 30 字符，单位最多 15 字符。','Names up to 30 characters and units up to 15.'],
  size:['请用 4 MiB 以内的 CSV、TSV、TXT 或普通 XLSX。','Use CSV, TSV, TXT or an ordinary XLSX file up to 4 MiB.'],
  backup:['存档格式或数据不完整。请使用本工具的原始 JSON。','Invalid contents or version. Choose an original JSON backup from this tool.'],
  csv:['请检查这一行的引号和分隔符。','Check quotes and separators on this line.'],
  big:['表格过大，请只保留使用的单元格。','Sheet too large. Keep only the cells you need.'],
  encoding:['请将文本另存为 UTF-8。','Save the text as UTF-8.'],
  unread:['缺少可用的公式缓存或单元格报错。请先核对并粘贴数值。','A cell has an error or no cached result. Check and paste values.'],
  fallback:['无法读取。可将所需列粘贴为带表头的数值表。','Unable to read this input. Try pasting values with a header.']
 };
 const names={
  flat:['读数不随标准值线性变化','No usable linear response'],
  weak:['斜率不够明确','Slope is too uncertain'],
  exact:['残差接近零','Near-zero residuals'],
  precision:['请改单位','Rescale first'],
  misfit:['直线可能不合适','Check the linear model'],
  noScatter:['重复读数没有散布','No measurable pure error'],
  noSignal:['未检出明显失拟','No clear lack of fit'],
  noRepeats:['没有同点重复测量','No replicates'],
  twoLevels:['仅两个标准点','Only two levels'],
  edge:['区间跨出标定范围','Interval crosses range'],
  outside:['超出标定范围','Extrapolation'],
  ok:['在标定范围内','Within range'],
  reference:['核查值在区间外','Check outside interval'],
  farRef:['核查值超出标定范围','Check outside range'],
  id:['样本编号','Sample ID'],ref:['核查值 x','Known x for check'],series:['分组','Series'],
  x:['标准值 x','Standard x'],y:['读数 y','Reading y'],skip:['忽略','Ignore'],
  sample:['待测样本','Samples'],standard:['标定数据','Standards'],single:['未分组','One series'],
  edit:['导入与编辑','Import / edit'],report:['导出','Export'],cancel:['取消','Cancel'],close:['关闭','Close'],
  value:['反算值','Estimate'],interval:['单次 95% 区间','Single-use 95% interval'],diff:['偏差','Difference'],
  check:['核查值','Known x'],count:['读数个数','Readings'],mean:['平均读数','Mean reading'],
  diag:['失拟检验','Lack-of-fit test'],sd:['残差标准差','Residual SD'],range:['标定范围','Range'],
  ss:['平方和','SS'],df:['自由度','df'],lack:['失拟','Lack of fit'],pure:['纯误差','Pure error'],
  status:['判读','Review'],preview:['仅看趋势','For review only'],pred:['预测值','Fitted y'],resid:['残差','Residual'],
  axis:['名称与单位','Axis labels & units'],example:['模拟数据','Synthetic data'],custom:['本地数据','Local data']
 };
 const explanations={
  weak:['斜率的 95% 区间含零或极其接近零，无法稳定给出有界反算区间。请检查灵敏度与标准值跨度。','The 95% slope interval includes or nearly touches zero. A bounded interval is unreliable. Check sensitivity and spread.'],
  flat:['斜率接近零，无法从这条直线反推未知量。','The slope is effectively zero. Inversion is undefined.'],
  exact:['读数几乎完全落在直线上。请检查是否已取整或只留下计算值，不能据此断定零不确定度。','The points lie almost exactly on a line. Check for rounding or computed values. This does not establish zero uncertainty.'],
  misfit:['组均值偏离直线的程度超过同点重复波动所能解释的水平。请核对量程、分组和曲线形状，暂不报告区间。','The deviations of level means are large relative to repeat noise. Check the range, grouping and curve shape before using intervals.'],
  noScatter:['同点读数的纯误差接近零。请保留足够位数并检查重复测量，暂不报告区间。','Pure error is negligible. Check rounding and independent repeats before using intervals.'],
  noSignal:['在 5% 水平未检出明显失拟。仍要检查残差、独立性和方差是否稳定。','No clear lack of fit at 5%. Check residuals, independence and constant variance.'],
  twoLevels:['两个点总能连成直线。增加标准值才能检查中间是否弯曲。区间依赖线性假设。','Two levels cannot expose curvature. Add intermediate standards. Intervals assume linearity.'],
  noRepeats:['每个标准值只有一条记录，不能估计纯误差。区间依赖线性假设。','With one reading per standard, pure error cannot be estimated. Intervals assume linearity.'],
  outside:['仅列出外推值供排查。请补测覆盖该范围的标准点，暂不报告区间。','Extrapolation shown for review. Extend the standards before reporting an interval.'],
  edge:['完整区间越过标定端点，范围外的部分未经验证。','The interval extends beyond the standards. The portion outside has not been validated.'],
  precision:errors.precision
 };
 const word=k=>tr(...names[k]);
 const explain=k=>tr(...explanations[k]);
 const error=e=>tr(...(errors[e.code]||errors.fallback))+((e.at||e.where)?' · '+String(e.at||e.where).slice(0,85):'');
 function status(inv){
   const list=[];
   if(inv.reason)list.push(word(inv.reason));
   if(inv.far&&inv.reason!=='outside')list.push(word('outside'));
   if(inv.refFar)list.push(word('farRef'));
   if(inv.contains===false)list.push(word('reference'));
   return list.join(' · ')||word('ok');
 }

 const limitation=()=>tr('仅供课程学习。标准值视为已知，读数误差独立、正态、等方差，未知样本与标定条件一致。区间针对单个新样本，不保证多次同时覆盖，未含标准器或系统误差。','For coursework. Assumes known x, independent normal errors of equal variance and unchanged conditions. Intervals are per new sample with no simultaneous coverage. Reference and systematic errors are omitted.');
 const label=(data,k)=>[data.labels[k+'Name']||k,data.labels[k+'Unit']].filter(Boolean).join(' / ');
 function header(){
   document.documentElement.lang=english?'en':'zh-CN';
   const name=tr('标定反算','Calibration Lab');
   document.querySelector('.crumb').textContent=name;
   document.title=name+' · CampusKit';
   $('lang').textContent=tr('English','中文');
   $('title').textContent=tr('从仪器读数反推未知量','From a reading to an estimate');
   $('subtitle').textContent=tr('用同一点的重复测量检查直线是否合适，再看未知量落在哪个区间。','Use repeated standards to check the line before you invert it.');
   $('edit').innerHTML=icon('upload')+word('edit');
   $('export').innerHTML=icon('download')+word('report');
   $('help').innerHTML=icon('info')+tr('使用说明','Help');
   $('close').textContent=word('close');
   $('methodTitle').textContent=tr('怎么算的？什么时候不能用？','How it works and when to stop');
   $('limits').textContent=limitation();
   const footer=document.querySelector('footer');
   footer.firstElementChild.innerHTML=icon('lock',15)+tr('数据在本机处理','Runs locally');
   const [download,feedback]=footer.querySelectorAll('span a');
   download.textContent=tr('离线下载','Offline');feedback.textContent=tr('反馈问题','Feedback');
 }
 function toggle(){
   english=!english;
   const u=new URL(location.href);
   if(english)u.searchParams.set('lang','en');else u.searchParams.delete('lang');
   try{history.replaceState(null,'',u.href);}catch{}
 }
 function help(){
   return '<ol>'+[
     tr('先试“高 R² 陷阱”。对照残差图里的每次读数和每组平均，看标准点是否系统地偏向一侧。','Try “High R² trap”. Compare all readings with level means in the residual plot. Look for a pattern.'),
     tr('导入标准值 x 和仪器示值 y。可粘贴表格或使用 CSV、TSV 和 XLSX。同一点的重复读数可分行或分列，分组列可区分正反行程。','Import standards x and instrument outputs y. Paste a table or use CSV, TSV or XLSX. Repeats may occupy rows or columns. A series column separates sweeps.'),
     tr('导入待测样本，填编号与读数。相同编号代表同一样本。已知核查值只参与比对。切换组时，同一批样本会用新的直线重新反算，请选对应测量条件。','Import sample IDs and readings. A repeated ID means one sample. A known x is held out. Switching series applies its line to the same sample list. Choose matching conditions.'),
     tr('检查量程、残差和失拟检验。示意图只画标定范围，可以放大选中的水平或导出 SVG。','Check the range, residuals and lack of fit. The plot covers the standards only. Inspect one level or save an SVG.'),
     tr('数据只保存在当前标签页，刷新前请另存 JSON。报告、图和表格可能含标签及样本编号。','Data stays in this tab. Save JSON before reloading. Reports, figures and tables can include labels and sample IDs.')
   ].map(s=>'<li>'+s+'</li>').join('')+'</ol>';
 }
 return {tr,en:()=>english,fmt,ptext,span,label,word,explain,error,status,limitation,header,toggle,help};
})();
