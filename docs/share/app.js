'use strict';
(()=>{
 const {$,h,toast,copy,download,icon}=Kit,L=Ledger,dlg=$('dialog');
 const blank=(name,people,rows=[])=>({format:'CampusKit/share/1',name,people,rows});
 let state,book,demo=true,page=0,dirty=false;
 const count=10;
 const yu=v=>'¥'+L.money(v), name=i=>h(book.people[i]), balance=v=>v?(v>0?'待收 ':'待付 ')+yu(Math.abs(v)):'已结清';
 function show(title,body,button,submit){
   dlg.innerHTML='<form><div class="between"><h2>'+h(title)+'</h2><button class="close" type="button" aria-label="关闭" id="close">'+icon('close')+'</button></div>'+
    body+'<p class="error" role="alert" id="err" hidden></p><button class="primary" id="accept">'+h(button)+'</button></form>';
   $('close').onclick=()=>dlg.close();
   dlg.querySelector('form').onsubmit=ev=>{
     ev.preventDefault();
     try{if(submit)submit();else dlg.close();}
     catch(err){$('err').hidden=false;$('err').textContent=err.message;$('err').scrollIntoView({block:'nearest'});}
   };
   if(!dlg.open)dlg.showModal();
   dlg.scrollTop=0;
 }
 function apply(b,sample=false,modified=true){
   const next=L.compute(b);
   book=next.book;state=next;demo=sample;dirty=modified;
   dlg.close();page=0;draw();
 }
 function example(){
   apply(blank('郊游社 · 周六徒步',['林遥','夏天','周砚','小满','许舟'],[
     {type:'bill',id:1,title:'往返拼车',paid:[11000,0,5000,0,0],units:[1,1,1,1,1]},
     {type:'bill',id:2,title:'午餐与饮料',paid:[0,8670,0,0,0],units:[1,1,2,1,1]},
     {type:'bill',id:3,title:'登山杖租借',paid:[0,0,0,4500,0],units:[1,0,1,1,0]},
     {type:'refund',id:4,of:1,to:0,value:1280},
     {type:'paid',id:5,from:4,to:0,value:2000}
   ]),true,false);
 }
 function overwrite(f){
   if(!dirty){f();return;}
   show('替换当前账本','<p>当前内容还没有保存。继续会清空本页记录。</p><button type="button" id="keep">先保存现有账本</button>','继续替换',f);
   $('keep').onclick=()=>{save();dlg.close();};
 }
 function save(){
   download('分分清-'+Kit.date()+'.json',JSON.stringify(book,null,2),'application/json');
   dirty=false;toast('已生成账本，请确认文件下载成功');
 }
 function members(fresh){
   const locked=!fresh&&book.rows.length>0;
   show(fresh?'新建活动':'编辑成员',
    '<label class="field">活动名称<input id="title" required maxlength="48" placeholder="如 周日聚餐" value="'+(fresh?'':h(book.name))+'"></label>'+
    (locked?'<div class="stack distribute">'+book.people.map((n,i)=>'<label class="row"><small>'+(i+1)+'</small><input aria-label="成员 '+(i+1)+'" class="membername" required maxlength="18" value="'+h(n)+'"></label>').join('')+'</div><p class="hint">每个位置对应历史账目中的同一个人。仅用于更改称呼，请勿调换顺序。</p>':'')+
    '<label class="field">'+(locked?'追加成员 · 可留空':'成员昵称')+'<textarea rows="'+(locked?2:5)+'" id="members" placeholder="每行一位，或用顿号分隔">'+(fresh||locked?'':h(book.people.join('\n')))+'</textarea><small>2 至 80 人。'+(locked?'新增成员不参与历史账目的分摊。':'同名请用不同昵称。')+'</small></label>',
    fresh?'创建账本':'应用更改',()=>{
      const extra=$('members').value.split(/[\n,，、]/).map(x=>x.trim()).filter(Boolean);
      const people=L.names([...Array.from(dlg.querySelectorAll('.membername'),x=>x.value),...extra]);
      const rows=fresh?[]:book.rows.map(r=>r.type==='bill'?{...r,units:r.units.concat(extra.map(()=>0)),paid:r.paid.concat(extra.map(()=>0))}:r);
      apply(blank($('title').value,people,rows),!fresh&&demo);
    });
 }
 function options(p=-1){return '<option value="">选择成员</option>'+book.people.map((_,i)=>'<option value="'+i+'" '+(p===i?'selected':'')+'>'+name(i)+'</option>').join('');}
 function record(row,edit){
   const rows=edit?book.rows.map(r=>r.id===row.id?row:r):[...book.rows,row];
   apply({...book,rows},demo);
 }
 function numInput(id,label,value=''){
   return '<label class="field">'+label+'<input required inputmode="decimal" id="'+id+'" placeholder="0.00" value="'+value+'"></label>';
 }
 function item(entry){
   const id=entry?.id||L.next(book),edit=!!entry;
   const people=book.people;
   const inputs=people.map((n,i)=>{
     const w=entry?entry.units[i]:1;
     return '<div class="dist"><label><input type="checkbox" class="use" data-i="'+i+'" '+(w?'checked':'')+'>'+h(n)+'</label>'+
       '<input id="p'+i+'" inputmode="decimal" placeholder="0.00" aria-label="'+h(n)+'垫付金额" value="'+(entry?.paid[i]?L.money(entry.paid[i]):'')+'">'+
       '<input id="w'+i+'" type="number" min="0" max="9999" step="1" aria-label="'+h(n)+'分摊份数" value="'+w+'"></div>';
   }).join('');
   function read(){
     const paid=people.map((_,i)=>L.parse($('p'+i).value.trim()||0));
     const units=people.map((_,i)=>{
       const s=$('w'+i).value;
       if(!/^\d{1,4}$/.test(s))throw Error('份数应为 0–9999 的整数');
       return Number(s);
     });
     return {type:'bill',id,paid,units,title:$('title').value};
   }
   show(edit?'修改消费':'记一笔消费',
    '<label class="field">消费项目<input id="title" maxlength="50" required placeholder="如 餐费、拼车" value="'+h(entry?.title||'')+'"></label>'+
    '<p class="hint">把每个人实际付出的钱写在垫付栏。打勾的人参与分摊，份数 2 表示承担双份。未参加的人也能垫付。</p>'+
    '<div class="row"><button type="button" id="all" class="soft">全员均摊</button><button type="button" id="none" class="link">清空分摊</button></div>'+
    '<div class="distribute"><div class="dist head"><span>参与者</span><span>垫付 / 元</span><span>份数</span></div>'+inputs+'</div><div id="estimate" class="note"></div>'+
    (edit?'<p class="hint">改动会重新计算该项目的后续退款，已经登记的转账记录会保留。</p>':''),
    edit?'保存更改':'记录消费',()=>record(read(),edit));
   const recalc=()=>{
     try{
       const {paid,units}=read();
       $('estimate').textContent='总计 '+yu(L.sum(paid))+' · '+paid.filter(Boolean).length+' 人垫付 · '+units.filter(Boolean).length+' 人分 '+L.sum(units)+' 份';
     }catch(e){$('estimate').textContent=e.message;}
   };
   function participation(value){
     for(const x of dlg.querySelectorAll('.use')){x.checked=!!value;$('w'+x.dataset.i).value=value;}
     recalc();
   }
   $('all').onclick=()=>participation(1);$('none').onclick=()=>participation(0);
   dlg.querySelector('form').oninput=ev=>{
     const x=ev.target;
     if(x.classList.contains('use'))$('w'+x.dataset.i).value=x.checked?1:0;
     else if(/^w\d+$/.test(x.id))dlg.querySelector('[data-i="'+x.id.slice(1)+'"]').checked=Number(x.value)>0;
     recalc();
   };
   recalc();
 }
 function refund(entry){
   const edit=!!entry,id=entry?.id||L.next(book);
   const before=edit?state.events.slice(0,state.events.findIndex(r=>r.id===id)):state.events;
   const optionsBills=before.filter(b=>b.type==='bill'&&(b.remaining||entry?.of===b.id)).map(b=>{
     const amount=b.remaining+(entry?.of===b.id?entry.value:0);
     return '<option value="'+b.id+'" '+(entry?.of===b.id?'selected':'')+'>#'+b.id+' '+h(b.title)+' · 可退 '+yu(amount)+'</option>';
   });
   if(!optionsBills.length)return toast('请先登记尚未退完的消费');
   show(edit?'修改退款':'记原单退款',
    '<label class="field">关联原单<select id="of" required>'+optionsBills.join('')+'</select></label>'+
    '<label class="field">实际拿到退款的成员<select id="to" required>'+options(entry?.to)+'</select></label>'+
    numInput('amount','退款金额 / 元',edit?L.money(entry.value):'')+
    '<p class="note">由收款人代收，按原单每个人尚未退回的分摊金额抵扣。成员互相还钱请用“记转账”。</p>',
    edit?'保存修改':'记入退款',()=>record({type:'refund',id,of:Number($('of').value),to:Number($('to').value),value:L.parse($('amount').value)},edit));
 }
 function transfer(entry){
   const edit=!!entry?.id,id=entry?.id||L.next(book);
   show(edit?'更正已转账记录':'登记已完成的转账',
    '<label class="field">转出成员<select id="from" required>'+options(entry?.from)+'</select></label>'+
    '<label class="field">收到转账的成员<select id="to" required>'+options(entry?.to)+'</select></label>'+
    numInput('amount','已转账金额 / 元',entry?L.money(entry.value):'')+
    '<p class="note">本工具只记账。请核对实际到账后再登记，避免重复计算。</p>',
    edit?'保存更正':'确认已转账',()=>{
      const s=$('amount').value.normalize('NFKC').trim();
      const value=entry&&s===L.money(entry.value)?entry.value:L.parse(s);
      record({type:'paid',id,from:Number($('from').value),to:Number($('to').value),value},edit);
    });
 }
 function detail(r){
   const bill=r.type==='bill',ref=r.type==='refund';
   const linked=state.events.some(x=>x.type==='refund'&&x.of===r.id);
   show(bill?'消费明细':ref?'退款明细':'已转账明细',
    '<p><b>'+h(r.title||'成员之间转账')+' · '+yu(r.value)+'</b></p>'+
    (ref?'<p>关联原单 #'+r.of+'，由 '+name(r.to)+' 收到退款。</p>':'')+
    (r.type==='paid'?'<p>'+name(r.from)+' → '+name(r.to)+'</p>':
     '<div class="detailRows distribute">'+book.people.map((_,i)=>(bill?r.units[i]||r.paid[i]:r.shares[i])?'<p>'+name(i)+' · '+(bill?'垫付 '+yu(r.paid[i])+'，分摊 ':'抵扣 ')+yu(r.shares[i])+'</p>':'').join('')+'</div>')+
    (linked?'<p class="hint">这笔消费已关联退款，移除前请先处理对应退款。</p>':'')+
    '<div class="between"><button id="remove" class="danger" type="button" '+(linked?'disabled':'')+'>移除本条</button><button id="revise" type="button">修改记录</button></div>',
    '返回');
   $('revise').onclick=()=>(bill?item:ref?refund:transfer)(r);
   $('remove').onclick=()=>show('移除这笔记录','<p>确认移除 #'+r.id+' · '+yu(r.value)+' 吗？系统会按其余记录重新计算所有余额。</p>','确认移除',()=>apply({...book,rows:book.rows.filter(x=>x.id!==r.id)},demo));
 }

 function eventHTML(e){
   const bill=e.type==='bill',ref=e.type==='refund';
   const note=bill?book.people.filter((_,i)=>e.paid[i]).map(h).join('、')+' 垫付 · '+e.units.filter(Boolean).length+' 人参与':
    ref?name(e.to)+' 收到 · 冲抵原单 #'+e.of:'双方已完成转账';
   return '<button class="event '+e.type+'" data-entry="'+e.id+'"><span class="symbol">'+(bill?'支':ref?'退':'转')+'</span><span><b>'+
    (bill||ref?h(e.title):name(e.from)+' → '+name(e.to))+'</b><small>'+note+'</small></span><strong class="'+(ref?'in':'')+'">'+(ref?'− ':'')+yu(e.value)+'</strong></button>';
 }
 function draw(){
   $('paper').replaceChildren();
   $('name').textContent=book.name;$('n').textContent=book.people.length+' 人 · 活动净支出';
   $('demo').hidden=!demo;$('total').textContent=yu(state.total);$('returned').textContent=yu(state.refunds);$('net').textContent=yu(state.net);
   $('refund').disabled=!state.events.some(e=>e.type==='bill'&&e.remaining);
   $('rows').innerHTML=state.events.slice().reverse().slice(page*count,(page+1)*count).map(eventHTML).join('')||
    '<p class="pad muted">从第一笔消费开始。可以登记多人垫付和部分人分摊。</p>';
   $('count').textContent='共 '+book.rows.length+' 条 · 点击流水可查看或更正';
   const pages=Math.ceil(book.rows.length/count);
   $('pager').innerHTML=pages>1?'<button data-next="-1" '+(!page?'disabled':'')+'>上一页</button>'+(page+1)+' / '+pages+'<button data-next="1" '+(page===pages-1?'disabled':'')+'>下一页</button>':'';
   $('route').innerHTML=state.transfers.map((t,i)=>'<div class="path"><span>'+name(t.from)+' <em>→</em> '+name(t.to)+'</span><strong>'+yu(t.value)+'</strong><button data-transfer="'+i+'">记为已转</button></div>').join('')||
      '<p class="note">'+(book.rows.length?'全部结清，当前无需再转账。':'登记后会在这里显示转账建议。')+'</p>';
   $('type').textContent=(state.transfers.length?(state.exact?'最少需转 '+state.transfers.length+' 笔。':'超过 17 人有余额，当前方案不保证最少笔数。'):'')+'仅供核对。请在实际到账后再记为已转。';
   $('stats').innerHTML='<div class="member head"><span>成员</span><span>净分摊</span><span>尚需结算</span></div>'+state.stats.map((s,i)=>'<button class="member" data-person="'+i+'"><b>'+name(i)+'</b><span>'+yu(s.cost)+'</span><span class="'+(s.net>0?'in':s.net<0?'out':'muted')+'">'+balance(s.net)+'</span></button>').join('');
 }
 function receipt(i){
   const str=L.receipt(state,i);
   show('个人核对单','<pre class="note">'+h(str)+'</pre><p class="hint">只列与本人有关的账目。分享前请核对项目名和对方昵称。</p>','复制这份明细',()=>{dlg.close();copy(str);});
 }
 function plan(){
   show('预览对账单','<label><input id="anon" type="checkbox" checked> 用编号代替昵称，隐藏活动名</label><pre class="note" id="content"></pre><p class="hint">编号按成员列表顺序生成。请核对实际转账记录后再分享。</p>',
     '复制对账单',()=>{const str=$('content').textContent;dlg.close();copy(str);});
   $('anon').onchange=()=>$('content').textContent=L.formatPlan(state,$('anon').checked);$('anon').onchange();
 }
 function print(){
   $('paper').innerHTML='<h1>'+h(book.name)+'</h1><article><pre>'+h(L.formatPlan(state))+'</pre></article><h2>个人明细</h2>'+state.stats.map((_,i)=>'<article><pre>'+h(L.receipt(state,i))+'</pre></article>').join('');
   window.print();
 }
 document.addEventListener('click',ev=>{
   const b=ev.target.closest('button');if(!b)return;
   const d=b.dataset;
   if(d.entry)detail(state.events.find(x=>x.id===Number(d.entry)));
   if(d.person!==undefined)receipt(Number(d.person));
   if(d.transfer!==undefined)transfer(state.transfers[Number(d.transfer)]);
   if(d.next){page+=Number(d.next);draw();}
 });
 $('new').onclick=()=>overwrite(()=>members(true));
 $('sample').onclick=()=>overwrite(example);
 $('edit').onclick=()=>members(false);
 $('save').onclick=save;
 $('share').onclick=plan;$('print').onclick=print;
 $('bill').onclick=()=>item();$('refund').onclick=()=>refund();$('record').onclick=()=>transfer();
 $('restore').onclick=()=>$('json').click();
 $('json').onchange=async()=>{
   const f=$('json').files[0];$('json').value='';if(!f)return;
   try{
     if(f.size>2*1024*1024)throw Error('账本文件超过 2 MiB');
     const raw=JSON.parse(await f.text());
     const next=L.compute(raw);
     overwrite(()=>apply(next.book,false,false));
   }catch(e){toast(e instanceof SyntaxError?'无法解析 JSON 账本':e.message);}
 };
 window.addEventListener('beforeunload',e=>{if(dirty){e.preventDefault();e.returnValue=true;}});
 $('help').onclick=()=>show('分摊规则',
   '<p>预付电表里还有钱，室友中途换宿？<a id="meterTool" href="'+h(Kit.toolLink('meter'))+'" target="_blank" rel="noopener">按入住日期算宿舍电账 ↗</a></p>'+
   '<p>新建活动后，每个项目单独记账。把每位垫付人的实付金额填入同一笔消费，没参加的人取消勾选。可按整数份数分摊。</p>'+
   '<p>按分计算，除不尽的尾差按小数余量从大到小分配，余量相同按消费顺序轮换起点。原单退款按每个人剩余分摊额抵扣。</p>'+
   '<p>待收余额 = 垫付 − 实收退款 − 净分摊 + 已转出 − 已收转账。余额为负时需要补给别人。建议按全组净额结算，可能与原来垫钱的人不同。</p>'+
   '<p>只支持人民币，单笔消费上限 999999.99 元，每本最多 500 笔。账本仅在当前页面，保存的 JSON 含所有成员和流水。这里不会连接支付账户。</p>','明白了');
 example();
})();
