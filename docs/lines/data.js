'use strict';
const LineData=(()=>{
 const CSV=typeof module==='undefined'?SplitInput:require('../split/input.js');
 const {read,check,fail}=CSV;
 const day=86400000;
 const title=(x,at=0)=>{
   const v=String(x).trim();
   check(v&&v.length<=88&&!/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069\ud800-\udfff]/u.test(v),'name',at);
   return v;
 };
 function decimal(raw,at){
   const t=raw.trim(),n=Number(t);
   check(/^[-+]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/.test(t)&&
     Number.isFinite(n)&&Math.abs(n)<=1e12&&(n===0?!/[1-9]/.test(t.split(/[Ee]/)[0]):Math.abs(n)>=1e-12),'number',at);
   return n;
 }
 function axis(raw,at){
   const x=raw.trim();
   if(/^\d{4}-\d{2}-\d{2}$/.test(x)){
     const n=Date.parse(x+'T00:00:00Z');
     check(Number.isFinite(n)&&new Date(n).toISOString().slice(0,10)===x,'date',at);
     return {x:n/day,date:true};
   }
   return {x:decimal(x,at),date:false};
 }
 const iso=x=>new Date(Math.round(x)*day).toISOString().slice(0,10);
 function guess(table){
   const {cols}=table;
   const first=(re,except=[],fallback=0)=>{
     const k=cols.findIndex((v,i)=>!except.includes(i)&&re.test(v));
     return k<0?fallback:k;
   };
   const x=first(/^(?:x|step|epoch|hour|time|date|day|year|global_step|时间|日期|小时|步数|轮次|年份)$/i);
   const group=first(/^(?:series|group|run|series_name|run_id|tag|method|model|station|组别|组|曲线|序列|站点|名称|方法|方案|实验)$/i,[x],-1);
   const y=first(/^(?:y|value|score|metric_value|结果|值|读数|数值|得分)$/i,[x,group],-1);
   const wide=cols.map((_,i)=>i).filter(i=>i!==x);
   const g=group<0?wide[0]:group;
   return {mode:group>=0&&y>=0?'long':'wide',x,group:g,y:y<0?wide.find(i=>i!==g)??-1:y,wide};
 }
 function choices(table,cfg){
   const col=i=>Number.isInteger(i)&&i>=0&&i<table.cols.length;
   check(col(cfg.x),'columnsMap');
   if(cfg.mode==='wide'){
     check(Array.isArray(cfg.wide)&&new Set(cfg.wide).size===cfg.wide.length&&
       cfg.wide.every(i=>col(i)&&i!==cfg.x),'columnsMap');
     return cfg.wide.map(i=>table.cols[i]);
   }
   check(cfg.mode==='long'&&col(cfg.y)&&col(cfg.group)&&new Set([cfg.x,cfg.y,cfg.group]).size===3,'columnsMap');
   const names=new Set();
   for(const row of table.data){
     names.add(title(row.cells[cfg.group],row.at));
     check(names.size<=160,'groups',row.at);
   }
   return [...names];
 }
 function parse(table,cfg=guess(table),only){
   const all=choices(table,cfg),names=only??all;
   check(Array.isArray(names)&&names.length>=1&&names.length<=12,'series');
   check(names.every(n=>all.includes(n))&&new Set(names).size===names.length,'columnsMap');
   const wide=cfg.mode==='wide';
   const groups=names.map(name=>({name,col:wide?table.cols.indexOf(name):cfg.y,points:[],keys:new Set()}));
   const byName=new Map(groups.map(g=>[g.name,g]));
   let date=null,percent=null,n=0,holes=0,open=Infinity,high=-Infinity,changed=false;
   const domain=new Set();
   for(const {cells,at} of table.data){
     const row=wide?groups:[byName.get(cells[cfg.group].trim())];
     if(!row[0])continue;
     const ax=axis(cells[cfg.x],at),x=ax.x;
     if(date===null)date=ax.date;
     check(ax.date===date,'mixX',at);
     domain.add(x);
     for(const g of row){
       check(!g.keys.has(x),'duplicate',at,g.name);
       g.keys.add(x);
       if(g.points.length&&g.points.at(-1).x>x)changed=true;
       const text=cells[g.col].trim();
       let y=null;
       if(!/^(?:|na|n\/a|null|nan|[-–—])$/i.test(text)){
         const pct=text.endsWith('%');
         if(percent===null)percent=pct;
         check(percent===pct,'units',at);
         y=decimal(pct?text.slice(0,-1):text,at);
         open=Math.min(open,y);high=Math.max(high,y);
       }else holes++;
       g.points.push({x,y,at});
       check(++n<=30000,'points',at);
     }
   }
   check(domain.size>=2,'axis');
   const xs=[...domain].sort((a,b)=>a-b);
   const series=[],empty=[],blankGroups=[];
   for(const g of groups){
     const {name,points}=g;
     points.sort((a,b)=>a.x-b.x);
     const segments=[];
     let line=null,missing=0,mn=Infinity,mx=-Infinity;
     for(const p of points){
       if(p.y===null){line=null;missing++;continue;}
       if(!line){line=[];segments.push(line);}
       line.push(p);
       mn=Math.min(mn,p.y);mx=Math.max(mx,p.y);
     }
     if(!segments.length){empty.push(name);blankGroups.push({name,points});continue;}
     const first=segments[0][0],last=segments.at(-1).at(-1);
     series.push({id:series.length,name,points,segments,missing,first,last,mn,mx,edge:last.x===xs.at(-1)});
   }
   check(series.length>0,'noValues');
   const stable=(lo,hi)=>lo===hi||(hi-lo)/Math.max(1e-10,Math.abs(lo),Math.abs(hi))>=1e-10;
   check(stable(xs[0],xs.at(-1))&&stable(open,high),'precision');
   return {xName:table.cols[cfg.x],yName:wide?'':table.cols[cfg.y],date,percent,xs,series,empty,blankGroups,
     low:open,high,holes,changed,n,unselected:all.length-names.length,wide};
 }
 function nearest(xs,x){
   let a=0,b=xs.length-1;
   while(a<b){const m=(a+b)>>1;if(xs[m]<x)a=m+1;else b=m;}
   return a>0&&x-xs[a-1]<=xs[a]-x?a-1:a;
 }
 function point(g,x){
   let lo=0,hi=g.points.length;
   while(lo<hi){const m=(lo+hi)>>1;if(g.points[m].x<x)lo=m+1;else hi=m;}
   return g.points[lo]?.x===x?g.points[lo]:null;
 }
 const label=(d,x)=>d.date?iso(x):String(x);
 const value=(d,y)=>y===null?'—':String(y)+(d.percent?'%':'');
 // Export a long table. Preserve an explicit empty value as an empty
 // record, and do not synthesize observations at other series' x positions.
 function csv(d){
   const rows=[['x','series','value']];
   for(const g of [...d.series,...d.blankGroups])for(const p of g.points){
     rows.push([d.date?iso(p.x):p.x,g.name,p.y===null?'':d.percent?value(d,p.y):p.y]);
   }
   const quote=x=>{
     if(typeof x==='number'||d.percent&&/^-?(?:\d+[.]?\d*|\.\d+)(?:[Ee][+-]?\d+)?%$/.test(x))return String(x);
     return CSV.csv([[x]]).trimEnd();
   };
   return rows.map(r=>r.map(quote).join(',')).join('\r\n')+'\r\n';
 }
 return {read,title,guess,choices,parse,iso,label,value,nearest,point,csv};
})();
if(typeof module==='object')module.exports=LineData;
