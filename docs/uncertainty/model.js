'use strict';
// A source is one or more effect vectors in the input units. Rows of one
// paired series share their sample index. Each shared systematic component
// is represented by ONE vector, including its physical signs.
const Measurement=(()=>{
 const M=typeof module==='undefined'?MeasureMath:require('./math.js');
 const {check,finite,number,unit,compile,evaluate}=M;
 const schema='CampusKit.Uncertainty.v1';
 const limits={inputs:10,readings:1000,outputs:6,common:6,bytes:500000};
 const types=['none','standard','half','step','expanded'];
 const groups=['','A','B','C','D'];
 const line=(v,n=60)=>{check(typeof v==='string'&&v.length<=n&&!/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/.test(v),'format');return v.trim();};
 const numeric=(v,blank=false)=>{check(typeof v==='string'||typeof v==='number','format');const s=String(v).trim();return blank&&!s?0:number(s);};
 function read(s){
   check(typeof s==='string'&&s.length<=50000,'readings');
   const text=s.trim();
   check(text&&!/(?:^|[,，;；\t]) *([,，;；\t]|$)/m.test(text)&&!/\n\s*\n/.test(text),'readings');
   const raw=text.split(/[\s,，;；]+/);
   check(raw.length<=limits.readings,'readings');
   return raw.map(number);
 }
 function sum(a){
   let s=0,c=0;
   for(const x of a){
     const t=s+x;
     c+=Math.abs(s)>=Math.abs(x)?(s-t)+x:(x-t)+s;s=t;
   }
   return finite(s+c);
 }
 const sq=x=>x*x;
 const norm=a=>Math.sqrt(sum(a.map(sq)));
 const dot=(a,b)=>sum(a.map((x,i)=>x*b[i]));
 const vector=(n,cb)=>Array.from({length:n},(_,i)=>cb(i));
 const standard=({type,amount,factor})=>{
   if(type==='none')return 0;
   const a=numeric(amount);
   check(a>=0,'negative');
   if(type==='half')return a/Math.sqrt(3);
   if(type==='step')return a/Math.sqrt(12);
   if(type==='expanded'){
     const k=numeric(factor);check(k>0&&k<=100,'factor');return a/k;
   }
   return a;
 };
 function input(x){
   check(x&&typeof x==='object','format');
   const name=line(x.name,12);check(M.valid(name),'name',name);
   const group=x.group,type=x.type;
   check(groups.includes(group)&&types.includes(type),'format',name);
   const obs=read(x.data),n=obs.length,uB=standard(x);
   const average=obs.every(v=>v===obs[0])?obs[0]:sum(obs)/n;
   // Center again after subtracting the large common origin.
   const offsets=obs.map(v=>v-average),residual=sum(offsets)/n;
   const deviations=offsets.map(v=>v-residual);
   const sd=n===1?null:norm(deviations)/Math.sqrt(n-1);
   const uA=sd===null?0:sd/Math.sqrt(n);
   return {name,unit:unit(line(x.unit,64)),obs,deviations,n,group,type,average,sd,uA,uB};
 }
 function structure(project){
   check(project&&project.schema===schema,'format');
   for(const field of ['inputs','outputs','common']){
     const a=project[field];
     check(Array.isArray(a)&&a.length<=limits[field]&&(field==='common'||a.length),'size',field);
   }
   const k=numeric(project.k);check(k>0&&k<=100,'factor');
   const vars=project.inputs.map(input),n=vars.length;
   const labels=new Set(),keys=new Set();
   for(const x of vars){check(!labels.has(x.name),'duplicate',x.name);labels.add(x.name);}
   const outputs=project.outputs.map(x=>{
     check(x&&typeof x==='object','format');
     const name=line(x.name,12),formula=line(x.formula,240),target=line(x.unit,64);
     check(M.valid(name),'name',name);check(!labels.has(name),'duplicate',name);labels.add(name);
     const plan=compile(formula);
     return {name,formula,target,plan};
   });
   const common=project.common.map(x=>{
     check(x&&typeof x==='object'&&Array.isArray(x.effects)&&x.effects.length===n,'format');
     const name=line(x.name,30);
     check(name&&!keys.has(name)&&!/^[-+=@]/.test(name),'source',name);
     keys.add(name);
     return {name,effects:x.effects.map(v=>numeric(v,true))};
   });
   return {vars,k,n,outputs,common};
 }
 function model(project){
   const {vars,n,common,k,outputs}=structure(project);
   const sources=[];
   for(const group of groups.slice(1)){
     const included=vars.flatMap((x,i)=>x.group===group?[i]:[]);
     if(!included.length)continue;
     const m=vars[included[0]].n;
     check(m>1&&included.length>1&&included.every(i=>vars[i].n===m),'pair',group);
     const div=Math.sqrt(m*(m-1));
     const rows=vector(m,j=>vars.map(x=>x.group===group?x.deviations[j]/div:0));
     sources.push({type:'paired',name:group,inputs:included,rows});
   }
   for(const [i,x] of vars.entries()){
     if(!x.group&&x.n>1)sources.push({type:'repeat',name:x.name,inputs:[i],rows:[vector(n,j=>i===j?x.uA:0)]});
     if(x.type!=='none')sources.push({type:'instrument',name:x.name,inputs:[i],rows:[vector(n,j=>i===j?x.uB:0)]});
   }
   for(const c of common)sources.push({type:'common',name:c.name,inputs:c.effects.flatMap((v,i)=>v?[i]:[]),rows:[c.effects]});
   const rows=sources.flatMap(s=>s.rows);
   const cov=vector(n,i=>vector(n,j=>sum(rows.map(row=>row[i]*row[j]))));
   vars.forEach((v,i)=>{v.u=Math.sqrt(cov[i][i]);});
   const projectOn=(g,r)=>dot(r,g);
   const sigma=g=>norm(rows.map(r=>projectOn(g,r)));
   const results=outputs.map(out=>{
     const y=evaluate(out.plan,vars,out.target,sigma);
     const parts=sources.map(s=>{
       const contributions=s.rows.map(r=>projectOn(y.g,r));
       const variance=sum(contributions.map(sq));
       const individual=vars.map((v,i)=>norm(s.rows.map(row=>row[i]*y.g[i])));
       const independent=sum(individual.map(sq));
       return {type:s.type,name:s.name,inputs:s.inputs,variance,u:Math.sqrt(variance),individual,independent,
         signed:s.type==='common'?s.rows[0].map((a,i)=>a*y.g[i]):null,contributions};
     });
     const vectorOut=parts.flatMap(p=>p.contributions);
     const u=norm(vectorOut),independent=norm(vars.map((x,i)=>x.u*y.g[i]));
     // Curvature is only a local scale diagnostic. The reported standard
     // uncertainty remains strictly first order, with no inferred coverage.
     const hc=vector(n,i=>vector(n,j=>sum(vector(n,m=>y.h[i*n+m]*cov[m][j]))));
     const curvature=.5*Math.sqrt(Math.max(0,sum(hc.flatMap((row,i)=>row.map((x,j)=>x*hc[j][i])))));
     const doubleN=Math.sqrt(sum(parts.map(p=>p.variance*(['repeat','paired'].includes(p.type) ? .5 : 1))));
     const warnings=y.alerts.slice();
     if(curvature>Math.max(.1*u,Math.abs(y.v)*Number.EPSILON*32))warnings.push('curved');
     if(u===0&&independent>0)warnings.push('cancelled');
     if(u===0&&out.plan.used.some(key=>vars.some(v=>v.name===key&&v.u>0))&&independent===0)warnings.push('flat');
     if(!u&&!warnings.length)warnings.push('noSpread');
     return {name:out.name,formula:out.formula,unit:y.unit,value:y.v,gradient:y.g,
       u,expanded:finite(k*u),independent,doubleN,curvature,warnings,parts,vectorOut,used:out.plan.used};
   });
   const corr=(a,b,x)=>a&&b?Math.min(1,Math.max(-1,x/a/b)):null;
   const correlation=vars.map((a,i)=>vars.map((b,j)=>i===j&&a.u?1:corr(a.u,b.u,cov[i][j])));
   const outCorrelation=results.map(a=>results.map(b=>a===b&&a.u?1:corr(a.u,b.u,dot(a.vectorOut,b.vectorOut))));
   const used=new Set(results.flatMap(y=>y.used));
   return {k,vars,results,cov,correlation,outCorrelation,unused:vars.filter(x=>!used.has(x.name)).map(x=>x.name)};
 }

 // Rectangular numeric CSV / TSV with a first row such as V[V], I[mA], phi[rad].
 // Keep row order exactly. Never drop a missing cell or infer matching from lengths.
 const empty=(name='x',u='',data='',group='')=>({name,unit:u,data,group,type:'none',amount:'',factor:'2'});
 function columns(s,paired=false){
   check(typeof s==='string'&&s.length<=limits.bytes,'size');
   const lines=s.replace(/^\ufeff/,'').replace(/\r\n?/g,'\n').replace(/\n+$/,'').split('\n');
   check(lines.length>=2&&lines.length<=limits.readings+1,'readings');
   const sep=lines[0].includes('\t')?'\t':lines[0].includes(';')?';':',';
   const cells=str=>str.split(sep).map(x=>x.trim().replace(/^"([^"]*)"$/,'$1').trim());
   const headers=cells(lines[0]),names=new Set();
   check(headers.length<=limits.inputs,'size','inputs');
   if(paired)check(headers.length>1&&lines.length>2,'pair','A');
   const inputs=headers.map(key=>{
     const match=/^([A-Za-z][A-Za-z_0-9]{0,11})\s*(?:\[([^\[\]]+)\])?$/.exec(key);
     check(match&&M.valid(match[1]),'header',key.slice(0,30));
     const [,name,u='']=match;unit(u);check(!names.has(name),'duplicate',name);names.add(name);
     return empty(name,u,'',paired?'A':'');
   });
   const values=inputs.map(()=>[]);
   for(let i=1;i<lines.length;i++){
     const row=cells(lines[i]);
     check(row.length===inputs.length&&row.every(Boolean),'row',i+1);
     for(let j=0;j<row.length;j++){
       try{number(row[j]);}catch{M.fail('row',i+1);}
       values[j].push(row[j]);
     }
   }
   return inputs.map((x,i)=>({...x,data:values[i].join(' ')}));
 }
 // Import only the editable fields. Reject non-scalar JSON values before
 // rendering and run the same dimensional and model checks as the editor.
 function restore(s){
   check(typeof s==='string'&&s.length<=limits.bytes,'format');
   let p;
   try{p=JSON.parse(s.replace(/^\uFEFF/,''));}catch{M.fail('format');}
   model(p);
   const str=(value,otherwise='')=>{
     if(value===undefined)return otherwise;
     check(typeof value==='number'||typeof value==='string','format');return line(String(value),48);
   };
   return {schema,k:str(p.k),inputs:p.inputs.map(x=>({name:x.name.trim(),unit:x.unit.trim(),data:x.data,
     group:x.group,type:x.type,amount:str(x.amount),factor:str(x.factor,'2')})),
     outputs:p.outputs.map(x=>({name:x.name.trim(),formula:x.formula.trim(),unit:x.unit.trim()})),
     common:p.common.map(x=>({name:x.name.trim(),effects:x.effects.map(v=>str(v))}))};
 }
 function pretty(x,digits=6){
   if(x===null)return '—';
   if(!x)return '0';
   return String(Number(x.toPrecision(digits)));
 }
 // Round u to two significant digits, then the estimate to the same place.
 function rounded(v,u){
   if(!u)return {value:pretty(v,9),u:'0',exp:0};
   const order=Number(u.toExponential(1).split('e')[1]);
   const exp=order<-4||order>5||Math.abs(v)>=1e12?order:0;
   const places=1-order+exp;
   const fmt=x=>{
     const y=x/10**exp;
     if(places<0)return String(Math.round(y/10**-places)*10**-places);
     if(!Number.isFinite(y)||Math.abs(y)>=1e20)return pretty(x,12);
     return y.toFixed(places).replace(/^-0(\.0+)?$/,'0$1');
   };
   if(!Number.isFinite(v/10**exp)||Math.abs(v/10**exp)>=1e20)return {value:pretty(v,12),u:pretty(u,2),exp:0};
   return {value:fmt(v),u:fmt(u),exp};
 }
 function label(v,u){
   const r=rounded(v,u);
   return r.exp?'('+r.value+' ± '+r.u+') × 10^'+r.exp:r.value+' ± '+r.u;
 }
 const quoted=v=>{
   const s=typeof v==='number'?String(v):String(v).replace(/^\s*[-=+@\t\r]/,"'$&");
   return '"'+s.replace(/"/g,'""')+'"';
 };
 function csv(m){
   const rows=[['output','unit','estimate','standard_u','k','expanded_U','if_independent_u','curvature_scale','warnings']];
   for(const y of m.results)rows.push([y.name,y.unit,y.value,y.u,m.k,y.expanded,y.independent,y.curvature,y.warnings.join(' ')]);
   rows.push([],['output','source_type','source','standard_u','variance','fraction','if_independent_variance']);
   for(const y of m.results)for(const p of y.parts)rows.push([y.name,p.type,p.name,p.u,p.variance,y.u?p.variance/y.u**2:'',p.independent]);
   rows.push([],['output','input','input_unit','mean','n','sample_sd','u_repeat','u_instrument','u_including_shared','sensitivity']);
   for(const y of m.results)m.vars.forEach((x,i)=>rows.push([y.name,x.name,x.unit.name,x.average,x.n,x.sd??'',x.uA,x.uB,x.u,y.gradient[i]]));
   for(const [which,items,data] of [['input_r',m.vars,m.correlation],['output_r',m.results,m.outCorrelation]]){
     rows.push([],[which,...items.map(x=>x.name)]);
     data.forEach((row,i)=>rows.push([items[i].name,...row.map(v=>v??'')]));
   }
   return '\ufeff'+rows.map(row=>row.map(quoted).join(',')).join('\r\n')+'\r\n';
 }
 return {schema,limits,groups,types,read,input,empty,columns,model,restore,pretty,rounded,label,csv};
})();
if(typeof module!=='undefined')module.exports=Measurement;
