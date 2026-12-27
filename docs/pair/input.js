'use strict';
// All input is local. Columns and user-defined identifiers are always Map keys or array indices.
const PairInput=(()=>{
 const demand=(v,msg)=>{if(!v)throw Error(msg);};
 const maxRows=12000,maxCols=160,maxCells=500000;
 const size=(r,c)=>{
   demand(c<=maxCols&&r<=maxRows&&r*c<=maxCells,'请分批导入，每批最多 12,000 行、160 列、50 万个单元格');
 };
 const valid=s=>{
   demand(s.length<=20000&&!/[\x00-\x08\x0b\x0c\x0e-\x1f\ufffd]/.test(s),'单个值过长或存在控制字符，请检查 UTF-8 编码');
   return s.trim();
 };
 function header(list,minimum=3){
   const names=new Set();
   for(const key of list){
     demand(key&&key.length<=140&&!/[\n\r\t]/.test(key),'列名应为 1 至 140 个字符，不能含换行或制表符');
     demand(!names.has(key),'重复列名 '+key+'，请先给它们不同名称');
     names.add(key);
   }
   demand(list.length>=minimum,minimum===3?'至少需要方案、配对编号和指标三列，请检查分隔符':'至少需要两列，请检查分隔符');
 }
 function csv(s,separator,minimum=3){
   let token='',cells=[],headers=null,line=1,first=1,quoted=false,closed=false;
   const rows=[];
   function field(){
     cells.push(valid(token));token='';closed=false;
     size(0,cells.length);
   }
   function end(){
     field();
     if(cells.length>1||cells[0]){
       if(!headers){headers=cells;header(headers,minimum);}
       else{
         demand(cells.length===headers.length,'第 '+first+' 行有 '+cells.length+' 列，表头为 '+headers.length+' 列');
         rows.push({line:first,cells});size(rows.length,headers.length);
       }
     }
     cells=[];first=line+1;
   }
   for(let i=0;i<s.length;i++){
     const ch=s[i];
     if(quoted){
       if(ch==='"'){
         if(s[i+1]==='"'){token+='"';i++;}
         else{quoted=false;closed=true;}
       }else{
         if(ch==='\n'||ch==='\r'&&s[i+1]!=='\n')line++;
         token+=ch;
       }
     }else if(ch==='\n'||ch==='\r'){
       if(ch==='\r'&&s[i+1]==='\n')i++;
       end();line++;
     }else if(ch===separator)field();
     else if(closed){demand(ch===' ','第 '+line+' 行引号后有多余字符');}
     else if(ch==='"'){
       demand(token.trim()==='','第 '+line+' 行引号位置有误');quoted=true;token='';
     }else token+=ch;
   }
   demand(!quoted,'第 '+first+' 行引号未闭合');
   end();
   return {headers,rows,format:separator==='\t'?'TSV':'CSV',unit:'行'};
 }
 // JSON.parse normally keeps the last value of a repeated property. Refuse
 // those objects before parsing to avoid silently changing run identifiers.
 function jsonValue(s,line){
   const stack=[];
   try{
     for(const m of s.matchAll(/"(?:[^"\\]|\\.)*"(\s*:)?|[{}]/g)){
       if(m[0]==='{'){stack.push(new Set());demand(stack.length<=12,'对象层级过深');}
       else if(m[0]==='}')stack.pop();
       else if(m[1]&&stack.length){
         const k=JSON.parse(m[0].slice(0,-m[1].length)),seen=stack.at(-1);
         demand(!seen.has(k),'同一对象有重复字段 '+k.slice(0,80));seen.add(k);
       }
     }
     return JSON.parse(s);
   }catch(e){throw Error('第 '+line+' 行 JSON '+(e instanceof SyntaxError?'格式错误':e.message));}
 }
 function json(s){
   const array=s.trimStart().startsWith('[');
   const blobs=[],names=new Set();
   function add(obj,line){
     const fields=new Map();
     const walk=(o,prefix)=>{
       demand(o&&typeof o==='object'&&!Array.isArray(o),'第 '+line+' 条记录需要键值对象，数组请先展开为行');
       for(const [k,v] of Object.entries(o)){
         const key=prefix+valid(k);demand(k.trim()&&key.length<=140,'JSON 字段名过长或为空');
         if(v!==null&&typeof v==='object'){walk(v,key+'.');continue;}
         if(typeof v==='number')demand(Number.isFinite(v)&&(!Number.isInteger(v)||Number.isSafeInteger(v)),'第 '+line+' 条记录的数值越界，请将长编号存为字符串');
         demand(!fields.has(key),'字段路径重复 '+key);
         fields.set(key,v==null?'':valid(String(v)));names.add(key);
         size(blobs.length+1,names.size);
       }
     };
     walk(obj,'');blobs.push({line,fields});size(blobs.length,names.size);
   }
   if(array){
     const list=jsonValue(s,1);size(list.length,0);
     list.forEach((item,i)=>add(item,i+1));
   }else{
     let at=0;
     for(const row of s.split(/\r\n?|\n/)){
       at++;if(row.trim())add(jsonValue(row,at),at);
     }
   }
   const headers=[...names];header(headers);
   return {headers,rows:blobs.map(({line,fields})=>({line,cells:headers.map(k=>fields.get(k)??'')})),
     format:array?'JSON':'JSONL',unit:array?'条':'行'};
 }
 function parse(source,format='auto',tableOnly=false){
   demand(typeof source==='string'&&source.trim(),tableOnly?'请提供带表头的记录':'请提供实验记录');
   demand(source.length<=6000000,'请分批导入不超过 600 万字符的文本');
   const s=source.replace(/^\ufeff/,'');
   let fmt=format;
   if(fmt==='auto'){
     const start=s.trimStart();
     if(!tableOnly&&/^[{[]/.test(start))fmt='json';
     else{
       let quote=false;fmt='csv';
       for(const c of start){
         if(c==='"')quote=!quote;
         if(!quote&&c==='\t'){fmt='tsv';break;}
         if(!quote&&(c==='\r'||c==='\n'))break;
       }
     }
   }
   demand(['csv','tsv','json','jsonl'].includes(fmt),'请选择 CSV、TSV、JSONL 或 JSON 数组');
   demand(!tableOnly||['csv','tsv'].includes(fmt),'请选择 CSV 或 TSV');
   const data=fmt.startsWith('json')?json(s):csv(s,fmt==='tsv'?'\t':',',tableOnly?2:3);
   demand(data.headers&&data.rows.length,'请保留表头和至少一行数据');
   return data;
 }
 const numeric=/^[+-]?(?:[0-9]+(?:\.[0-9]*)?|\.[0-9]+)(?:e[+-]?\d+)?$/i;
 function measure(s){
   const percent=s.endsWith('%');
   const part=percent?s.slice(0,-1).trimEnd():s;
   const x=Number(part);
   if(!numeric.test(part)||!Number.isFinite(x)||Math.abs(x)>1e100||x!==0&&Math.abs(x)<1e-100||
      x===0&&/[1-9]/.test(part.split(/[eE]/)[0]))return null;
   return {x,percent};
 }
 const values=(data,id)=>Array.from(new Set(data.rows.map(r=>r.cells[id]).filter(Boolean)));
 const accepted=['finished','completed','success','succeeded','done','ok','成功','已完成','完成'];
 const lowerIsBetter=s=>/loss|mse|mae|wer|cer$|latency|error|耗时|用时|损失|错误率|误差|延迟/i.test(s);
 const leaf=h=>h.trim().split(/[./]/).at(-1).toLowerCase().replace(/[ _-]/g,'');
 function suggest(data){
   const cols=data.headers.map(leaf);
   const pick=(words,avoid=[])=>words.map(w=>cols.indexOf(w)).find(i=>i>=0&&!avoid.includes(i))??-1;
   const status=pick(['status','state','runstatus','状态','运行状态']);
   let method=pick(['method','variant','approach','algorithm','model','group','treatment','modelname','name','方案','方法','组别','模型','实验组','条件']);
   const k=pick(['seed','randomseed','case','pair','pairid','subject','sample','id','fold','随机种子','种子','被试','样本','样本编号','编号','配对编号']);
   if(method<0)method=cols.findIndex((_,i)=>i!==k&&i!==status);
   const avoid=[status,method,k];
   let metric=pick(['accuracy','acc','f1','score','iou','miou','auc','loss','rmse','mae','latency','value','指标','准确率','精度','分数','得分','耗时','误差','损失'],avoid);
   if(metric<0){
     metric=data.headers.findLastIndex((_,i)=>!avoid.includes(i)&&data.rows.slice(0,200).some(r=>measure(r.cells[i])));
     if(metric<0)metric=cols.findIndex((_,i)=>!avoid.includes(i));
   }
   const valuesHere=values(data,method);
   const left=valuesHere.find(x=>/^(baseline|control|基线|对照组?)$/i.test(x))||valuesHere[0]||'';
   const right=valuesHere.find(x=>x!==left)||'';
   const keys=k>=0?[k]:[];
   const controls=cols.flatMap((name,i)=>![method,status,k,metric].includes(i)&&
      /^(data|dataset|split|version|task|fold|budget|epochs?|step|steps|evalsplit|batchsize|lr|model|backbone|datasetversion|数据集|划分|子集|任务|预算|轮数|批大小|学习率|骨干|模型|版本)$/.test(name)?[i]:[]);
   const ok=status<0?[]:values(data,status).filter(x=>accepted.includes(x.toLowerCase()));
   return {method,metric,status,ok,left,right,keys,controls,lower:lowerIsBetter(data.headers[metric]||'')};
 }
 const table=(source,format='auto')=>parse(source,format,true);
 return {parse,table,measure,suggest,values,lowerIsBetter,accepted};
})();
if(typeof module!=='undefined')module.exports=PairInput;
