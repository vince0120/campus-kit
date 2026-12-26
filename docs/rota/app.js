'use strict';
(() => {
  const {$,h,icon,date,week,weekday,shortDate,addDay,copy,toast,download}=Kit;
  const R=Rota,dlg=$('dialog');
  const colors=[['#f9dfdf','#943a46'],['#dfeaf9','#275994'],['#d9f0e7','#23694e'],['#f9ebcf','#855324'],['#eee4f9','#714591'],['#d8f1f3','#216370'],['#f7e0ce','#853f1e'],['#e8efd4','#586711']];
  const tone=i=>'--bg:'+colors[i%colors.length][0]+';--fg:'+colors[i%colors.length][1];
  const tomorrow=()=>addDay(date(),1);
  let c=R.create('松园 406 · 卫生值日',tomorrow(),28,['小夏','阿南','晓雨','陈川']);
  c.people[1].off=[3];c.people[0].away=[addDay(c.start,2)];c.locks[c.start]='小夏';
  c.old=R.snapshot(R.solve(c));
  const exampleDay=addDay(c.start,8);
  c.people.find(p=>p.name===c.old[exampleDay]).away.push(exampleDay);
  let result,demo=true,changed=false,history=[];
  const nameColor=name=>tone(c.people.findIndex(p=>p.name===name));
  const old=()=>Object.keys(c.old).length>0;
  $('week').innerHTML=Array.from('一二三四五六日',x=>'<span>周'+x+'</span>').join('');
  function render(){
    result=R.solve(c);
    const {days,people,gaps,changes,consecutive}=result;
    $('topic').textContent=c.title;
    $('dates').textContent=c.start+' 至 '+days.at(-1).date+' · 每天 '+c.clock+' · '+people.length+' 人轮值';
    $('demo').hidden=!demo;
    $('order').value=c.stable?'stable':'fair';$('order').disabled=!old();
    $('undo').disabled=!history.length;$('add').disabled=c.people.length>=16;
    $('freeze').hidden=!days.some(d=>d.date<date()&&d.who&&!d.locked);
    $('calendar').innerHTML='<div></div>'.repeat((weekday(c.start)+6)%7)+days.map((d,i)=>{
      const value=d.skip?'休息':d.who||'待补';
      const label=d.date+' '+week(d.date)+' '+value+(d.locked?' 已锁定':'')+(d.issue?' '+d.issue:'')+(d.changed?' 原安排 '+(c.old[d.date]||'休息'):'');
      return '<button class="day'+(d.skip?' free':'')+(d.weekend?' weekend':'')+(d.issue?' issue':'')+(d.changed?' changed':'')+'" data-day="'+i+'" aria-label="'+h(label)+'" title="'+h(label)+'" style="'+(d.who?nameColor(d.who):'')+'"><strong>'+shortDate(d.date)+(d.locked?icon('lock',13):'')+'</strong><em>'+h(value)+'</em></button>';
    }).join('');
    $('people').innerHTML=people.map((p,i)=>'<button class="person" data-person="'+i+'" style="'+tone(i)+'" aria-label="设置 '+h(p.name)+' 的值日条件"><span><i>'+h(Array.from(p.name)[0])+'</i>'+h(p.name)+'</span><span>'+p.past+'</span><b>'+p.count+'</b><span>'+p.weekends+'</span>'+icon('edit',15)+'</button>').join('');
    $('changeCount').textContent=old()?changes+' 天变动':'未记录原表';
    $('history').innerHTML=old()?(changes?days.filter(d=>d.changed).map(d=>'<div class="line"><span>'+shortDate(d.date)+' '+week(d.date)+'</span><span>'+h(c.old[d.date]||'休息')+'</span>'+icon('arrow',15)+'<b>'+h(d.skip?'休息':d.who||'待补')+'</b></div>').join(''):'<p class="hint">与已通知的安排一致。</p>'):'';
    $('delta').hidden=!old();
    $('delta').disabled=!changes||!!gaps;
    $('confirmPlan').disabled=!!gaps||old()&&!changes;
    $('calendarFile').disabled=!!gaps||!days.some(d=>d.who);
    $('copy').disabled=!!gaps;$('print').disabled=!!gaps;
    const issues=days.filter(d=>d.issue).map(d=>shortDate(d.date)+' '+d.issue);
    if(gaps)issues.push('请先处理待补日期，再分享班表。');
    if(consecutive)issues.push('存在连续值日，涉及 '+days.filter((x,i)=>x.who&&days[i-1]?.who===x.who).map(d=>shortDate(d.date)+' '+d.who).join('、')+'。');
    $('warning').textContent=issues.join('　');$('warning').hidden=!issues.length;
  }
  function apply(next){
    const data=R.validate(next);
    history.push(c);if(history.length>40)history.shift();
    c=data;changed=true;render();
  }
  function replace(next,isDraft){
    const data=R.validate(next);
    if(changed&&!confirm('替换当前班表？未保存的修改将丢失。'))return;
    c=data;history=[];changed=isDraft;demo=false;render();
  }
  function modal(title,html,label,onSubmit){
    dlg.innerHTML='<form><div class="between"><h2 id="dialogTitle">'+title+'</h2><button type="button" id="close" class="close" aria-label="关闭">'+icon('close')+'</button></div>'+html+
      '<div role="alert" id="dialogError" class="error" hidden></div>'+(label?'<button id="submit" class="primary">'+label+'</button>':'')+'</form>';
    dlg.setAttribute('aria-labelledby','dialogTitle');
    $('close').onclick=()=>dlg.close();
    dlg.querySelector('form').onsubmit=e=>{
      e.preventDefault();
      try{if(onSubmit&&onSubmit()!==false)dlg.close();}
      catch(err){$('dialogError').textContent=err.message;$('dialogError').hidden=false;}
    };
    dlg.showModal();
  }
  $('new').onclick=()=>{
    modal('新排一轮值日',
      '<label class="field">值日表名称<input id="newName" placeholder="例如 406 宿舍卫生" maxlength="36" required autofocus></label>'+
      '<label class="field">成员称呼<textarea id="names" rows="3" placeholder="每人一行，或用逗号、顿号分隔" required maxlength="400"></textarea><span class="hint">最多 16 人。请用能区分彼此的昵称。</span></label>'+
      '<label class="field">起始日期<input id="start" type="date" min="2000-01-01" max="2099-10-31" required value="'+tomorrow()+'"></label>'+
      '<div class="row"><label class="field">天数<input type="number" id="days" min="1" max="42" step="1" required value="28"></label><label class="field">北京时间<input type="time" id="time" required value="20:00"></label></div>'+
      '<p class="hint">生成后点成员设置固定忙碌日，点日期设置临时请假、指定或休息。</p>',
      '生成值日表',()=>replace(R.create($('newName').value,$('start').value,+$('days').value,$('names').value.split(/[,，、\n；;]/).map(s=>s.trim()).filter(Boolean),$('time').value),true));
  };
  function member(i){
    const p=c.people[i]||{name:'',past:0,off:[],away:[]};
    modal(i<0?'加入一位成员':'成员设置',
      '<label class="field">称呼<input id="nickname" value="'+h(p.name)+'" required maxlength="14" autocomplete="off"></label>'+
      '<label class="field">本轮之前已值日次数<input id="past" type="number" min="0" max="99" value="'+p.past+'" required></label>'+
      '<div class="stack"><strong>每周哪几天不能值日？</strong><div id="weekOff" class="choices">'+[1,2,3,4,5,6,0].map(k=>'<label><input type="checkbox" value="'+k+'" '+(p.off.includes(k)?'checked':'')+'>'+'一二三四五六日'[(k+6)%7]+'</label>').join('')+'</div></div>'+
      (p.away.length?'<div class="stack"><span>单日请假，取消勾选即可销假</span><div class="choices" id="leaves">'+p.away.map(d=>'<label><input type="checkbox" checked value="'+d+'">'+shortDate(d)+'</label>').join('')+'</div></div>':'')+
      '<p class="hint">均分时会合计以往次数和本轮次数。周末统计只算本轮。</p>'+
      (i>=0&&c.people.length>1?'<button type="button" class="link danger" id="remove">移除成员并解除相关锁定</button>':''),
      '应用并重排',()=>{
        const value={name:$('nickname').value.trim(),past:+$('past').value,
          off:[...dlg.querySelectorAll('#weekOff :checked')].map(x=>+x.value),away:[...dlg.querySelectorAll('#leaves :checked')].map(x=>x.value)};
        const next=structuredClone(c);
        if(i<0)next.people.push(value);
        else{
          next.people[i]=value;
          for(const d in next.locks)if(next.locks[d]===p.name)next.locks[d]=value.name;
          for(const d in next.old)if(next.old[d]===p.name)next.old[d]=value.name;
        }
        apply(next);
      });
    if($('remove'))$('remove').onclick=()=>{
      if(!confirm('从本轮移除 '+p.name+' 并解除该成员的锁定？'))return;
      const next=structuredClone(c);next.people.splice(i,1);
      for(const d in next.locks)if(next.locks[d]===p.name)delete next.locks[d];
      apply(next);dlg.close();
    };
  }
  $('people').onclick=e=>{const b=e.target.closest('[data-person]');if(b)member(+b.dataset.person);};
  $('add').onclick=()=>member(-1);
  function editDate(i){
    const day=result.days[i],d=day.date,w=weekday(d);
    const swaps=result.days.map((x,j)=>[x,j]).filter(([x,j])=>j!==i && day.who && x.who && x.who!==day.who && !x.locked && x.options.includes(day.who) && day.options.includes(x.who));
    const method=day.skip?'rest':day.locked?'lock':'auto';
    modal(h(shortDate(d)+' '+week(d))+' · '+h(day.who||day.issue||'休息日'),
      '<div class="stack"><strong>这一天谁请假？</strong><div class="choices" id="leaves">'+
      c.people.map((p,n)=>'<label><input type="checkbox" data-n="'+n+'" '+(p.away.includes(d)||p.off.includes(w)?'checked':'')+' '+(p.off.includes(w)?'disabled':'')+'>'+h(p.name)+(p.off.includes(w)?'（固定）':'')+'</label>').join('')+'</div></div>'+
      '<label class="field">这一天的安排<select id="method"><option value="auto">自动分配</option><option value="lock">指定并锁定一人</option><option value="rest">休息，不排班</option>'+(swaps.length?'<option value="swap">与另一天对调并锁定</option>':'')+'</select></label>'+
      '<label class="field" id="lockRow">锁定给<select id="assigned">'+c.people.map((p,n)=>'<option value="'+n+'" '+(p.name===(day.locked||day.who)?'selected':'')+'>'+h(p.name)+'</option>').join('')+'</select></label>'+
      '<label class="field" id="swapRow">对调日期<select id="swapDay">'+swaps.map(([x,j])=>'<option value="'+j+'">'+shortDate(x.date)+' '+week(x.date)+' · '+h(x.who)+'</option>').join('')+'</select></label>'+
      '<p class="hint">已确认的日期可锁定。对调只列双方都有空且对方未锁定的日期。请假与锁定冲突时会标为待补。</p>',
      '应用并重排',()=>{
        const next=structuredClone(c);
        for(const b of dlg.querySelectorAll('[data-n]:not(:disabled)')){
          const p=next.people[+b.dataset.n];
          p.away=p.away.filter(x=>x!==d);if(b.checked)p.away.push(d);
        }
        delete next.locks[d];next.skips=next.skips.filter(x=>x!==d);
        const m=$('method').value;
        if(m==='lock')next.locks[d]=next.people[+$('assigned').value].name;
        if(m==='rest')next.skips.push(d);
        if(m==='swap'){
          const other=result.days[+$('swapDay').value];
          if(!other||!R.can(next.people.find(p=>p.name===other.who),d))throw Error('对方当天也请假了，请换一个日期');
          next.locks[d]=other.who;next.locks[other.date]=day.who;
        }
        apply(next);
      });
    $('method').value=method;
    const fields=()=>{$('lockRow').hidden=$('method').value!=='lock';$('swapRow').hidden=$('method').value!=='swap';};
    $('method').onchange=fields;fields();
  }
  $('calendar').onclick=e=>{const b=e.target.closest('[data-day]');if(b)editDate(+b.dataset.day);};
  $('order').onchange=()=>apply({...c,stable:$('order').value==='stable'});
  $('freeze').onclick=()=>{
    const next=structuredClone(c);
    for (const d of result.days) if(d.date<date()&&d.who)next.locks[d.date]=d.who;
    apply(next);
  };
  $('undo').onclick=()=>{if(history.length){c=history.pop();changed=true;render();}};
  $('confirmPlan').onclick=()=>{
    apply({...c,old:R.snapshot(result),stable:true});
    toast('已记录当前班表。下一次重排将尽量少改日期。');
  };
  $('copy').onclick=()=>copy(R.summary(c,result),'完整班表已复制');
  $('delta').onclick=()=>copy(R.summary(c,result,true),'变更通知已复制');
  $('print').onclick=()=>window.print();
  $('calendarFile').onclick=()=>{
    modal('导出日历','<label class="field">导出范围<select id="whose"><option value="">全部成员</option>'+
      result.people.filter(p=>p.count).map(p=>'<option value="'+h(p.name)+'">'+h(p.name)+'</option>').join('')+'</select></label>'+
      '<div class="note">按北京时间 '+c.clock+' 开始，每次 30 分钟，提前 30 分钟提醒。不要重复导入旧班表。</div>',
      '下载 .ics',()=>download('CampusKit-rota-'+c.start+'.ics',Calendar.calendar(R.events(c,result,$('whose').value)),'text/calendar;charset=utf-8'));
  };
  $('save').onclick=()=>{
    modal('保存班表文件','<p>项目文件包括成员称呼、历史次数、请假日期、锁定安排和已通知版本。下次点“打开班表”恢复。</p><p class="note">请只在自己的设备保存。发群里请用“复制完整班表”或“只复制变更”。</p>',
      '下载 JSON 项目',()=>{
        download('CampusKit-rota-'+c.start+'.json',JSON.stringify({format:'campus-rota-1',config:c}),'application/json;charset=utf-8');changed=false;
      });
  };
  $('open').onclick=()=>$('file').click();
  $('file').onchange=async()=>{
    const f=$('file').files[0];if(!f)return;$('file').value='';
    try{
      if(f.size>120000)throw Error('文件过大');
      replace(R.restore(await f.text()),false);
    }catch(e){toast('打开失败，请选择有效的值日表 JSON 文件');}
  };
  $('help').onclick=()=>modal('如何安排值日',
    '<p>每天一人，最多 16 人、42 天。新排班后点成员设置固定不可用的星期、以往值日次数，点日期可请假、休息、指定或对调。对调会锁定两天。</p>'+
    '<p>均分模式先均衡累计次数，再均衡本轮周末次数，最后尽量少改已通知的日期。少改模式把变动天数排在最前面。之后尽量错开连续值日，无法保证完全没有连班。</p>'+
    '<p>发到群里后点“记为已通知版本”。遇到调整可只复制变更，已过去的日期请先锁定。没人能值日会留空待补，不自动忽略请假。</p>'+
    '<div class="note">不会自动发消息或同步。刷新前请保存项目。班表中的姓名和日期会随通知或日历一起导出，个人请假记录仅保留在项目中。</div>');
  for(const [k,s] of Object.entries({new:'plus',save:'download',open:'upload',add:'plus',calendarFile:'calendar',copy:'copy'}))$(k).innerHTML=icon(s)+$(k).textContent;
  window.addEventListener('beforeunload',e=>{if(changed&&!demo){e.preventDefault();e.returnValue=true;}});
  render();
})();
