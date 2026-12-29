'use strict';
const ShelfSave=(({t,btn,row,note,on,text,show,disabled,between},W,P,M,C)=>{
 const {$,icon}=Kit;
 function report(S,full){
   const out=[t('仓库查链 · 本地核对记录','README Check · Local report')];
   const {data,edits}=S;
   if(full)out.push(data.work.file);
   out.push(['check','ok','skip'].map(k=>W.channel(k)+' '+data.counts[k]).join(' · '));
   if(data.tracked)out.push(data.noDoc?t('清单未列出本文档','Document missing from the list'):t('使用了文件清单','Checked against a file list'));
   out.push(t('修改稿中选了 ','Draft selections · ')+W.count(edits.size),'');
   for(const r of data.rows){
     if(r.group==='ok'&&!edits.has(r.id))continue;
     const change=edits.get(r.id);
     out.push([W.ln(r.link.line),W.status(r.key),change?t('已选修改','Edit selected'):'',r.untracked&&r.key!=='untracked'?W.status('untracked'):''].filter(Boolean).join(' · '));
     if(full)out.push('  '+r.link.raw+(change?' → '+change.next:''));
   }
   out.push('',t('按原文行号记录。外部地址未访问。请核对最终提交包与文件内容。','Original line numbers. No external links were visited. Review the final archive and file contents.'));
   return out.join('\n').replace(/[\u202a-\u202e\u2066-\u2069]/g,'�');
 }
 async function open(S){
   const {data,edits}=S,{work}=data;
   const name=P.base(work.file),has=edits.size>0;
   let draft,review='';
   if(has){
     draft=C.edit(data,edits);
     const s=work.bom?draft.slice(1):draft,doc=M.parse(s);
     const again=await C.report({...work,text:s,doc},data.tracked);
     if(S.data!==data||S.edits!==edits)return;
     review='<div class="revision">'+between('<b>'+t('修改后仍需检查','Still to check')+'</b><strong>'+data.counts.check+' → '+again.counts.check+'</strong>')+
       note(t('另有 '+again.counts.skip+' 项未全查。下载的是单份 Markdown 副本。核对后放回原目录并恢复原名。',again.counts.skip+' not fully checked. The copy contains just this Markdown file. Restore its name and folder after review.'))+'</div>'+
       '<div id="edits">'+data.rows.filter(r=>edits.has(r.id)).map(r=>{
         const patch=edits.get(r.id);
         return '<div>'+between('<b>'+W.ln(r.link.line)+' · '+W.status(again.rows[r.id].key)+'</b>'+
           btn('return'+r.id,t('返回此处','Go to edit'),'link','data-row="'+r.id+'"'))+
           ShelfPanel.change(r.link.raw,patch.next)+'</div>';
       }).join('')+'</div>';
   }else review=note(t('尚未选中修改。核对后点「采用修改」，即可下载修改稿。','No edits selected. Choose “Use this edit” to prepare a copy.'),'note');
   show(t('预览与导出','Review & save'),'<bdi class="fileName">'+text(work.file)+'</bdi>'+review+
     '<details id="details" '+(has?'':'open')+'><summary>'+t('导出核对记录','Save the check log')+'</summary>'+
     note(t('默认只列行号和状态。完整地址可能含文档名、私人网址或令牌，请留在本机。','By default the log lists line numbers and statuses. Full paths can reveal file names, private URLs or tokens. Keep them local.'))+
     '<label><input id="full" type="checkbox"> '+t('附文件名和地址','Include file name and destinations')+'</label>'+
     '<pre id="log"></pre>'+row(btn('copyReport',icon('copy')+t('复制记录','Copy log'))+btn('txt',t('下载 TXT','Save TXT')))+'</details>',
     btn('back',t('返回','Back'))+btn('md',icon('download')+t('下载修改稿','Save edited file'),'primary',disabled(!has)),'wide');
   const update=()=>$('log').textContent=report(S,$('full').checked);
   update();on('full',update,'change');
   on('back',ShelfUI.close);
   on('edits',e=>{
     const link=e.target.closest('[data-row]');if(link){ShelfUI.close();S.go(Number(link.dataset.row));}
   });
   on('copyReport',()=>Kit.copy($('log').textContent,t('已复制','Copied')));
   on('txt',()=>Kit.download('README-check.txt',$('log').textContent));
   on('md',()=>{
     if(!has)return;
     const base=name.replace(/\.[^.]+$/,'');
     const safe=/^[\p{Letter}\p{Number} _.-]{1,96}$/u.test(base)&&!/^[. ]/.test(base)?base:'README';
     Kit.download(safe+'.fixed.md',draft,'text/markdown;charset=utf-8');
   });
 }
 return {open};
})(ShelfUI,ShelfWords,ShelfPaths,ShelfParse,ShelfCheck);
