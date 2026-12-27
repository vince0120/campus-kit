'use strict';
const CalibrationData=((M,X)=>{
 const {check,fail}=M;
 const limit={readings:12000,groups:12,samples:500,cols:50,bytes:4*1024*1024};
 const safe=(s,n=60,empty=false)=>typeof s==='string'&&(empty||!!s.trim())&&s.length<=n&&!/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069\ufffd]/.test(s);
 const num=v=>String(v??'').trim().normalize('NFKC').replace(/^−/,'-').replace(/[eE]−/,'e-');
 function number(v,at){
   const s=num(v);
   check(/^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d{1,3})?$/i.test(s)&&M.sane(+s)&&
     (+s!==0||!/[1-9]/.test(s.split(/e/i)[0]))&&s.split(/e/i)[0].replace(/\D/g,'').replace(/^0+|0+$/g,'').length<=16,'numeric',at);
   return Number(s);
 }
 const indicators={
   series:/^(组|分组|行程|方向|通道|曲线|批次|序列|series|run|sweep|direction|group|channel)$/,
   y:/^(y|读数|测量值?|电压|信号|输出|示值|测量读数|传感器读数|响应|mv|output|response|measurement|reading|voltage|signal)\d*$/,
   x:/^(x|标准|位移|标准位移|标准值|已知值|给定值|参考值|输入|标称值|位置|distance|displacement|position|input|nominal|standard|actual|reference)$/,
   id:/^(ID|编号|样品|样本|样本编号|样品编号|名称|标签|label|name|sample|sampleid|id)$/,
   ref:/^(x|参考值|验证值|核查值|核验值|已知值|标准值|真值|参考|ref|reference|check|known|actual|target)$/
 };
 function suggest(name,mode){
   const key=name.normalize('NFKC').toLowerCase().split(/[([/]/)[0].replace(/[\s_#.-]/g,'');
   return (mode==='standard'?['x','series','y']:['id','ref','y']).find(k=>indicators[k].test(key))||'skip';
 }
 function table(raw,mode,first=0,header=true){
   check(['standard','sample'].includes(mode)&&Number.isInteger(first)&&first>=0&&first<=50&&raw.rows[first],'header');
   const head=raw.rows[first],rows=raw.rows.slice(first+Number(header));
   check(rows.length>0&&rows.length<=limit.readings,'rowcount');
   const width=Math.max(head.cells.length,...rows.map(r=>r.cells.length));
   check(width>=2&&width<=limit.cols,'width');
   const names=Array.from({length:width},(_,j)=>header&&head.cells[j]?head.cells[j]:X.colName(j));
   const roles=names.map((k,i)=>header?suggest(k,mode):i?'y':mode==='standard'?'x':'id');
   const digitized=header&&names.includes('pick_x_px')&&names.includes('pick_y_px')&&names.includes('image_id');
   return {names,rows,roles,mode,header,first,bad:raw.bad,notes:raw.notes,digitized};
 }
 function importRows(plan,roles,ack=false){
   const {mode,names,rows,bad,digitized,notes}=plan;
   const ref=mode==='standard',required=ref?'x':'id',opt=ref?'series':'ref';
   const selected=role=>roles.flatMap((v,i)=>v===role?[i]:[]);
   check(roles.length===names.length&&roles.every(k=>[required,opt,'y','skip'].includes(k))&&
     selected(required).length===1&&selected(opt).length<=1&&selected('y').length>=1,'roles');
   const j=roles.indexOf(required),k=roles.indexOf(opt),measure=selected('y');
   const skipped=selected('skip').length,metadata={skipped,blank:0,digitized,preceding:plan.first,
     formulas:notes.formulas||0,hidden:(notes.hidden||0)+(notes.hiddenCols||0),merged:notes.merged||0};
   const points=[],series=new Set(),unknown=new Map();
   let used=0;
   for(const {line,cells} of rows){
     const at=c=>X.colName(c)+line;
     for(const col of [j,k,...measure])if(col>=0&&bad?.get(line)?.includes(col))fail('unread',at(col));
     const label=String(cells[j]??'').trim(),extra=k<0?'':String(cells[k]??'').trim();
     let x,group;
     if(ref){
       x=number(label,at(j));
       check(safe(extra,48,k<0),'series',at(k));series.add(extra);
       check(series.size<=limit.groups,'manyGroups');
     }else{
       check(safe(label),'sample',at(j));
       if(!unknown.has(label))unknown.set(label,{id:label,ref:null,values:[]});
       check(unknown.size<=limit.samples,'manySamples');
       group=unknown.get(label);
       if(extra){
         const known=number(extra,at(k));
         check(group.ref===null||group.ref===known,'different',at(k));
         group.ref=known;
       }
     }
     let valid=0;
     for(const col of measure){
       const cell=cells[col];
       if(cell==null||!cell.trim()){metadata.blank++;continue;}
       check(++used<=limit.readings,'rowcount');
       const y=number(cell,at(col));valid++;
       const item={y,line,col};
       if(ref)points.push({...item,x,series:extra});
       else group.values.push(item);
     }
     check(valid>0,'empty',String(line));
   }
   const needsAck=Object.values(metadata).some(Boolean);
   check(ack||!needsAck,'ack');
   return ref?{points,metadata}:{samples:[...unknown.values()],metadata};
 }
 function models(standards){
   const map=new Map();
   for(const p of standards.points){
     if(!map.has(p.series))map.set(p.series,[]);
     map.get(p.series).push(p);
   }
   return [...map].map(([name,points])=>{
     try{return {name,model:M.fit(points)};}
     catch(e){if(name)e.at=name;throw e;}
   });
 }
 const blankMeta=()=>({skipped:0,blank:0,digitized:false,preceding:0,formulas:0,hidden:0,merged:0});
 const blankSamples=()=>({samples:[],metadata:blankMeta()});
 function cleanLabels(labels){
   const out={};
   for(const k of ['xName','yName','xUnit','yUnit']){
     check(safe(labels?.[k],k.endsWith('Name')?30:15,true),'labels');
     out[k]=labels[k].trim();
   }
   return out;
 }
 const schema='CampusKit/calibration/1';
 function save(data){
   return JSON.stringify({schema,labels:data.labels,standards:data.standards,unknowns:data.unknowns,
     syntheticStandards:!!data.syntheticStandards,syntheticSamples:!!data.syntheticSamples,
     active:data.active,current:data.current},null,1);
 }
 function restore(text){
   let o;
   try{o=JSON.parse(text.replace(/^\ufeff/,''));}catch{fail('backup');}
   const must=v=>check(v,'backup');
   must(o?.schema===schema&&typeof o.syntheticStandards==='boolean'&&typeof o.syntheticSamples==='boolean');
   const meta=src=>Object.fromEntries(Object.keys(blankMeta()).map(k=>{
     const v=src?.[k];
     must(k==='digitized'?typeof v==='boolean':Number.isSafeInteger(v)&&v>=0&&v<=1e7);
     return [k,v];
   }));
   const item=p=>{
     must(M.sane(p?.y)&&Number.isInteger(p.line)&&p.line>=1&&p.line<=1e7&&Number.isInteger(p.col)&&p.col>=0&&p.col<limit.cols);
     return {line:p.line,col:p.col,y:p.y};
   };
   const S=o.standards,U=o.unknowns;
   must(Array.isArray(S?.points)&&S.points.length>=3&&S.points.length<=limit.readings&&
     Array.isArray(U?.samples)&&U.samples.length<=limit.samples);
   const standards={points:S.points.map(p=>{
     must(M.sane(p?.x)&&safe(p.series,48,true));
     return {...item(p),x:p.x,series:p.series};
   }),metadata:meta(S.metadata)};
   must(new Set(standards.points.map(p=>p.series)).size<=limit.groups);
   const ids=new Set();
   let n=0;
   const unknowns={samples:U.samples.map(s=>{
     must(safe(s?.id)&&!ids.has(s.id)&&(s.ref===null||M.sane(s.ref))&&Array.isArray(s.values)&&s.values.length&&(n+=s.values.length)<=limit.readings);
     ids.add(s.id);
     return {id:s.id,ref:s.ref,values:s.values.map(item)};
   }),metadata:meta(U.metadata)};
   const fits=models(standards);
   must(Number.isInteger(o.active)&&fits[o.active]&&Number.isInteger(o.current)&&o.current>=0&&o.current<Math.max(1,ids.size));
   return {standards,unknowns,labels:cleanLabels(o.labels),active:o.active,current:o.current,
     syntheticStandards:o.syntheticStandards,syntheticSamples:o.syntheticSamples};
 }

 function demo(which='linear',en=false){
   const err=[3,-2,1,-3,2,-1,1,0,-2,2,-2,-1,0,2,-3,-1,3,0];
   const up=en?'Forward':'正行程',down=en?'Return':'反行程';
   const two=which==='both',bend=which==='curve';
   const points=err.map((e,i)=>{
     const j=Math.floor(i/3),x=j*2;
     const y=25+42*x+e+(bend?0.23*(x-5)**2:0);
     return {x,y:+y.toFixed(2),line:j+2,col:1+i%3,series:two?up:''};
   });
   if(two)points.push(...points.slice().reverse().map(p=>{
     const line=15-p.line;
     return {...p,line,y:p.y+[0,4,9,12,7,0][p.x/2],series:down};
   }));
   const samples=[['A',[235,238,235],null],[en?'Check B':'核查 B',[317,322,319],7],
     [en?'Near end':'近端点',[24,29],null],[en?'Beyond':'超量程',[468,470,471],null]]
     .map(([id,ys,ref],i)=>({id,values:ys.map((y,c)=>({y,line:2+i,col:1+c})),ref}));
   return {labels:{xName:en?'Displacement':'位移',xUnit:'mm',yName:en?'Output':'电压',yUnit:'mV'},
     standards:{points,metadata:blankMeta()},unknowns:{samples,metadata:blankMeta()},active:0,current:0,
     syntheticStandards:true,syntheticSamples:true};
 }
 function tsv(data,mode){
   const ref=mode==='standard',hasSeries=data.standards.points.some(p=>p.series);
   const rows=ref?[['x','y',...(hasSeries?['series']:[])],...data.standards.points.map(p=>[p.x,p.y,...(hasSeries?[p.series]:[])])]:
     [['id','y','ref'],...data.unknowns.samples.flatMap(s=>s.values.map(v=>[s.id,v.y,s.ref??'']))];
   const cell=x=>String(x).includes('"')?'"'+String(x).replaceAll('"','""')+'"':String(x);
   return rows.map(r=>r.map(cell).join('\t')).join('\n');
 }
 return {limit,table,importRows,models,restore,save,number,demo,tsv,cleanLabels,blankSamples};
})(typeof module!=='undefined'?require('./math.js'):Calibration,typeof module!=='undefined'?require('../changes/workbook.js'):ExamSheet);
if(typeof module!=='undefined')module.exports=CalibrationData;
