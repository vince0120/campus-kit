'use strict';
const CreditPlan=(()=>{
 const schema='CampusKit/credits/1';
 const kinds={one:'单选归属',also:'可共享',union:'去重汇总'};
 const statuses={pass:'已通过',active:'在修',plan:'拟选',fail:'未通过',skip:'不计入'};
 const stages=['仅已通过','加上在修','再加拟选'];
 const check=(v,msg)=>{if(!v)throw Error(msg);};
 const integer=(v,a,b,msg)=>{check(Number.isSafeInteger(v)&&v>=a&&v<=b,msg);return v;};
 function units(x,limit=99999){
   const text=String(x).trim().normalize('NFKC');
   const parts=/^(\d{1,3})(?:\.(\d{1,2}))?$/.exec(text);
   check(parts,'学分应为非负数字，最多两位小数');
   return integer(Number(parts[1])*100+Number((parts[2]||'').padEnd(2,'0')),0,limit,'学分超出范围');
 }
 const show=n=>String(n/100);
 const name=(s,len=72)=>{
   check(typeof s==='string'&&s.trim()&&s.trim().length<=len&&!/[\x00-\x1f\u007f\u202a-\u202e\u2066-\u2069]/.test(s),'请检查名称或编号的长度与内容');
   return s.trim();
 };
 const code=s=>{
   const key=name(s,48).normalize('NFKC').toUpperCase().replace(/ +/g,' ');
   check(!/[,;、|]/.test(key)&&key.length<=48,'课号不能含逗号、分号或竖线');
   return key;
 };
 const canonical=s=>s.normalize('NFKC').toLowerCase();
 const array=(x,cap,msg)=>{check(Array.isArray(x)&&x.length<=cap,msg);return x;};
 const clean=(items,allowed,msg)=>{
   check(Array.isArray(items)&&items.length<=24&&items.every(v=>allowed.has(v)),msg);
   return [...new Set(items)];
 };
 function validate(raw){
   check(raw&&raw.schema===schema,'请打开学分盘点导出的计划或规则文件');
   const title=name(raw.title,45);
   const target=integer(raw.target,0,99999,'总学分规则有误'),count=integer(raw.count,0,500,'总门数应在 0–500 间');
   const required=[...new Set(array(raw.required,500,'必修课号最多 500 个').map(code))];
   const ids=new Set(),titles=new Set(),base=new Set(),one=new Set();
   const modules=array(raw.modules,24,'最多 24 个模块').map(m=>{
     check(m&&typeof m.id==='string'&&/^[A-Za-z0-9_-]{1,36}$/.test(m.id)&&!ids.has(m.id),'模块编号有误或重复');
     check(typeof m.kind==='string'&&Object.hasOwn(kinds,m.kind),'模块归属规则有误');
     const label=name(m.name,32),key=canonical(label);
     check(!titles.has(key)&&!/[|、;；]/.test(key),'模块名重复或含有分隔符');
     titles.add(key);ids.add(m.id);
     if(m.kind!=='union')base.add(m.id);
     if(m.kind==='one')one.add(m.id);
     const units=integer(m.units,0,99999,'模块学分有误'),count=integer(m.count,0,500,'模块门数有误');
     check(units||count,'模块至少需要一项学分或门数要求');
     return {id:m.id,name:label,units,count,kind:m.kind,members:m.members};
   });
   for(const m of modules){
     m.members=m.kind==='union'?clean(m.members,base,'汇总只能选择仍存在的普通模块'):[];
     if(m.kind==='union')check(m.members.length>=2,'请至少选两个子模块进行汇总');
   }
   const codes=new Set();
   const courses=array(raw.courses,500,'最多 500 条课程，请先合并同课号的重复记录').map(item=>{
     check(item&&typeof item==='object','课程记录有误');
     const key=code(item.code);
     check(!codes.has(key),'课号 '+key+' 重复，请核对是否重修或同名不同课');codes.add(key);
     const label=name(item.name),units=integer(item.units,0,9999,'单门学分应在 0 至 99.99 之间');
     check(typeof item.status==='string'&&Object.hasOwn(statuses,item.status),'请检查课程状态');
     const eligible=clean(item.eligible,base,'课程指定了不存在或不能直接归入的模块');
     const lock=item.lock??'';
     check(lock===''||one.has(lock)&&eligible.includes(lock),'锁定归属须在可选的单选模块中');
     check(item.status!=='plan'||typeof item.chosen==='boolean','请确认拟选课是否参与试算');
     return {code:key,name:label,units,status:item.status,eligible,lock,chosen:item.status==='plan'&&item.chosen};
   });
   return {schema,title,target,count,required,modules,courses};
 }
 const empty=(title='我的培养方案',target=0)=>validate({schema,title,target,count:0,required:[],modules:[],courses:[]});
 const included=(r,stage)=>r.status==='pass'||stage>=1&&r.status==='active'||stage>=2&&r.status==='plan'&&r.chosen;
 function example(){
   const p=empty('信息工程 · 虚构示例',1750);
   p.required=['CS101','M102','CS205'];
   p.modules=[
     ['base','专业基础','one',7,2],
     ['elect','专业选修','one',5.5,2],
     ['gen','人文通识','one',3,1],
     ['lab','实践能力','also',4,2],
     ['major','专业课合计','union',12.5,4,['base','elect','lab']]
   ].map(([id,name,kind,amount,count,members=[]])=>({id,name,kind,units:units(amount),count,members}));
   p.courses=[
     ['CS101','程序设计',4,'pass',['base','lab']],
     ['M102','离散数学',3,'pass',['base']],
     ['CS202','数据结构',3,'pass',['base','elect']],
     ['GE108','科学史',1.5,'pass',['gen']],
     ['PE101','体育',1,'pass',[]],
     ['CS205','系统实验',2.5,'active',['elect','lab']],
     ['GE203','技术写作',1.5,'plan',['gen'],false],
     ['IN203','企业实践',2.5,'plan',['elect','lab']],
     ['GE205','艺术欣赏',2,'plan',['gen'],false],
     ['M103','概率论',3,'fail',['base']]
   ].map(([code,name,amount,status,eligible,chosen=true])=>({code,name,units:units(amount),status,eligible,chosen,lock:''}));
   return validate(p);
 }
 return {schema,kinds,statuses,stages,units,show,canonical,code,validate,empty,included,example};
})();
if(typeof module!=='undefined')module.exports=CreditPlan;
