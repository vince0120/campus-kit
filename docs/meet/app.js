'use strict';
(() => {
  const {$,h,icon,toast,copy,download,date,addDay,shortDate,week,weekday,midnight,DAY} = Kit;
  const {room,sample,at,rows,clock,blank,label,span,slots,shortlist,join,invite,reply,readReplies,freeFrom}=Meet;
  const tomorrow=()=>addDay(date(),1);
  const savedKey='campus-kit:meet:v1';
  const guest=location.hash.startsWith('#join=');
  let r, members=[], demo=true, saved=false, dirty=false, selected, editing=-1, bits, historyBits=[], drag;
  let results=[];
  const opts=n=>Meet.lengths.map(x=>'<option value="'+x+'"'+(x===n?' selected':'')+'>'+x+' 分钟</option>').join('');
  const button=(key,text,cls='',id='')=>'<button type="button" class="'+cls+'" id="'+id+'">'+icon(key)+text+'</button>';
  const dismiss=()=> $('dialog').close();
  function modal(title,body,submitLabel,submit) {
    const dlg=$('dialog');
    dlg.innerHTML='<form><div class="between"><h2 id="dialogHeading">'+title+'</h2>'+button('close','<span class="sr-only">关闭</span>','close','close')+'</div>'+body+
      '<div id="dialogError" class="error" role="alert" hidden></div>'+(submitLabel?'<button class="primary full" id="confirm">'+submitLabel+'</button>':'')+'</form>';
    dlg.setAttribute('aria-labelledby','dialogHeading');
    $('close').onclick=dismiss;
    dlg.querySelector('form').onsubmit=e=>{
      e.preventDefault();
      try {if(submit) submit();} catch(err) {showError('dialogError',err.message);}
    };
    if (!dlg.open) dlg.showModal();
  }
  function showError(id,msg){$(id).textContent=msg;$(id).hidden=false;}
  function baseURL(){
    return location.protocol==='file:'?'https://vince0120.github.io/campus-kit/meet/':location.origin+location.pathname;
  }
  function save(){
    if (demo || guest) return;
    dirty=true;
    if (!saved) return;
    try {
      localStorage.setItem(savedKey,JSON.stringify({r,members:members.map(m=>[m.name,Meet.pack(m.bits),m.required])}));
      dirty=false;
    } catch {saved=false;toast('浏览器无法保存，请勿关闭当前页面');}
  }
  function load(){
    try {
      const raw=localStorage.getItem(savedKey);
      if (!raw) return false;
      const data=JSON.parse(raw);
      const info=room(data.r.title,data.r.start,data.r.length,data.r.id);
      if (data.members.length>100) throw Error();
      const people=data.members.map(([name,b,req])=>{
        const m={name,bits:Meet.unpack(b),required:!!req};
        reply(info,m);
        return m;
      });
      r=info;members=people;demo=false;saved=true;return true;
    } catch {showError('warning','本机草稿无法读取，已打开示例。');return false;}
  }
  function fresh(){
    modal('新建邀约',
      '<label class="field">活动名称<input id="newTitle" maxlength="48" required autofocus placeholder="例如 线性代数小组讨论"></label>'+
      '<label class="field">从哪一天开始算 7 天<input type="date" id="newDate" required min="'+date()+'" max="2099-12-24" value="'+tomorrow()+'"></label>'+
      '<label class="field">预计时长<select id="newLength">'+opts(60)+'</select></label>'+
      '<label><input id="newSave" type="checkbox" checked> 在此浏览器保留这次邀约和回执</label>'+
      '<div class="hint">北京时间，每天 08:00–23:00。公共设备上请取消勾选。'+(!demo?'新建将替换当前邀约和本机草稿。':'')+'</div>',
      '创建邀约',()=>{
        const info=room($('newTitle').value,$('newDate').value,+$('newLength').value);
        const persist=$('newSave').checked;
        if (!demo && !confirm('将替换当前邀约及已收到的回执，确定新建吗？')) return;
        if (saved && !persist) localStorage.removeItem(savedKey);
        r=info;members=[];selected=null;demo=false;saved=persist;save();dismiss();host();
        share();
      });
  }
  function share(){
    if(demo){fresh();return;}
    const url=baseURL()+invite(r);
    const text='一起约「'+r.title+'」的时间，'+r.start+' 起 7 天，预计 '+r.length+' 分钟。请打开链接涂空闲时间，把回执私发给我。\n'+url;
    modal('邀请同学填报',
      '<div class="note">把下方邀请发给同学，收到 CK1 回执后在本页粘贴汇总。'+(saved?'请用当前浏览器回到这里。':'请保持此页打开。')+'</div>'+
      '<textarea id="invitation" rows="5" readonly></textarea>'+
      '<p class="hint">链接含活动名、日期、时长和邀约编号，不含参与人或课表。没有自动同步。</p>'+
      button('copy','复制邀请','primary full','shareCopy')+button('edit','先填我的时间','soft full','myTime'));
    $('invitation').value=text;
    $('shareCopy').onclick=()=>copy(text,'已复制邀请，发给同学即可');
    $('myTime').onclick=()=>{dismiss();edit(-1);};
  }
  function receive(){
    modal('粘贴回执',
      '<label class="field">同学发回的 CK1 回执<textarea id="replies" rows="6" autofocus placeholder="可一次粘贴多条完整回执" maxlength="50000" required></textarea></label>'+
      '<p class="hint">每条回执含称呼和本周可用时间。同名更新前会提示确认，请先核对发件人。</p>',
      '导入回执',()=>{
        const incoming=readReplies(r,$('replies').value);
        const next=members.slice(), replace=[];
        for (const m of incoming) {
          const i=next.findIndex(x=>x.name===m.name);
          if (i<0) next.push(m);
          else {replace.push(m.name);m.required=next[i].required;next[i]=m;}
        }
        if(next.length>100) throw Error('每次邀约最多 100 位参与人');
        if(replace.length && !confirm('确定更新以下同名参与人的时间吗？\n'+replace.join('、'))) return;
        members=next;selected=null;save();dismiss();host();toast('已导入 '+incoming.length+' 条回执');
      });
  }
  function heading(editMode=false){
    $('title').textContent=r.title;
    $('mode').textContent=guest?'受邀填报':demo?'示例邀约':editMode?'填报中':'我的邀约';
    $('mode').className='tag'+(demo?' demo':'');
    $('dates').textContent=r.start+' 至 '+addDay(r.start,6)+'   ·   北京时间   ·   '+r.length+' 分钟';
    $('actions').innerHTML=editMode?'':button('plus','新建邀约',demo?'primary':'','new')+
      (demo?button('edit','试填时间','','try'):button('send','邀请同学','primary','share'));
    if (!editMode) {
      $('new').onclick=fresh;
      if(demo) $('try').onclick=()=>edit(-1);
      else $('share').onclick=share;
    }
  }
  function matrix(editMode) {
    const el=$(editMode?'editGrid':'grid');
    let out='<div class="day zone">UTC+8</div>';
    for(let d=0;d<7;d++) {
      const iso=addDay(r.start,d);
      const tag=editMode?'button':'div';
      out+='<'+tag+' class="day '+([0,6].includes(weekday(iso))?'weekend':'')+'" data-day="'+d+'">'+week(iso)+'<b>'+shortDate(iso)+'</b></'+tag+'>';
    }
    for(let i=0;i<rows;i++){
      out+='<span class="tick '+([8,20].includes(i)?'noon':'')+'">'+(i%2?'':clock(i))+'</span>';
      for(let d=0;d<7;d++) {
        const index=at(d,i), n=editMode?Number(bits[index]):members.filter(m=>m.bits[index]).length;
        const level=editMode?n*5:!n?0:n===members.length?5:Math.ceil(n/members.length*4);
        const description=label(r.start,d)+' '+span(i,1)+(editMode?'':'，'+n+' 人有空');
        out+='<button class="cell c'+level+(i%2?'':' whole')+'" data-idx="'+index+'" aria-label="'+description+'" title="'+description+'" aria-pressed="'+(editMode&&!!n)+'" tabindex="'+(index===0?'0':'-1')+'"></button>';
      }
    }
    out+='<span class="tick">'+clock(rows)+'</span>';
    el.innerHTML=out;
    el.onkeydown=e=>{
      const idx=e.target.dataset.idx;
      if(idx==null) return;
      const d=Math.floor(+idx/rows),i=+idx%rows;
      const steps={ArrowLeft:d>0?-rows:0,ArrowRight:d<6?rows:0,ArrowUp:i>0?-1:0,ArrowDown:i<rows-1?1:0};
      if(Object.hasOwn(steps,e.key)) {
        e.preventDefault();
        const next=el.querySelector('[data-idx="'+(+idx+steps[e.key])+'"]');
        e.target.tabIndex=-1;next.tabIndex=0;next.focus();
      }
    };
  }
  function host(){
    heading();$('editor').hidden=true;$('host').hidden=false;
    $('duration').innerHTML=opts(r.length);
    $('legend').innerHTML='<span>0 人</span>'+[0,1,2,3,4,5].map(i=>'<i class="c'+i+'"></i>').join('')+'<span>'+members.length+' 人</span>';
    matrix(false);
    results=slots(r,members,Date.now());
    selected=results.find(s=>s.start===selected?.start)||results[0]||null;
    $('gridFoot').innerHTML='<span>'+icon('clock',15)+' 每格 30 分钟</span><span>颜色越深，有空的人越多</span>';
    $('rosterTitle').textContent='参与人 · '+members.length;
    const colours=['#ffe3bc','#dce9fb','#fae1e9','#d9f0da','#e8e2f9'];
    $('roster').innerHTML=members.map((m,i)=>'<div class="person"><span class="avatar" style="--chip:'+colours[i%5]+'">'+h(Array.from(m.name)[0])+'</span><span class="grow">'+h(m.name)+'</span>'+
      '<label><input type="checkbox" data-require="'+i+'" '+(m.required?'checked':'')+'> 必到</label>'+
      '<button class="link" aria-label="编辑'+h(m.name)+'" data-edit="'+i+'">'+icon('edit',16)+'</button>'+
      '<button class="link danger" aria-label="移除'+h(m.name)+'" data-remove="'+i+'">'+icon('close',16)+'</button></div>').join('') || '<p class="hint">还没有人填报，可以先手动填上自己的时间。</p>';
    $('paste').innerHTML=demo?icon('plus')+'新建我的邀约':icon('download')+'粘贴回执';
    $('paste').onclick=demo?fresh:receive;
    $('save').innerHTML=demo?'示例修改不会保存':(saved?'已保存在此浏览器':'仅本次打开有效')+' · <button class="link" id="forget">'+(saved?'清除邀约':'保存到本机')+'</button>';
    if(!demo) $('forget').onclick=()=>{
      if(saved) {
        if(!confirm('清除此浏览器中的当前邀约和参与人数据？')) return;
        try {localStorage.removeItem(savedKey);} catch {toast('未能清除浏览器存储');return;}
        dirty=false; location.reload();return;
      }
      saved=true;save();host();
    };
    paint();
  }
  function paint(){
    const picks=shortlist(results,3), sel=selected;
    $('resultsTitle').textContent=!members.length?'等待填报':!results.length?'没有合适时段':results[0].no.length?'最多可到 '+results[0].yes.length+' 人':'全员可约';
    $('picks').innerHTML=picks.map(s=>'<button class="pick" data-slot="'+s.start+'" aria-pressed="'+(s===sel)+'"><span>'+label(r.start,s.d)+'</span><b>'+span(s.i,s.k)+'</b><small>'+s.yes.length+'/'+members.length+' 人</small></button>').join('');
    for(const b of $('grid').querySelectorAll('[data-idx]')){
      const idx=+b.dataset.idx, first=sel?at(sel.d,sel.i):-rows;
      const inSlot=!!sel && idx>=first && idx<first+sel.k;
      b.classList.toggle('selected',inSlot);
      b.classList.toggle('begin',inSlot && idx===first);
      b.classList.toggle('end',inSlot && idx===first+sel.k-1);
      b.setAttribute('aria-pressed',String(inSlot));
      b.innerHTML=inSlot&&idx===first+Math.floor(sel.k/2)?'<span>'+sel.yes.length+'/'+members.length+'</span>':'';
    }
    $('detail').innerHTML=sel?'<h3>'+label(r.start,sel.d)+'　'+span(sel.i,sel.k)+'</h3><p>可全程参加　'+h(sel.yes.join('、'))+'</p>'+
      (sel.no.length?'<div class="error">无法全程参加　'+h(sel.no.join('、'))+'</div>':'')+
      '<div class="actions">'+button('copy','复制通知','primary','notice')+button('calendar','存入日历','','ics')+'</div>':
      '<p class="hint">'+(!members.length?'邀请同学填报，再把收到的回执粘贴到参与人列表。':'请调整活动时长、必到人员或填报时间。已过去的时段不会推荐。')+'</p>';
    if(sel) {
      $('notice').onclick=()=>copy('「'+r.title+'」拟定于 '+addDay(r.start,sel.d)+' '+week(addDay(r.start,sel.d))+' '+span(sel.i,sel.k)+'（北京时间），预计 '+r.length+' 分钟。请确认能否参加。','通知已复制');
      $('ics').onclick=()=>download('CampusKit-'+addDay(r.start,sel.d)+'.ics',Calendar.calendar([{title:r.title,start:sel.start,end:sel.end,id:r.id+'-'+sel.start}]),'text/calendar;charset=utf-8');
    }
  }
  $('picks').onclick=e=>{
    const b=e.target.closest('button');if(!b)return;
    selected=results.find(s=>s.start===+b.dataset.slot);paint();
  };
  $('grid').onclick=e=>{
    const b=e.target.closest('[data-idx]');if(!b)return;
    const s=results.find(x=>at(x.d,x.i)===+b.dataset.idx);
    if(!s) { toast('这个时间无法开始，可能已过时、超出范围或没有符合条件的参与人');return; }
    selected=s;paint();
    if (matchMedia('(max-width:800px)').matches) $('detail').scrollIntoView({block:'nearest'});
  };
  $('duration').onchange=()=>{r.length=+$('duration').value;selected=null;save();host();};
  $('roster').onchange=e=>{
    if(e.target.dataset.require==null)return;
    members[+e.target.dataset.require].required=e.target.checked;selected=null;save();host();
  };
  $('roster').onclick=e=>{
    const b=e.target.closest('button');if(!b)return;
    if (b.dataset.edit!=null) edit(+b.dataset.edit);
    if (b.dataset.remove!=null && confirm('移除 '+members[+b.dataset.remove].name+' 的回执？')) {
      members.splice(+b.dataset.remove,1);selected=null;save();host();
    }
  };
  $('add').onclick=()=>edit(-1);
  function edit(index){
    editing=index;historyBits=[];drag=null;
    bits=index<0?blank():members[index].bits.slice();
    heading(true);$('editor').hidden=false;$('host').hidden=true;
    $('back').hidden=guest;$('nickname').value=index<0?'':members[index].name;
    $('editorTitle').textContent=guest?'发回空闲时间':'手动填报';
    $('finish').innerHTML=guest?icon('send')+'生成回执':icon('check')+'保存并查看汇总';
    $('editorError').hidden=$('importStatus').hidden=true;
    matrix(true);sync();window.scrollTo(0,0);
  }
  function snapshot(){
    historyBits.push(bits.slice());
    if(historyBits.length>40) historyBits.shift();
    $('editorError').hidden=true;
  }
  function sync(){
    for(const el of $('editGrid').querySelectorAll('[data-idx]')) {
      const b=bits[+el.dataset.idx];
      el.classList.toggle('c5',b);el.classList.toggle('c0',!b);el.setAttribute('aria-pressed',String(b));
    }
    const total=bits.filter(Boolean).length;
    $('selectionCount').textContent='已选 '+total/2+' 小时，'+slots(r,[{name:'',bits}],Date.now()).length+' 个可开始时间';
    $('undo').disabled=historyBits.length===0;
  }
  const grid=$('editGrid');
  $('dragMode').onchange=()=>grid.classList.toggle('dragMode',$('dragMode').checked);
  grid.onpointerdown=e=>{
    const b=e.target.closest('[data-idx]');if(!b || e.button!==0 || !e.isPrimary)return;
    if(e.pointerType==='touch' && !$('dragMode').checked)return;
    e.preventDefault();
    const idx=+b.dataset.idx;snapshot();drag={id:e.pointerId,idx,value:!bits[idx]};
    grid.setPointerCapture(e.pointerId);bits[idx]=drag.value;sync();
  };
  grid.onpointermove=e=>{
    if(!drag || drag.id!==e.pointerId)return;
    const b=document.elementFromPoint(e.clientX,e.clientY)?.closest('#editGrid [data-idx]');
    if(!b)return;
    const n=+b.dataset.idx;
    if(drag.last===n)return;
    drag.last=n;
    const a=drag.idx;
    bits=historyBits.at(-1).slice();
    for(let d=Math.floor(Math.min(a,n)/rows);d<=Math.floor(Math.max(a,n)/rows);d++)
      for(let i=Math.min(a%rows,n%rows);i<=Math.max(a%rows,n%rows);i++) bits[at(d,i)]=drag.value;
    sync();
  };
  grid.onlostpointercapture=grid.onpointercancel=grid.onpointerup=()=>{drag=null;};
  grid.onclick=e=>{
    const b=e.target.closest('button');if(!b)return;
    if (b.dataset.day!=null) {
      const start=at(+b.dataset.day,0);
      snapshot();bits.fill(!bits.slice(start,start+rows).every(Boolean),start,start+rows);sync();
    } else if((e.detail===0 || ((e.pointerType==='touch'||e.sourceCapabilities?.firesTouchEvents) && !$('dragMode').checked)) && b.dataset.idx!=null) {
      const n=+b.dataset.idx;snapshot();bits[n]=!bits[n];sync();
    }
  };
  $('selectAll').onclick=()=>{snapshot();bits=blank(true);sync();};
  $('clearAll').onclick=()=>{snapshot();bits=blank();sync();};
  $('undo').onclick=()=>{if(historyBits.length){bits=historyBits.pop();sync();}};
  $('back').onclick=()=>{host();window.scrollTo(0,0);};
  $('importFile').onclick=()=>$('file').click();
  $('file').onchange=async()=>{
    const f=$('file').files[0];if(!f)return;
    $('file').value='';
    const status=$('importStatus');
    try {
      if(f.size>3*1024*1024) throw Error('请选取 3 MB 以内的日历文件');
      const t=midnight(r.start);
      const {events,warnings,skipped}=Calendar.readCalendar(await f.text(),t,t+7*DAY);
      if (!events.length) throw Error('这周没有读到忙碌事件，未修改选择。'+warnings.join('、'));
      snapshot();
      bits=freeFrom(r,events,+$('buffer').value,bits.some(Boolean)?bits:blank(true));
      sync();
      status.className=skipped?'error':'note';
      status.textContent='已扣除 '+events.length+' 个日程。'+(skipped?'跳过 '+skipped+' 条（'+warnings.join('、')+'），请检查空闲时间。':'请核对并划掉不想分享的时段。');
    } catch(err) {status.className='error';status.textContent=err.message;}
    status.hidden=false;
  };
  $('finish').onclick=()=>{
    try {
      const name=$('nickname').value.trim();
      if (!name) throw Error('请先填一个称呼');
      const m={name,bits:bits.slice(),required:members[editing]?.required||false};
      const code=reply(r,m);
      if (!bits.some(Boolean) && !confirm('未选择任何时间，确定提交整周都无法参加的回执吗？'))return;
      if (guest) {
        modal('把回执私发给发起人','<div class="note">回执包含你的称呼和勾选的时段，任何拿到它的人都能读取。请只发给信任的人。</div><textarea id="guestResult" readonly rows="4"></textarea>'+button('copy','复制回执','primary full','copyReply'));
        $('guestResult').value=code;
        $('copyReply').onclick=()=>copy(code,'回执已复制');
      } else {
        if (members.some((x,i)=>x.name===name&&i!==editing)) throw Error('已有这个称呼，请换一个或直接编辑原记录');
        if (editing===-1) {
          if (members.length>=100) throw Error('每次邀约最多 100 人');
          members.push(m);
        } else members[editing]=m;
        selected=null;save();host();window.scrollTo(0,0);
      }
    } catch(err) {showError('editorError',err.message);}
  };
  $('help').onclick=()=>modal('如何约到大家都有空的时间',
    '<ol><li>发起人新建邀约，复制邀请发到群里。每个邀约覆盖 7 天。</li><li>同学点开邀请，涂出愿意参加的时间，生成回执并私发给发起人。所有时间按北京时间计算。</li><li>发起人在原浏览器粘贴回执，勾选必须到场的人，选定时段后复制通知或下载日历。更改时长后请向同学重新确认。</li></ol>'+
    '<p class="hint">格子颜色显示该半小时有空的人数。推荐按能全程参加的人数排序，同人数优先较早时间，前三项互不重叠。方向键移动，空格键选择。</p>'+
    '<p class="hint">课表支持 UTC、北京时间和常用东八区时区，支持按天、按周、单双周与例外日期。复杂重复请手动核对。离线文件发出的邀请指向公开网页版。</p>'+
    '<div class="note">无账号、无自动同步。回执可读、可修改，请核对发件人。若启用本机保存，结束后可在参与人列表下方清除。</div>');
  function boot(){
    if(guest){
      try {r=join(location.hash);demo=false;edit(-1);}
      catch(err) {
        $('host').hidden=true;showError('warning',err.message);
        $('actions').innerHTML='<a class="btn" href="'+h(baseURL())+'">回到凑个空</a>';
      }
    } else {
      if(!load()) ({r,members}=sample(tomorrow()));
      host();
    }
  }
  window.addEventListener('beforeunload',e=>{if(dirty){e.preventDefault();e.returnValue=true;}});
  window.addEventListener('hashchange',()=>location.reload());
  boot();
})();
