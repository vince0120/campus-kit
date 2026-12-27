'use strict';
const CreditFiles=((M,Input)=>{
 const {show}=M;
 const check=(value,msg)=>{if(!value)throw Error(msg);};
 const titles=['课号','课程名','学分','状态','可计模块','锁定模块','纳入拟选'];
 const aliases=[
   ['课程代码','课程号','课程编号','code','coursecode'],
   ['课程名称','课程','name','coursename'],
   ['课程学分','credit','credits'],
   ['修读状态','课程状态','status'],
   ['模块','课程模块','modules'],
   ['指定模块','lock'],['计入拟选','chosen']
 ];
 const status=new Map([
   ['已通过','pass'],['通过','pass'],['合格','pass'],['pass','pass'],['passed','pass'],
   ['在修','active'],['修读中','active'],['active','active'],['inprogress','active'],
   ['拟选','plan'],['计划','plan'],['plan','plan'],['planned','plan'],
   ['不及格','fail'],['未通过','fail'],['fail','fail'],['failed','fail'],
   ['不计入','skip'],['免计','skip'],['skip','skip'],['excluded','skip']
 ]);
 const rank={pass:4,active:3,plan:2,fail:1,skip:0};
 const key=s=>M.canonical(s).replace(/[ _-]/g,'');
 function parse(p,source,append=true){
   check(typeof source==='string'&&source.length<=1500000,'请将课程表控制在 150 万字符内');
   const data=Input.parse(source);
   check(['CSV','TSV'].includes(data.format),'请导入含表头的 CSV 或制表符分隔表格');
   const header=data.headers.map(key);
   const ids=titles.map((title,i)=>{
     const choices=new Set([title,...aliases[i]]);
     const found=header.flatMap((s,j)=>choices.has(s)?[j]:[]);
     check(found.length<=1,'发现多个“'+title+'”列，请只保留一列');
     check(i>=4||found.length,'缺少“'+title+'”列');
     return found[0]??-1;
   });
   const modules=new Map(p.modules.filter(m=>m.kind!=='union').map(m=>[M.canonical(m.name),m.id]));
   const one=new Set(p.modules.filter(m=>m.kind==='one').map(m=>m.id));
   const resolve=s=>{
     const id=modules.get(M.canonical(s.trim()));
     check(id,'找不到可直接计入的模块“'+s.slice(0,60)+'”，请先设置该模块');return id;
   };
   const items=new Map((append?p.courses:[]).map(x=>[x.code,x]));
   const repeated=new Set();
   let loaded=0,updated=0;
   for(const row of data.rows){
     const fields=ids.map(i=>row.cells[i]??'');
     const [id,name,amount,raw,choices,locked,picked]=fields;
     try{
       const code=M.code(id),kind=status.get(key(raw));
       check(kind,'状态需明确为已通过、在修、拟选、未通过或不计入');
       check(name.trim()&&name.length<=72,'请检查课程名');
       const eligible=choices?[...new Set(choices.split(/[|、；;]/).map(resolve))]:[];
       const lock=locked?resolve(locked):'';
       check(!lock||one.has(lock)&&eligible.includes(lock),'锁定的模块必须在可计的单选归属中');
       const flag=key(picked);
       if(kind==='plan')check(['','是','否','1','0','yes','no','true','false'].includes(flag),'纳入拟选请填写是或否');
       const item={code,name,units:M.units(amount,9999),status:kind,eligible,lock,
         chosen:kind==='plan'&&!['否','0','no','false'].includes(flag)};
       if(items.has(code)){
         repeated.add(code);
         const prior=items.get(code);
         check(M.canonical(name)===M.canonical(prior.name)&&item.units===prior.units,'同课号的名称或学分有出入，请先核实');
         check(eligible.length===prior.eligible.length&&eligible.every(k=>prior.eligible.includes(k))&&prior.lock===lock,
           '同课号的可计模块或锁定归属不同，请先统一');
         check((kind==='skip')===(prior.status==='skip')&&!(kind==='plan'&&prior.status==='plan'&&prior.chosen!==item.chosen),
           '同课号的计入选择不一致，请先统一');
         if(rank[prior.status]>=rank[kind])continue;
         updated++;
       }else loaded++;
       items.set(code,item);
     }catch(err){throw Error('第 '+row.line+' 行 · '+err.message);}
   }
   return {p:M.validate({...p,courses:[...items.values()]}),loaded,updated,repeated:[...repeated],rows:data.rows.length,
     ignored:data.headers.filter((_,i)=>!ids.includes(i))};
 }
 function cell(v){
   if(typeof v==='number')return String(v);
   const s=String(v??'');
   return '"'+(/^[\s\u200b\ufeff]*[=+@\-＝＋＠－]/u.test(s)?"'":'')+s.replace(/"/g,'""')+'"';
 }
 function csv(p){
   const byId=new Map(p.modules.map(m=>[m.id,m.name]));
   const rows=[titles,...p.courses.map(x=>[x.code,x.name,x.units/100,M.statuses[x.status],x.eligible.map(i=>byId.get(i)).join('|'),
     x.lock?byId.get(x.lock):'',x.status==='plan'?x.chosen?'是':'否':''])];
   return '\ufeff'+rows.map(row=>row.map(cell).join(',')).join('\r\n')+'\r\n';
 }
 function serialize(p,rules=false){
   const clean=M.validate(p);
   if(rules)clean.courses=[];
   return JSON.stringify(clean,null,2);
 }
 function restore(raw){
   check(typeof raw==='string'&&raw.length<=2500000,'计划文件过大');
   let obj;
   try{obj=JSON.parse(raw.replace(/^\ufeff/,''));}catch{throw Error('无法解析计划 JSON，请检查文件');}
   return M.validate(obj);
 }
 function gap(item){
   return [item.need?show(item.need)+' 学分':'',item.fewer?item.fewer+' 门':''].filter(Boolean).join('、');
 }
 const line=t=>[show(t.units)+' 学分',t.count+' 门'].join(' / ');
 function report(z){
   const {p}=z;
   const byId=new Map(p.modules.map(m=>[m.id,m.name]));
   const lines=['CampusKit 学分盘点 · '+p.title,'',
     '仅供选课试算。学校培养方案和教务审核为准。推演假设所含在修和拟选课均能通过。',
     '总目标 '+show(p.target)+' 学分 / '+p.count+' 门。指定课号 '+(p.required.join('、')||'无')+'。',
     '每门课最多归入一项单选模块，可同时计入标记为可共享的模块。汇总和总分均按课号去重。'];
   if(z.similar.length)lines.push('同名不同课号，尚未合并，请核对 '+z.similar.map(x=>x.join(' / ')).join('、'));
   if(z.unclassified.length)lines.push('只计总分的候选课 '+z.unclassified.join('、'));
   for(const s of z.stages){
     lines.push('','【'+M.stages[s.level]+'】　'+show(s.total)+' 学分 / '+s.count+' 门',
       !s.defined?'尚未设置要求':s.ok?'输入的检查项均满足':'当前分配仍有未满足项');
     if(s.limited)lines.push('已达到搜索上限，仅列当前可行分配，其他分配可能更好。');
     if(s.need||s.fewer)lines.push('总量还差 '+gap(s));
     if(s.missing.length)lines.push('待完成课号 '+s.missing.join('、'));
     for(const g of s.groups){
       lines.push(g.m.name+'（'+M.kinds[g.m.kind]+'）　目标 '+line(g.m)+'，当前 '+line(g)+'，'+(g.ok?'满足':'差 '+gap(g)),
         '  '+(g.codes.join('、')||'没有计入课程')+(g.saved?'。已去重 '+g.saved+' 次，共 '+show(g.savedUnits)+' 学分':''));
     }
     if(s.moved.length)lines.push('相对上一种试算，归属变化 '+s.moved.map(x=>x.code+' '+byId.get(x.was)+' → '+byId.get(x.now)).join('、'));
   }
   lines.push('','【课程记录】');
   for(const row of p.courses){
     const opt=row.status==='plan'?(row.chosen?' · 纳入':' · 未勾选'):'';
     lines.push([row.code,row.name,show(row.units)+' 学分',M.statuses[row.status]+opt,
       row.eligible.length?row.eligible.map(i=>byId.get(i)).join('、'):'未指定模块',row.lock?'锁定 '+byId.get(row.lock):''].filter(Boolean).join('　'));
   }
   lines.push('','同一课号不重复计入总学分。异名同课、转学分、免修和替代关系须手工确认。','');
   return lines.join('\r\n');
 }
 return {parse,csv,serialize,restore,gap,report};
})(typeof module!=='undefined'?require('./model.js'):CreditPlan,typeof module!=='undefined'?require('../pair/input.js'):PairInput);
if(typeof module!=='undefined')module.exports=CreditFiles;
