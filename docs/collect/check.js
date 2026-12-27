'use strict';
const Collect = (() => {
 const norm=v=>String(v).normalize('NFKC').trim().toLowerCase();
 const key=v=>norm(v).replace(/\s+/gu,'');
 const clean=v=>v.trim().replace(/^"(.*)"$/u,'$1').trim();
 const lines=v=>v.replace(/^\uFEFF/,'').split(/\r?\n/).map(s=>s.trim()).filter(Boolean);
 const labelRx=/^[\p{L}\p{N}_·.\- ]{1,36}$/u;
 const idRx=/^(?=[A-Za-z0-9]*\d)[A-Za-z0-9]{1,30}$/;
 function roster(text) {
   const rows=lines(text), people=[], seen=new Set();
   if(!rows.length||rows.length>501)throw Error('请填写 1–500 位同学的学号和姓名');
   for(let i=0;i<rows.length;i++){
     const row=rows[i].normalize('NFKC');
     const pair=row.split(row.includes('\t')?/\t/:row.includes(',')?/,/:/\s+/).map(clean);
     if(pair.length!==2) throw Error('名单第 '+(i+1)+' 行需两列。姓名含空格时用制表符或逗号分隔');
     if(!i && pair.some(x=>/^(学号|student[ _]?id|id)$/i.test(x))&&pair.some(x=>/^(姓名|name|student[ _]?name)$/i.test(x)))continue;
     if(!idRx.test(pair[0])&&idRx.test(pair[1]))pair.reverse();
     const [id,name]=pair;
     if(!idRx.test(id)||!labelRx.test(name)||!/\p{L}/u.test(name)||/^[=+.\-]/u.test(name))throw Error('请检查名单第 '+(i+1)+' 行。学号使用字母和数字，姓名不可为空');
     if(seen.has(key(id)))throw Error('名单学号重复 · '+id);
     seen.add(key(id)); people.push({id,name});
   }
   if(!people.length||people.length>500)throw Error('名单应有 1–500 人');
   return people;
 }
 const allowed='pdf doc docx ppt pptx xls xlsx txt md csv rtf odt odp ods jpg jpeg png webp heic tif tiff mp3 m4a wav mp4 mov mkv avi zip rar 7z tar gz'.split(' ');
 function rules(text){
   const rows=lines(text),seen=new Set();
   if(!rows.length||rows.length>8)throw Error('请写 1–8 项必交材料');
   return rows.map((row,i)=>{
     const [title,...ext]=row.normalize('NFKC').split(/[\s,、/，|]+/);
     if(!labelRx.test(title)||/^[=+.\-]/.test(title)||!ext.length||seen.has(key(title)))throw Error('材料第 '+(i+1)+' 行需不同的项目名和后缀，如 报告 pdf docx');
     const types=Array.from(new Set(ext.map(x=>norm(x).replace(/^\./,''))));
     if(types.some(x=>!allowed.includes(x)))throw Error('材料第 '+(i+1)+' 行包含不支持的后缀，点使用说明查看列表');
     seen.add(key(title));return {title,types};
   });
 }
 function fileNames(s){
   return lines(s).map(row=>{const name=clean(row).split(/[\\\/]/).pop(); if(!name||name.length>320)throw Error('请检查文件名，每行填写一个完整文件名');return {name};});
 }
 function inspect(file,people,items){
   const name=norm(file.name),dot=name.lastIndexOf('.'),ext=dot>0?name.slice(dot+1):'';
   const stem=dot>0?name.slice(0,dot):name;
   const tokens=new Set(stem.match(/[a-z0-9]+/g)||[]);
   const ids=[],names=[], compact=key(stem);
   people.forEach((p,i)=>{
     if(tokens.has(key(p.id)))ids.push(i);
     const n=key(p.name);
     if(compact.includes(n)){
       const at=compact.indexOf(n);
       const shortHead=/^[a-z]/.test(n)&&/[a-z]/.test(compact[at-1]||'');
       const shortTail=/[a-z]$/.test(n)&&/[a-z]/.test(compact[at+n.length]||'');
       if(!shortHead&&!shortTail)names.push(i);
     }
   });
   const choices=items.flatMap((r,i)=>r.types.includes(ext)?[i]:[]);
   const named=choices.filter(i=>compact.includes(key(items[i].title)));
   const possible=Array.from(new Set([...ids,...names]));
   const person=ids.length===1?ids[0]:!ids.length&&names.length===1?names[0]:-1;
   const item=choices.length===1?choices[0]:named.length===1?named[0]:-1;
   const reasons=[];
   if(file.size===0)reasons.push('空文件');
   if(!choices.length)reasons.push('格式不符');
   else if(item<0)reasons.push('材料类别待定');
   if(/^(~\$|\.|__macosx)/i.test(name))reasons.push('临时或隐藏文件');
   if(ids.length>1)reasons.push('多个学号');
   else if(!ids.length)reasons.push(names.length>1?'同名或多个姓名':names.length?'仅姓名匹配':'未识别到名单成员');
   else if(!names.includes(person))reasons.push(names.length?'学号与姓名冲突':'姓名待确认');
   else if(names.some(i=>key(people[i].name)!==key(people[person].name)))reasons.push('多个姓名');
   if(ids.length===1&&Array.from(tokens).some(s=>s!==key(people[person].id)&&/^\d{5,}$/.test(s)))reasons.push('含其他长编号');
   return {possible,person,item,ext,choices,reasons,blocked:file.size===0||!choices.length};
 }
 function inspectAll(files,people,items){
   if(files.length>2000)throw Error('一次最多核对 2000 份文件');
   return files.map(f=>inspect(f,people,items));
 }
 function summarize(files,people,items,matches,decisions=new Map()){
   const grid=people.map(()=>items.map(()=>({inbox:[],hold:[]})));
   const entries=files.map((file,i)=>{
     const pick=decisions.get(i), match=matches[i];
     let {person,item}=match;
     let kind='ok',reason='学号、姓名吻合';
     if(pick==='skip'){kind='skip';reason='已忽略';}
     else if(pick) {
       if(match.blocked||!people[pick.person]||!Number.isInteger(pick.person)||!match.choices.includes(pick.item))throw Error('该文件不能归入所选位置');
       ({person,item}=pick); reason='人工确认';
     }else if(match.reasons.length){
       kind='review';reason=match.reasons.join(' · ');
       for(const p of match.possible) for(const j of item>=0?[item]:match.choices.length?match.choices:items.map((_,i)=>i))grid[p][j].hold.push(i);
     }
     if(kind==='ok')grid[person][item].inbox.push(i);
     return {file,i,kind,person,item,reason,ext:match.ext};
   });
   for(const row of grid)for(const cell of row){
     if(cell.inbox.length>1)for(const i of cell.inbox)Object.assign(entries[i],{kind:'duplicate',reason:'同一项有 '+cell.inbox.length+' 份'});
     cell.kind=cell.inbox.length>1?'duplicate':cell.hold.length?'review':cell.inbox.length?'ok':'open';
   }
   const status=grid.map(row=>row.some(c=>['duplicate','review'].includes(c.kind))?'review':row.every(c=>c.kind==='ok')?'ok':'open');
   const counts={ok:0,open:0,review:0};
   for(const st of status)counts[st]++;
   const unhandled=entries.filter(e=>e.kind==='review'||e.kind==='duplicate');
   const selected=entries.filter(e=>e.kind==='ok');
   const packed=selected.map(e=>({name:people[e.person].id+'_'+people[e.person].name+'_'+items[e.item].title+'.'+e.ext,file:e.file}));
   const total=packed.reduce((n,x)=>n+(x.file.size||0),0);
   const why=unhandled.length?'先处理全部待核文件':!packed.length?'尚无可打包的材料':packed.some(x=>typeof x.file.slice!=='function')?'只粘贴了文件名的材料不能打包':total>256*1024*1024?'已选文件超过 256 MiB，请缩小批次':'';
   return {entries,grid,status,counts,unhandled,packed,total,why};
 }
 const title={ok:'已齐',review:'待核对',open:'未匹配齐',duplicate:'多份',skip:'已忽略'};
 function notice(result){
   const {ok,review,open}=result.counts;
   return '本次材料核对进度 · 共 '+(ok+review+open)+' 人，已齐 '+ok+' 人，待核对 '+review+' 人，暂未匹配齐 '+open+' 人。'+
    (result.unhandled.length?'还有 '+result.unhandled.length+' 份文件需要人工核对。':'')+
    '统计按文件名整理。如已提交但文件名不规范，请私聊我核对，无需在群里发学号。';
 }
 function csv(result,people,items){
   const safe=s=>{s=String(s).replace(/[\r\n\t]/g,' ');return '"'+(/^[\s\uFEFF]*[=+\-@＝＋－＠]/u.test(s)?"'":'')+s.replaceAll('"','""')+'"';};
   const rows=[['学号（文本）','姓名','整体状态','材料','匹配情况','已匹配文件','待核文件']];
   result.grid.forEach((cells,p)=>cells.forEach((c,j)=>{
     const list=ids=>ids.map(i=>result.entries[i].file.name).join(' | ');
     rows.push(["'"+people[p].id,people[p].name,title[result.status[p]],items[j].title,c.kind==='ok'?'已匹配':title[c.kind],list(c.inbox),list(c.hold)]);
   }));
   rows.push([],['文件名','字节数','核对依据','归属学号','归属姓名','材料']);
   for(const e of result.entries){
     const ok=e.kind==='ok'||e.kind==='duplicate';
     rows.push([e.file.name,e.file.size??'仅文件名',e.reason,ok?"'"+people[e.person].id:'',ok?people[e.person].name:'',ok?items[e.item].title:'']);
   }
   return '\uFEFF'+rows.map(r=>r.map(safe).join(',')).join('\r\n');
 }
 return {roster,rules,fileNames,inspect,inspectAll,summarize,notice,csv,title,allowed};
})();
if(typeof module!=='undefined')module.exports=Collect;
