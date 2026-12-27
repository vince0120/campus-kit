'use strict';
(()=>{
 const {$,h,icon,download,toast}=Kit;
 const R=ReceiptMatch,T=ReceiptRecords,L=ReceiptLanguage;
 const {tr,english:en,side,role}=L,{fmt,idOf}=R;
 const modal=$('modal'),files=new Map();
 const PAGE=3;
 let data,sample=false,chosen=[],plan,openRows,view,back=[],ahead=[],page=0,dirty=false;
 let generation=0,processing=false,release=()=>{};
 const label=()=>data.title||tr('未命名活动','Untitled event');
 const button=(id,cn,eng,cls='')=>'<button type="button" class="'+cls+'" id="'+id+'">'+tr(cn,eng)+'</button>';
 const same=(a,b)=>a.length===b.length&&a.every(x=>b.includes(x));
 function warn(msg=''){$('err').textContent=msg;$('err').hidden=!msg;}
 function error(e){warn(L.error(e));}
 function enter(title,content,wide=false){
   release();release=()=>{};generation++;processing=false;
   $('dialogTitle').textContent=title;$('details').innerHTML=content;
   modal.classList.toggle('wide',wide);warn();modal.scrollTop=0;
   if(!modal.open)modal.showModal();
 }
 function close(){generation++;processing=false;release();release=()=>{};modal.close();}
 function allFiles(d=data){return d.items.flatMap(x=>x.evidence);}
 function missing(){return allFiles().filter(f=>!files.has(f.digest));}
 function cleanup(){
   const referenced=new Set([data,...back.concat(ahead).map(x=>x.data)].flatMap(v=>allFiles(v).map(f=>f.digest)));
   for(const key of files.keys())if(!referenced.has(key))files.delete(key);
 }
 function update(value,{reset=false,demo=false,preserve=false,record=true}={}){
   const next=R.validate(value);
   if(reset){
     files.clear();back=[];ahead=[];sample=demo;dirty=false;
   }else{
     if(record){back.push({data,chosen:chosen.slice(),page});if(back.length>32)back.shift();ahead=[];}
     dirty=true;
   }
   data=next;cleanup();view=T.index(data);
   openRows=R.remaining(data);plan=R.suggest(openRows);
   const keep=preserve?chosen.filter(i=>openRows.some(r=>r.id===i)):[];
   const priority=plan.edges.find(e=>e.status==='fixed');
   chosen=keep.length?keep:priority?.ids.slice()||[];
   page=0;draw();
 }
 function moveHistory(isUndo){
   const from=isUndo?back:ahead,to=isUndo?ahead:back;
   if(!from.length)return;
   to.push({data,chosen:chosen.slice(),page});
   const saved=from.pop();update(saved.data,{record:false});
   chosen=saved.chosen;page=saved.page;draw();
 }
 function stats(){
   const {paid,billed,diff}=R.amounts(data.items);
   const matched=R.total(view.groups.flat().filter(r=>r.side==='p'));
   const cells=[
    [tr('支付合计','Paid'),paid,''],[tr('发票合计','Invoiced'),billed,''],
    [tr('已确认','Confirmed'),matched,'done'],[tr('支付减发票','Paid less invoiced'),diff,diff?'warn':'']
   ];
   $('totals').innerHTML=cells.map(([title,value,color])=>'<div><span>'+title+'</span><strong class="'+color+(Math.abs(value)>99999999?' long':'')+'">'+fmt(value)+'</strong></div>').join('');
   $('name').textContent=label();$('name').title=label();
   $('demo').hidden=!sample;$('rename').hidden=sample;
   $('start').textContent=sample?tr('开始自己的','Start yours'):tr('新建项目','New event');
   $('pending').textContent=tr('剩 '+openRows.length+' 条',openRows.length+' left');
   $('undo').disabled=!back.length;$('redo').disabled=!ahead.length;
   $('export').disabled=!data.items.length;
   const n=missing().length;$('relink').hidden=!n;$('missing').hidden=!n;
   $('missing').textContent=tr('还需重新选择 '+n+' 份原件。可一次选择多份，系统按内容校验，不看文件名。',n+' originals need reconnecting. Select them in one batch. Files are matched by content.');
 }
 function status(r){
   if(r.amount<0)return ['manual',tr('退款 · 手选','Refund · manual')];
   if(plan.dense)return ['manual',tr('点选查看','Select for options')];
   const list=plan.byId.get(r.id);
   if(!list.length)return ['warn',tr('未找到等额','No suggestion')];
   const primary=list[0].status;
   if(primary==='fixed')return ['good',L.tag(primary)];
   return [primary==='choice'?'warn':'',primary==='local'?L.tag('local'):primary==='other'?L.tag('other'):tr(list.length+' 种等额',list.length+' options')];
 }
 function item(r){
   const [cls,note]=status(r),active=chosen.includes(r.id);
   const fileCount=r.evidence.filter(e=>files.has(e.digest)).length;
   const text=fileCount?tr(fileCount+' 份附件',fileCount+' files'):r.ref?('···'+r.ref.slice(-4)):'';
   return '<div class="item'+(active?' active':'')+'">'+
    '<button type="button" class="rowPick" data-pick="'+r.id+'" aria-pressed="'+active+'">'+
    '<span class="tick">'+(active?icon('check',15):'')+'</span>'+
    '<span class="grow"><span class="itemName" title="'+h(r.title)+'"><span class="id">'+idOf(r)+'</span>'+h(r.title)+'</span>'+
    '<span class="meta"><small class="'+cls+'">'+note+'</small><small>'+h(text)+'</small></span></span>'+
    '<span class="amount'+(Math.abs(r.amount)>9999999?' long':'')+'">'+fmt(r.amount)+'</span></button>'+
    '<button type="button" class="link" data-edit="'+r.id+'" aria-label="'+tr('编辑 ','Edit ')+idOf(r)+'">'+icon('edit',15)+'</button></div>';
 }
 function pile(s){
   const rows=openRows.filter(x=>x.side===s),p=s==='p';
   const box=$(p?'payments':'invoices');
   const scroll=box.querySelector('.entries')?.scrollTop||0;
   const title=p?tr('支付记录','Payments'):tr('发票','Invoices');
   box.innerHTML='<div class="between head"><h2>'+title+' <span class="tag">'+rows.length+'</span></h2>'+
    '<button class="link" data-add="'+s+'">'+icon('plus',14)+(p?tr('加支付','Add payment'):tr('加发票','Add invoice'))+'</button></div>'+
    '<div class="entries">'+(rows.length?rows.map(item).join(''):'<div class="empty">'+(data.items.some(r=>r.side===s)?tr('这一侧已核对完','All matched here'):tr('可逐条添加或批量导入','Add or import rows'))+'</div>')+'</div>';
   box.querySelector('.entries').scrollTop=scroll;
 }

 function groups(){
   $('fixedTitle').textContent=tr('已确认分组','Confirmed groups')+' · '+data.groups.length;
   const chunk=(rows,s)=>'<div class="chunk"><small>'+side(s)+'</small>'+rows.filter(r=>r.side===s).map(r=>
     '<button class="chip" data-edit="'+r.id+'">'+idOf(r)+' '+h(r.title)+'</button>').join('')+'</div>';
   $('groups').innerHTML=view.groups.map((rows,j)=>{
     const count=rows.flatMap(r=>r.evidence).filter(e=>files.has(e.digest)).length;
     const control=(op,c,t,tag,disabled=false)=>'<button data-move="'+op+'" data-index="'+j+'" aria-label="'+tr(c,t)+' '+(j+1)+'" '+(disabled?'disabled':'')+'>'+tag+'</button>';
     const up='<svg viewBox="0 0 16 16" width="15" height="15"><path d="M3 11 8 5l5 6" fill="none" stroke="currentColor" stroke-width="1.75"/></svg>';
     return '<div class="card group"><span class="number">'+String(j+1).padStart(2,'0')+'</span><div class="cost">'+fmt(R.amounts(rows).paid)+'<small>'+
      tr(count+' 份附件',count+' files')+'</small></div>'+chunk(rows,'p')+chunk(rows,'i')+'<div class="row mini">'+
      control('up','上移','Move up',up,j===0)+control('down','下移','Move down',up.replace('viewBox','style="transform:rotate(180deg)" viewBox'),j===data.groups.length-1)+control('split','拆组','Unlink',tr('拆组','Unlink'))+'</div></div>';
   }).join('')||'<div class="card pad hint">'+tr('确认后的组会按顺序排在这里。','Confirmed matches will appear here in order.')+'</div>';
 }
 function names(ids,s){return ids.map(id=>view.rows.get(id)).filter(r=>r.side===s).map(idOf).join(' + ');}
 function selection(){
   const rows=chosen.map(i=>view.rows.get(i)),amt=R.amounts(rows);
   const part=s=>{
     const entries=rows.filter(r=>r.side===s);
     return '<div class="side"><div class="between"><span>'+side(s)+' × '+entries.length+'</span><span class="money">'+fmt(R.total(entries))+'</span></div>'+
      '<div class="items">'+entries.map(r=>'<div class="between"><span>'+idOf(r)+' '+h(r.title)+'</span><span>'+fmt(r.amount)+'</span></div>').join('')+'</div></div>';
   };
   const selected=plan.edges.find(e=>same(e.ids,chosen));
   const title=amt.balanced?tr('金额一致','Balanced'):tr('差额 ','Gap ')+fmt(amt.diff);
   const tag=selected?.status||'manual';
   $('slip').innerHTML=part('p')+part('i')+
     '<div class="between diff"><span class="tag '+(tag==='choice'?'warn':tag)+'">'+L.tag(tag)+'</span><b class="'+(amt.balanced?'good':'warn')+'">'+(amt.balanced?icon('check',15)+' ':'')+title+'</b></div>';
   $('confirm').disabled=!amt.balanced;
   $('confirm').textContent=tr('确认第 '+(data.groups.length+1)+' 组','Confirm group '+(data.groups.length+1));
   $('clear').disabled=!chosen.length;
   $('short').innerHTML='<small>'+tr('支付 '+fmt(amt.paid)+' · 票 '+fmt(amt.billed),fmt(amt.paid)+' / '+fmt(amt.billed))+'</small><b>'+title+'</b>';
   $('small').hidden=!openRows.length;
   suggestions();
 }
 function suggestions(){
   let options=plan.edges,notice='';
   if(plan.dense){
     const local=chosen.length?R.local(openRows,chosen[0]):{edges:[]};
     options=local.edges;
     notice=tr('候选过多。选一条查看前 80 个局部等额组合，未做整批比较。','Many matches. Pick a row to see up to 80 local options. Global coverage was not checked.');
   }else if(plan.limited){
     notice=tr('大组仅列等额候选，未比较整组最优覆盖。','Large groups show local options only, without a global comparison.');
   }
   if(chosen.length>0&&chosen.length<=4){
     const focus=options.filter(e=>chosen.every(id=>e.ids.includes(id)));
     const rest=options.filter(e=>!chosen.every(id=>e.ids.includes(id)));
     options=focus.concat(rest);
   }
   const count=Math.ceil(options.length/PAGE);
   page=Math.max(0,Math.min(page,count-1));
   $('pagination').hidden=count<=1;
   $('back').disabled=!page;$('next').disabled=page+1>=count;
   $('status').textContent=(page+1)+' / '+count;
   const note=plan.dense?tr('先从两边任意选一条','Pick a row first'):openRows.length?
    tr('没有其他建议。可两侧多选，手动核对。','No suggestions. Select rows on both sides manually.'):tr('暂无待处理的记录','Nothing left to match');
   $('options').innerHTML=options.slice(page*PAGE,(page+1)*PAGE).map(e=>{
     const key=e.ids.join(','),active=same(chosen,e.ids);
     const name=names(e.ids,'p')+' ↔ '+names(e.ids,'i');
     return '<button data-option="'+key+'" class="'+(active?'chosen':'')+'" aria-pressed="'+active+'"><span>'+name+'</span><small class="'+(e.status==='choice'?'warn':'good')+'">'+L.tag(e.status)+'</small></button>';
   }).join('')||'<p class="hint">'+note+'</p>';
   $('reason').textContent=notice||tr('组合只按金额推算，确认前请核对商家、日期和原件。','Amounts alone can coincide. Check the vendor, date and originals.');
 }
 function draw(){stats();pile('p');pile('i');selection();groups();}
 function select(ids){
   chosen=ids;page=0;pile('p');pile('i');selection();
 }
 function reorder(op,index){
   const next=data.groups.slice();
   if(op==='split'){
     const [ids]=next.splice(index,1);
     update({...data,groups:next});select(ids);return;
   }
   const j=index+(op==='up'?-1:1);
   if(j<0||j>=next.length)return;
   [next[index],next[j]]=[next[j],next[index]];
   update({...data,groups:next},{preserve:true});
 }
 function confirm(){
   try{
     update(R.confirm(data,chosen));
     toast(tr('已加入第 '+data.groups.length+' 组','Confirmed group '+data.groups.length));
   }catch(e){toast(L.error(e));}
 }
 function save(){
   download('receipt-match.json',JSON.stringify(data,null,2),'application/json;charset=utf-8');
   dirty=false;toast(tr('进度含记录与附件校验值，不含原件','Records and attachment digests saved. Originals are separate.'));
 }
 function reminder(){
   return !sample&&dirty?'<div class="error">'+tr('有未保存的更改。先保存进度，避免替换后丢失。','Unsaved changes. Save the current project before replacing it.')+'</div>':'';
 }
 function start(next){
   enter(tr('新建活动','New event'),reminder()+'<label class="field">'+tr('活动名称（选填）','Event name (optional)')+
     '<input id="newName" maxlength="64" placeholder="'+tr('例如，迎新分享会','e.g. Welcome event')+'"></label>'+
     '<p class="sub">'+(sample?tr('从空白清单开始，示例记录不会混进来。','Start blank, without the demo entries.'):tr('新建会替换当前活动。已下载的文件不受影响。','This replaces the current event. Downloaded files are unaffected.'))+'</p>'+
     '<div class="footer">'+(!sample?button('backup','先保存','Save current'):'')+button('create','从空白开始','Start blank','primary')+'</div>');
   if($('backup'))$('backup').onclick=save;
   $('create').onclick=()=>{
     try{
       update(R.blank($('newName').value),{reset:true});
       if(next)next();else close();
     }catch(e){error(e);}
   };
   $('newName').focus();
 }
 function rename(){
   enter(tr('活动名称','Event name'),'<label class="field">'+tr('项目名称','Title')+'<input id="newName" maxlength="64" value="'+h(data.title)+'"></label>'+button('apply','保存名称','Rename','primary'));
   $('apply').onclick=()=>{try{update({...data,title:$('newName').value},{preserve:true});close();}catch(e){error(e);}};
 }

 function open(){
   enter(tr('打开进度','Open project'),reminder()+
    '<p>'+tr('选择在报销对票里保存的 JSON。打开后，可批量重连本机原件。','Choose a saved Receipt Match JSON project. You can then reconnect local files in a batch.')+'</p>'+
    '<input type="file" id="project" hidden accept=".json,application/json"><div class="actions">'+button('pickProject','选择 JSON','Open JSON','primary')+button('demoAgain','打开示例','Open demo')+button('backup','先保存当前','Save current')+'</div>'+
    '<p class="sub">'+tr('项目包含摘要和编号，不会上传或自动保存。请自己保管下载的进度文件。','The project includes item names and references. Keep downloads private. No uploads or autosave.')+'</p>');
   $('backup').onclick=save;$('demoAgain').onclick=()=>{update(T.demo(en()),{reset:true,demo:true});close();};
   $('pickProject').onclick=()=>$('project').click();
   const seq=generation;
   $('project').onchange=async e=>{
     const f=e.target.files[0];if(!f)return;
     e.target.value='';
     try{
       if(f.size>1200000)R.fail('project');
       const d=R.restore(await f.text());if(generation!==seq)return;
       update(d,{reset:true});close();
     }catch(err){if(seq===generation)error(err);}
   };
 }
 function paste(){
   if(sample){start(paste);return;}
   enter(tr('批量导入','Import records'),
    '<label class="field">'+tr('加到哪一侧','Add to')+'<select id="which"><option value="p">'+tr('支付记录','Payments')+'</option><option value="i">'+tr('发票','Invoices')+'</option></select></label>'+
    '<p class="sub">'+tr('从表格复制摘要、金额、编号三列及表头。编号可省略。金额按元记，退款填负数。','Copy item, amount and optional reference with their headers. Use CNY and negative amounts for refunds.')+'</p>'+
    '<textarea id="raw" aria-label="'+tr('导入表格','Records')+'" rows="6" placeholder="'+tr('摘要&#9;金额&#9;编号&#10;海报&#9;18.50&#9;A01','item&#9;amount&#9;reference&#10;Poster&#9;18.50&#9;A01')+'"></textarea>'+
    '<input type="file" id="csvFile" hidden accept=".csv,.tsv,.txt"><div class="between wrap mini">'+button('readCsv','读 CSV / TSV','Open CSV / TSV')+button('template','下载模板','Get template','link')+'</div>'+
    '<p id="summary" role="status"></p>'+button('import','确认添加','Add records','primary'));
   const seq=generation;
   let prepared;
   function check(){
     prepared=null;$('import').disabled=true;warn();$('summary').textContent='';
     if(!$('raw').value.trim()){$('summary').textContent=tr('等待导入。最多 120 条。','Paste a table. Up to 120 records.');return;}
     try{
       const rows=T.parse($('raw').value);
       prepared=R.addMany(data,$('which').value,rows);
       $('summary').textContent=side($('which').value)+' × '+rows.length+' · '+fmt(R.total(rows));
       $('import').disabled=false;
     }catch(e){error(e);}
   }
   $('template').onclick=()=>download('receipt-template.csv','\ufeff'+tr('摘要,金额,编号','item,amount,reference')+'\r\n','text/csv;charset=utf-8');
   $('readCsv').onclick=()=>$('csvFile').click();
   $('csvFile').onchange=async e=>{
     const f=e.target.files[0];if(!f)return;e.target.value='';
     prepared=null;$('import').disabled=true;$('raw').value='';$('summary').textContent='…';
     try{
       if(f.size>600000)R.fail('table');
       const s=await f.text();if(seq!==generation)return;
       $('raw').value=s;check();
     }catch(err){if(seq===generation){check();error(err);}}
   };
   $('which').onchange=$('raw').oninput=check;
   $('import').onclick=()=>{if(prepared){update(prepared);close();}};
   check();
 }
 function reconnect(){
   const n=missing().length;
   enter(tr('批量重连原件','Reconnect originals'),
    '<p>'+tr('仍缺 '+n+' 份。选择一批原始文件，只有内容相同的文件才会重新连到记录，名称改变也可以。','Missing '+n+' files. Only byte-identical files will be reattached. Renaming is fine.')+'</p>'+
    '<input type="file" id="originals" multiple hidden accept=".pdf,.png,.jpg,.jpeg,.webp">'+button('selectFiles','选择原件','Choose files','primary')+'<small id="progress" role="status"></small>');
   const seq=generation;
   $('selectFiles').onclick=()=>$('originals').click();
   $('originals').onchange=async e=>{
     const batch=Array.from(e.target.files);e.target.value='';
     if(!batch.length)return;
     if(batch.length>1000||batch.reduce((n,f)=>n+f.size,0)>250*1024*1024){warn(tr('请分批选择，每次最多 250 MB。','Select up to 250 MB at a time.'));return;}
     const want=new Map(missing().map(f=>[f.digest,f])),matched=new Map();
     $('selectFiles').disabled=true;warn();
     for(const [i,f] of batch.entries()){
       if(generation!==seq)return;
       $('progress').textContent=(i+1)+' / '+batch.length;
       try{
         const info=await T.inspect(f,'invoice'),record=want.get(info.digest);
         if(record&&record.ext===info.ext&&record.bytes===f.size)matched.set(info.digest,f);
       }catch(err){if(err.code==='browser'&&generation===seq){error(err);$('selectFiles').disabled=false;return;}}
     }
     if(generation!==seq)return;
     matched.forEach((f,key)=>files.set(key,f));draw();
     const left=missing().length;
     const msg=tr('重连 '+matched.size+' 份，还缺 '+left+' 份。','Reattached '+matched.size+' files, '+left+' missing.');
     if(!left){close();toast(msg);}else{$('progress').textContent=msg;$('selectFiles').disabled=false;}
   };
 }

 function edit(s,current=null){
   if(sample&&!current){start(()=>edit(s));return;}
   const invoice=s==='i',locked=current&&view.byId.has(current.id);
   const row=current||{id:R.nextId(data.items),title:'',amount:null,ref:'',side:s,evidence:[]};
   const docs=row.evidence.slice(),staged=new Map(),fileFor=f=>staged.get(f.digest)||files.get(f.digest);
   enter((current?idOf(current)+' · ':tr('添加','Add '))+side(s),
    '<div class="side-by-side"><form id="record">'+
     '<label class="field">'+tr('摘要','Item')+'<input required id="item" maxlength="70" value="'+h(row.title)+'" placeholder="'+tr('如，宣传海报','e.g. Posters')+'"></label>'+
     '<div class="fields"><label class="field">'+tr('金额（元）','Amount (CNY)')+'<input id="amount" type="text" required maxlength="28" placeholder="0.00" value="'+(row.amount!=null?R.decimal(row.amount):'')+'" '+(locked?'disabled':'')+'></label>'+
     '<label class="field">'+tr('编号（选填）','Reference (optional)')+'<input id="ref" type="text" maxlength="80" value="'+h(row.ref)+'"></label></div>'+
     (locked?'<p class="hint">'+tr('这条已确认。修改金额请先拆组。','Unlink this group before changing the amount.')+'</p>':'')+
     (sample?'<p class="note">'+tr('当前为示例。新建自己的活动后可附原件。','Demo. Start your own event to add originals.')+'</p>':
      '<div class="stack upload"><div class="actions">'+(invoice?'<strong>'+role('invoice')+'</strong>':'<select id="role" aria-label="'+tr('材料类型','File type')+'"><option value="payment">'+role('payment')+'</option><option value="order">'+role('order')+'</option></select>')+
      button('attach','加附件','Attach files','soft')+'</div>'+
      '<small>'+tr('PDF、PNG、JPEG 或 WebP，每份 ≤ 20 MB，最多 8 份。','PDF, PNG, JPEG or WebP. Up to 8 files of 20 MB each.')+'</small>'+
      '<input type="file" id="proof" accept=".pdf,.png,.jpg,.jpeg,.webp" multiple hidden><div id="files"></div></div>')+
     '<div class="footer">'+(current&&!locked?button('remove','移除记录','Delete row','link danger'):'')+'<button class="primary" id="apply" type="submit">'+tr('保存这条','Save row')+'</button></div></form>'+
     '<div class="stack"><div class="preview stack" id="preview"></div><div id="suggested" class="note" hidden></div>'+
     '<p class="hint">'+tr('只读文字版 PDF 首页的已标注金额，不做 OCR。请对照原件再采用。','Hints use labeled totals on the first PDF page. No OCR. Verify against the original.')+'</p></div></div>',true);
   const seq=generation;
   let shown=-1,task=0,url=null,openPdf=null;
   function reset(){
     task++;
     if(url){URL.revokeObjectURL(url);url=null;}
     if(openPdf){Reader.close(openPdf).catch(()=>{});openPdf=null;}
   }
   release=reset;
   function renderFiles(){
     if(!$('files'))return;
     $('files').innerHTML=docs.map((f,k)=>{
       const kind=f.ext.toUpperCase();
       const desc=role(f.role)+' '+(k+1)+' · '+kind;
       return '<div class="between"><button type="button" class="'+(k===shown?'current':'')+'" data-show="'+k+'">'+desc+'</button>'+
         '<small>'+(!fileFor(f)?tr('待重连','Missing'):Math.ceil(f.bytes/1024)+' KB')+'</small>'+
         '<button type="button" data-drop="'+k+'" aria-label="'+tr('移除 ','Remove ')+desc+'">'+icon('close',14)+'</button></div>';
     }).join('');
     $('attach').disabled=processing||docs.length>=8;
   }
   function displayHints(v){
     if(!v||!invoice&&v.amount===null)return;
     const suggest=$('suggested');
     suggest.hidden=false;
     const amount=v.amount!==null&&!locked?R.decimal(v.amount):'',ref=v.ref&&invoice?v.ref:'';
     if(v.ambiguous){suggest.textContent=tr('检测到相互冲突的字段，请手动核对。','Conflicting labels. Check the document manually.');return;}
     if(!amount&&!ref){
       suggest.textContent=tr('未读到明确金额或编号，请照原件填写。','No clear total or reference. Enter the fields manually.');return;
     }
     suggest.innerHTML='<div>'+tr('待核对字段','Check these hints')+'</div><strong>'+h([amount&&'¥'+amount,ref].filter(Boolean).join(' · '))+'</strong> '+
      button('useHint','填入空白项','Fill empty fields','link');
     $('useHint').onclick=()=>{
       if(amount&&!$('amount').value.trim())$('amount').value=amount;
       if(ref&&!$('ref').value.trim())$('ref').value=ref;
       $('item').focus();
     };
   }
   async function preview(i){
     reset();shown=i;renderFiles();
     const stamp=task,alive=()=>generation===seq&&stamp===task;
     const box=$('preview');
     $('suggested').hidden=true;box.replaceChildren();
     if(i<0||!docs[i]){box.innerHTML='<p class="hint">'+tr('选择附件后可在这里查看，点图片放大。','Select a file to see it here. Click a preview to enlarge it.')+'</p>';return;}
     const f=docs[i],source=fileFor(f);
     if(!source){box.textContent=tr('未重连。请回到顶部点「重连附件」。','Reconnect the file from the event header.');return;}
     box.innerHTML='<div class="between"><strong>'+role(f.role)+' '+(i+1)+'</strong><small id="pageNum">…</small></div>'+
       '<div class="image" id="sheet"></div><div class="actions mini" id="browse"></div>';
     const screen=$('sheet');screen.onclick=()=>screen.classList.toggle('large');
     if(f.ext!=='pdf'){
       url=URL.createObjectURL(source);
       const image=new Image();image.alt=role(f.role);
       image.onerror=()=>{if(alive())box.textContent=tr('预览失败，请检查图片。','Image preview failed. Check the file.');};
       image.src=url;screen.append(image);$('pageNum').textContent=f.ext.toUpperCase();return;
     }
     let pdf;
     try{
       pdf=await Reader.open(source);
       if(!alive())return;
       const count=pdf.numPages;
       let pageNum=1;
       const show=async n=>{
         if(!alive()||n<1||n>count)return;
         pageNum=n;
         $('browse').replaceChildren();
         $('pageNum').textContent=n+' / '+count;
         const canvas=document.createElement('canvas');screen.replaceChildren(canvas);
         try{await Reader.render(pdf,n,canvas,1);}catch{
           if(alive())screen.textContent=tr('此页无法预览。','Page preview unavailable.');
         }
         if(!alive())return;
         if(count>1){
           $('browse').innerHTML=button('pageBefore','上一页','Previous')+button('pageNext','下一页','Next');
           $('pageBefore').disabled=pageNum===1;$('pageNext').disabled=pageNum===count;
           $('pageBefore').onclick=()=>show(n-1);$('pageNext').onclick=()=>show(n+1);
         }
       };
       openPdf=pdf;
       // The next preview or dialog close releases this PDF worker.
       const body=await Reader.read(pdf,1).catch(()=>'');
       if(!alive())return;
       displayHints(T.hints(body));
       await show(1);
     }catch{
       if(alive())box.textContent=tr('PDF 无法预览。请检查是否加密或损坏。','Could not preview the PDF. Check for encryption or damage.');
     }finally{
       if(pdf&&!alive())await Reader.close(pdf).catch(()=>{});
     }
   }
   function candidate(attachments){
     const record={id:row.id,side:s,title:$('item').value.trim(),amount:R.cents($('amount').value),ref:$('ref').value.trim(),evidence:attachments};
     return R.validate({...data,items:current?data.items.map(r=>r.id===current.id?record:r):[...data.items,record]});
   }
   if(!sample){
     $('attach').onclick=()=>$('proof').click();
     $('proof').onchange=async e=>{
       const selected=Array.from(e.target.files);e.target.value='';if(!selected.length||processing)return;
       warn();
       const kind=invoice?'invoice':$('role').value;
       const incoming=[],batch=new Map();
       processing=true;$('apply').disabled=true;$('attach').disabled=true;
       try{
         if(docs.length+selected.length>8)R.fail('count');
         const others=data.items.filter(x=>x.id!==row.id).flatMap(x=>x.evidence);
         const existing=new Set([...others,...docs].map(f=>f.digest));
         let bytes=[...others,...docs].reduce((n,f)=>n+f.bytes,0);
         for(const file of selected){
           if(seq!==generation)return;
           const info=await T.inspect(file,kind);
           if(existing.has(info.digest))R.fail('repeat');
           existing.add(info.digest);bytes+=info.bytes;if(bytes>200*1024*1024)R.fail('bytes');
           incoming.push(info);batch.set(info.digest,file);
         }
         if(seq!==generation)return;
         const first=docs.length;docs.push(...incoming);
         batch.forEach((f,key)=>staged.set(key,f));preview(first);
       }catch(err){if(seq===generation)error(err);}
       finally{if(seq===generation){processing=false;$('apply').disabled=false;renderFiles();}}
     };
     $('files').onclick=e=>{
       if(processing)return;
       const el=e.target.closest('button');if(!el)return;
       if(el.dataset.show!=null)preview(Number(el.dataset.show));
       if(el.dataset.drop!=null){
         docs.splice(+el.dataset.drop,1);
         preview(Math.min(docs.length-1,shown));warn();
       }
     };
   }
   $('record').onsubmit=e=>{
     e.preventDefault();if(processing)return;
     try{
       const next=candidate(docs);
       docs.forEach(f=>{if(staged.has(f.digest))files.set(f.digest,staged.get(f.digest));});
       update(next,{preserve:!!current});close();
     }catch(err){error(err);}
   };
   if($('remove'))$('remove').onclick=()=>{
     if(processing)return;
     update({...data,items:data.items.filter(x=>x.id!==row.id)});close();
     toast(tr('已移除，可撤销','Removed. Undo is available.'));
   };
   preview(docs.length?0:-1);
 }

 function output(){
   const pack=T.packet(data,files),count=pack.entries.length;
   const incomplete=pack.missing.length;
   const summary=[
    tr('已确认 '+data.groups.length+' 组，包含 '+count+' 份原件。',data.groups.length+' confirmed groups with '+count+' original files.'),
    tr('未确认 '+openRows.length+' 条，只列在完整清单。',openRows.length+' unconfirmed rows appear only on the full list.'),
    tr('已确认中有 '+pack.unlinked+' 条未附原件，'+incomplete+' 份附件待重连。',pack.unlinked+' confirmed rows have no attachments. '+incomplete+' files need reconnecting.')
   ];
   enter(tr('导出材料','Export records'),
    '<div id="summary">'+summary.map(x=>'<span>'+x+'</span>').join('')+'</div>'+
    '<label class="check"><input id="withRef" type="checkbox">'+tr('清单中包含完整编号（默认隐藏）','Include full references in CSV (hidden by default)')+'</label>'+
    '<p class="hint">'+tr('在表格软件中把编号列按文本导入，避免长编号被截断。支付与发票分别统计，请勿把两类金额相加。','Import references as text to preserve long IDs. Sum payments and invoices separately.')+'</p>'+
    button('csv','下载完整核对清单 · CSV','Download full CSV','soft')+
    '<hr class="rule"><p>'+tr('材料包按组序排列，每组内依次为发票、订单和支付证明。包含已确认明细，不改变原件内容。','The ZIP includes confirmed rows only. Files sort by group, then invoice, order and proof of payment. Original bytes are unchanged.')+'</p>'+
    (incomplete?'<p class="warn">'+tr('请先重连已确认组中缺少的附件。','Reconnect the missing originals first.')+'</p>':'')+
    (!count?'<p class="hint">'+tr('给已确认组添加附件即可下载 ZIP。','Attach files to confirmed rows to enable ZIP.')+'</p>':'')+
    '<label class="check"><input id="ack" type="checkbox">'+tr('我已核对选入的原件与缺件。附件内容可能包括姓名、账号和位置等敏感信息。','I checked included and missing originals. Files may contain names, account details or location information.')+'</label>'+
    button('zip','下载已确认材料 · ZIP','Download confirmed ZIP','primary')+'<small id="progress" role="status"></small>');
   const seq=generation;
   const refresh=()=>$('zip').disabled=!!incomplete||!count||!$('ack').checked||processing;
   $('ack').onchange=refresh;refresh();
   $('csv').onclick=()=>download('receipt-review.csv',T.csv(data,files,en(),$('withRef').checked),'text/csv;charset=utf-8');
   $('zip').onclick=async()=>{
     if(incomplete||!count||!$('ack').checked||processing)return;
     processing=true;refresh();warn();
     const controls=[$('ack'),$('withRef')];controls.forEach(el=>el.disabled=true);
     try{
       const csv=T.csv(data,files,en(),$('withRef').checked,true);
       const zip=await Packet.archive([{name:'00-list.csv',file:new Blob([csv])},...pack.entries],(n,total)=>{
         if(seq!==generation)R.fail('zip');
         $('progress').textContent=n+' / '+total;
       });
       if(seq===generation)download('receipts.zip',zip,'application/zip');
     }catch{if(seq===generation)error({code:'zip'});}
     finally{if(seq===generation){processing=false;controls.forEach(el=>el.disabled=false);refresh();}}
   };
 }
 function help(){
   const steps=[
    tr('从新建活动开始，逐条添加或粘贴带表头的付款、发票。用铅笔按钮登记附件。编号选填，同一侧不可重复。','Start an event. Add rows or import a table with headers. Click the pencil to attach files. Optional references must be unique on each side.'),
    tr('点选两边的明细，或在中间点一个等额组合。系统会先选中一组建议。请自己核实日期、商家和原件，再确认。','Select rows on both sides or pick a suggestion. A suggested group may be highlighted. Verify the dates, vendors and originals before confirming.'),
    tr('建议只使用正金额，尝试一对一、一对二、一对三及反向组合。先让对上金额尽量大，再让覆盖的记录尽量多。多对多、负数退款或更多明细可以手动勾选。','Suggestions use positive values and compare one payment with up to three invoices, or vice versa. They maximize matched value, then covered rows. Select larger groups or refunds manually.'),
    tr('「优先核对」出现在限制内所有最优分组中，「有多解」只在其中一部分出现。「其他等额」金额相同，但整体覆盖不占优。都要核对原件。','Review first appears in all optimal plans under these limits. Ambiguous appears in some. Alternative balances on its own but reduces coverage. Check each against the originals.'),
    tr('有关联的候选若超过 18 条记录、100 个组合或 65,000 个搜索状态，只做局部比较。整批超过 6,000 个组合时，点一条查看最多 80 个候选。','Connected sets over 18 rows, 100 combinations or 65,000 search states get local options only. Beyond 6,000 combinations, select one row for up to 80 local choices.'),
    tr('已确认组可调整顺序、补附件、拆开重选。保存的 JSON 不含原始文件，重新打开时请重连附件。数据不会自动保存。','Reorder, edit or unlink confirmed groups. Saved JSON contains records and digests. Reconnect original files on reopening. There is no autosave.'),
    tr('只做材料整理，不验证发票真伪或判断能否报销。付款和发票表内的金额分别求和，不应把两栏加在一起。','This organizes records. It does not authenticate invoices or determine eligibility. Payment and invoice columns are two sides of the same expense.')
   ];
   enter(tr('核对与分组','How matching works'),'<ol class="sub">'+steps.map(x=>'<li>'+x+'</li>').join('')+'</ol>');
 }
 L.header();
 $('close').onclick=close;
 modal.oncancel=e=>{e.preventDefault();close();};
 $('lang').onclick=()=>{
   const before=en();L.change();
   if(sample){
     const original=T.demo(before),translated=T.demo(en());
     for(const version of [data,...back.concat(ahead).map(x=>x.data)]){
       version.items=version.items.map(r=>{
         const old=original.items.find(x=>x.id===r.id);
         return old&&r.title===old.title?{...r,title:translated.items.find(x=>x.id===r.id).title}:r;
       });
       version.title=translated.title;
     }
     view=T.index(data);openRows=R.remaining(data);
   }
   draw();
 };
 $('open').onclick=open;$('save').onclick=save;$('export').onclick=output;
 $('start').onclick=()=>start();$('rename').onclick=rename;$('relink').onclick=reconnect;
 $('pasteButton').onclick=paste;$('help').onclick=$('how').onclick=help;
 $('undo').onclick=()=>moveHistory(true);$('redo').onclick=()=>moveHistory(false);
 $('jump').onclick=()=>$('center').scrollIntoView({block:'start'});
 $('confirm').onclick=confirm;$('clear').onclick=()=>select([]);
 $('back').onclick=()=>{page--;suggestions();};$('next').onclick=()=>{page++;suggestions();};
 $('options').onclick=e=>{
   const option=e.target.closest('[data-option]');
   if(option)select(option.dataset.option.split(',').map(Number));
 };
 document.querySelector('main').addEventListener('click',e=>{
   const el=e.target.closest('button');
   if(!el)return;
   const d=el.dataset;
   if(d.add)edit(d.add);
   if(d.edit){const row=view.rows.get(+d.edit);edit(row.side,row);}
   if(d.pick){
     const id=+d.pick;
     select(chosen.includes(id)?chosen.filter(x=>x!==id):chosen.concat(id));
     document.querySelector('[data-pick="'+id+'"]')?.focus({preventScroll:true});
   }
   if(d.move)reorder(d.move,+d.index);
 });
 update(T.demo(en()),{reset:true,demo:true});
})();
