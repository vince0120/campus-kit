'use strict';
const Due=(({date,addDay,weekday,midnight,time,pad,DAY})=>{
  const nums='零一二三四五六七八九';
  function number(x) {
    if (!x) return 0;
    if (/^\d+$/.test(x)) return Number(x);
    const y=x.replace('两','二').replace('〇','零');
    if (/^[一二三四五]?十[一二三四五六七八九]?$/.test(y)) {
      const [a,b]=y.split('十');
      return (a?nums.indexOf(a):1)*10+(b?nums.indexOf(b):0);
    }
    if (y.length===1) return nums.indexOf(y);
    if (y.length===2&&y[0]==='零') return nums.indexOf(y[1]);
    return -1;
  }
  const normalize=s=>s.replace(/[０-９：／－]/g,c=>String.fromCharCode(c.charCodeAt(0)-65248)).replace(/　/g,' ');
  const WEEK='日一二三四五六';
  const fullDate=/(?<!\d)(?<!\d:)(?:(\d{4})\s*(?:年|[-/.])\s*)?(\d{1,2})\s*(月|[-/.])\s*(\d{1,2})(?!\d)(?:\s*[日号])?/g;
  const relative=/大后天|后天|后晚|明天|明日|明晚|明早|今天|今日|今晚|今早|昨天|昨日|(?:下下|下|本|这|上)?(?:星期|周|礼拜)[一二三四五六日天]/g;
  const times=/(?<!\d)(凌晨|早上|清晨|早|上午|中午|下午|傍晚|晚上|晚间|晚|夜里)?\s*(\d{1,2}|[零〇一二三四五六七八九十两]{1,3})(?::(\d{1,2})(?!\d)|[点时](半|一刻|三刻|\d{1,2}|[零〇一二三四五六七八九十]{1,3})?分?(?!间|候|钟表|名|刻表|长|区|限|事|段|击|数|评|赞|代|光|线|速|间))/g;
  const shiftPattern=/延期至|延期到|推迟到|推迟至|延长到|延长至|延至|延到|顺延至|顺延到|提前至|提前到|改到|改为|改至|调整为|调整至|更改为|更新为|更正为|变更为/g;
  const cancelled=/(?:取消|作废|无需提交|不用交|不再提交|撤销|暂停|另行通知|待定)/;
  function parseDateMatch(m,base,notes){
    const [,year,month,sep,day]=m;
    let iso=(year||base.slice(0,4))+'-'+pad(+month)+'-'+pad(+day);
    if (!year && sep!== '月') {
      notes.add('数字日期按月/日解读，请核对');
      if(sep==='.') notes.add('请排除章节号或小数');
    }
    if (!year && iso<base && Number(base.slice(5,7))>=10 && +month<=3) {
      iso=(+base.slice(0,4)+1)+iso.slice(4);
      notes.add('已按下一年解读');
    }
    try{midnight(iso);return iso;}catch{notes.add('日期无效');return '';}
  }
  function relativeDay(raw,base,notes){
    const dir=/^(下下|下|本|这|上)?(?:星期|周|礼拜)(.)$/.exec(raw);
    if (!dir) return addDay(base,raw==='大后天'?3:raw.startsWith('后')?2:raw.startsWith('明')?1:raw.startsWith('昨')?-1:0);
    const day=(WEEK.indexOf(dir[2]==='天'?'日':dir[2])+6)%7;
    const delta=day-(weekday(base)+6)%7;
    const n=({'下下':14,'下':7,'本':0,'这':0,'上':-7})[dir[1]];
    if (n==null) notes.add('未写哪一周，按最近的该星期解读');
    return addDay(base,delta+(n??(delta<0?7:0)));
  }
  function parseTime(m,notes) {
    let [,period,h,digital,chinese]=m;
    let hour=number(h),minute=number(digital||chinese);
    if(chinese==='半')minute=30;
    if(chinese==='一刻')minute=15;
    if(chinese==='三刻')minute=45;
    if(hour<0||hour>24||minute<0||minute>59||(hour===24&&minute!==0)){
      notes.add('时间无效');return null;
    }
    if (period) {
      if (hour>12&&hour!==24) notes.add('请核对上下午表述');
      if (/下午|傍晚|晚上|晚间|晚|夜里/.test(period)) {
        if (hour===12) {hour=24;notes.add('晚十二点按次日零点解读');}
        else if(hour>0&&hour<12) hour+=12;
        else if(hour===0) notes.add('晚零点含义不明');
      } else if(period==='中午'&&hour<6) hour+=12;
      else if(period==='凌晨'&&hour===12) hour=0;
      else if(period==='上午'&&hour===12)notes.add('请核对中午或午夜');
    } else if (hour>0&&hour<12&&digital==null) notes.add('未写上下午');
    if (hour===24) notes.add('24:00 已换成次日 00:00');
    return hour*60+minute;
  }
  const span=(m,kind,val)=>({a:m.index,b:m.index+m[0].trimEnd().length,kind,val,raw:m[0].trim()});
  function scan(source,base) {
    midnight(base);
    const original=normalize(source.trim());
    const stamp=/^[【\[](\d{4}[-/]\d{1,2}[-/]\d{1,2})(?:\s+\d{1,2}:\d{2}(?::\d{2})?)?[】\]]\s*/.exec(original);
    const notes=new Set();
    if (stamp){
      const [y,m,d]=stamp[1].split(/[-/]/);
      const local=y+'-'+pad(+m)+'-'+pad(+d);
      try{midnight(local);base=local;}catch{notes.add('行首日期无效，沿用默认参考日');}
    }
    const offset=stamp?.[0].length||0;
    const input=original.slice(offset).replace(/https?:\/\/[^\s，。；]+/gi,s=>' '.repeat(s.length));
    const course=/^[【\[]([^】\]]{1,28})[】\]]/.exec(input)?.[1]||'';
    const clean=course?' '.repeat(course.length+2)+input.slice(course.length+2):input;
    const dates=[],clocks=[];
    for (const m of clean.matchAll(fullDate)) dates.push(span(m,'date',parseDateMatch(m,base,notes)));
    for (const m of clean.matchAll(relative)){
      const existing=dates.find(x=>x.b<=m.index && /^[ （(]*$/.test(clean.slice(x.b,m.index)));
      if(existing&&/^(?:周|星期|礼拜)/.test(m[0])){
        const expected=WEEK.indexOf(m[0].at(-1).replace('天','日'));
        if (existing.val && weekday(existing.val)!==expected) notes.add('星期与日期不一致');
        continue;
      }
      dates.push(span(m,'date',relativeDay(m[0],base,notes)));
    }
    dates.sort((a,b)=>a.a-b.a);
    let timeText=clean;
    for(const d of dates) {
      // Keep 早 and 晚 in the time expression (e.g. 明晚八点), mask the rest.
      if(/[晚早]$/.test(d.raw) && /^(?:[上间]?\s*[\d零一二三四五六七八九十两])/.test(clean.slice(d.b))) d.b--;
      timeText=timeText.slice(0,d.a)+'#'.repeat(d.b-d.a)+timeText.slice(d.b);
    }
    for(const m of timeText.matchAll(times)) {
      m.index+=m[0].length-m[0].trimStart().length;
      m[0]=m[0].trimStart();
      clocks.push(span(m,'time',parseTime(m,notes)));
    }
    const shifts=[...clean.matchAll(shiftPattern)], pivot=shifts.at(-1);
    const cut=pivot?pivot.index+pivot[0].length:0;
    const change=!!pivot||/延[期后]|推迟|顺延|提前|更正|改期/.test(clean);
    const stop=cancelled.test(clean);
    if (stop) notes.add('可能已取消或待定，请核实');
    if (change) notes.add('有改期表述，请核对新旧时间');
    if (/(?:纽约|东京|美东|美西|伦敦|当地时间|UTC|GMT|PST|EST|CET)/i.test(clean)) notes.add('含时区信息，需手动换算为北京时间');
    if (/每周|每星期|每天|每日|每月|单双周|第\s*\d+\s*周/.test(clean)) notes.add('多次或教学周安排，请手动拆分');
    const kept=dates.filter(d=>d.a>=cut), active=clocks.filter(t=>t.a>=cut);
    if (dates.length>1&&!pivot) notes.add('一行有多个日期，建议拆分');
    if (kept.length>1) notes.add('有多个候选日期');
    const d=kept.length===1?kept[0]:(!kept.length&&dates.length===1&&active.length?dates[0]:null);
    let iso=d?.val||'', min=active[0]?.val, length=1;
    if(pivot && min>0 && min<720 && active[0] && !/凌晨|中午|早|上午|[:]/.test(active[0].raw)) {
      min=null;
      notes.add('改期未注明上下午，请手填');
    }
    if(d&&d.a<cut) notes.add('沿用改期前的日期，请核对');
    if(!iso)notes.add('需补日期');
    if (active.length===2 && /^\s*(?:至|到|[-—~～–])\s*$/.test(clean.slice(active[0].b,active[1].a))){
      let last=active[1].val;
      if (min!=null && last!=null && last<min && last<720 && min>=720 && !/下午|晚上|凌晨|上午/.test(active[1].raw) && !active[1].raw.includes(':')) {
        last+=720;notes.add('结束时间沿用下午或晚上');
      }
      if (min!=null && last!=null && last>min) length=last-min;
      else {notes.add('结束时间需核对');min=null;}
    } else if(active.length>1){notes.add('有多个时间，请拆行或手填');min=null;}
    if (min==null) notes.add('需补时间');
    if (iso && min===1440){iso=addDay(iso,1);min=0;}
    if (iso && iso<base) notes.add('早于参考日期');
    const evidence=[...dates,...clocks].sort((x,y)=>x.a-y.a);
    let title=input;
    for(const x of evidence.slice().reverse()) title=title.slice(0,x.a)+' '+title.slice(x.b);
    title=title.replace(shiftPattern,' ').replace(/(?:截止(?:时间|日期)?|原定(?:于)?|原计划|请于|最晚于|更正通知|时间为|时间是|之前|以前|当天|于(?=\s)|(?:周|星期|礼拜)[一二三四五六日天])/g,' ')
      .replace(/[，。,；;：:()（）~～—–]/g,' ').replace(/\s+/g,' ').replace(/(^|\s)[-至到前在于后日的]+(?=\s|$)/g,' ').replace(/\s+/g,' ').trim().slice(0,100);
    title=title.replace(/(^|\s)前(?=交|发|完成|提交|上交|上传|发送|报名|填写)/g,'$1').trim();
    if(!title)notes.add('需补标题');
    return {original,base,course,title,iso,clock:min==null||min===1440?'':time(min),length,
      evidence:evidence.map(x=>({...x,a:x.a+offset,b:x.b+offset})),notes:[...notes],change,stop,state:'pending'};
  }
  function parse(text,base){
    if(text.length>50000)throw Error('一次请处理 5 万字以内的通知');
    const lines=text.split(/\r?\n/).map(l=>l.trim()).filter(Boolean);
    if(!lines.length)throw Error('请先粘贴一条通知');
    if(lines.length>120||lines.some(l=>l.length>800))throw Error('每批最多 120 条，每行最多 800 字。长通知请分行。');
    const items=lines.map(l=>scan(l,base));
    items.forEach((entry,i)=>{
      entry.index=i;
      const related=items.filter(x=>x!==entry && ((x.course && x.course===entry.course) || (entry.title&&entry.title===x.title)));
      if(related.some(x=>x.change||x.stop))entry.notes.push('同主题有变更或取消，请对照');
      if(related.some(x=>x.title===entry.title && x.iso===entry.iso && x.clock===entry.clock))entry.notes.push('可能重复');
    });
    return items;
  }
  function asEvent(item,reminder=60){
    if(!item.title.trim()||item.title.length>100)throw Error('请填写 100 字以内的标题');
    if (!item.iso||!/^([01]\d|2[0-3]):[0-5]\d$/.test(item.clock))throw Error('请补齐日期和时间');
    if (!Number.isInteger(item.length)||item.length<1||item.length>1440)throw Error('时长请填 1–1440 分钟');
    const [hour,minute]=item.clock.split(':').map(Number), start=midnight(item.iso)+(hour*60+minute)*60000;
    return {title:item.title.trim(),start,end:start+item.length*60000,reminder};
  }
  function inspect(items,busy=[],now=Date.now()){
    const events=items.map(x=>{try{return x.state==='skip'?null:asEvent(x);}catch{return null;}});
    return events.map((e,i)=>{
      const flags=[];
      if (!e)return flags;
      if(e.start<now) flags.push('时间已过');
      if(busy.some(x=>x.start<e.end&&x.end>e.start)) flags.push('与课表冲突');
      for(let j=0;j<events.length;j++){
        const x=events[j];
        if(!x||i===j)continue;
        if(x.title===e.title && e.start===x.start) flags.push('与第 '+(j+1)+' 条重复');
        else if(x.start<e.end&&x.end>e.start) flags.push('与第 '+(j+1)+' 条冲突');
      }
      return flags;
    });
  }
  function approved(items,reminder){
    const seen=new Set();
    return items.filter(x=>x.state==='ok').map(x=>{
      const e=asEvent(x,reminder), key=[e.start,e.title].join('|');
      if(seen.has(key))throw Error('存在同名同时间的重复事项，请忽略其中一条');
      seen.add(key);return e;
    }).sort((a,b)=>a.start-b.start);
  }
  function checklist(events){
    return events.map(e=>'- [ ] '+date(e.start)+' '+time((e.start-midnight(date(e.start)))/60000)+' '+e.title.replace(/[\r\n]/g,' ').replace(/[\\*_[\]<>`]/g,'\\$&')).join('\n');
  }
  return {parse,scan,asEvent,inspect,approved,checklist};
})(typeof module!=='undefined'?require('../shared/common.js'):Kit);
if (typeof module!=='undefined')module.exports=Due;
