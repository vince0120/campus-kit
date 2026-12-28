'use strict';
const StackTable=(()=>{
 const P=typeof module==='undefined'?CardPackage:require('./package.js');
 const Sheet=typeof module==='undefined'?ExamSheet:require('../changes/workbook.js');
 const keys=['front','back','id','tags','source','frontImage','backImage'];
 const titles={
   front:['front','prompt','term','question','q','word','题面','正面','题目','问题','单词','词条','题干','概念'],
   back:['back','answer','solution','definition','a','meaning','translation','答案','背面','解答','定义','释义','解释','译文','解析'],
   id:['id','key','number','qid','cardid','题号','编号','序号','卡号','标识'],
   tags:['tags','tag','标签','分类'],
   source:['source','reference','page','ref','出处','来源','页码'],
   frontImage:['frontimage','frontpicture','frontphoto','questionimage','picture','image','img','正面图片','题图','正面图','题面图','图片','配图'],
   backImage:['backimage','backpicture','backphoto','answerimage','答案图','背面图','答案图片','背面图片','答图']
 };
 const tagList=value=>[...new Set(value.split(/[\s,，;；、]+/u).filter(Boolean))];
 const text=v=>P.clean(v).trim();
 const single=v=>text(v).replace(/\n/g,' ');
 const base=v=>single(v).normalize('NFC').toLowerCase();
 function filesByName(entries){
   const lookup=new Map();
   for(const file of entries){
     const k=base(file.name);
     lookup.set(k,lookup.has(k)?null:file);
   }
   return lookup;
 }
 function parse(input,delimiter=''){
   if(typeof input!=='string'||input.length>4000000)throw Error('size');
   let s=input.replace(/^\ufeff/,'').replace(/\r\n?/g,'\n');
   let offset=0,replay=false;
   // Support the exact two directives written by CampusKit Replay, not
   // arbitrary HTML, tag or deck directives in exported Anki text.
   if(/^#separator:tab\n#html:false\n/i.test(s)){
     s=s.slice(s.indexOf('\n',s.indexOf('\n')+1)+1);offset=2;delimiter='\t';replay=true;
   }else if(/^#(?:separator|html|notetype|deck|tags|columns):/i.test(s))throw Error('directive');
   const result=Sheet.delimited(s,delimiter);
   for(const r of result.rows)r.line+=offset;
   return {...result,replay,pictures:[],ignored:0};
 }
 function visible(raw){
   const hidden=raw.hiddenCols||new Set(),rows=new Map();
   for(const r of raw.rows){
     if(raw.hiddenRows?.has(r.line))continue;
     const cells=r.cells.map((v,i)=>hidden.has(i)?'':v);
     if(cells.some(Boolean))rows.set(r.line,{line:r.line,cells});
   }
   const pictures=(raw.pictures||[]).filter(p=>!hidden.has(p.col)&&!raw.hiddenRows?.has(p.line));
   for(const p of pictures)if(!rows.has(p.line))rows.set(p.line,{line:p.line,cells:[]});
   if(!rows.size)throw Error('empty');
   const list=[...rows.values()].sort((a,b)=>a.line-b.line);
   const width=Math.max(...list.map(r=>r.cells.length),...pictures.map(p=>p.col+1));
   if(!width||width>120)throw Error('columns');
   const columns=Array.from({length:width},(_,i)=>i).filter(i=>!hidden.has(i));
   return {...raw,rows:list,pictures,columns};
 }
 function detect(t){
   if(t.replay)return -1;
   return t.rows.slice(0,30).findIndex(row=>{
     const names=recognized(t.columns,row.cells);
     return names.front>=0&&names.back>=0;
   });
 }
 function recognized(cols,cells){
   const fields={};
   for(const key of keys){
     const match=cols.filter(i=>titles[key].includes((cells[i]||'').trim().toLowerCase().replace(/[\s_-]+/g,'')));
     fields[key]=match.length===1?match[0]:-1;
   }
   return fields;
 }
 function suggest(t,header){
   const map=recognized(t.columns,t.rows[header]?.cells||[]);
   const used=new Set(Object.values(map));
   const free=t.columns.filter(i=>!used.has(i));
   for(const key of ['front','back'])if(map[key]<0&&free.length)map[key]=free.shift();
   return map;
 }
 function validate(t,header,map){
   if(!Number.isInteger(header)||header< -1||header>=t.rows.length-1)throw Error('empty');
   const cols=keys.map(k=>map[k]).filter(i=>i!==-1);
   if(cols.some(i=>!t.columns.includes(i))||new Set(cols).size!==cols.length||
      map.front<0&&map.frontImage<0||map.back<0&&map.backImage<0)throw Error('mapping');
   if(t.rows.length-header-1>2000)throw Error('rows');
 }
 function blank(){
   return {line:null,front:'',back:'',id:'',source:'',tags:'',frontImage:'',backImage:'',
     need:{front:'',back:''},checks:[],accept:false,exclude:false};
 }
 function build(t,header,map){
   validate(t,header,map);
   const rows=[],byLine=new Map(),unused=[];
   const used=new Set(Object.values(map).filter(i=>i>=0));
   for(const {line,cells} of t.rows.slice(header+1)){
     const row=blank();row.line=line;
     const bad=new Set(t.bad?.get(line));
     for(const k of keys){
       const col=map[k];
       if(col<0)continue;
       if(bad.has(col)){
         row.checks.push('unread');
         if(k.endsWith('Image'))row.need[k.slice(0,-5)]='?';
         continue;
       }
       if(k.endsWith('Image'))row.need[k.slice(0,-5)]=single(cells[col]);
       else row[k]=k==='front'||k==='back'?text(cells[col]):single(cells[col]);
     }
     if(t.formulaCols?.get(line)?.some(i=>used.has(i)))row.checks.push('formula');
     rows.push(row);byLine.set(line,row);
   }
   for(const pic of t.pictures){
     const row=byLine.get(pic.line);
     const side=['front','back'].find(k=>pic.col===map[k+'Image']||pic.col===map[k]);
     if(!side||!row){unused.push(pic);continue;}
     const key=side+'Picture';
     if(row[key]||row.need[side]||!pic.path){
       row[key]=null;row.need[side]='?';
       row.checks.push(pic.reason||'many');
     }else{
       row[key]=pic;row.checks.push(pic.inCell?'cell':pic.spans?'spans':'anchor');
     }
   }
   // Only rows containing other, unselected fields are ignored.
   const keep=rows.filter(r=>r.checks.length||r.front||r.back||r.id||r.tags||r.source||r.need.front||r.need.back);
   if(!keep.length)throw Error('empty');
   return {rows:keep,unused,empty:rows.length-keep.length};
 }
 function normalized(r){
   const id=single(r.id),front=text(r.front),back=text(r.back),source=single(r.source),tags=tagList(single(r.tags));
   return {id,front,back,source,tags,frontImage:r.frontImage,backImage:r.backImage};
 }
 function audit(input,media){
   const seen=new Map(),rows=[],images=new Set(),problems=input.map(()=>new Set());
   let chars=0,size=0;
   for(const [i,r] of input.entries()){
     if(r.exclude)continue;
     const row=normalized(r),issue=problems[i];
     if(!row.front&&!row.frontImage)issue.add('front');
     if(!row.front&&!row.id&&row.frontImage)issue.add('id');
     if(!row.back&&!row.backImage)issue.add('back');
     for(const side of ['front','back']){
       const name=row[side+'Image'];
       if(r.need[side]||(name&&!media.has(name)))issue.add(side+'Image');
       if(name&&media.has(name)&&!images.has(name)){
         images.add(name);size+=media.get(name).size;
       }
     }
     if(row.tags.length>40||row.tags.some(t=>!P.validTag(t)))issue.add('tag');
     for(const v of [row.front,row.back,row.id,row.source,...row.tags]){
       chars+=v.length;
       if(v.length>12000||/[\p{Cs}]/u.test(v))issue.add('long');
     }
     if(row.id.length>128)issue.add('longId');
     if(row.id||row.front){
       const key=JSON.stringify(P.identity(row));
       if(seen.has(key)){
         const code=row.id?'dupId':'dupFront';
         issue.add(code);problems[seen.get(key)].add(code);
       }else seen.set(key,i);
     }
     if(!r.accept)for(const c of r.checks)issue.add(c);
     rows.push(row);
   }
   const count=problems.filter(p=>p.size).length;
   const limit=rows.length>2000?'rows':size>80*1048576||images.size>1900||chars>2400000?'size':'';
   return {rows,problems,count,images,size,limit,ready:!!rows.length&&!count&&!limit};
 }
 return {keys,blank,tagList,base,filesByName,parse,visible,detect,suggest,build,audit};
})();
if(typeof module!=='undefined')module.exports=StackTable;
