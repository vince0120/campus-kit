'use strict';
(() => {
  const {$,h,icon,download,toast}=Kit,F=Folio;
  let docs=[],rows=[],demo=true,working=false,cancel=false,active=0,part=0,lastQuery='',editCount=0;
  let viewId=0,visiblePdf=null,rendering=Promise.resolve();
  const dlg=$('dialog'),perPage=10;
  const exampleText='极限\n可导 | 可微\n定积分\n牛顿莱布尼茨 | 牛顿-莱布尼茨\n换元积分法';
  const notice=(id,s)=>{$(id).textContent=s;$(id).hidden=!s;};
  const stale=()=>lastQuery!==$('outline').value || (rows.length&&rows[0].trim!==$('trim').checked);
  const reference=r=>F.describe(F.collect(r.hits,r.excluded))||(r.hits.length?'已排除':'未找到');
  const fileName=(d,i)=>F.letter(i)+'　'+d.name+'（'+d.pages.length+' 页）';
  function busy(start){
    working=start;cancel=false;
    $('progressBox').hidden=!start;
    for(const k of ['import','clear','search','examples','outline','trim'])$(k).disabled=start;
    $('docs').inert=start;$('main').inert=start;
    if(!start)$('status').textContent='';
  }
  function drawDocs(){
    $('demo').hidden=!demo;
    $('scanTip').hidden=!docs.some(d=>d.thin.length);
    const html=document.documentElement;
    $('scanLink').href=html.hasAttribute('data-pack')?'CampusKit-ocr.html':html.hasAttribute('data-offline')?
      'https://vince0120.github.io/campus-kit/ocr/':location.protocol==='file:'?'../ocr/index.html':'../ocr/';
    $('filesTotal').textContent=docs.length+' 份 · '+docs.reduce((n,d)=>n+d.pages.length,0)+' 页';
    $('docs').innerHTML=docs.map((d,i)=>'<div class="doc"><button class="file" data-doc="'+i+'"><em>'+F.letter(i)+'</em><span><b>'+h(d.name)+'</b><small>'+d.pages.length+' 页'+(d.thin.length?'　<span class="attention">'+d.thin.length+' 页文字过少</span>':'')+'</small></span></button>'+
      '<button class="close" aria-label="移除文件 '+F.letter(i)+'" data-remove="'+i+'">'+icon('close',15)+'</button></div>').join('')||'<div class="note">在这里添加 PDF 课件。</div>';
  }
  function updateActions(){
    $('stale').hidden=!rows.length||!stale();
    $('md').disabled=$('print').disabled=!rows.length||stale();
    $('summary').textContent='知识点索引'+(rows.length?' · '+rows.filter(r=>r.hits.length>r.excluded.size).length+'/'+rows.length:'');
  }
  function drawTable(){
    updateActions();
    $('table').innerHTML=rows.map((r,i)=>{
      const label=reference(r);
      return '<button class="position'+(r.hits.length===r.excluded.size?' none':'')+'" data-i="'+i+'" aria-pressed="'+(i===active)+'"><b>'+h(r.name)+'</b><span>'+h(label)+'</span>'+icon('right')+'</button>';
    }).join('')||'<div class="note">添加 PDF 并填入知识点后，点击“生成索引”。</div>';
  }
  function drawDetail(){
    const row=rows[active];
    $('detail').hidden=!row;
    if(!row)return;
    $('topic').textContent=row.name+' · '+row.hits.length+' 处';
    $('note').value=row.note;
    $('restore').hidden=!row.excluded.size;
    const start=part*perPage;
    $('hits').innerHTML=row.hits.slice(start,start+perPage).map((hit,j)=>{
      const i=start+j,source=F.snippet(docs,hit);
      return '<div class="hit"><input type="checkbox" data-keep="'+i+'" aria-label="保留第 '+(i+1)+' 处" '+(row.excluded.has(i)?'':'checked')+'>'+
        '<button data-view="'+i+'"><b>'+F.letter(hit.id)+' · 第 '+hit.from+(hit.to!==hit.from?'–'+hit.to:'')+' 页　查看原页 ↗</b>'+
        '<span>'+h(source.pre)+'<mark>'+h(source.mark)+'</mark>'+h(source.post)+'</span></button></div>';
    }).join('')||'<p class="hint">没有匹配的文字。试着缩短关键词或补充其他写法，也请检查图片页。</p>';
    $('pager').hidden=row.hits.length<=perPage;
    $('part').textContent=(part+1)+' / '+Math.ceil(row.hits.length/perPage);
    $('prev').disabled=!part;$('next').disabled=start+perPage>=row.hits.length;
  }
  function match(reset=false,auto=false){
    try {
      notice('entryError','');
      const outline=$('outline').value;
      if(!docs.length||!outline.trim()){
        rows=[];lastQuery='';drawTable();drawDetail();
        if(!auto)throw Error(docs.length?'请填写要查询的知识点':'请先添加 PDF 资料');
        return;
      }
      const topics=F.topics(outline),old=rows;
      rows=topics.map(t=>{
        const prev=old.find(x=>x.name===t.name);
        const trim=$('trim').checked;
        const keep=!reset&&prev&&prev.trim===trim&&JSON.stringify(t.keys)===JSON.stringify(prev.keys);
        return {...t,trim,hits:F.search(docs,t,trim),note:prev?.note||'',excluded:keep?prev.excluded:new Set()};
      });
      active=0;part=0;lastQuery=outline;
      drawTable();drawDetail();
      if(!auto&&matchMedia('(max-width:770px)').matches)$('main').scrollIntoView({block:'start'});
    }catch(e){
      if(reset){rows=[];drawTable();drawDetail();}
      notice('entryError',e.message);
    }
  }
  function clear(){
    if(working||(!demo&&docs.length&&!confirm('清除本页所有文件、索引和备注？')) )return;
    docs=[];rows=[];demo=false;editCount=0;active=part=0;
    $('outline').value='';lastQuery='';
    notice('errors','');notice('entryError','');drawDocs();drawTable();drawDetail();
  }
  async function ingest(files,samples=false){
    if(working||!files.length||dlg.open)return;
    const existing=demo?[]:docs;
    if(files.length+existing.length>16){notice('errors','一次最多 16 份 PDF，请分批添加。');return;}
    if([...files,...existing.map(d=>d.file)].reduce((n,f)=>n+f.size,0)>160*1024*1024){
      notice('errors','总文件大小超过 160 MB，请分批添加。');return;
    }
    if(!samples&&!demo&&rows.some(r=>r.excluded.size)&&!confirm('资料变化后会重新检索，手动排除的匹配将重置。继续吗？'))return;
    busy(true);notice('errors','');
    const errors=[],added=[];
    let totalPages=existing.reduce((n,d)=>n+d.pages.length,0),chars=existing.reduce((n,d)=>n+d.chars,0);
    try{
      for(const file of files){
        if(cancel)break;
        let pdf;
        try {
          if(file.size>60*1024*1024||!file.size)throw Error('单份文件须在 60 MB 以内');
          if(!/\.pdf$/i.test(file.name)&&file.type!=='application/pdf')throw Error('仅支持 PDF 文件');
          $('status').textContent='正在打开 '+file.name;
          pdf=await Reader.open(file);
          if(cancel)break;
          if(pdf.numPages+totalPages>2000)throw Error('总页数不能超过 2000 页');
          const texts=[],failed=[];
          let len=0;
          for(let i=1;i<=pdf.numPages;i++){
            if(cancel)break;
            $('status').textContent=file.name+'　'+i+' / '+pdf.numPages+' 页';
            let content='';
            try{content=await Reader.read(pdf,i);}catch{failed.push(i);}
            texts.push(content);
            len+=content.length;
            if(len+chars>10000000)throw Error('文字量过大，请分批检索');
            if(!(i%10))await new Promise(done=>setTimeout(done,0));
          }
          if(cancel)break;
          const pages=F.prepare(texts),thin=pages.filter(p=>p.thin).map(p=>p.n);
          if(failed.length)errors.push(file.name+'　有 '+failed.length+' 页读取失败，索引可能不完整。');
          added.push({name:file.name,file,pages,thin,chars:len});chars+=len;totalPages+=pages.length;
        }catch(e){
          const reason=e.name==='PasswordException'?'文件加密，未导入。':e.name==='InvalidPDFException'?'PDF 无效或已损坏。':e.message;
          errors.push(file.name+'　'+String(reason).slice(0,150));
        }finally{if(pdf)await Reader.close(pdf).catch(()=>{});}
      }
      if(cancel)errors.push('已停止，保留完整读取的文件。');
      if(added.length){
        if(demo&&!samples){
          if($('outline').value===exampleText)$('outline').value='';
          rows=[];editCount=0;
        }
        docs=[...existing,...added];demo=samples;
        if(samples)$('outline').value=exampleText;
        drawDocs();match(true,true);
        const warnings=docs.map((d,i)=>d.thin.length?F.letter(i)+' 第 '+F.compress(d.thin).slice(0,100)+' 页':'').filter(Boolean);
        if(warnings.length)errors.push('以下页面文字过少或无法提取，请打开原页检查。'+warnings.join('，'));
      }
      notice('errors',errors.join('　'));
    }finally{busy(false);}
  }
  function modal(title,body,type=''){
    dlg.className=type;
    dlg.innerHTML='<div class="body"><div class="between"><h2 id="dialogTitle">'+h(title)+'</h2><button class="close" aria-label="关闭" id="close">'+icon('close')+'</button></div>'+body+'</div>';
    $('close').onclick=()=>dlg.close();
    dlg.setAttribute('aria-labelledby','dialogTitle');
    if(!dlg.open)dlg.showModal();
  }
  dlg.addEventListener('close',()=>{
    viewId++;
    const pdf=visiblePdf;visiblePdf=null;
    if(pdf)rendering.finally(()=>Reader.close(pdf)).catch(()=>{});
  });
  async function view(id,p=1){
    const d=docs[id];
    const version=++viewId;
    let zoom=false;
    modal(F.letter(id)+'　'+d.name,
      '<div class="between wrap"><div class="row"><button id="priorPage" aria-label="上一页">'+icon('left')+'</button><input type="number" id="pageNum" min="1" max="'+d.pages.length+'" value="'+p+'" aria-label="页码"><span>/ '+d.pages.length+'</span><button id="afterPage" aria-label="下一页">'+icon('right')+'</button></div><button class="link" id="zoom">放大查看</button></div>'+
      '<div id="sheet"></div><p class="hint" role="status" id="viewMsg">正在读取页面…</p>','viewer');
    const live=()=>dlg.open&&version===viewId;
    try{
      const pdf=await Reader.open(d.file);
      if(!live()){await Reader.close(pdf);return;}
      visiblePdf=pdf;
      let request=0;
      function draw(){
        const seq=++request,target=p,scale=zoom?1.6:1;
        $('pageNum').value=String(p);
        $('priorPage').disabled=p<=1;$('afterPage').disabled=p>=d.pages.length;
        $('viewMsg').textContent='正在显示第 '+p+' 页…';$('sheet').replaceChildren();
        rendering=rendering.catch(()=>{}).then(async()=>{
          if(!live()||seq!==request)return;
          try{
            const canvas=document.createElement('canvas');
            await Reader.render(pdf,target,canvas,scale);
            if(!live()||seq!==request)return;
            $('sheet').replaceChildren(canvas);
            $('sheet').scrollTop=$('sheet').scrollLeft=0;
            $('viewMsg').textContent='PDF 第 '+p+' 页。'+(d.thin.includes(p)?'此页提取到的文字很少，请人工核对。':'预览不显示交互批注，请以原文件为准。');
          }catch(e){if(live())$('viewMsg').textContent='无法预览，请在系统阅读器中查看原文件。';}
        });
      }
      $('priorPage').onclick=()=>{if(p>1){p--;draw();}};
      $('afterPage').onclick=()=>{if(p<d.pages.length){p++;draw();}};
      $('pageNum').onchange=()=>{
        const n=+$('pageNum').value;if(Number.isInteger(n)&&n>=1&&n<=d.pages.length)p=n;draw();
      };
      $('pageNum').onkeydown=e=>{if(e.key==='Enter')$('pageNum').blur();};
      $('zoom').onclick=()=>{zoom=!zoom;$('sheet').classList.toggle('enlarged',zoom);$('zoom').textContent=zoom?'适合窗口':'放大查看';draw();};
      draw();
    }catch(e){if(live())$('viewMsg').textContent='打开失败，请使用原文件核对。';}
  }
  $('import').innerHTML=icon('plus')+'添加 PDF';
  $('import').onclick=()=>$('file').click();
  $('file').onchange=()=>{const files=Array.from($('file').files);$('file').value='';ingest(files);};
  $('cancel').onclick=()=>{cancel=true;};
  window.addEventListener('dragover',e=>{e.preventDefault();document.body.classList.add('drag');});
  window.addEventListener('dragleave',e=>{if(!e.relatedTarget)document.body.classList.remove('drag');});
  window.addEventListener('drop',e=>{e.preventDefault();document.body.classList.remove('drag');ingest(Array.from(e.dataTransfer.files));});
  $('docs').onclick=e=>{
    const b=e.target.closest('button');if(!b)return;
    if(b.dataset.doc!=null)view(+b.dataset.doc);
    if(b.dataset.remove!=null&&confirm('移除文件并重新检索？手动排除的匹配将重置。')){
      docs.splice(+b.dataset.remove,1);notice('errors','');drawDocs();match(true,true);
    }
  };
  $('search').onclick=()=>match();
  $('clear').onclick=clear;
  $('outline').oninput=$('trim').onchange=updateActions;
  $('outline').onkeydown=e=>{if((e.ctrlKey||e.metaKey)&&e.key==='Enter'){e.preventDefault();match();}};
  $('examples').onclick=()=>{
    if(!demo&&docs.length&&!confirm('载入示例将清除当前文件和笔记，继续吗？'))return;
    demo=true;rows=[];docs=[];editCount=0;loadExamples();
  };
  $('table').onclick=e=>{
    const b=e.target.closest('button');if(!b)return;
    active=+b.dataset.i;part=0;
    drawTable();drawDetail();
    $('detail').scrollIntoView({block:'nearest'});
  };
  $('hits').onchange=e=>{
    if(e.target.dataset.keep==null)return;
    const i=+e.target.dataset.keep;
    if(e.target.checked)rows[active].excluded.delete(i);else rows[active].excluded.add(i);
    $('restore').hidden=!rows[active].excluded.size;
    editCount++;drawTable();
  };
  $('hits').onclick=e=>{
    const b=e.target.closest('button');if(!b)return;
    const hit=rows[active].hits[+b.dataset.view];view(hit.id,hit.from);
  };
  $('note').oninput=()=>{rows[active].note=$('note').value;editCount++;};
  $('restore').onclick=()=>{rows[active].excluded.clear();drawTable();drawDetail();};
  $('prev').onclick=()=>{part--;drawDetail();};
  $('next').onclick=()=>{part++;drawDetail();};
  $('md').onclick=()=>{download('CampusKit-'+Kit.date()+'-页码索引.md',F.markdown(docs,rows),'text/markdown;charset=utf-8');editCount=0;};
  $('print').onclick=()=>{
    $('paper').innerHTML='<h1>讲义页码索引</h1><p>采用 PDF 实际页序，含封面，从 1 开始。</p><ul>'+
      docs.map((d,i)=>'<li>'+h(fileName(d,i))+'</li>').join('')+'</ul>'+
      '<table><thead><tr><th>知识点</th><th>文件 · 页码</th><th>备注</th></tr></thead><tbody>'+
      rows.map(r=>'<tr><td>'+h(r.name)+'</td><td>'+h(reference(r))+'</td><td>'+h(r.note)+'</td></tr>').join('')+'</tbody></table>';
    window.print();
  };
  window.addEventListener('afterprint',()=>$('paper').replaceChildren());
  $('help').onclick=()=>{
    modal('制作讲义索引','<p>一次最多 16 份 PDF、2000 页、1000 万字，单份不超过 60 MB，合计不超过 160 MB。建议使用新版桌面浏览器。</p>'+
      '<p>每行写一个知识点，用 | 分隔近义词，每行最多 6 种写法。忽略大小写和空格，按连续文字匹配。跨页检索会尝试跳过重复页眉与页脚，不跨文件拼接。</p>'+
      '<p>索引默认包括所有匹配。点一个知识点，取消不相关段落的勾选，记录备注。变更文件或关键词后，请重新核对排除项。</p>'+
      '<p>扫描页、乱码、特殊字体、公式和多栏排版都可能漏检或错位。请点开原页核对。下载和打印仅包含文件名、知识点、页码与备注。</p>'+
      '<div class="note">PDF 只在当前页面内处理，关闭前请导出笔记。解析器为 PDF.js 6.5.438，含本地字体和字符映射。</div><button id="licenses">查看第三方许可</button>');
    $('licenses').onclick=()=>{modal('开源许可','<pre id="licenseText"></pre>');$('licenseText').textContent=PdfNotices;};
  };
  function loadExamples(){
    const samples=SampleLectures.map(([name,b64])=>new File([Uint8Array.from(atob(b64),c=>c.charCodeAt(0))],name,{type:'application/pdf'}));
    ingest(samples,true);
  }
  window.addEventListener('beforeunload',e=>{if(editCount&&!demo){e.preventDefault();e.returnValue=true;}});
  drawDocs();drawTable();loadExamples();
})();
