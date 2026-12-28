'use strict';
function stackImport({open,run,install,warning,dirty}){
 const {$,h}=Kit,W=StackWords,{t}=W,S=StackTable,A=StackPhotos;
 const imageTypes='image/jpeg,image/png,image/webp';
 const replace=()=>dirty()?'<div class="error">'+t('导入会替换这次编辑的卡片。需要保留的话，请先导出。','Import replaces your current edits. Save the existing deck first if you need it.')+'</div>':'';
 const label=(v,txt)=>'<option value="'+v+'">'+h(txt)+'</option>';
 function table(){
   open(t('从表格做卡片','Import a table'),
     '<div class="choice"><button id="fileTab" aria-pressed="true">'+t('打开文件','Choose file')+'</button>'+
     '<button id="pasteTab" aria-pressed="false">'+t('粘贴表格','Paste table')+'</button></div>'+
     '<label id="fileWrap" class="field">XLSX · CSV · TSV<input id="file" type="file" accept=".xlsx,.csv,.tsv,.txt"></label>'+
     '<label id="pasteWrap" class="field" hidden>'+t('粘贴 Excel 单元格、CSV 或 TSV','Paste cells from Excel, CSV or TSV')+
     '<textarea id="paste" rows="6" spellcheck="false" placeholder="'+h(t('题号,题面,答案,题图\nP1,图中是哪个量？,波长,wave.png','ID,Front,Back,FrontImage\nP1,What is marked?,Wavelength,wave.png'))+'"></textarea></label>'+
     '<label class="field">'+t('文本分隔符','Text separator')+'<select id="sep">'+label(0,t('自动识别','Automatic'))+label(1,t('制表符','Tab'))+label(2,t('逗号','Comma'))+label(3,t('分号','Semicolon'))+'</select></label>'+
     '<p class="hint">'+t('文件用 UTF-8。支持回听卡 TSV。最多 2,000 题。下一步可指定列、添加本机图片。','Use UTF-8 for text. Replay TSV is accepted. Up to 2,000 cards. Assign columns and pictures in the next step.')+'</p>'+
     '<button id="read" class="primary">'+t('下一步，核对列','Next, match columns')+' →</button>');
   let paste=false;
   const mode=on=>{
     paste=on;
     $('fileTab').setAttribute('aria-pressed',String(!on));$('pasteTab').setAttribute('aria-pressed',String(on));
     $('fileWrap').hidden=on;$('pasteWrap').hidden=!on;warning('');
     if(on)$('paste').focus();
   };
   $('fileTab').onclick=()=>mode(false);$('pasteTab').onclick=()=>mode(true);
   $('read').onclick=()=>run(t('读取表格','Reading table'),async signal=>{
     const file=$('file').files[0],delimiter=['','\t',',',';'][Number($('sep').value)];
     if(!paste){
       if(!file||!/\.(xlsx|csv|tsv|txt)$/i.test(file.name))throw Error('badFile');
       if(/\.xlsx$/i.test(file.name)){
         const book=await ExamSheet.workbook(file);
         const index=book.sheets.findIndex(s=>!s.hidden);
         if(index<0)throw Error('hidden');
         return {book,index};
       }
       if(file.size>12*1048576)throw Error('big');
     }
     const input=paste?$('paste').value:ExamSheet.decode(new Uint8Array(await file.arrayBuffer()));
     return {data:S.visible(S.parse(input,delimiter))};
   },mapping);
 }
 function mapping({book,index,data}){
   const tabs=book?'<label class="field">'+t('工作表','Worksheet')+'<select id="sheet">'+
     book.sheets.map((s,i)=>s.hidden?'':label(i,s.name)).join('')+'</select></label>':'';
   open(t('检查题目和图片列','Match columns and pictures'),
      tabs+'<div id="cols" class="stack" hidden></div>'+
      '<label class="field">'+t('可选 · 本机配图，按文件名匹配','Optional local images, matched by filename')+
      '<input id="photos" type="file" multiple accept="'+imageTypes+'"></label>'+
      '<p class="hint">'+t('题图、答案图这两列可填文件名，如 wave.png。XLSX 可读单元格内图片，浮动图片按左上角归行，可跟文字在同一列。只处理选中的列，未识别的图请手动补。','Use a filename like wave.png in an image column. Excel in-cell images stay with the cell. Floating images use the top left cell and may share a column with text. Only selected columns are used. Add unsupported pictures manually.')+'</p>'+
      replace()+'<div class="actions"><button id="restart">'+t('重新选表','Start over')+'</button><button id="apply" disabled class="primary grow">'+t('生成预览','Preview cards')+'</button></div>');
   $('restart').onclick=table;
   function draw(t1){
     data=t1;
     $('cols').hidden=false;$('apply').disabled=false;
     const notices=[],n=data.notes;
     if(book){
       notices.push(t('只取可见行列。公式只读缓存。请检查图片、日期和长编号。','Only visible rows and columns. Formulas use cached values. Check pictures, dates and long IDs.'));
       notices.push(t('找到图片 ','Pictures found ')+data.pictures.length);
       if(n.hidden||n.hiddenCols)notices.push(t('隐藏行 / 列区间 ','Hidden rows / column ranges ')+n.hidden+' / '+n.hiddenCols);
       if(n.formulas)notices.push(t('公式 ','Formulas ')+n.formulas);
       if(n.merged||data.wide?.length)notices.push(t('合并单元格不向下填充','Merged cells are not filled down'));
       if(data.ignored)notices.push(t('跳过绘图对象 ','Skipped drawings ')+data.ignored);
     }
     if(data.replay)notices.push(t('已识别回听卡的 TSV。','Replay TSV detected.'));
     const labels=data.rows.slice(0,80).map((r,i)=>label(i,t('第 ','Row ')+r.line+t(' 行','')+' · '+r.cells.filter(Boolean).join(' / ').slice(0,72)));
     $('cols').innerHTML=(notices.length?'<div class="note">'+h(notices.join(' · '))+'</div>':'')+
       '<label class="field">'+t('哪一行是表头？','Which row has the column titles?')+'<select id="header">'+label(-1,t('没有表头，从第一行开始','No header, include first row'))+labels.join('')+'</select></label>'+
       '<div class="mappings" id="fields"></div><div id="peek" class="hint"></div>';
     $('header').value=String(S.detect(data));$('header').onchange=assign;assign();
   }
   function assign(){
     const header=Number($('header').value),suggestion=S.suggest(data,header);
     const cells=data.rows[header]?.cells||[],first=data.rows[header+1];
     const choices=label(-1,t('不使用','Skip'))+data.columns.map(i=>label(i,ExamSheet.colName(i)+' · '+(cells[i]||first?.cells[i]||'—').slice(0,58))).join('');
     $('fields').innerHTML=S.keys.map(k=>'<label class="field">'+W.title(k)+'<select id="col-'+k+'">'+choices+'</select></label>').join('');
     for(const k of S.keys){$('col-'+k).value=String(suggestion[k]);$('col-'+k).onchange=preview;}
     preview();
   }
   function columns(){return Object.fromEntries(S.keys.map(k=>[k,Number($('col-'+k).value)]));}
   function preview(){
     const cols=columns(),r=data.rows[Number($('header').value)+1];
     const lead=k=>(r?.cells[cols[k]]||'—').slice(0,125);
     $('peek').textContent=t('首题文字预览','First row of text')+' · '+lead('front')+' → '+lead('back');
   }
   $('apply').onclick=()=>{
     const files=Array.from($('photos').files),header=Number($('header').value),map=columns();
     run(t('核对图片','Matching images'),async(signal,progress)=>{
       const group=S.build(data,header,map);
       const result=await A.attach(data,group,files,signal,progress);
       const notes=[];
       if(result.unused.length||data.ignored)notes.push(['跳过未选中的图片或绘图对象','Skipped pictures or drawings',result.unused.length+data.ignored]);
       if(result.unmatched)notes.push(['未匹配的本机图片','Unmatched local pictures',result.unmatched]);
       if(result.empty)notes.push(['所选列均为空的行','Rows blank in the selected columns',result.empty]);
       if(book)notes.push(['请对照原表检查图片、公式和长编号。','Check pictures, formulas and long IDs against the original.','']);
       return {...result,notes};
     },install);
   };
   if(book){
     $('sheet').value=String(index);
     $('sheet').onchange=()=>{
       $('cols').hidden=true;$('apply').disabled=true;
       const i=Number($('sheet').value);
       run(t('读取工作表','Reading worksheet'),()=>A.sheet(book,i),draw);
     };
     $('sheet').onchange();
   }else draw(data);
 }
 function mask(){
   open(t('导入遮挡题','Import Recall Sheet'),
    '<p>'+t('在「遮住再想」里保存遮挡 JSON，再配上当时的原文件。未跳过的题会逐张生成正反面。','Save your layout JSON in Recall Sheet, then pair it with the unchanged source. Each active prompt becomes a two-sided card.')+'</p>'+
    '<label class="field">'+t('原资料 · PDF 或照片','Original PDF or image')+'<input type="file" id="original" accept="application/pdf,'+imageTypes+'"></label>'+
    '<label class="field">'+t('遮挡记录 · JSON','Saved layout · JSON')+'<input type="file" id="layout" accept=".json"></label>'+
    '<p class="note">'+t('每面都包含整页图片。答案面只揭开当前题。分享前请核对未遮挡的内容。最多 120 题，原资料 ≤ 48 MiB。','Both sides include the whole page. Only the active answer is uncovered. Review the visible areas before sharing. Up to 120 cards and a 48 MiB source.')+'</p>'+
    '<a target="_blank" rel="noopener noreferrer" href="'+Kit.toolLink('mask',W.en)+'">'+t('打开遮住再想','Open Recall Sheet')+' ↗</a>'+
    replace()+'<button id="makeMask" class="primary">'+t('核对并生成卡片','Check and build cards')+'</button>');
   $('makeMask').onclick=()=>run(t('绘制卡片','Rendering cards'),(signal,progress)=>{
     const file=$('original').files[0],layout=$('layout').files[0];
     if(!file||!layout)throw Error('choose');
     if(file.size>48*1048576)throw Error('read');
     return A.recall(file,layout,signal,progress);
   },install);
 }
 return {table,mask};
}
