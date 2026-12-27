'use strict';
const CiteScan=(()=>{
 const need=(ok,msg)=>{if(!ok)throw Error(msg);};
 const keyOK=s=>typeof s==='string'&&/^[^\s,\\%#{}"=()[\]\x00-\x1f]{1,200}$/u.test(s);
 const entriesLimit=12000,tokenLimit=50000;
 const formatOf=name=>/\.bib$/i.test(name)?'bib':/\.tex$/i.test(name)?'tex':null;
 const directives=/@([a-zA-Z][\w-]*)\s*([({])/y,identifier=/([a-zA-Z][a-zA-Z0-9_.:-]*)\s*=\s*/y;
 const command=/\\([A-Za-z@]+)\*?/y;
 const read=(re,source,pos)=>{re.lastIndex=pos;return re.exec(source);};
 const endLine=(s,i)=>{while(i<s.length&&s[i]!=='\n'&&s[i]!=='\r')i++;return i;};
 function spaces(s,i){
   while(i<s.length){
     if(s[i]==='%')i=endLine(s,i);
     else if(/\s/.test(s[i]))i++;
     else break;
   }
   return i;
 }
 // Inner braces in quoted BibTeX fields protect quotes. TeX comments apply
 // only to TeX arguments. Return the index immediately after a closing token.
 function block(s,i,tex=false){
   const open=s[i],close=open==='['?']':open==='"'?'"':open==='('?')':'}';
   let depth=0,nest=0;
   for(let j=i+1;j<s.length;j++){
     const ch=s[j];
     if(ch==='\\'){j++;continue;}
     if(tex&&ch==='%'){j=endLine(s,j)-1;continue;}
     if(!depth&&ch===close){if(nest){nest--;continue;}return j+1;}
     if(ch==='{')depth++;
     else if(ch==='}'&&depth)depth--;
     else if(!depth&&ch===open&&open!=='"')nest++;
   }
   throw Error('缺少 '+close+'，请检查分隔符是否配对');
 }
 function value(s,i){
   let out='',single=null,complex=false,count=0;
   for(;;){
     i=spaces(s,i);
     let end;
     if(s[i]==='{'||s[i]==='"'){
       end=block(s,i);
       out+=s.slice(i+1,end-1);single=[i+1,end-1];
     }else{
       end=i;while(end<s.length&&!/[\s#%,{}()"]/.test(s[end]))end++;
       need(end>i,'缺少字段值');
       const bare=s.slice(i,end);
       if(/^\d+$/.test(bare))out+=bare;else complex=true;
       single=null;
     }
     count++;i=spaces(s,end);
     if(s[i]!=='#')break;
     i++;
   }
   return {plain:complex?null:out.trim(),range:count===1?single:null,next:i};
 }
 function context(files){
   need(Array.isArray(files)&&files.length&&files.length<=60,'请选择 1 至 60 份 .bib 或 .tex 文件');
   const docs=[],names=new Set();let size=0;
   for(const item of files){
     const {name,source}=item||{};
     need(typeof name==='string'&&name.length<=140&&new TextEncoder().encode(name).length<=230&&formatOf(name)&&
       !/^[.]|[\\/:*?"<>|\x00-\x1f\u202a-\u202e]/.test(name.normalize('NFKC'))&&!/^(?:con|prn|aux|nul|com\d|lpt\d)\./i.test(name),'仅支持常规名称的 .bib 和 .tex 文件');
     const k=name.normalize('NFKC').toLowerCase();need(!names.has(k),'文件重名，导入前请改成不同的文件名');names.add(k);
     need(typeof source==='string'&&!/[\x00\ufffd]/.test(source),name+' 请转换为 UTF-8');
     size+=source.length;need(size<=8000000,'文本合计请控制在 800 万字符内');
     const starts=[0];for(const m of source.matchAll(/\r\n|[\r\n]/g))starts.push(m.index+m[0].length);
     const line=at=>{
       let lo=0,hi=starts.length;
       while(lo+1<hi){const mid=(lo+hi)>>1;if(starts[mid]<=at)lo=mid;else hi=mid;}
       return lo+1;
     };
     docs.push({name,source,id:docs.length,line,type:formatOf(name)});
   }
   need(docs.some(f=>f.type==='bib'),'至少需要一份 .bib 文献库');
   return {docs,entries:[],refs:[],warnings:[],wildcard:false};
 }
 function warn(c,f,at,text){
   if(c.warnings.length<300)c.warnings.push({file:f.id,line:f.line(at),text});
   else if(c.warnings.length===300)c.warnings.push({file:f.id,line:f.line(at),text:'仅显示前 300 条解析提醒，请分批核对'});
 }
 function references(c,f,a,b,cmd,parent=null){
   const raw=f.source.slice(a,b),text=f.type==='tex'?raw.replace(/%[^\r\n]*/g,m=>' '.repeat(m.length)):raw;
   for(const match of text.matchAll(/[^,]+/g)){
     const key=match[0].trim(),start=a+match.index+match[0].length-match[0].trimStart().length;
     if(key==='*'&&cmd==='nocite'){c.wildcard=true;continue;}
     if(!keyOK(key)||key==='*'||f.source.slice(start,start+key.length)!==key){
       warn(c,f,start,'含宏或非常规引用键，未纳入自动核对');continue;
     }
     if(c.refs.length>=tokenLimit)throw RangeError('引用次数超过 50000，请分章导入');
     c.refs.push({id:c.refs.length,start,end:start+key.length,file:f.id,line:f.line(start),key,cmd,parent});
   }
 }
 function bib(c,f){
   const s=f.source;
   let i=0;
   while(i<s.length){
     if(s[i]==='%'){i=endLine(s,i);continue;}
     const head=s[i]==='@'&&read(directives,s,i);
     if(!head){i++;continue;}
     const start=i,line=f.line(i),type=head[1].toLowerCase(),close=head[2]==='('?')':'}';
     i+=head[0].length;
     try{
       if(['comment','preamble','string'].includes(type)){
         i=block(s,i-1);continue;
       }
       i=spaces(s,i);const keyStart=i;
       while(i<s.length&&s[i]!==','&&s[i]!==close)i++;
       const key=s.slice(keyStart,i).trim();
       need(keyOK(key)&&key!=='*','引用键缺失或包含不支持的字符');
       need(c.entries.length<entriesLimit,'文献超过 12000 条，请分批导入');
       const entry={id:c.entries.length,file:f.id,start,line,type,key,keyStart,keyEnd:keyStart+key.length,fields:new Map()};
       while(s[i]===','){
         i=spaces(s,i+1);if(s[i]===close)break;
         const m=read(identifier,s,i);
         need(m,'无法解析字段，请检查逗号、等号和字段名');
         const field=m[1].toLowerCase(),v=value(s,i+m[0].length);
         if(entry.fields.has(field)){
           entry.ambiguous=true;
           warn(c,f,i,'重复字段 '+field+'，仅用第一项显示');
         }
         else entry.fields.set(field,v.plain);
         if(['crossref','xref','xdata','entryset','related'].includes(field)){
           if(v.range)references(c,f,v.range[0],v.range[1],field,entry.id);
           else warn(c,f,i,field+' 由字符串或宏生成，请手工核对关联键');
         }
         if(field==='ids')warn(c,f,i,'发现 BibLaTeX ids 别名，正文核对按显式键进行');
         if(v.plain===null&&['title','doi','author','year'].includes(field))warn(c,f,i,field+' 含未展开的字符串宏，未用于匹配');
         i=v.next;
       }
       need(s[i]===close,'缺少逗号或结尾的 '+close);
       entry.end=++i;c.entries.push(entry);
     }catch(err){throw Error(f.name+' 第 '+line+' 行（'+(f.line(i)===line?'条目开头':'请检查第 '+f.line(i)+' 行附近')+'）· '+err.message);}
   }
 }
 const cites=/^(?:[cC]ite(?:[tp]|alp|alt|author|year(?:par)?|title|num|url|date)?|[aA]utocite|[pP]arencite|[tT]extcite|[fF]ootcite(?:text)?|[sS]martcite|[sS]upercite|fullcite|footfullcite|nocite|onlinecite|[cC]ite[tp]s|[cC]ites|[pP]arencites|[tT]extcites|[fF]ootcites|[aA]utocites|[sS]martcites|[sS]upercites)$/;
 const literal=new Set(['verbatim','verbatim*','Verbatim','lstlisting','minted','comment','filecontents','filecontents*']);
 function tex(c,f){
   const s=f.source;
   let i=0;
   while(i<s.length){
     if(s[i]==='%'){i=endLine(s,i);continue;}
     if(s[i]!=='\\'){i++;continue;}
     const at=i,m=read(command,s,i);
     if(!m){i+=2;continue;}
     i+=m[0].length;const cmd=m[1];
     try{
       if(cmd==='verb'||cmd==='lstinline'){
         if(cmd==='lstinline')i=spaces(s,i);
         if(cmd==='lstinline'&&s[i]==='[')i=block(s,i,true);
         if(cmd==='lstinline'&&s[i]==='{'){i=block(s,i);continue;}
         const stop=endLine(s,i),end=s.indexOf(s[i],i+1);
         i=end<0||end>=stop?stop:end+1;continue;
       }
       if(cmd==='begin'||cmd==='end'){
         const a=spaces(s,i);
         if(s[a]!=='{')continue;
         const b=block(s,a,true),env=s.slice(a+1,b-1).trim();i=b;
         if(cmd==='end'){if(env==='document')break;continue;}
         if(!literal.has(env))continue;
         const tag='\\end{'+env+'}',end=s.indexOf(tag,i);
         if(end<0){warn(c,f,at,'未找到 '+tag+'，余下内容未扫描');return;}
         i=end+tag.length;continue;
       }
       if(!cites.test(cmd)){
         if(/cite/i.test(cmd)&&cmd!=='citestyle'&&cmd!=='citetext')warn(c,f,at,'未解析命令 \\'+cmd+'，请手工检查');
         continue;
       }
       let parsed=0;
       for(;;){
         let a=spaces(s,i);
         if(cmd.endsWith('s'))while(s[a]==='(')a=spaces(s,block(s,a,true));
         while(s[a]==='[')a=spaces(s,block(s,a,true));
         if(s[a]!=='{'){
           if(!parsed)warn(c,f,at,'未找到 '+cmd+' 的常规花括号参数');
           break;
         }
         const b=block(s,a,true);
         references(c,f,a+1,b-1,cmd);parsed++;i=b;
         if(!cmd.endsWith('s'))break;
       }
     }catch(err){
       if(err instanceof RangeError)throw err;
       warn(c,f,at,err.message+'，该命令之后未继续自动扫描');break;
     }
   }
 }
 function parse(files){
   const c=context(files);
   for(const f of c.docs)f.type==='bib'?bib(c,f):tex(c,f);
   return c;
 }
 return {parse,keyOK,formatOf};
})();
if(typeof module!=='undefined')module.exports=CiteScan;
