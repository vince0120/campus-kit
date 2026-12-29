'use strict';
const QuoteSources=(()=>{
 const M=QuoteMap,Q=QuoteRecords,R=QuoteReader;
 const {$,h,icon}=Kit,{en,t,btn,row,between,note,field,on,show,close}=QuoteUI;
 let booting=null;
 async function boot(){
   if(typeof PdfBundle==='string')return;
   if(document.documentElement.hasAttribute('data-offline'))throw Error('libs');
   if(!booting)booting=new Promise(resolve=>{
     // Fixed asset only. Never append a file name, locator or query.
     const lib=document.createElement('script');
     lib.src='../folio/vendor/pdfjs.js';lib.referrerPolicy='no-referrer';
     lib.onload=lib.onerror=()=>{lib.remove();resolve();};
     document.head.appendChild(lib);
   });
   await booting;booting=null;
   M.fail(typeof PdfBundle==='string','libs');
 }
 const later=()=>new Promise(ok=>setTimeout(ok,0));
 function edit(session,commit,mode){
   const old=session.docs.map(d=>d.src);
   const items=session.docs.map(d=>({src:d.src,num:d.offset,skip:d.omitted>0}));
   const blank=session.demo&&mode==='open';
   if(blank)items.length=0;
   const controller=new AbortController(),{signal}=controller;
   let busy=false,changed=false;
   const kept=new Set(),created=[];
   function cleanup(){
     controller.abort();
     R.dispose(created.filter(s=>!kept.has(s)));
   }
   const controls=row(btn('addPdf',icon('upload')+t('选择 PDF','Add PDFs'),'soft')+
     btn('addText',t('粘贴正文','Paste source text'))+btn('resetAll',t('重选全部','Start over'),'link')+
     '<input type="file" id="pdfInput" accept="application/pdf,.pdf" multiple hidden>');
   const paste='<div class="stack" id="textBox" hidden>'+field(t('资料名称','Source name'),'<input id="name" maxlength="120" autocomplete="off">')+
     field(t('正文 · 单独一行 --- 分页','Text · Use a line of three dashes between pages'),'<textarea rows="6" id="plain" spellcheck="false"></textarea>')+
     row(btn('put',t('加入文献列表','Add to sources'),'primary')+btn('collapse',t('收起','Hide'),'link'))+'</div>';
   const explanation=note(t('每条引文占一行，不加外层引号。可以只粘引文，也可以在前面加文献代号、页码和一个 Tab。','One quote per line, without enclosing quotation marks. You can add a source letter and page before a tab.'))+
     '<div class="examples"><code>'+t('A:12　原文中的第一句','A:12　The first sentence in the source')+'</code>'+
     '<code>'+t('B:7-8　句子开头[…]句子结尾','B:7-8　Opening words […] final words')+'</code></div>'+
     note(t('用 […] 或 [...] 标出一处省略，两端至少各留 4 个字符。每条 4–460 个字符，最多 24 条。','Use […] or [...] once for an omission. Keep at least four characters on both sides. Up to 24 quotes, 4–460 characters each.'));
   show(t('文献与引文','Sources and quotations'),
     '<div id="library" class="stack"><h3>'+t('1　添加原文','1　Add sources')+'</h3>'+controls+paste+
     '<div id="files"></div>'+note(t('最多 6 份、500 页或 250 万字符。每份 PDF 至多 48 MiB，合计 96 MiB。文件内容只在本机读取。','Up to 6 sources, 500 pages or 2.5 million characters. Each PDF may be up to 48 MiB, 96 MiB total. Files stay here.'))+
     '<h3>'+t('2　粘贴稿件中的直接引文','2　Paste direct quotes from your draft')+'</h3>'+explanation+
     '<textarea id="quotes" rows="6" spellcheck="false" maxlength="20000" aria-label="'+t('稿件引文','Draft quotes')+'"></textarea>'+
     row(btn('tab',t('插入 Tab','Insert tab'))+btn('prefix',t('给本行加出处','Add a locator'))+
       btn('ellipsis',t('插入 […]','Insert […]'),'link'))+
     '<div id="locator" class="stack" hidden></div>'+
     '<div id="caution" hidden class="note"></div>'+
     (session.rows.some(z=>z.record||z.memo)?note(t('重新核对会清除本轮的标记与备注。请先导出要保留的记录。','Checking again clears current decisions and notes. Save any notes you want to keep first.'),'error'):'')+'</div>'+
     '<div id="reading" role="status" hidden class="note"></div>',
     btn('abort',t('取消','Cancel'))+btn('run',t('开始核对','Check quotes'),'primary'),'wide',cleanup);
   $('quotes').value=blank?'':session.raw;
   $('quotes').placeholder=t('每行一条引文','One quoted passage per line');
   const alert=s=>{$('caution').textContent=s;$('caution').hidden=!s;};
   function lock(flag,msg=''){
     busy=flag;$('run').disabled=flag;$('library').inert=flag;
     $('reading').hidden=!flag;$('reading').textContent=msg;
     if(flag)$('reading').scrollIntoView({block:'nearest'});
   }
   function capture(){
     for(const [i,it] of items.entries()){
       if(!$('manual'+i))continue;
       it.skip=$('skip'+i)?.checked||false;
       if(!$('manual'+i).checked){it.num=null;continue;}
       const p=$('physical'+i).valueAsNumber,q=$('printed'+i).valueAsNumber;
       M.fail(Number.isInteger(p)&&p>=1&&p<=it.src.pages.length&&Number.isInteger(q)&&q>=1&&q<=999999,'offset');
       it.num=q-p+1;
     }
   }
   function render(){
     $('files').innerHTML=items.map(({src:s,num,skip},i)=>{
       const n=s.pages.length,tag=s.tags?.length===n&&s.tags[0];
       const first=num===null||num>=1?1:2-num;
       const abs=tag?t('标签始于 ','Labels start at ')+h(Q.clean(tag).slice(0,48)):t('用文件页序','PDF order');
       const blank=s.pages.filter(v=>!v.text.trim()).length;
       return '<div class="source">'+between('<b>'+M.letter(i)+'　'+h(Q.clean(s.name))+'</b>'+
         btn('drop'+i,t('移除','Remove'),'link danger'))+note(n+t(' 页 · ',' pp · ')+abs+
         (blank?t(' · '+blank+' 页无文字层',' · '+blank+(blank===1?' page':' pages')+' without text'):''))+
         '<label><input id="manual'+i+'" type="checkbox" '+(num===null?'':'checked')+'> '+t('手动校正连续页码','Set consecutive page numbers')+'</label>'+
         '<div class="mapping" id="map'+i+'" '+(num===null?'hidden':'')+'>'+
         field(t('文件第几页','PDF page'),'<input type="number" min="1" max="'+n+'" id="physical'+i+'" value="'+first+'">')+
         '<span>=</span>'+field(t('印刷页码','Printed page'),'<input type="number" min="1" max="999999" id="printed'+i+'" value="'+(num===null?1:Math.max(1,num))+'">')+'</div>'+
         (s.doc?'<label><input type="checkbox" id="skip'+i+'" '+(skip?'checked':'')+'> '+t('跨页时忽略页边独占一行的匹配页码','Ignore isolated matching page numbers in margins')+'</label>':'')+'</div>';
     }).join('');
     for(const [i] of items.entries()){
       on('manual'+i,()=>{$('map'+i).hidden=!$('manual'+i).checked;},'change');
       on('drop'+i,()=>{
         try{capture();}catch{/* Removing a source should still be possible. */}
         const [removed]=items.splice(i,1);
         if(!old.includes(removed.src)){const at=created.indexOf(removed.src);if(at>=0)created.splice(at,1);R.dispose([removed.src]);}
         changed=true;render();
       });
     }
     if(changed&&$('quotes').value.trim())alert(t('文献列表已更改，请重新核对引文前的字母和页码。','The sources changed. Recheck each locator before continuing.'));
     $('locator').hidden=true;
   }
   const insert=s=>{
     const area=$('quotes');area.setRangeText(s,area.selectionStart,area.selectionEnd,'end');area.focus();
   };
   on('abort',close);
   on('tab',()=>insert('\t'));on('ellipsis',()=>insert('[…]'));
   on('quotes',()=>{$('locator').hidden=true;},'input');
   on('prefix',()=>{
     M.fail(items.length,'docs');
     const area=$('quotes'),i=area.selectionStart===0?0:area.value.lastIndexOf('\n',area.selectionStart-1)+1;
     const sub=area.value.slice(i).split('\n')[0],oldRef=sub.includes('\t')?sub.split('\t')[0]+'\t':'';
     $('locator').innerHTML=row(field(t('文献','Source'),'<select id="ref">'+items.map((it,j)=>'<option>'+M.letter(j)+'</option>').join('')+'</select>')+
       field(t('页码（可空）','Pages (optional)'),'<input id="range" placeholder="12-13" maxlength="25">')+
       btn('applyRef',t('插入','Apply'),'soft'));
     $('locator').hidden=false;
     on('applyRef',()=>{
       const text=$('range').value.trim(),label=$('ref').value+(text?':'+text:'');
       M.parse(label+'\ttext');
       area.setRangeText(label+'\t',i,i+oldRef.length,'end');$('locator').hidden=true;area.focus();
     });
     $('range').focus();
   });
   on('addText',()=>{$('textBox').hidden=false;$('plain').focus();});
   on('collapse',()=>{$('textBox').hidden=true;});
   on('put',()=>{
     capture();M.fail(items.length<M.limit.docs,'docs');
     const src=R.plain($('name').value.trim()||t('粘贴资料','Pasted text'),$('plain').value);
     items.push({src,num:null,skip:false});$('plain').value='';$('name').value='';$('textBox').hidden=true;render();
   });
   on('resetAll',()=>{
     items.length=0;changed=true;R.dispose(created.splice(0));render();
   });
   on('addPdf',()=>$('pdfInput').click());
   on('pdfInput',async()=>{
     const files=Array.from($('pdfInput').files);$('pdfInput').value='';
     if(busy||!files.length)return;
     capture();M.fail(items.length+files.length<=M.limit.docs,'docs');
     M.fail(files.reduce((n,f)=>n+f.size,items.reduce((n,o)=>n+o.src.size,0))<=M.limit.total*1024**2,'total');
     lock(true,t('准备 PDF 组件…','Preparing PDF reader…'));
     const batch=[];
     try{
       await boot();
       let pages=items.reduce((n,o)=>n+o.src.pages.length,0);
       for(const [n,file] of files.entries()){
         if(signal.aborted)throw Error('cancel');
         const src=await R.open(file,{signal,step:(i,count)=>{
           M.fail(pages+count<=M.limit.pages,'pages');
           $('reading').textContent=t('读取文献 ','Reading source ')+(n+1)+' / '+files.length+' · '+i+' / '+count;
         }});
         batch.push(src);pages+=src.pages.length;
       }
       if(signal.aborted)throw Error('cancel');
       for(const s of batch)items.push({src:s,num:null,skip:false});
       created.push(...batch);render();
     }catch(e){await R.dispose(batch);if(!signal.aborted)throw e;}
     finally{if(!signal.aborted)lock(false);}
   },'change');
   on('run',async()=>{
     if(busy)return;
     capture();M.fail(items.length,'docs');
     const raw=$('quotes').value;
     const queries=Q.make(raw,items.map((_,i)=>({key:M.letter(i)})));
     lock(true,t('整理文献…','Preparing text…'));
     try{
       await later();
       if(signal.aborted)return;
       const docs=Q.attach(items.map(it=>it.src),items),rows=[];
       for(const [i,q] of queries.entries()){
         $('reading').textContent=t('核对第 ','Checking ')+(i+1)+' / '+queries.length;
         await later();if(signal.aborted)return;
         rows.push(Q.result(q,docs));
       }
       for(const d of docs)kept.add(d.src);
       close();commit({docs,rows,raw,demo:false});
       R.dispose(old.filter(v=>!kept.has(v)));
     }finally{if(!signal.aborted)lock(false);}
   });
   render();
   if(mode==='edit')$('quotes').focus();
 }
 return {edit};
})();
