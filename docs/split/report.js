'use strict';
// The plan is a mapping only. No raw grouping fields or class labels are exported.
function createSplitReport(I){
 async function digest(text){
   const canonical=text.replace(/^\ufeff/,'').replace(/\r\n?/g,'\n');
   I.check(globalThis.crypto?.subtle,'crypto');
   const bytes=await globalThis.crypto.subtle.digest('SHA-256',new TextEncoder().encode(canonical));
   return Array.from(new Uint8Array(bytes),v=>v.toString(16).padStart(2,'0')).join('');
 }
 function entries(g,out){
   return g.rows.map((r,i)=>{
     const group=g.components[g.member[i]],split=out.side[i];
     const reason=split==='test'?'fixed-test':split==='hold'?'review-test-link':r.side===split?'kept':'regrouped';
     return {row:i+1,id:r.id,group:group.id,before:r.side,split,reason};
   });
 }
 function ensure(g,out,checked){
   I.check(out.ok,'noPlan');I.check(!g.impact.hold||checked,'review');
 }
 function recipe(g,out,source,pins,checked){
   ensure(g,out,checked);
   I.check(/^[0-9a-f]{64}$/.test(source.sha256)&&['\t',',',';'].includes(source.sep),'crypto');
   const {id,side,label,group,fold}=g.map;
   const pinned=Array.from(pins.entries(),([k,v])=>({group:g.components[k].id,split:v})).sort((a,b)=>I.collate(a.group,b.group));
   return {format:'campuskit-split/1',sha256:source.sha256,delimiter:source.sep,
     columns:{id,side,label,group,fold},policy:{target:out.target,prefer:out.prefer,pinned},
     counts:out.counts,changed:out.moved,exact:out.exact,rows:entries(g,out)};
 }
 function mapping(g,out,checked){
   ensure(g,out,checked);
   const cols=['row','id','group','before','split','reason'];
   return I.csv([cols,...entries(g,out).map(row=>cols.map(k=>row[k]))]);
 }
 function review(g){
   const cols=['row','id','component','current','links_train_val','links_test_other','component_rows'];
   const rows=[];
   for(const r of g.rows){
     const c=g.components[g.member[r.i]];
     if(c.crossed||c.conflict)rows.push([r.i+1,r.id,c.id,r.side,+c.crossed,+c.conflict,c.n]);
   }
   return I.csv([cols,...rows]);
 }
 function summary(g,out,en=false){
   const t=(zh,eg)=>en?eg:zh;
   const {cross,exposed,hold,fixed}=g.impact;
   const lines=[
     t('# 数据划分检查','# Split Check'),'',
     t('以下仅核对所选字段。同组表示记录可沿任一相同字段连续相连。','This check uses the selected fields. Rows connected by any chain of matching keys share a group.'),
     t('抽帧、重命名、同一场景或采集时间等关系需要另查。','Renamed copies, visual similarity, chronology and collection context need separate review.'),'',
     t('## 原划分','## Source split'),'',
     t('- 记录数 ','- Rows ')+g.rows.length,
     t('- 关联字段数 ','- Grouping columns ')+g.cols.length,
     t('- 关联字段中的空白单元格 ','- Blank grouping cells ')+g.blanks.reduce((a,b)=>a+b,0),
     t('- 合并后的来源组 ','- Connected groups ')+g.components.length,
     t('- 训练和验证共有组 ','- Groups shared by training and validation ')+cross,
     t('- 与训练同组的验证记录 ','- Validation rows linked to training ')+exposed+' / '+g.before.val,
     t('- 测试和其余集合共有组 ','- Test groups linked to other splits ')+fixed,''
   ];
   if(out&&out.ok){
     lines.push(t('## 备选方案','## Proposal'),'',
       t('- 目标验证占比 ','- Target validation share ')+out.target+'%',
       t('- 实际数量 ','- Proposed counts ')+['train','val','test','hold'].map(k=>k+' '+out.counts[k]).join(' · '),
       t('- 训练与验证之间的移动 ','- Rows changing train or validation assignment ')+out.moved,
       t('- 保留原测试行，其他同组行转待核对 ','- Original test rows fixed. Related rows held for review ')+hold,
       t('- 仅出现在一个可用组的类别 ','- Classes with one usable group ')+out.classes.filter(c=>c.support===1).length,
       t('- 有可用行但验证缺失的类别 ','- Available classes missing from validation ')+out.classes.filter(c=>c.all&&!c.nextVal).length,
       t('- 搜索方式 ','- Search method ')+(out.exact?t('枚举','exhaustive'):t('启发式，可能还有更好的方案','heuristic, other solutions may improve it')),
       t('- 优先项 ','- Preference ')+(out.prefer==='keep'?t('少改行','fewer moves'):t('类别覆盖和比例','class coverage and balance')),
       t('- 比例只统计训练和验证行，空白字段不连线。','- Ratios use only training and validation. Blank keys create no edges.'),'');
   }
   lines.push(t('划分变更后需要从头训练并记录新版本。已看过的测试结果仍需披露。','Retrain from scratch after a split change. Record a new version and disclose prior test access.'),'',
     'CampusKit · https://vince0120.github.io/campus-kit/split/');
   return lines.join('\n')+'\n';
 }
 // Rebuild from the current table and the saved controls, then compare
 // every assignment. A plan cannot replace the selected source columns.
 async function reopen(text,g,source,planner){
   I.check(typeof text==='string'&&text.length<64*1024*1024,'restore');
   let obj;
   try{obj=JSON.parse(text);}catch{I.fail('restore');}
   I.check(obj&&obj.format==='campuskit-split/1'&&Array.isArray(obj.rows)&&obj.policy,'restore');
   I.check(obj.delimiter===source.sep&&obj.sha256===await digest(source.text),'sourceMismatch');
   const c=obj.columns,m=g.map;
   I.check(c&&['id','side','label','fold'].every(k=>c[k]===m[k])&&Array.isArray(c.group)&&
     c.group.length===m.group.length&&c.group.every((k,i)=>k===m.group[i]),'mappingMismatch');
   const {target,prefer,pinned}=obj.policy,pins=new Map();
   I.check(Array.isArray(pinned)&&pinned.length<=g.free.length&&Number.isInteger(target)&&
     target>=1&&target<=50&&['balance','keep'].includes(prefer),'restore');
   const keys=new Map(g.free.map(c=>[c.id,c.i]));
   for(const p of pinned){
     I.check(p&&keys.has(p.group)&&!pins.has(keys.get(p.group))&&['train','val'].includes(p.split),'restore');
     pins.set(keys.get(p.group),p.split);
   }
   const out=planner.solve(g,{target,prefer,pins});
   I.check(out.ok&&obj.rows.length===g.rows.length&&obj.counts&&obj.exact===out.exact&&obj.changed===out.moved&&
     Object.keys(out.counts).every(k=>obj.counts[k]===out.counts[k]),'restore');
   entries(g,out).forEach((r,i)=>{
     const b=obj.rows[i];
     I.check(b&&Object.keys(r).every(k=>r[k]===b[k]),'destination',g.rows[i].at);
   });
   return {target,prefer,pins,out};
 }
 return {digest,entries,recipe,mapping,review,summary,reopen};
}
const SplitReport=createSplitReport(typeof module==='object'?require('./input'):SplitInput);
if(typeof module==='object')module.exports=SplitReport;
