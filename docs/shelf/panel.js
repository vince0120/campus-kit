'use strict';
const ShelfPanel=(({t,btn,note,choices,on,show,close,disabled,field,between,row,text},W,P,C,Photo)=>{
 const {$,h,icon}=Kit;
 const cap=(s,n=72)=>s.length>n?s.slice(0,n-1)+'…':s;
 const alt=r=>r.link.label||r.link.value||W.status(r.key);
 function change(before,after){
   const a=Array.from(before),b=Array.from(after);
   let start=0,end=0;
   while(start<Math.min(a.length,b.length)&&a[start]===b[start])start++;
   while(end<Math.min(a.length,b.length)-start&&a.at(-1-end)===b.at(-1-end))end++;
   const part=(arr,tag)=>text(arr.slice(0,start).join(''))+'<'+tag+'>'+text(arr.slice(start,arr.length-end).join(''))+'</'+tag+'>'+text(arr.slice(arr.length-end).join(''));
   return '<div class="diff"><code><i>−</i><bdi>'+part(a,'del')+'</bdi></code><code><i>+</i><bdi>'+part(b,'ins')+'</bdi></code></div>';
 }
 function context(s,r){
   const {from,to}=r.link,left=s.lastIndexOf('\n',Math.max(0,from-1))+1,edge=s.indexOf('\n',to),right=edge>=0?edge:s.length;
   const part=(before,mid,after)=>'<code class="lineview"><span>'+text((before.length>104?'…':'')+before.slice(-104))+'<mark>'+text(mid)+'</mark>'+text(cap(after,104))+'</span></code>';
   return part(s.slice(left,from),s.slice(from,to),s.slice(to,right));
 }
 function entries(S){
   const {data,edits,active,group}=S;
   const set=data.rows.filter(r=>r.group===group);
   const pick=r=>{
     const title=alt(r),fixed=edits.has(r.id);
     return btn('row'+r.id,'<span class="num">'+String(r.link.line).padStart(2,'0')+'</span>'+
       '<span class="cut">'+text(cap(title,120))+'</span>'+
       '<small class="'+(fixed?'done':'')+'">'+(fixed?icon('check',14)+t('已改','Edited'):W.status(r.key))+'</small>'+
       '<bdi>'+text(cap(fixed?edits.get(r.id).next:r.link.raw,110))+'</bdi>','item',
       'data-id="'+r.id+'" aria-current="'+(active===r.id)+'"');
   };
   $('filters').innerHTML=['check','ok','skip'].map(k=>btn('tab'+k,W.channel(k)+' <b>'+data.counts[k]+'</b>','',
     'aria-pressed="'+(group===k)+'" '+disabled(!data.counts[k]))).join('');
   $('counter').textContent=t('共 '+data.rows.length+' 项',data.rows.length+' total');
   const scroll=$('list').scrollTop;
   $('list').innerHTML=set.map(pick).join('');
   $('list').scrollTop=scroll;
   $('jump').innerHTML=set.length?'<select id="select" aria-label="'+t('文档地址','Destination')+'">'+
     choices(String(active),set.map(r=>[String(r.id),(edits.has(r.id)?'✓ ':'')+r.link.line+' · '+W.status(r.key)+' · '+cap(alt(r),46)]))+'</select>':'';
   for(const k of ['check','ok','skip'])on('tab'+k,()=>S.go(data.rows.find(r=>r.group===k)?.id));
   on('select',()=>S.go(Number($('select').value)),'change');
   on('list',e=>{const b=e.target.closest('[data-id]');if(b)S.go(Number(b.dataset.id));});
   const parent=$('list'),item=$('row'+active);
   if(item&&item.offsetHeight){
     const top=item.offsetTop,bottom=top+item.offsetHeight;
     if(top<parent.scrollTop)parent.scrollTop=top;
     if(bottom>parent.scrollTop+parent.clientHeight)parent.scrollTop=bottom-parent.clientHeight;
   }
 }
 function selector(S,r,choose){
   const data=S.data,files=data.work.project.files;
   show(t('选择项目里的文件','Choose a file'),field(t('按文件名或目录查找','Filter by path or name'),'<input id="search" type="search" maxlength="180">')+
     note(t('最多显示前 32 条。请先核对内容，再修改链接。','Up to 32 results. Check the file contents before changing a link.'))+
     '<div id="options"></div>',btn('cancel',t('取消','Cancel')),'wide');
   on('cancel',close);
   function render(){
     const paths=C.options(data,r,$('search').value);
     $('options').innerHTML=paths.map((p,i)=>btn('opt'+i,'<bdi>'+text(p)+'</bdi><small>'+files.get(p)?.raw+' B</small>','opt','data-file="'+i+'"')).join('')||
       note(t('没有匹配文件。检查原始项目是否缺文件。','No matches. Check the original project for missing files.'),'note');
     on('options',e=>{const b=e.target.closest('[data-file]');if(b){close();choose(paths[Number(b.dataset.file)]);}});
   }
   render();on('search',render,'input');$('search').focus();
 }
 function heading(S,r){
   const link=r.link;
   const details=[W.ln(link.line),link.kind==='image'?t('图片','Image'):t('链接','Link')];
   if(link.style==='definition')details.push(t('共用地址 · '+link.uses.length+' 处','Shared · '+link.uses.length+' uses'));
   const status=W.status(r.key),issue=r.group;
   $('intro').innerHTML=between(row('<span class="tag '+issue+'">'+status+'</span><span class="hint">'+details.join(' · ')+'</span>')+
     btn('next',t('下一处','Next')+icon('right'),'link',disabled(S.data.rows.length<2)))+
     '<h2 id="heading">'+text(cap(alt(r),138))+'</h2>'+
     '<p>'+W.status(r.key,true)+'</p>';
   if(link.style==='definition')$('intro').insertAdjacentHTML('beforeend',note(t('将一起修改这些行的引用位置 · ','Shared by references on lines ')+link.uses.slice(0,18).join(', ')+(link.uses.length>18?'…':'')));
   on('next',()=>S.go(S.next(r)));
 }
 let seq=0;
 async function display(S,r,path,anchor){
   $('action').replaceChildren();
   const n=++seq,chosen=S.edits.get(r.id),work=S.data.work;
   const can=C.eligible(r),pending=!chosen&&can,hasPath=path!=null;
   let patch=chosen,items=[];
   if(!chosen&&can&&hasPath){
     const result=await C.suggest(S.data,r,path);
     if(n!==seq||S.data.work!==work||S.active!==r.id)return;
     items=result.items;patch=anchor!=null?C.propose(S.data,r,path,anchor):result.patch;
   }
   const multiple=!chosen&&r.choices.length>1;
   const list=multiple?'<div id="paths">'+r.choices.slice(0,6).map((p,i)=>
     btn('path'+i,'<bdi>'+text(p)+'</bdi>','opt','aria-pressed="'+(path===p)+'"')).join('')+'</div>':'';
   let choice='';
   if(pending&&hasPath&&r.anchor){
     choice=items.length?field(t('选择章节','Choose a section'),'<select id="chapter">'+
       choices(patch?.anchor||anchor||r.section?.id||'',[['',t('按标题和行号选择…','Match the heading and line…')],...items.map(x=>[x.id,W.ln(x.line)+' · '+cap(x.title,80)+'  #'+x.id])])+'</select>'):
       note(t('目标文件没有可用标题，或无法读取。请核对章节地址。','No headings available. Check the target and fragment manually.'),'error');
   }
   const wanted=path!=null&&(work.project.files.has(path)||work.project.tree.dirs.has(path));
   const caption=patch?t('改动预览','Proposed edit'):hasPath?t('项目中的位置','Project path'):multiple?t('同名候选','Matching names'):t('原地址','Original destination');
   const picked=patch?change(r.link.raw,patch.next):wanted?'<code class="real">'+text(path||'/')+(r.section&&r.actual===path?'#'+text(r.section.id):'')+'</code>':!multiple?'<code class="real">'+text(r.link.raw||'∅')+'</code>':'';
   const meta=work.project.files.get(path);
   const flags=(r.key!=='untracked'&&(patch?.untracked||(!patch&&r.untracked&&r.actual===path)))?
     note(W.status('untracked',true),'error'):'';
   $('detail').innerHTML='<div class="snippet">'+between('<b>'+t('原文','Source')+'</b>'+btn('copy',icon('copy',15)+t('复制原地址','Copy original'),'link',disabled(!r.link.raw)))+
     context(work.text,r)+'</div>'+
     '<div class="candidate">'+between('<b>'+caption+'</b>'+(pending?btn('change',t('选择文件','Pick a file'),'link'):''))+
     list+choice+'<div class="compare"><div class="stack">'+picked+
     (meta?note(t('文件大小 ','File size ')+meta.raw.toLocaleString('en-US')+' B'+(r.section&&path===r.actual?' · '+W.ln(r.section.line):'')):'')+
     (r.key==='moved'&&multiple&&!hasPath?note(t('有多个候选，先选一个。','Several candidates. Choose one to continue.'),'note'):'')+
     '</div><figure id="photo" hidden></figure></div>'+flags+'</div>';
   on('copy',()=>Kit.copy(r.link.raw,t('已复制原地址','Copied original')));
   on('change',()=>selector(S,r,U.ready(p=>display(S,r,p))));
   if(multiple)r.choices.slice(0,6).forEach((p,i)=>on('path'+i,()=>display(S,r,p)));
   on('chapter',()=>display(S,r,path,$('chapter').value),'change');
   if(wanted)Photo.candidate(S.data,path,$('photo'));
   const actions=chosen?btn('undo',t('撤销这处','Undo edit'))+btn('review',t('检查修改稿','Review edits'),'primary'):
     patch?btn('copyNew',icon('copy',15)+t('复制建议','Copy edit'))+
       btn('accept',icon('check')+t('采用修改','Use this edit'),'primary'):
       btn('forward',t('继续核对','Continue')+icon('right'),'soft',disabled(S.data.rows.length<2));
   $('action').innerHTML=between(note(chosen?t('已改动副本，原文件保持不变。','Edited in memory. The original is unchanged.'):
     t('本轮已选 '+W.count(S.edits.size),W.count(S.edits.size)+' selected'))+row(actions,'actions'));
   on('forward',()=>S.go(S.next(r)));
   on('accept',()=>{
     const updates=new Map(S.edits);updates.set(r.id,patch);
     C.edit(S.data,updates);
     S.edits=updates;S.go(r.id);
     Kit.toast(t('已加入修改稿','Edit added to draft'));
   });
   on('copyNew',()=>Kit.copy(patch.next,t('已复制建议','Copied edit')));
   on('undo',()=>{S.edits.delete(r.id);S.go(r.id);});
   on('review',S.save);
 }
 const U=ShelfUI;
 function draw(S){
   seq++;entries(S);
   const r=S.data.rows[S.active];
   if(!r){
     $('intro').innerHTML='<h2 id="heading">'+t('未识别到地址','No destinations found')+'</h2>';
     $('detail').innerHTML=note(t('换一份文档，或手动检查复杂的 HTML 和 Markdown 写法。','Choose another document or inspect complex markup manually.'));
     $('action').replaceChildren();return;
   }
   heading(S,r);
   const picked=S.edits.get(r.id);
   return display(S,r,picked?.path??r.actual,picked?.anchor);
 }
 return {draw,change};
})(ShelfUI,ShelfWords,ShelfPaths,ShelfCheck,ShelfPreview);
