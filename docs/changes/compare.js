'use strict';
const ChangeSet=(()=>{
 const X=typeof module!=='undefined'?require('./workbook.js'):ExamSheet;
 const {fail}=X;
 const titles={
   number:['序号','序','编号序','no','row','rowno','index','#'],
   code:['课程代码','课程号','课号','课程编码','课程编号','courseid','coursecode','course#','modulecode','code'],
   course:['课程','考试课程','课程名称','科目','考试科目','课程名','科目名称','course','coursetitle','subject','coursename','exam'],
   section:['教学班','教学班号','教学班名称','班级','考试班级','班级名称','班号','上课班级','选课班号','班别','班级编号','section','class','classname','classid','cohort'],
   date:['日期','考试日期','考试日','date','examdate','day'],
   time:['考试时间','时间','考试时段','考试节次','时间段','节次','开考时间','开始时间','start','time','examtime','timeslot','slot'],
   room:['地点','考试地点','考试教室','教室','考场','考场号','考场安排','考场地点','venue','hall','room','location','examroom','examvenue'],
   campus:['校区','考试校区','campus','site'],
   building:['教学楼','考试楼栋','楼栋','building'],
   teacher:['任课老师','授课教师','任课教师','教师','teacher','instructor'],
   remark:['考试说明','备注','说明','note','notes','remark','remarks']
 };
 const short=s=>s.normalize('NFKC').trim().toLowerCase().replace(/[\s_()：:.-]/g,'');
 const alias=new Map(Object.entries(titles).flatMap(([kind,names])=>names.map(s=>[short(s),kind])));
 const type=s=>alias.get(short(s));
 const width=s=>[...s].slice(0,90).join('');
 function header(raw){
   let winner=0,top=-1;
   raw.rows.slice(0,24).forEach(({cells},i)=>{
     if(i>=raw.rows.length-1)return;
     const cols=cells.filter(Boolean);
     const distinct=new Set(cols.map(short));
     const known=new Set(cols.map(type).filter(Boolean));
     const value=known.size*20+Math.min(8,distinct.size)+(cols.length>1?4:0);
     if(value>top){top=value;winner=i;}
   });
   return winner;
 }
 function suggest(left,right){
   const fields=left.names.map((name,x)=>({x,y:-1,role:'skip',kind:type(name)||''}));
   const used=new Set();
   function match(by){
     for(const field of fields){
       if(field.y>=0)continue;
       const key=by(left.names[field.x]);
       if(!key)continue;
       const matches=right.names.flatMap((name,y)=>!used.has(y)&&by(name)===key?[y]:[]);
       if(matches.length!==1||left.names.filter(s=>by(s)===key).length!==1)continue;
       field.y=matches[0];used.add(field.y);
       field.role=field.kind==='number'?'skip':'check';
     }
   }
   match(s=>/^\[[A-Z]+\]$/.test(s)?'':short(s));
   match(type);
   const have=k=>fields.find(f=>f.kind===k&&f.y!==-1);
   const first=have('code')||have('course')||fields.find(f=>f.role==='check'&&!['date','time','room','campus','building','teacher','remark'].includes(f.kind));
   if(first){
     first.role='key';
     const extra=have('section');
     if(extra&&fields.some(f=>f!==first&&f!==extra&&f.role==='check'))extra.role='key';
   }
   return fields;
 }
 function validate(left,right,fields){
   if(!Array.isArray(fields)||fields.length!==left.names.length)fail('map');
   const used=new Set();
   for(const [j,f] of fields.entries()){
     if(!f||f.x!==j||!['key','check','skip'].includes(f.role))fail('map');
     if(f.role==='skip')continue;
     if(!Number.isInteger(f.y)||f.y<0||f.y>=right.names.length)fail('map');
     if(used.has(f.y))fail('reuse');
     used.add(f.y);
   }
   if(!fields.some(f=>f.role==='key'))fail('key');
   if(!fields.some(f=>f.role==='check'))fail('check');
 }
 function tidy(value,loose){
   const s=value.trim();
   return loose?s.replace(/[！-～]/g,c=>String.fromCharCode(c.charCodeAt(0)-65248)).replace(/\s+/gu,' '):s;
 }
 function diff(left,right,fields,loose=false,decisions=[]){
   validate(left,right,fields);
   const active=fields.filter(f=>f.role!=='skip'),keys=active.filter(f=>f.role==='key'),checks=active.filter(f=>f.role==='check');
   const groups=new Map();
   const assigned=new Map();
   function read(t,dir){
     for(const row of t.rows){
       const key=keys.map(f=>tidy(row.values[f[dir]],loose));
       const missing=key.some(v=>!v);
       // Missing keys are grouped for review only. They never pair implicitly.
       const id=missing?'?':JSON.stringify(key);
       if(!groups.has(id))groups.set(id,{id,x:[],y:[],missing,issue:false});
       const g=groups.get(id);
       if(active.some(f=>row.bad.includes(f[dir])))g.issue=true;
       g[dir].push(row);
       assigned.set(dir+row.line,{row,g});
     }
   }
   read(left,'x');read(right,'y');
   const entries=[];
   const groupsWithPairing=new Map();
   let next=0;
   function emit(g,x,y,manual=false,review=''){
     const one=x[0],two=y[0];
     const changed=review||!one||!two?[]:checks.filter(f=>tidy(one.values[f.x],loose)!==tidy(two.values[f.y],loose));
     const kind=review?'review':!one?'added':!two?'removed':changed.length?'changed':'same';
     entries.push({id:next++,parent:g.id,kind,x,y,manual,changed,review});
   }
   const uncertain=g=>g.issue||g.missing||g.x.length>1||g.y.length>1;
   if(!Array.isArray(decisions)||decisions.length>left.rows.length+right.rows.length)fail('decision');
   const used=new Set();
   for(const d of decisions){
     if(!d||!Number.isInteger(d.x)||!Number.isInteger(d.y)||d.x<0||d.y<0||!d.x&&!d.y)fail('decision');
     const a=d.x?assigned.get('x'+d.x):null,b=d.y?assigned.get('y'+d.y):null;
     if(d.x&&!a||d.y&&!b||a&&b&&a.g!==b.g||a&&used.has(a.row)||b&&used.has(b.row))fail('decision');
     const g=(a||b).g;
     if(g.issue||!uncertain(g))fail('decision');
     if(a)used.add(a.row);
     if(b)used.add(b.row);
     if(!groupsWithPairing.has(g))groupsWithPairing.set(g,[]);
     groupsWithPairing.get(g).push([a?[a.row]:[],b?[b.row]:[]]);
   }
   for(const g of groups.values()){
     if(uncertain(g)){
       const x=g.x.filter(r=>!used.has(r)),y=g.y.filter(r=>!used.has(r));
       if(x.length||y.length)emit(g,x,y,false,g.issue?'cell':g.missing?'missing':'repeated');
       for(const [a,b] of groupsWithPairing.get(g)||[])emit(g,a,b,true);
     }else emit(g,g.x,g.y);
   }
   const rank={changed:0,review:1,added:2,removed:3,same:4};
   entries.sort((a,b)=>rank[a.kind]-rank[b.kind]||a.id-b.id);
   const totals={changed:0,review:0,added:0,removed:0,same:0};
   for(const e of entries)totals[e.kind]++;
   return {entries,totals,keys,checks,active};
 }
 function find(result,kind,q){
   const terms=tidy(q,true).toLowerCase().split(/\s+/).filter(Boolean);
   return result.entries.filter(e=>{
     if(kind==='diff'?e.kind==='same':kind!=='all'&&kind!==e.kind)return false;
     if(!terms.length)return true;
     return ['x','y'].some(k=>e[k].some(row=>{
       const text=result.active.map(f=>tidy(row.values[f[k]],true).toLowerCase()).join(' ');
       return terms.every(t=>text.includes(t));
     }));
   });
 }
 function cell(v){
   const raw=String(v??'');
   const s=/^[\p{White_Space}\p{Cf}]*[=+\-@＝＋－＠]/u.test(raw)?"'"+raw:raw;
   return '"'+s.replaceAll('"','""')+'"';
 }
 function csv(entries,left,right,result,english=false){
   const row=(...a)=>a.map(cell).join(',');
   const change=english?{review:'Review',added:'Added',removed:'Removed',same:'Same',changed:'Changed'}:{review:'待核对',added:'新增',removed:'移除',same:'未变',changed:'有改动'};
   const order=english?['Status','Matched by','Old row','New row','Changed fields']:['类别','核对方式','原行号','新行号','变化字段'];
   const titles=result.active.flatMap(f=>[(english?'Old · ':'原 · ')+left.names[f.x],(english?'New · ':'新 · ')+right.names[f.y]]);
   const lines=[row(...order,...titles)];
   for(const e of entries){
     const how=e.manual?(english?'Manual':'手动'):e.review?(english?'Unresolved':'未对齐'):(english?'Key':'按列匹配');
     const append=(x,y)=>lines.push(row(change[e.kind],how,x?.line,y?.line,e.changed.map(f=>left.names[f.x]).join(' / '),
       ...result.active.flatMap(f=>[x?.values[f.x],y?.values[f.y]])));
     if(e.review){
       for(const r of e.x)append(r,null);
       for(const r of e.y)append(null,r);
     }else append(e.x[0],e.y[0]);
   }
   return '\ufeff'+lines.join('\r\n')+'\r\n';
 }
 return {header,short,type,width,suggest,validate,tidy,diff,find,csv};
})();
if(typeof module!=='undefined')module.exports=ChangeSet;
