'use strict';
(() => {
  const {$,h,icon,toast,date,week,addDay,midnight,DAY,time,copy,download}=Kit;
  const {parse,asEvent,inspect,approved,checklist}=Due;
  let items=[],source='',origin='',busy=[],calendarText='',demo=false,previousInput='';
  const isStale=()=>!!items.length && (source!==$('raw').value || origin!==$('origin').value);
  const examples='【高等数学】明晚八点半前提交第三次作业\n【英语】小组展示原定周三 14:00，改为下周五 16:30\n【实验室】本周例会取消，后续时间待定';
  const label=(id,msg)=>{$(id).textContent=msg;$(id).hidden=!msg;};
  const dataChanged=()=>{ $('demo').hidden=!demo||isStale(); $('stale').hidden=!isStale();refresh(); };
  function open(title,body){
    $('dialog').innerHTML='<div class="body"><div class="between"><h2 id="dialogName">'+title+'</h2><button class="close" id="close" aria-label="关闭">'+icon('close')+'</button></div>'+body+'</div>';
    $('dialog').setAttribute('aria-labelledby','dialogName');
    $('close').onclick=()=>$('dialog').close();
    $('dialog').showModal();
  }
  function evidence(x) {
    let pos=0,s='';
    for (const part of x.evidence) {
      if(part.a<pos)continue;
      s+=h(x.original.slice(pos,part.a))+'<mark class="'+(part.kind==='time'?'hour':'day')+'">'+h(x.original.slice(part.a,part.b))+'</mark>';
      pos=part.b;
    }
    return s+h(x.original.slice(pos));
  }
  function field(key,title,type,value,attrs=''){
    return '<label class="field '+(key==='title'?'subject':key==='iso'?'dueDate':'')+'">'+title+
      '<input data-key="'+key+'" type="'+type+'" value="'+h(value)+'" '+attrs+' required></label>';
  }
  function itemView(x){
    const wait=x.state==='pending',ok=x.state==='ok',i=x.index;
    const status=wait?'待核对':ok?'已确认':'已忽略';
    const header='<div class="between"><span class="index"><em>'+String(i+1).padStart(2,'0')+'</em>参考日 '+h(x.base)+'</span><span class="tag">'+status+'</span></div>';
    const aux='<div id="flags'+i+'" class="flags"></div>';
    let body='';
    if(wait) {
      body='<p class="quote">'+evidence(x)+'</p><div class="fields">'+
      field('title','事项','text',x.title,'maxlength="100" autocomplete="off"')+
      field('iso','日期','date',x.iso,'min="1900-01-01" max="2199-12-31"')+field('clock','北京时间','time',x.clock)+
      field('length','时长 / 分钟','number',x.length,'min="1" max="1440" step="1"')+'</div>'+aux+
      '<div class="between wrap bottom"><span class="hint" id="when'+i+'"></span><div class="actions"><button data-act="skip">忽略</button><button class="primary" data-act="ok">'+icon('check')+'确认加入</button></div></div>';
    } else {
      body='<div class="between"><p class="brief"><strong>'+h(x.title||x.original)+'</strong><span>'+(ok?h(x.iso)+' '+week(x.iso)+' '+h(x.clock)+' · '+(x.length===1?'截止时刻':x.length+' 分钟'):'此条不会导出')+'</span></p><button class="link" data-act="edit">'+(ok?'编辑':'恢复')+'</button></div>'+aux;
    }
    return '<article class="card '+x.state+'" data-i="'+i+'" id="item'+i+'">'+header+body+'</article>';
  }
  function render(){
    $('items').innerHTML=items.map(itemView).join('');
    $('empty').hidden=!!items.length;
    $('output').hidden=!items.length;
    dataChanged();
  }
  function refresh(){
    const flags=inspect(items,busy);
    let n=0,skipped=0;
    for(const x of items) {
      const i=x.index;
      if(x.state==='skip'){skipped++;continue;}
      if(x.state==='ok')n++;
      const pending=x.state==='pending';
      const f=pending?x.notes:[];
      $('flags'+i).innerHTML=f.map(s=>'<span class="flag">'+h(s)+'</span>').join('')+flags[i].map(s=>'<span class="flag live">'+h(s)+'</span>').join('');
      if(!pending)continue;
      let when='请补齐时间和标题';
      try{
        const e=asEvent(x);
        when=week(x.iso)+' · '+(x.length===1?'截止时刻占 1 分钟':x.clock+'–'+(date(e.end)!==x.iso?'次日 ':'')+time((e.end-midnight(date(e.end)))/60000));
      }catch{}
      $('when'+i).textContent=when;
      for(const input of $('item'+i).querySelectorAll('input'))input.setAttribute('aria-invalid',String(!input.validity.valid || !input.value.trim()));
    }
    const pending=items.length-n-skipped;
    $('counter').textContent=items.length?'待核对 '+pending+'　已确认 '+n+'　忽略 '+skipped:'';
    $('preview').disabled=n===0||isStale();
    $('ready').textContent=n?'已选 '+n+' 条日程':'还没有确认事项';
    $('review').querySelectorAll('button[data-act]').forEach(b=>b.disabled=isStale());
  }
  function compare(){
    busy=[];
    if(!calendarText){$('icsNote').hidden=true;return;}
    try{
      const days=items.filter(x=>x.iso && x.state!=='skip').map(x=>midnight(x.iso));
      if(!days.length)throw Error('请先识别通知并填写日期');
      const start=Math.min(...days),stop=Math.max(...days)+2*DAY;
      if(stop-start>370*DAY) throw Error('日期跨度过大，请分批比对课表');
      const out=Calendar.readCalendar(calendarText,start,stop);
      busy=out.events;
      $('icsNote').className=out.skipped?'error':'note';
      label('icsNote','所选日期范围内读到 '+busy.length+' 个日程。'+(out.skipped?'跳过 '+out.skipped+' 条，请手动核对。':''));
    }catch(e){$('icsNote').className='error';label('icsNote','未能完成比对。'+e.message);}
  }
  function scan(scrolling=true,showDemo=false){
    try{
      const list=parse($('raw').value,$('origin').value);
      if (!showDemo && items.length && previousInput && !confirm('重新识别会清除本次的确认和手动编辑，继续吗？'))return;
      demo=showDemo;previousInput='';items=list;source=$('raw').value;origin=$('origin').value;
      label('parseError','');compare();render();
      if(scrolling)$('review').scrollIntoView({block:'start'});
    }catch(err){label('parseError',err.message);}
  }
  function reset(withExample){
    if((previousInput||calendarText||(!demo && $('raw').value.trim())||isStale()) && !confirm('清除当前通知、课表和核对结果？')) return;
    $('origin').value=date();$('raw').value=withExample?examples:'';
    previousInput='';calendarText='';busy=[];$('remove').hidden=true;items=[];source='';origin='';demo=withExample;
    label('icsNote','');label('parseError','');
    if(withExample)scan(false,true);
    else {render();$('raw').focus();}
  }
  $('example').onclick=()=>reset(true);
  $('clear').onclick=()=>reset(false);
  $('paste').innerHTML=icon('copy',15)+'粘贴通知';
  $('paste').onclick=async()=>{
    try{
      const s=await navigator.clipboard.readText();
      if(!s.trim())throw Error();
      if($('raw').value && (!demo||isStale()||previousInput) && !confirm('用剪贴板里的文字替换输入框内容？'))return;
      $('raw').value=s;dataChanged();$('raw').focus();
    }catch {toast('请点输入框，用粘贴快捷键或长按粘贴');$('raw').focus();}
  };
  $('scan').innerHTML=icon('star')+'识别通知';
  $('scan').onclick=()=>scan();
  $('raw').onfocus=()=>{if(demo&&!isStale())$('raw').select();};
  $('raw').onpaste=e=>{
    if(demo && !isStale() && e.clipboardData?.getData('text/plain')) {
      e.preventDefault();$('raw').value=e.clipboardData.getData('text/plain');dataChanged();
    }
  };
  $('raw').oninput=$('origin').oninput=dataChanged;
  $('items').oninput=e=>{
    const input=e.target;
    if(!input.dataset.key)return;
    previousInput='edited';
    const item=items[+input.closest('article').dataset.i],key=input.dataset.key;
    item[key]=key==='length'?Number(input.value):input.value;
    if(key==='iso')compare();
    refresh();
  };
  $('items').onclick=e=>{
    const b=e.target.closest('button');if(!b || isStale())return;
    const article=b.closest('article'),item=items[+article.dataset.i];
    const action=b.dataset.act;
    if(action==='ok'){
      try{
        const event=asEvent(item);
        if(items.some(x=>x!==item && x.state==='ok' && x.title.trim()===event.title && x.iso===item.iso && x.clock===item.clock)) throw Error('同名同时间事项已经确认，请忽略重复项');
        if((item.stop||item.change||item.notes.some(n=>n.includes('同主题'))) && !confirm('原文涉及改期或取消。已核对这是有效的最终时间吗？\n'+item.title+'　'+item.iso+' '+item.clock))return;
      }catch(err){toast(err.message);article.querySelector('input[aria-invalid="true"]')?.focus();return;}
    }
    previousInput='edited';
    item.state=action==='edit'?'pending':action;
    article.outerHTML=itemView(item);compare();refresh();
    if(action==='edit')$('item'+item.index).querySelector('input').focus();
  };
  $('upload').innerHTML=icon('upload')+'选择 .ics 课表';
  $('upload').onclick=()=>$('ics').click();
  $('ics').onchange=async()=>{
    const f=$('ics').files[0];if(!f)return;
    $('ics').value='';
    try{
      if(f.size>3*1024*1024 || !f.size)throw Error();
      calendarText=await f.text();
      $('remove').hidden=false;compare();refresh();
    }catch{
      calendarText='';busy=[];$('remove').hidden=true;
      $('icsNote').className='error';label('icsNote','请选择 3 MB 以内的有效日历文件。');refresh();
    }
  };
  $('remove').onclick=()=>{calendarText='';$('remove').hidden=true;compare();refresh();};
  $('preview').onclick=()=>{
    if(isStale())return;
    try{
      const events=approved(items,60);
      const flags=inspect(items.filter(x=>x.state==='ok'),busy);
      const pending=items.filter(x=>x.state==='pending').length;
      open('导出 '+events.length+' 条日程',
        '<div class="note">'+(pending?pending+' 条未确认，不会导出。':'')+'仅包含你确认的标题和时间。截止时刻占用日历 1 分钟。</div>'+
        (flags.some(x=>x.length)?'<div class="error">有已过期或时间冲突的事项，请核对后再导出。</div>':'')+
        '<div id="list">'+events.map(e=>'<p><span>'+date(e.start)+' '+time((e.start-midnight(date(e.start)))/60000)+'</span>'+h(e.title)+'</p>').join('')+'</div>'+
        '<label class="field">日历提醒<select id="alarm"><option value="1440">提前 1 天</option><option value="180">提前 3 小时</option><option value="60" selected>提前 1 小时</option><option value="30">提前 30 分钟</option><option value="-1">不设置</option></select></label>'+
        '<p class="hint">提醒由导入的日历应用执行，请检查通知权限。重复导入可能产生重复日程。</p>'+
        '<div class="actions"><button id="md">下载待办 .md</button><button class="primary" id="export">'+icon('calendar')+'下载日历 .ics</button></div>');
      $('md').onclick=()=>download('CampusKit-'+date()+'.md',checklist(events)+'\n','text/markdown;charset=utf-8');
      $('export').onclick=()=>download('CampusKit-'+date()+'.ics',Calendar.calendar(approved(items,+$('alarm').value)),'text/calendar;charset=utf-8');
    }catch(err){toast(err.message);}
  };
  $('help').onclick=()=>open('如何核对群通知',
    '<p>每行一件事。可在行首写 [2026-12-20 18:30] 指定该条的发送日期，接着用【课程名】标记课程。</p>'+
    '<p>支持常见年月日、明晚、下周几、中文钟点、同日时间段和部分改期写法。以北京时间和周一为每周第一天。没写哪周的“周五”按发送日当天或之后最近的周五处理。</p>'+
    '<p>“改为”“延期至”后面的日期优先。同课程其他消息会提示核对。多件事请拆行，取消或过期的通知可点忽略。未写时间时须手填。</p>'+
    '<p>选择本地课表可对照冲突，复杂时区和重复规则请另行核对。所有标题都可修改。导出前请检查姓名、群号等信息。</p>'+
    '<div class="note">本工具按规则提取草稿，无法理解所有语境。内容仅在本页暂存。关闭或刷新前请先下载。</div>');
  reset(true);
})();
