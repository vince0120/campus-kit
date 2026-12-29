'use strict';
const NoticeMenus=(()=>{
 const {$,h,download,copy}=Kit;
 const U=NoticeUI,{t,en,btn,note,between,field,row,choices,disabled,on,show,close,text}=U;
 const B=NoticeBook,R=NoticeRead;
 const sides=['old','now'];
 function mediaInfo(info){
   if(!info.rich)return t('纯文本','Plain text');
   return t('已读到 '+info.links+' 个链接。图片 '+info.images+' 张，仅保留替代文字。请核对提取结果。',
     info.links+' links. '+info.images+' images, alt text only. Check the imported text.');
 }
 function source(state,apply,fresh){
   const use=!(fresh&&state.sample);
   const {book}=state;
   const box=(side,label)=>row(
     between('<b>'+label+'</b>'+btn('save'+side,t('存这版 TXT','Save TXT'),'link'))+
     '<textarea id="'+side+'" rows="9" spellcheck="false" aria-label="'+label+'" placeholder="'+
     t('在这里粘贴，或在下面选择文件','Paste here or choose a file below')+'"></textarea>'+
     '<input id="file'+side+'" type="file" accept=".txt,.md,.markdown,.htm,.html,.csv,.tsv" aria-label="'+label+'">'+
     '<div id="info'+side+'" class="hint" role="status"></div>','source');
   show(t('放入两版通知','Add two versions'),
     note(t('粘贴文字或打开 UTF-8 TXT、MD、HTML。只有原版时，先存这版 TXT，下次再比较。','Paste text or open UTF-8 TXT, MD or HTML. With just one version, save a TXT now and compare later.'),'note')+
     row(box('old',t('原版','Earlier'))+box('now',t('新版','Later')),'two')+
     row(btn('swap',t('交换两版','Swap sides'),'soft')+
       btn('roll',t('沿用新版','Start from later text'),'soft')+
       '<label><input type="checkbox" id="links" checked> '+t('粘贴时展开网页链接','Keep links when pasting')+'</label>'+
       '<label><input type="checkbox" id="sentence" '+(use&&book.sentence?'checked':'')+'> '+t('按句号等拆分长段','Split by sentence')+'</label>')+
     note(t('网页中的链接会以文字显示，可能带私人参数。检查原文后再分享。保留重要的小标题，每条要求单独一行更容易核对。','Expanded URLs can include private parameters. Review before sharing. Keep headings and put one requirement on each line.'))+
     (book.done.size||book.notes.size||book.report.rows.some(r=>r.manual)?
       note(t('开始新对比会清空当前核对进度。请先保存记录。','Starting a new comparison replaces your review. Save it first.')):''),
     btn('restoreBtn',t('打开核对记录','Open review'))+
     '<input id="restore" type="file" accept=".json" hidden>'+
     btn('compare',t('开始对比','Compare'),'primary'),'wide');
   const compare=$('compare');
   let waiting=0;
   const busy=delta=>{
     waiting+=delta;
     if($('compare')!==compare)return;
     for(const id of ['swap','roll','restoreBtn','compare','saveold','savenow'])$(id).disabled=!!waiting;
   };
   for(const side of sides){
     const area=$(side),info=$('info'+side),input=$('file'+side);
     if(use)area.value=book.report[side].text;
     const update=()=>{info.textContent=area.value?t(area.value.length+' 字符',area.value.length+' characters'):'';};
     update();
     on(side,()=>{input.value='';update();},'input');
     on('save'+side,()=>{
       const v=R.checkText(area.value);
       if(!v.trim())throw Error('empty');
       download('CampusKit-notice-'+side+'.txt',v);
     });
     on(side,e=>{
       const html=e.clipboardData?.getData('text/html');
       if(!html||!$('links').checked||!/<a[\s>]/i.test(html))return;
       e.preventDefault();
       const parsed=R.html(html);
       if(area.value.length-area.selectionEnd+area.selectionStart+parsed.text.length>R.size)throw Error('limit');
       area.setRangeText(parsed.text,area.selectionStart,area.selectionEnd,'end');
       input.value='';info.textContent=mediaInfo({...parsed,rich:true});
     },'paste');
     on(input.id,async()=>{
       const file=input.files[0];
       if(!file)return;
       busy(1);area.disabled=input.disabled=true;
       try{
         const parsed=await R.file(file);
         if($(side)!==area||!$('modal').open)return;
         area.value=parsed.text;info.textContent=mediaInfo(parsed);
       }catch(e){
         if($(side)===area&&$('modal').open){
           input.value='';info.textContent=t('读取失败，原文字保留。','Import failed. Previous text kept.');throw e;
         }
       }finally{busy(-1);input.disabled=area.disabled=false;}
     },'change');
   }
   on('restoreBtn',()=>$('restore').click());
   on('restore',async e=>{
     const input=e.target,file=input.files[0];
     if(!file)return;
     if(file.size>B.projectLimit){input.value='';throw Error('project');}
     busy(1);
     try{
       const data=await file.text();
       if($('compare')===compare&&$('modal').open)apply(B.restore(data),'restored');
     }finally{input.value='';busy(-1);}
   },'change');
   on('swap',()=>{
     const a=$('old').value;$('old').value=$('now').value;$('now').value=a;
     for(const key of sides){$('file'+key).value='';$(key).dispatchEvent(new Event('input'));}
   });
   let last=null;
   function resetRoll(){
     last=null;
     $('roll').textContent=t('沿用新版','Start from later text');
   }
   on('roll',()=>{
     if(!last&&!$('now').value.trim())throw Error('empty');
     const old=$('old').value,now=$('now').value;
     const restore=!!last;
     const pair=last||[now,''];
     for(const [i,key] of sides.entries()){
       $(key).value=pair[i];$('file'+key).value='';$(key).dispatchEvent(new Event('input'));
     }
     if(restore){resetRoll();return;}
     last=[old,now];
     $('roll').textContent=t('撤销沿用','Undo');
     $('infonow').textContent=t('新版已成为原版。请放入下一次更新。','The later text is now the earlier version. Add the next update.');
     $('now').focus();
   });
   for(const key of sides){
     $(key).addEventListener('input',resetRoll);
     $(key).addEventListener('paste',resetRoll);
     $('file'+key).addEventListener('change',resetRoll);
   }
   on('compare',()=>{
     if(waiting)return;
     if(use&&$('old').value===book.report.old.text&&$('now').value===book.report.now.text&&$('sentence').checked===book.sentence){
       close();return;
     }
     apply(B.start($('old').value,$('now').value,$('sentence').checked),'own');
   });
 }
 function mark(book,r,refresh){
   const id=r.id;
   show(t('下一步要做什么？','What will you do next?'),
     note(text(r.b?.value||r.a.value),'lineNote')+
     field(t('行动提醒 · 可留空','Next step · optional'),'<textarea id="memo" rows="3" maxlength="280"></textarea>')+
     note(t('只有已核对的提醒才会进入清单。日期和地址请以学校最新原文为准。','Only reviewed actions appear in your checklist. Verify dates and links with the original source.')),
     btn('noteOnly',t('只存提醒','Save note'))+btn('confirm',t('保存并标为已核对','Save and mark reviewed'),'primary'));
   $('memo').value=book.notes.get(id)||'';
   function apply(done){
     B.annotate(book,id,$('memo').value);
     if(done)book.done.add(id);
     close();refresh();
   }
   on('noteOnly',()=>apply(false));on('confirm',()=>apply(true));$('memo').focus();
 }
 function context(book,r,apply){
   const title=s=>s==='old'?t('原版','Earlier'):t('新版','Later');
   const lines=side=>book.report[side].rows;
   const item=(p)=>B.number(p,book.sentence)+'　'+Array.from(p.value).slice(0,60).join('')+(p.value.length>60?'…':'');
   const box=(side,start)=>row(field(title(side),'<select id="side'+side+'">'+
     choices(start?.i??-1,[[-1,t('无对应行','No match')],...lines(side).map(p=>[p.i,item(p)])])+'</select>')+
     '<div id="ctx'+side+'" class="context"></div>','focusSide');
   const edits=book.done.size||book.notes.size;
   show(t('核对上下文和配对','Check context and pairing'),
     note(t('深色行是当前选择。可以改选对应行，或设为「无对应行」拆开。原来的配对会解除，未配上的行仍会显示。',
       'The selected rows are highlighted. Change a row or choose No match to split a pair. Displaced rows remain in the list.'),'note')+
     row(box('old',r.a)+box('now',r.b),'two')+
     '<p id="affected" class="hint" role="status"></p>'+
     (edits?note(t('被拆开的配对会清除相关核对标记和提醒。','Changing a pair clears its review marks and notes.')):''),
     btn('return',t('返回','Back'))+btn('pair',t('确认配对','Apply pairing'),'primary'),'wide');
   const index=s=>Number($('side'+s).value);
   function update(){
     const i=index('old'),j=index('now');
     $('pair').disabled=i<0&&j<0;
     let conflict=false;
     for(const side of sides){
       const n=index(side);
       const used=book.report.pairs.find(p=>p[side==='old'?'a':'b'].i===n);
       if(used&&(used.a.i!==i||used.b.i!==j))conflict=true;
       const el=$('ctx'+side);
       el.innerHTML=n<0?note(t('未选择','No row chosen')):lines(side).slice(Math.max(0,n-1),n+2).map(p=>
         '<p class="'+(p.i===n?'here':'')+'"><b>'+B.number(p,book.sentence)+'</b> '+text(p.value)+'</p>').join('');
       const chosen=el.querySelector('.here');
       el.scrollTop=chosen?Math.max(0,chosen.offsetTop-50):0;
     }
     $('affected').textContent=conflict?t('选择中有已配对的行，应用后会解除原配对。','A selected row already has a match. Applying will replace it.'):'';
   }
   for(const side of sides)on('side'+side,update,'change');
   on('return',close);
   on('pair',()=>apply(B.adjust(book,index('old'),index('now'))));update();
 }
 function exportMenu(book){
   const opts=[['notes',t('我写的行动提醒','My actions only')],['new',t('新版中改过或新增的行','Edited and added rows')],['detail',t('两版原文与提醒','Both versions and actions')]];
   show(t('带走核对结果','Save your review'),
     between('<b>'+t('已核对 '+book.done.size+' / '+book.report.total,book.done.size+' / '+book.report.total+' reviewed')+'</b>'+
       btn('saveBook',t('存核对记录 JSON','Save review JSON'),'soft'))+
     note(t('JSON 包含两版全文、配对、核对进度和提醒。请留给自己，下次从「对比我的通知」打开。附件文件和检测结果不会保存。',
       'A private JSON backup includes both texts, pairs, review status and notes. Reopen via Compare notices. Attachments and file checks stay out.'))+
     '<hr>'+
     field(t('仅导出已核对项目','Reviewed items only'),'<select id="mode">'+choices('notes',opts)+'</select>')+
     '<textarea id="preview" rows="6" aria-label="'+t('导出预览','Preview')+'" readonly></textarea>'+
     '<p class="hint" id="why"></p>',
     btn('copy',t('复制预览','Copy preview'))+btn('txt',t('下载 TXT','Save TXT'),'primary'),'medium');
   function preview(){
     const mode=$('mode').value,content=B.exportText(book,mode,en());
     $('preview').value=content;
     $('txt').disabled=$('copy').disabled=!content;
     $('why').textContent=!content?
       t('此项没有可导出的已核对内容。先记下一步，或切换到原文。','No reviewed content in this view. Add an action or choose an excerpt.'):
       mode==='notes'?t('这里只包含你写的提醒。','This includes only actions you wrote.'):
       t('包含原文。请检查私人链接、联系方式和身份信息后再分享。','Includes source text. Check for private URLs, contact details and identifying information before sharing.');
   }
   on('mode',preview,'change');preview();
   on('copy',()=>copy($('preview').value,t('已复制','Copied')));
   on('txt',()=>download('CampusKit-checklist.txt',$('preview').value));
   on('saveBook',()=>download('CampusKit-notice.json',B.save(book),'application/json;charset=utf-8'));
 }
 return {source,context,mark,exportMenu};
})();
