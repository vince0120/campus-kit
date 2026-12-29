'use strict';
/* Read local numeric sensor logs. Keep the original row numbers so the
   experiments can be checked against a spreadsheet without rewriting it. */
const SwingLog=(()=>{
 const limits={size:16*1024*1024,rows:160000,cols:48,cells:1800000};
 function guard(test,message,row=0){
   if(!test)throw Object.assign(new Error(message),{row});
 }
 const median=xs=>{
   if(!xs.length)return NaN;
   const sorted=xs.slice().sort((a,b)=>a-b),j=sorted.length>>1;
   return sorted.length%2?sorted[j]:(sorted[j-1]+sorted[j])/2;
 };
 function cells(line,sep,row){
   guard(line.length<8192,'width',row);
   const a=[];let quoted=false,done=false,s='';
   for(let i=0;i<=line.length;i++){
     const c=line[i];
     if(quoted){
       if(c==='"'){
         if(line[i+1]==='"'){s+='"';i++;}
         else {quoted=false;done=true;}
       }else if(c===undefined)guard(false,'quote',row);
       else s+=c;
     }else if(c===sep||c===undefined){
       a.push(s.trim());s='';done=false;
       guard(a.length<=limits.cols,'width',row);
     }else if(!s.trim()&&c==='"'&&!done){s='';quoted=true;}
     else{
       guard(c!=='"'&&(!done||c.trim()===''),'quote',row);
       s+=c;
     }
   }
   return a;
 }
 function number(s,comma){
   if(comma)s=s.replace(',','.');
   if(!/^[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?$/.test(s))return NaN;
   const x=Number(s);return Number.isFinite(x)&&Math.abs(x)<=1e23?x:NaN;
 }
 function parse(source){
   guard(typeof source==='string'&&source.length<=limits.size,'size');
   guard(!/^\s*(?:PK\x03\x04|\u00d0\u00cf)|[\0\ufffd]/u.test(source),'encoding');
   const lines=source.replace(/^\ufeff/,'').replace(/\r\n?/g,'\n').split('\n');
   guard(lines.length<=limits.rows+20,'size');
   const first=lines.findIndex(s=>s.trim());
   guard(first>=0,'data');
   const scores=[];
   for(const sep of ['\t',';',',']){
     try{
       const row=cells(lines[first],sep,first+1);
       if(row.length>=2)scores.push({sep,row});
     }catch{}
   }
   guard(scores.length,'format',first+1);
   const {sep,row}=scores[0];
   const comma=sep!==',',nc=row.length;
   guard(lines.length*nc<=limits.cells,'size');
   // A blank first reading in a headerless log still belongs to the data.
   // In particular, a missing initial timestamp must reach timed()'s check.
   const hasHeader=!row.some(val=>Number.isFinite(number(val,comma)))&&row.some(Boolean);
   const names=hasHeader?row.map(s=>s.replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/gu,'').slice(0,105)):row.map(()=>'');
   const cols=names.map(()=>[]),rows=[],counts=names.map(()=>0);
   const motion=names.length===15&&names.slice(0,7).join(',')==='t_s,time_source,media_time_s,requested_s,use,px_right,px_down'&&
     /^x_(?:m|px)$/.test(names[7])&&names[8]==='y'+names[7].slice(1);
   let estimated=0;
   for(let i=first+Number(hasHeader);i<lines.length;i++){
     if(!lines[i].trim())continue;
     const vals=cells(lines[i],sep,i+1);
     guard(vals.length===nc,'columns',i+1);
     if(motion&&vals[1]==='seek')estimated++;
     rows.push(i+1);guard(rows.length<=limits.rows,'size');
     for(let j=0;j<nc;j++){
       const x=number(vals[j],comma);
       if(Number.isFinite(x))counts[j]++;
       cols[j].push(x);
     }
   }
   const valid=counts.flatMap((n,i)=>n>=3?[i]:[]);
   guard(rows.length>=3&&valid.length>=2,'data');
   return {cols,rows,names,counts,valid,hasHeader,motion,estimated};
 }
 const absolute=s=>/\b(?:absolute|magnitude|norm)\b|绝对值|合加速度|总加速度|模长/i.test(s);
 function suggest(table){
   const {valid,names,cols}=table;
   if(table.motion&&[0,7,8].every(j=>valid.includes(j)))return {time:0,unit:'s',a:7,b:8,skip:true};
   const time=valid.find(j=>/time|时间|时刻|^t(?:\b|_)/i.test(names[j]))??valid[0];
   const h=names[time];
   const unit=/(?:\b|_)ms\b|毫秒/i.test(h)?'ms':/[µμ]s|(?:\b|_)us\b|微秒/i.test(h)?'us':
     /(?:\b|_)ns\b|纳秒/i.test(h)?'ns':'s';
   const candidates=valid.filter(i=>i!==time);
   const axes=candidates.filter(i=>!absolute(names[i])&&/gyro|陀螺|角速度|(?:linear )?acceleration|加速度/iu.test(names[i]));
   function spread(i){
     let lo=Infinity,hi=-Infinity;
     const xs=cols[i],subset=[];
     for(let k=0;k<xs.length;k+=Math.max(1,Math.floor(xs.length/1024))){
       if(Number.isFinite(xs[k]))subset.push(xs[k]);
     }
     if(!subset.length)return 0;
     subset.sort((a,b)=>a-b);
     lo=subset[Math.floor(.12*subset.length)];hi=subset[Math.floor(.88*subset.length)];
     return hi-lo;
   }
   const angle=candidates.find(i=>/^(?:angle\b|角度|摆角|theta\b|θ)/iu.test(names[i]));
   const a=angle??axes.sort((i,j)=>spread(j)-spread(i))[0]??candidates.find(i=>!absolute(names[i]))??candidates[0];
   const b=candidates.find(i=>i!==a&&absolute(names[i]))??
     (angle!==undefined?candidates.find(i=>i!==a&&/angular[_ ]velocity|角速度/iu.test(names[i])):undefined)??'abs';
   return {time,unit,a,b};
 }

 const scale={s:1,ms:1e3,us:1e6,ns:1e9};
 function timed(table,{time,unit,a,b,skip=true}){
   const {rows,names,cols,valid}=table;
   guard(Object.hasOwn(scale,unit),'unit');
   guard(valid.includes(time)&&valid.includes(a)&&time!==a,'source');
   guard(b==='abs'||b==='none'||(valid.includes(b)&&time!==b&&a!==b),'compare');
   const raw=cols[time],div=scale[unit];
   const origin=Math.abs(raw[0]/div)>100000?raw[0]:0;
   const t=raw.map(x=>(x-origin)/div);
   const steps=[];
   for(let i=0;i<t.length;i++){
     guard(Number.isFinite(t[i]),'time',rows[i]);
     if(i){
       guard(t[i]>t[i-1],'order',rows[i]);
       steps.push(t[i]-t[i-1]);
     }
   }
   const dt=median(steps);
   guard(dt>0&&dt<1e5&&t.at(-1)-t[0]<=1e9,'unit');
   const gapLimit=3.5*dt;
   const gaps=steps.flatMap((s,i)=>s>gapLimit?[{i,t:t[i],end:t[i+1],span:s}]:[]);
   const jitter=median(steps.map(x=>Math.abs(x-dt)))/dt;
   const omit=table.motion&&skip;
   const signal=i=>omit?cols[i].map((x,j)=>cols[4][j]===1?x:NaN):cols[i];
   const A=signal(a),B=b==='abs'?A.map(Math.abs):b==='none'?null:signal(b);
   const dropped=omit?cols[4].filter(v=>v!==1).length:0;
   return {t,A,B,rows,dt,gaps,gapLimit,jitter,origin,unit,names,a,b,time,dropped};
 }
 function segment(data,which='A',min=data.t[0],max=data.t.at(-1)){
   const {t,rows,dt,gapLimit}=data,y=data[which];
   guard(y&&['A','B'].includes(which),'source');
   guard(Number.isFinite(min)&&Number.isFinite(max)&&min<max,'range');
   const groups=[];
   let current=null,missing=0,total=0,count=0;
   for(let i=0;i<t.length;i++){
     if(t[i]<min||t[i]>max)continue;
     total++;
     if(!Number.isFinite(y[i])){missing++;current=null;continue;}
     if(i&&t[i]-t[i-1]>gapLimit)current=null;
     if(!current){current={start:i,end:i,t:[],y:[],rows:[],idx:groups.length};groups.push(current);}
     current.t.push(t[i]);current.y.push(y[i]);current.rows.push(rows[i]);current.end=i;
     count++;
   }
   return {groups,missing,total,count,dt};
 }
 return {limits,median,parse,number,suggest,absolute,timed,segment};
})();
if(typeof module==='object')module.exports=SwingLog;
