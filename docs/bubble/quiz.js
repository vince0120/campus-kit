'use strict';
const BubbleQuiz=(()=>{
 const options='ABCDE',choices=options+'-X';
 const reasons={single:'单选',empty:'可能空题',multiple:'多处涂黑',faint:'浅涂或擦痕',geometry:'位置存疑',manual:'手动作答'};
 const name=value=>value==='-'?'空题':value==='X'?'多涂无效':value||'待确认';
 const must=(x,msg)=>{if(!x)throw Error(msg);};
 function count(n){
   must(Number.isInteger(n)&&n>=1&&n<=60,'题数应为 1 至 60 的整数');
   return n;
 }
 function key(text){
   must(typeof text==='string'&&text.length<=3000,'参考答案内容过长');
   const s=text.normalize('NFKC').toUpperCase().trim();
   must(s,'请填写参考答案，暂不计分的题用 ? 占位');
   let result='';
   if(/\d/.test(s)){
     const token=/(\d{1,2})(?:\s*[-–—~至]\s*(\d{1,2}))?[\s.、):=]*([A-E?](?:[ \t]*[A-E?])*)/y;
     let i=0;
     while(i<s.length){
       token.lastIndex=i;
       const m=token.exec(s);
       must(m,'请核对第 '+(result.length+1)+' 题附近的编号，可用 1.A 2.B 或 1-5 ABCDE');
       const lo=Number(m[1]),hi=Number(m[2]||m[1]),value=m[3].replaceAll(/[ \t]/g,'');
       must(lo===result.length+1,'编号需要从 1 连续排列，下一题应为 '+(result.length+1));
       must(hi>=lo&&hi<=60&&value.length===hi-lo+1,'第 '+lo+' 题附近的编号与答案数量不符');
       result+=value;i=token.lastIndex;
       while(i<s.length&&/[\s,;、]/.test(s[i]))i++;
     }
   }else result=s.replace(/[\s,;、]/g,'');
   count(result.length);
   must(/^[A-E?]+$/.test(result),'每题只填 A 至 E 中的一项，暂不计分填 ?');
   must(/[A-E]/.test(result),'至少需要一道有参考答案的题');
   return result;
 }
 function start(n,scan){
   count(n);
   if(scan)must(Array.isArray(scan.rows)&&scan.rows.length>=n,'缺少识别结果，请重拍');
   return Array.from({length:n},(_,i)=>{
     const item=scan?.rows[i],detected=item?.reason==='single'?item.pick:null;
     if(item)must(Object.hasOwn(reasons,item.reason)&&(item.reason!=='single'||typeof detected==='string'&&/^[A-E]$/.test(detected)),
       '第 '+(i+1)+' 题识别结果有误');
     return {number:i+1,reason:item?.reason||'manual',detected,trace:item?.trace||'',choice:detected,edited:false};
   });
 }
 function choose(row,value){
   must(typeof value==='string'&&value.length===1&&choices.includes(value),'请选择 A 至 E、空题或多涂无效');
   return {...row,choice:value,edited:true};
 }
 function reset(row){
   return {...row,choice:row.detected,edited:false};
 }
 function grade(rows,answer){
   must(Array.isArray(rows),'请检查题目');
   count(rows.length);
   must(typeof answer==='string'&&answer.length===rows.length&&key(answer)===answer,'参考答案数量应与题数一致');
   const totals={right:0,wrong:0,blank:0,invalid:0,skip:0};
   const entries=rows.map((r,i)=>{
     must(r.number===i+1&&Object.hasOwn(reasons,r.reason),'请检查题目顺序');
     must(r.choice===null||typeof r.choice==='string'&&r.choice.length===1&&choices.includes(r.choice),'存在无效选项');
     const target=answer[i];
     if(target!=='?'){
       must(r.choice!==null,'请先确认第 '+(i+1)+' 题');
       must(r.edited===true||r.reason==='single'&&r.detected===r.choice,'请先核对第 '+(i+1)+' 题');
     }
     const status=target==='?'?'skip':r.choice==='-'?'blank':r.choice==='X'?'invalid':r.choice===target?'right':'wrong';
     totals[status]++;
     return {...r,target,status};
   });
   const graded=entries.length-totals.skip;
   const revisit=entries.filter(t=>!['right','skip'].includes(t.status));
   return {entries,graded,revisit,totals,percent:(100*totals.right/graded).toFixed(1)};
 }
 function retry(result,marks){
   const entries=result.revisit.map((r,i)=>({...r,number:i+1,original:r.number,reason:'manual',edited:true,choice:marks[i]}));
   must(entries.length>0&&entries.length===marks.length,'请核对重练题目');
   return grade(entries,entries.map(r=>r.target).join(''));
 }
 const outcome={right:'正确',wrong:'错误',blank:'空题',invalid:'多涂无效',skip:'不计分'};
 function csv(result,onlyMisses=false){
   const rows=onlyMisses?result.revisit:result.entries;
   const lines=rows.map(t=>[t.original||t.number,name(t.choice),t.target==='?'?'不计分':t.target,outcome[t.status],
     t.reason==='manual'?'手动':t.edited?'已核对':'单选识别',reasons[t.reason]].join(','));
   return '\uFEFF题号,作答,参考答案,结果,来源,原始状态\r\n'+lines.join('\r\n')+'\r\n';
 }
 return {options,choices,reasons,name,key,count,start,choose,reset,grade,retry,outcome,csv};
})();
if(typeof module!=='undefined')module.exports=BubbleQuiz;
