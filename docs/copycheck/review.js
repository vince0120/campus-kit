'use strict';
const CopyView=(()=>{
 const {t,btn,row,note,show,size,path,state,on}=CopyUI;
 const {icon}=Kit;
 const status=k=>({
   changed:t('同路径变了','Changed'),same:t('原路径一致','Exact'),missing:t('路径缺失','Missing path'),
   unread:t('无法比对','Unverified'),extra:t('仅 B 有此路径','B only')
 })[k];
 const warning=k=>({
   similar:t('相似文件名','Similar names'),folderCase:t('目录拼写冲突','Folder variants'),
   platform:t('特殊文件名','Reserved or special name'),zipLimit:t('路径过长或过深','Long or deep path'),
   dot:t('开头是点或空格','Starts with a dot or space'),prefix:t('文件与目录冲突','File vs folder')
 })[k];
 const warn=r=>r.warnings.length?'<small class="warn">'+r.warnings.map(warning).join(' · ')+'</small>':'';
 const labels=k=>({
   same:t('同位置配上','Same path'),elsewhere:t('在别处配上','Found elsewhere'),
   short:t('份数不足','Too few copies'),absent:t('未找到这份内容','Content not found'),
   unknown:t('还有文件没读到','Cannot rule out a match'),extra:t('未用于配对','Unpaired')
 })[k];
 const summary=r=>{
   if(r.copy==='extra'&&!r.b.sha256)return t('未读到内容','Could not read');
   if(r.copy==='extra'&&r.supplies)return t('配给 A 中的','Used for')+' '+path(r.supplies);
   if(r.copy==='elsewhere')return t('在 B 的','Found at')+' '+path(r.match.path);
   if(r.copy==='short')return t('需要 '+r.want+' 份，B 仅读到 '+r.have+' 份','Need '+r.want+' copies. Found '+r.have+' on B.');
   if(r.copy==='same')return t('路径与内容都一致','Path and content match');
   return labels(r.copy);
 };
 function preflight(x){
   x.order=x.rows.map((_,i)=>i).sort((i,j)=>{
     const rank=r=>({changed:0,unread:1,missing:r.copy==='absent'?2:r.copy==='short'?3:4,extra:5,same:6})[r.status];
     return rank(x.rows[i])-rank(x.rows[j]);
   });
   x.eligible=x.order.map(i=>x.rows[i]).filter(r=>r.canPack);
   x.alerts=x.rows.filter(r=>r.status!=='same'||r.warnings.length);
   x.filterList=[
     ['check',t('需要核对','Review'),x.alerts.length],
     ['all',t('全部路径','All paths'),x.rows.length],
     ...['missing','changed','unread','extra','same'].map(k=>[k,status(k),x.counts[k]]),
     ...['elsewhere','absent','short','unknown'].map(k=>[k,labels(k),x.copies[k]]),
     ['warning',t('路径提醒','Path warnings'),x.warningsTotal],
     ['pack',t('可补路径','Eligible for ZIP'),x.eligible.length]
   ].filter(v=>v[2]>0);
   return x;
 }
 function matches(r,k){
   return k==='all'||k==='check'&&(r.status!=='same'||r.warnings.length)||
     k==='warning'&&r.warnings.length||k==='pack'&&r.canPack||r.copy===k||r.status===k;
 }
 function shown(x,filter,query){
   const needle=query.toLowerCase();
   return x.order.filter(i=>{
     const r=x.rows[i];
     return matches(r,filter)&&(!needle||[r.path,r.match?.path,r.supplies].some(p=>
       p&&(p.toLowerCase().includes(needle)||CopyList.visible(p).toLowerCase().includes(needle))));
   });
 }
 function bar(x){
   const parts=[
     [x.counts.same,'solid',labels('same')],
     [x.copies.elsewhere,'alt',labels('elsewhere')],
     [x.total-x.coverage,'miss',t('未配上','Unmatched')]
   ];
   return '<div class="bar" aria-hidden="true">'+parts.filter(([n])=>n).map(([n,k])=>'<i class="'+k+'" style="flex:'+n+'"></i>').join('')+'</div>'+
     row(parts.map(([n,k,label])=>'<span><i class="'+k+'"></i>'+label+' <b>'+n+'</b></span>').join(''),'legend row wrap');
 }
 function overview(x,k){
   const {counts:c,coverage:n,total:m,failed}=x;
   const info=failed?t('有 '+failed+' 项不可读，请重扫','Rescan '+failed+' unreadable entries'):
     x.identical?t('两边文件逐一对应','All files match on both sides'):
     x.complete?t('A 全部对上，B 另有文件','A is complete on B, with extras'):
     n===m?t('内容配齐了，路径还需核对','Enough copies. Check the paths.'):
     t('B 还没配齐 A 的内容','Some copies are still missing');
   const title='<div class="result"><div class="between wrap"><h2>'+info+'</h2>'+
     '<strong class="count">'+n+' <small>/ '+m+'</small></strong></div>'+bar(x)+'</div>';
   const tab=key=>btn('stat'+key,'<b>'+c[key]+'</b><span>'+status(key)+'</span>',
     'stat '+key,state(k===key)+' data-filter="'+key+'" '+(c[key]?'':'disabled'));
   const cards='<div class="stats">'+['same','missing','changed','extra'].map(tab).join('')+'</div>';
   const notices=[];
   if(x.warningsTotal)notices.push(btn('warnings',t(x.warningsTotal+' 条路径有兼容性提醒',x.warningsTotal+' path warnings'),'link warn','data-filter="warning"'));
   if(c.unread)notices.push(btn('unread',t(c.unread+' 条同路径无法确认',c.unread+' unverified pairs'),'link warn','data-filter="unread"'));
   return title+cards+(notices.length?row(notices.join(''),'issues row wrap'):'');
 }
 function item(r,i){
   const sizes=[r.a,r.b].map(v=>!v?'—':!v.sha256?size(v.size)+' '+t('未读','unread'):size(v.size));
   return '<article class="item '+r.status+'">'+
     '<span class="chip">'+status(r.status)+'</span>'+
     '<div class="filename">'+path(r.path)+
     '<small>A '+sizes[0]+'　B '+sizes[1]+'</small>'+warn(r)+'</div>'+
     '<div class="why">'+summary(r)+'</div>'+
     btn('detail'+i,t('详情','Details')+icon('right',14),'link','aria-label="'+t('查看详情','Details')+' · '+CopyUI.text(r.path)+'" data-detail="'+i+'"')+'</article>';
 }
 function detail(r,demo){
   const sub=(letter,v)=>'<div class="entry"><h3>'+letter+'　'+(!v?t('这里没有文件','No file here'):size(v.size))+'</h3>'+
     (v?'<code>'+(v.sha256||t('未读到内容','Unreadable'))+'</code>':'')+'</div>';
   const action=r.warnings.length?t('先在空目录里核对命名。此路径不会进入补拷包。','Review these names in an empty folder. This path stays out of the ZIP.'):
     r.canPack?t('若 A 是原始文件，可手动勾选此路径加入补拷包。','If A holds the files, you can select this missing path for the ZIP.'):
     r.status==='changed'?t('请打开两个原件，确认版本后另存。补拷包会跳过这个位置。','Open both originals and save the right version separately. The ZIP skips this path.'):
     r.status==='extra'?t('B 可能有自己的资料，请保留核对。','B may have files of its own. Review before moving anything.'):
     r.status==='same'?t('原路径和 SHA-256 摘要一致。','The relative path and SHA-256 match.'):
     t('确认权限和文件状态后重新选择。','Check access and reselect the files.');
   const scene=demo&&r.status==='changed'?
     note(t('练习文件里，A 写的是 A305，B 仍写 A203。两份一样大。','The example says A305 on A and A203 on B. Both files have the same size.'),'note'):'';
   show(status(r.status),'<h3>'+path(r.path)+'</h3>'+warn(r)+scene+
     note(summary(r),'decision')+(r.supplies&&r.status==='changed'?note(t('B 的这份配给了 A 的 ','B supplies ')+path(r.supplies)):'')+
     sub('A',r.a)+sub('B',r.b)+note(action,'note')+
     note(t('每个可读文件下方是完整的 SHA-256。','The full SHA-256 is shown under each readable file.')),
     btn('copyPath',icon('copy')+t('复制相对路径','Copy relative path'),'soft'));
   on('copyPath',()=>Kit.copy(CopyList.visible(r.path),t('已复制显示的路径','Copied the displayed path')));
 }
 return {preflight,shown,overview,item,detail,summary,status,warning};
})();
