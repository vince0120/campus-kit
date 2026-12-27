'use strict';
const ShuttleRecords=((R,K,Cal,X)=>{
 const {check,fail}=R;
 const fields=[
   ['tag','线路','Route','班车','车次','线路名','line'],
   ['from','上车站','From','起点','始发站','出发站','origin'],
   ['to','下车站','To','终点','终点站','到达站','destination'],
   ['days','运行日','Days','星期','周几','运行星期','weekdays'],
   ['times','发车时间','Departures','时间','班次','发车','发车时刻','时刻','departure','time'],
   ['ride','车程分钟','Ride min','车程','运行分钟','分钟','行驶时间','ride','minutes','duration'],
   ['omit','停开日期','Skip','停开','停运日期','取消日期','omit','exclude'],
   ['add','加开日期','Add','加开','临时开行','include']
 ];
 const keys=fields.map(d=>d[0]);
 const label=(k,en)=>fields.find(f=>f[0]===k)[en?2:1];
 const header=v=>R.clean(v).toLowerCase().replace(/[\s_()（）/]/g,'');
 const alias=new Map(fields.flatMap(f=>f.map(v=>[header(v),f[0]])));
 function parse(raw){
   // Untrusted spreadsheet text stays plain. A cached formula can be stale.
   check(raw?.rows?.length&&raw.rows.length<=400,'rows');
   if(raw.notes?.formulas||raw.notes?.unread)fail('formula');
   let columns,first=-1;
   for(const [index,r] of raw.rows.slice(0,15).entries()){
     const m=r.cells.map(s=>alias.get(header(s)));
     if(keys.slice(0,6).every(k=>m.includes(k))){
       first=index;columns=m;break;
     }
   }
   check(first>=0&&raw.rows.length>first+1,'header');
   check(keys.every(k=>columns.filter(c=>c===k).length<=1),'columns');
   const shaped=X.layout(raw,first,true),rows=[];
   let inherited=0;
   for(const row of shaped.rows){
     const entry={};
     for(const k of keys){
       const i=columns.indexOf(k);
       check(!row.bad.includes(i),'formula',row.line);
       entry[k]=i<0?'':row.values[i];
       if(i>=0&&row.inherited.includes(i))inherited++;
     }
     if(!Object.values(entry).some(Boolean))continue;
     R.line(entry,row.line);
     rows.push(entry);
   }
   const schedule=R.table(rows);
   return {rows,schedule,inherited,hidden:(raw.notes?.hidden||0)+(raw.notes?.hiddenCols||0),
     ignored:shaped.names.filter((_,i)=>!columns[i]).length};
 }
 function text(raw){
   check(typeof raw==='string'&&raw.length>0&&raw.length<=300000,'size');
   let rec;try{rec=X.delimited(raw);}catch{fail('file');}
   return parse(rec);
 }
 const plainRow=(r)=>Object.fromEntries(keys.map(k=>[k,R.clean(r[k])]));
 const metaOf=meta=>({source:meta.source,start:meta.start,end:meta.end});
 function tsv(rows,en){
   const s=R.table(rows);
   return [keys.map(k=>label(k,en)).join('\t'),...s.items.map(v=>[
     v.tag,v.from,v.to,v.days||'-',v.times.map(K.time).join(' '),v.ride,v.omit.join(' '),v.add.join(' ')
   ].join('\t'))].join('\r\n');
 }
 // Schedule-only copies deliberately exclude the query, selected ride and buffers.
 function serialize(state,personal){
   const schedule=R.table(state.rows,state.meta);
   const out={format:'CK-Shuttle-1',demo:!!state.demo,rows:state.rows.map(plainRow),meta:metaOf(schedule.meta)};
   if(personal){
     R.options(state.trip,schedule);
     out.trip=tripOf(state.trip);
   }
   return JSON.stringify(out,null,2);
 }
 const params=['date','from','to','after','before','tomorrow','direct','walk','last','queue','change','early','delay'];
 function tripOf(src){return Object.fromEntries(params.map(k=>[k,src[k]]));}
 function restore(s){
   check(typeof s==='string'&&s.length<2000000,'size');
   let data;try{data=JSON.parse(s);}catch{fail('backup');}
   check(data?.format==='CK-Shuttle-1'&&typeof data.demo==='boolean'&&Array.isArray(data.rows)&&data.rows.length<=160&&
     data.meta&&['start','end','source'].every(k=>typeof data.meta[k]==='string'),'backup');
   check(data.rows.every(row=>row&&keys.every(k=>typeof row[k]==='string')),'backup');
   const rows=data.rows.map(plainRow),schedule=R.table(rows,data.meta);
   const result={rows,schedule,demo:data.demo,meta:metaOf(schedule.meta)};
   if(Object.hasOwn(data,'trip')){
     const trip=data.trip;
     check(trip&&params.every(k=>['direct','tomorrow'].includes(k)?typeof trip[k]==='boolean':
       ['string','number'].includes(typeof trip[k])),'backup');
     R.options(trip,schedule);
     result.trip=tripOf(trip);
   }
   return result;
 }
 function clock(m,en){return (m>=1440?(en?'D+'+Math.floor(m/1440)+' ':m>=2880?'后天 ':'次日 '):'')+K.time(m%1440);}
 function itinerary(p,q,en,demo){
   const t=(ch,eng)=>en?eng:ch,c=m=>clock(m,en),ride=r=>c(r.dep)+' '+r.tag+' · '+r.from+' → '+r.to+' '+c(r.arr);
   const lines=[
     (demo?t('【模拟班次】','[Sample] '):'')+q.date+' · '+t('校车计划','Shuttle plan')+' (UTC+8)',
     c(p.leave)+t(' 出门',' Leave')+' · '+t('步行 ','walk ')+q.walk+t(' 分钟',' min'),
     ride(p.a)
   ];
   if(p.b)lines.push(t('换乘步行 ','Transfer walk ')+q.change+t(' 分钟',' min')+' · '+t('换乘余量 ','spare ')+p.spare+t(' 分钟',' min'),ride(p.b));
   lines.push(c(p.arrive)+t(' 到目的地',' Arrive')+' · '+t('末段步行 ','final walk ')+q.last+t(' 分钟',' min'),
     t('每次提前 ','Be at each stop ')+q.queue+t(' 分钟到站，目标 ',' min early. Target ')+c(q.before)+t(' 前到，预留 ',' with ')+q.early+t(' 分钟',' min spare.'),
     t('按录入时刻推算，请出发前核对校方最新通知和乘车条件。','Based on entered times. Check the latest timetable and boarding rules.'));
   return lines.join('\n');
 }
 function calendar(p,q,en,demo,reminder){
   check(p&&p.ok&&!p.delay&&Number.isInteger(reminder)&&reminder>=0&&reminder<=120,'calendar');
   const prefix=demo?(en?'[Sample] ':'【模拟】'):'';
   const note=itinerary(p,q,en,demo),start=K.midnight(q.date);
   const event={title:prefix+(en?'Leave for ':'赶校车 · ')+p.a.tag+' → '+q.to,location:q.from,
     start:start+p.leave*60000,end:start+p.arrive*60000,reminder,note};
   return Cal.calendar([event]);
 }
 return {fields,keys,label,parse,text,tsv,serialize,restore,clock,params,itinerary,calendar};
})(...(typeof module!=='undefined'?[require('./routes.js'),require('../shared/common.js'),require('../shared/calendar.js'),require('../changes/workbook.js')]:
  [ShuttleRoutes,Kit,Calendar,ExamSheet]));
if(typeof module!=='undefined')module.exports=ShuttleRecords;
