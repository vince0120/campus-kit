'use strict';
// A group per file and one explicitly selected metric. File names never
// enter the chart or project, even as a fallback for unnamed runs.
const LineRuns=(()=>{
 const D=typeof module==='undefined'?LineData:require('./data.js');
 const ok=(value,key='runs')=>{if(!value)throw Error(key);};
 const axis=name=>name.toLowerCase().replace(/[\s_-]/g,'');
 function identify(table){
   const c=D.guess(table);
   const x=table.cols.findIndex(v=>/^(step|globalstep|epoch|iteration|stepnumber|迭代|步数|步|轮次|训练步数|步骤)$/.test(axis(v)));
   ok(x>=0,'steps');
   c.x=x;
   c.wide=table.cols.map((_,i)=>i).filter(i=>i!==x&&!/^(walltime|timestamp|walltimesec|timestampms|time)$/.test(axis(table.cols[i])));
   const list=D.choices(table,c);
   return {c,x:table.cols[x],names:list};
 }
 function common(tables){
   ok(tables.length>=2&&tables.length<=12);
   const files=tables.map(identify);
   ok(files.every(v=>axis(v.x)===axis(files[0].x)),'steps');
   const names=files[0].names.filter(v=>files.every(f=>f.names.includes(v)));
   ok(names.length,'common');
   return {files,names,x:files[0].x};
 }
 function combine(tables,metric,names){
   const group=common(tables);
   ok(group.names.includes(metric),'common');
   ok(names.length===tables.length&&new Set(names.map(v=>D.title(v))).size===names.length,'aliases');
   const data=[];
   for(let i=0;i<tables.length;i++){
     const {c}=group.files[i],name=names[i].trim(),table=tables[i];
     const index=c.mode==='wide'?table.cols.indexOf(metric):c.y;
     for(const record of table.data){
       if(c.mode==='long'&&record.cells[c.group].trim()!==metric)continue;
       data.push({at:record.at,cells:[record.cells[c.x],name,record.cells[index]]});
       ok(data.length<=30000,'points');
     }
   }
   const d=D.parse({cols:['step','series','value'],data});
   ok(d.series.length===names.length,'emptyRun');
   d.xName=group.x;d.yName=metric;
   return d;
 }
 return {common,combine};
})();
if(typeof module==='object')module.exports=LineRuns;
