'use strict';
const CalibrationReport=((M,T,R,G)=>{
 const {tr,word,fmt,ptext,label,span,status,limitation,explain}=T;
 const {h}=Kit;
 const number=v=>v==null?'':String(v);
 function context(data,fits,compare){
   const {model,name}=fits[data.active];
   const all=data.unknowns.samples.map(s=>({...s,inv:M.inverse(model,s.values.map(v=>v.y),s.ref)}));
   const sample=all[data.current]||null;
   const other=fits[compare]&&compare!==data.active?fits[compare]:null;
   const paired=other?M.compare(model,other.model):null;
   return {data,fits,model,name,other,paired,all,sample,inv:sample?.inv||null};
 }
 function info(meta){
   const a=[];
   if(meta.preceding)a.push(tr('首行前跳过 ','Leading rows skipped ')+meta.preceding);
   if(meta.skipped)a.push(tr('忽略列 ','Columns skipped ')+meta.skipped);
   if(meta.blank)a.push(tr('读数空格 ','Empty readings ')+meta.blank);
   if(meta.merged)a.push(tr('合并区域不填充 ','Merged areas, no fill ')+meta.merged);
   if(meta.formulas)a.push(tr('工作表公式使用文件缓存，未重算 ','Sheet formulas use cached results ')+meta.formulas);
   if(meta.hidden)a.push(tr('含隐藏行或列区域 ','Includes hidden rows or column ranges ')+meta.hidden);
   if(meta.digitized)a.push(tr('来自图上取数，像素误差未计入，建议只做探索','Plot Reader data. Picking errors omitted. Explore only'));
   return a.join(' · ');
 }
 function note(view){
   const {data}=view;
   const src=[
     [word('standard'),data.standards.metadata,data.syntheticStandards],
     [word('sample'),data.unknowns.metadata,data.syntheticSamples]
   ];
   return src.filter((v,i)=>!i||view.all.length).map(([k,v,demo])=>[k,demo?word('example'):word('custom'),info(v)].filter(Boolean).join(' · ')).join('\n');
 }
 function summary(view){
   const {model:f,name,data}=view;
   const {test}=f;
   return [
     [word('series'),name||word('single')],
     ['x',label(data,'x')],['y',label(data,'y')],
     [word('range'),span([f.x.min,f.x.max],10)],
     ['n',f.n],['k',f.levels.length],['a',fmt(f.a,10)],['b',fmt(f.b,10)],['SE(b)',fmt(f.slopeSE,9)],
     ['R²',fmt(f.r2,10)],[word('sd'),fmt(f.residualSD,10)],['df',f.df],['t (97.5%)',fmt(f.t,9)],
     [word('lack')+' SS · df',fmt(test.lack,9)+' · '+test.df1],
     [word('pure')+' SS · df',fmt(test.pure,9)+' · '+test.df2],
     ['F',fmt(test.F)],['p',ptext(test.p)],[word('diag'),word(test.why)],
     [word('status'),word(f.reason||test.why)]
   ];
 }
 function formula(view,prec=7){
   const f=view.model;
   return 'ŷ = '+fmt(f.a,prec)+(f.b<0?' − ':' + ')+fmt(Math.abs(f.b),prec)+' x';
 }
 const sampleCols=()=>[word('id'),'m',word('mean'),word('value'),word('interval'),word('ref'),word('diff'),word('status')];
 const sampleRow=({id,inv:r})=>[id,r.m,fmt(r.mean,8),fmt(r.point,8),span(r.interval,8),fmt(r.ref,8),fmt(r.delta,6),status(r)];
 const escape=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replace(/[\\|*_[\]\x60~!]/g,c=>'\\'+c);
 function markdown(view){
   const {model:f,all,paired,other,name}=view;
   const table=(cols,rows)=>[cols,cols.map(()=> '---'),...rows].map(r=>'| '+r.map(escape).join(' | ')+' |').join('\n');
   const a=['# '+tr('线性标定记录','Linear calibration report'),'CampusKit · Calibration Lab · '+formula(view,10),
     note(view).split('\n').map(s=>escape(s)).join('  \n'),table([tr('项目','Field'),tr('值','Value')],summary(view)),explain(f.reason||f.test.why)];
   if(all.length)a.push('## '+word('sample'),table(sampleCols(),all.map(sampleRow)),
     tr('偏差为反算值减去独立核查值。各行均使用上面同一组的直线。','Difference is estimate minus known x. Every row uses the selected series above.'));
   if(paired)a.push('## '+tr('同点读数均值比较','Mean readings at shared standards'),
     table(['x',name,other.name,tr('第二组减第一组','Second minus first')],paired.paired.map(p=>[p.x,fmt(p.first,9),fmt(p.second,9),fmt(p.diff,9)])),
     tr('未配对点数 ','Unmatched levels ')+paired.unmatched);
   a.push('## '+tr('按标准值汇总','By standard'),
     table(['x','n',word('mean'),'SD',word('resid')],f.levels.map(l=>[l.x,l.n,fmt(l.mean,9),fmt(l.sd,9),fmt(l.resid,9)])),
     '## '+tr('使用条件','Conditions'),
     tr('含截距普通最小二乘。将新样本 m 次读数均值的 t 预测带对 x 求逆，保留标定范围内点估计对应的完整有界区间。','Ordinary least squares with intercept. Invert the t prediction band for a mean of m fresh readings. Report full bounded intervals for in-range estimates.'),
     limitation(),'[CampusKit](https://vince0120.github.io/campus-kit/calibrate/)');
   return a.join('\n\n');
 }
 const quote=v=>{
   let s=number(v);
   if(typeof v==='string'&&/^[\s\uFEFF]*[=+@−\-\uff1d\uff0b\uff0d\uff20]/.test(s))s="'"+s;
   return '"'+s.replaceAll('"','""')+'"';
 };
 const csv=rows=>'\ufeff'+rows.map(row=>row.map(quote).join(',')).join('\r\n')+'\r\n';
 function audit(view){
   const {data,fits}=view;
   return csv([['series','x_unit','y_unit','source_row','source_column','x','y','fitted_y','residual','leverage','internally_studentized','a','b','R2','test','lack_of_fit_p','warning','synthetic','import_notes'],
     ...fits.flatMap(({model:f,name})=>f.rows.map(r=>[name,data.labels.xUnit,data.labels.yUnit,r.line,ExamSheet.colName(r.col),r.x,r.y,r.yhat,r.resid,r.leverage,r.standard,
       f.a,f.b,f.r2,f.test.why,f.test.p,f.reason,Number(data.syntheticStandards),info(data.standards.metadata)]))]);
 }
 function result(view){
   const {all,data,name,model:f}=view;
   return csv([['series','id','m','x_unit','y_unit','y_mean','y_sd','x_estimate','low95','high95','known_x','estimate_minus_known','contains_known','status','outside','check_outside','x_min','x_max','a','b','s','df','lack_of_fit','p','raw_y','synthetic_standards','synthetic_samples','notes'],
     ...all.map(({id,inv:r,values})=>[name,id,r.m,data.labels.xUnit,data.labels.yUnit,r.mean,r.sd,r.point,r.interval?.[0],r.interval?.[1],r.ref,r.delta,r.contains,
       status(r),r.far,r.refFar,f.x.min,f.x.max,f.a,f.b,f.residualSD,f.df,f.test.why,f.test.p,values.map(v=>v.y).join(' | '),
       Number(data.syntheticStandards),Number(data.syntheticSamples),[info(data.standards.metadata),info(data.unknowns.metadata),limitation()].filter(Boolean).join(' · ')])]);
 }
 function sheet(view){
   const {model:f,sample}=view;
   return '<h1>'+tr('标定反算','Calibration Lab')+'</h1><p>'+h(note(view)).replace('\n','<br>')+'</p>'+
    '<figure>'+G.render(view,{file:true}).svg+'</figure>'+
    '<dl>'+summary(view).map(([a,b])=>'<div><dt>'+h(a)+'</dt><dd>'+h(b)+'</dd></div>').join('')+'</dl>'+
    (sample?'<p><b>'+h(sample.id)+'</b> · '+sampleRow(sample).slice(1).map((v,i)=>sampleCols()[i+1]+' '+h(v)).join(' · ')+'</p>':'')+
    '<p>'+h(explain(f.reason||f.test.why))+'</p><p>'+h(limitation())+'</p><p>CampusKit · Calibration Lab · v1</p>';
 }
 return {context,info,note,formula,summary,markdown,sampleCols,sampleRow,audit,result,sheet};
})(Calibration,CalibrationText,CalibrationData,CalibrationChart);
