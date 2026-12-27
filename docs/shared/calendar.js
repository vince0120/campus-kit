'use strict';
/* Limited iCalendar support for campus timetables in UTC+8. No calendar leaves this page. */
const Calendar = (({midnight,date,DAY,CST,randomId})=>{
  const stamp = ms => new Date(ms).toISOString().replace(/[-:]/g,'').replace(/\.\d{3}Z$/,'Z');
  const escape = text => String(text).replace(/\\/g,'\\\\').replace(/\r\n?|\n/g,'\\n').replace(/[,;]/g,'\\$&');
  function fold(line) {
    const enc=new TextEncoder();
    let n=0, out='';
    for (const c of line) {
      const size=enc.encode(c).length;
      if (n+size>75) {out+='\r\n '; n=1;}
      n+=size; out+=c;
    }
    return out;
  }
  function calendar(events,now=Date.now()) {
    const lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//CampusKit//Campus calendar//ZH','CALSCALE:GREGORIAN'];
    for (const e of events) {
      if (!e.title || !Number.isFinite(e.start) || !Number.isFinite(e.end) || e.end<=e.start) throw Error('请检查日程标题和起止时间');
      lines.push('BEGIN:VEVENT','UID:'+escape(e.id||randomId())+'@campus-kit','DTSTAMP:'+stamp(now),'DTSTART:'+stamp(e.start),'DTEND:'+stamp(e.end),'SUMMARY:'+escape(e.title));
      if (e.location) lines.push('LOCATION:'+escape(e.location));
      if (e.note) lines.push('DESCRIPTION:'+escape(e.note));
      if (Number.isInteger(e.reminder) && e.reminder>=0) {
        lines.push('BEGIN:VALARM','TRIGGER:-PT'+e.reminder+'M','ACTION:DISPLAY','DESCRIPTION:'+escape(e.title),'END:VALARM');
      }
      if (Number.isInteger(e.beforeEnd) && e.beforeEnd>0 && e.beforeEnd*60000<=e.end-e.start) {
        lines.push('BEGIN:VALARM','TRIGGER;RELATED=END:-PT'+e.beforeEnd+'M','ACTION:DISPLAY','DESCRIPTION:'+escape(e.alertText||e.title),'END:VALARM');
      }
      lines.push('END:VEVENT');
    }
    return [...lines,'END:VCALENDAR',''].map(fold).join('\r\n');
  }
  function parseDate(prop,raw=prop.val) {
    const v=/^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})?(Z)?)?$/.exec(raw);
    if (!v || +v[4]>23 || +v[5]>59 || +v[6]>59) throw Error('日期或时间格式异常');
    const zone=prop.tz||'';
    if (!['','Asia/Shanghai','Asia/Hong_Kong','Asia/Taipei','Asia/Singapore','China Standard Time','UTC','Etc/UTC','GMT'].includes(zone)) throw Error('包含其他时区');
    const utc = v[7] || ['UTC','Etc/UTC','GMT'].includes(zone);
    return midnight(v[1]+'-'+v[2]+'-'+v[3])+((+v[4]||0)*3600+(+v[5]||0)*60+(+v[6]||0))*1000+(utc?CST:0);
  }
  function readProps(lines) {
    const props=new Map();
    let nested=0;
    for (const line of lines) {
      if (/^BEGIN:/i.test(line)) {nested++;continue;}
      if (/^END:/i.test(line)) {nested--;continue;}
      if (nested) continue;
      const colon=line.indexOf(':');
      if (colon<1) continue;
      const header=line.slice(0,colon);
      const key=header.split(';')[0].toUpperCase();
      const tz=/;TZID="?([^";]+)"?/i.exec(header)?.[1];
      if (!props.has(key)) props.set(key,[]);
      const body=line.slice(colon+1);
      const val=key==='SUMMARY'||key==='LOCATION'?body:body.trim();
      props.get(key).push({val,tz,range:/;RANGE=/i.test(header)});
    }
    return props;
  }
  const days=['SU','MO','TU','WE','TH','FR','SA'];
  function occurrences(p, start, stop) {
    if (!p.has('RRULE')) return [start];
    if (p.get('RRULE').length>1) throw Error('多条重复规则');
    const parts = p.get('RRULE')[0].val.toUpperCase().split(';').map(s=>s.split('='));
    const rule = Object.fromEntries(parts);
    if (parts.some(([k,v])=> !['FREQ','INTERVAL','UNTIL','COUNT','BYDAY','WKST'].includes(k)||!v) ||
        !['DAILY','WEEKLY'].includes(rule.FREQ)) throw Error('暂不支持这种重复规则');
    const step=Number(rule.INTERVAL||1);
    const end=rule.UNTIL?parseDate({val:rule.UNTIL})+(rule.UNTIL.length===8?DAY-1:0):Infinity;
    const count=rule.COUNT?Number(rule.COUNT):Infinity;
    const ws=days.indexOf(rule.WKST||'MO');
    const utc=p.get('DTSTART')[0].val.endsWith('Z') || ['UTC','Etc/UTC','GMT'].includes(p.get('DTSTART')[0].tz);
    const dow=new Date(start+(utc?0:CST)).getUTCDay();
    const by=(rule.BYDAY?rule.BYDAY.split(','):rule.FREQ==='WEEKLY'?[days[dow]]:days).map(d=>days.indexOf(d));
    if (ws<0 || by.includes(-1) || !Number.isSafeInteger(step) || step<1 || count<1 || (count!==Infinity&&!Number.isSafeInteger(count))) throw Error('重复规则异常');
    if (stop-start>DAY*366*15) throw Error('重复事件起始日期过早');
    const results=[];
    for (let n=0,ms=start; ms<stop && ms<=end && results.length<count; n++,ms+=DAY) {
      const cycle=rule.FREQ==='DAILY'?n:Math.floor(((dow-ws+7)%7+n)/7);
      if (cycle%step===0 && by.includes((dow+n)%7)) results.push(ms);
    }
    return results;
  }
  // Most tools only need occupied intervals. Titles and rooms remain opt-in
  // for comparing a timetable to an exported calendar, even for free events.
  const unescapeText=value=>(value||'').replace(/\\([nN,;\\])/g,(_,c)=>/[nN]/.test(c)?'\n':c);
  function readCalendar(text,from,to,{details=false,strict=details}={}) {
    if (text.length>3*1024*1024) throw Error('日历超过 3 MB，请导出单独的课程日历');
    if (!(from<to) || to-from>DAY*370) throw Error('日期范围无效');
    const lines=text.replace(/^\uFEFF/,'').replace(/\r\n?|\n/g,'\n').replace(/\n[ \t]/g,'').split('\n');
    if (!lines.some(x=>/^BEGIN:VCALENDAR\s*$/i.test(x)) || !lines.some(x=>/^END:VCALENDAR\s*$/i.test(x))) throw Error('请选择完整的 .ics 日历');
    const events=[], warnings=new Set(), blocks=[];
    let block=null;
    for(const l of lines) {
      if (/^BEGIN:VEVENT\s*$/i.test(l)) {
        if(block&&strict)throw Error('日历不完整');
        block=[]; continue;
      }
      if (/^END:VEVENT\s*$/i.test(l) && block) {blocks.push(readProps(block)); block=null; continue;}
      if (block) block.push(l);
    }
    if (block) throw Error('日历不完整');
    if (blocks.length>5000) throw Error('日程过多，请只导出本学期课表');
    const overrides=new Map();
    for (const p of blocks) {
      const rec=p.get('RECURRENCE-ID')?.[0], uid=p.get('UID')?.[0]?.val;
      if (!rec || !uid) continue;
      try {
        if (!overrides.has(uid)) overrides.set(uid,new Set());
        overrides.get(uid).add(parseDate(rec));
      } catch(e) {warnings.add(e.message);}
    }
    let skipped=0, budget=1000000, index=0;
    for(const p of blocks) {
      index++;
      const first=k=>p.get(k)?.[0], val=k=>first(k)?.val;
      if ((!details&&val('TRANSP')?.toUpperCase()==='TRANSPARENT') || val('STATUS')?.toUpperCase()==='CANCELLED') continue;
      try {
        if(details||strict){
          if((val('SUMMARY')||'').length>512||(val('LOCATION')||'').length>512)throw Error('日历字段过长');
          if(first('RECURRENCE-ID')?.range)throw Error('日历含批量改期');
          if(['DTSTART','DTEND','SUMMARY','LOCATION','DURATION','UID','RECURRENCE-ID'].some(k=>p.get(k)?.length>1)||
            (p.has('DTEND')&&p.has('DURATION'))||p.has('RECURRENCE-ID')&&!val('UID'))
            throw Error('日历字段冲突');
          if(p.has('RRULE')){
            const keys=val('RRULE').toUpperCase().split(';').map(x=>x.split('=')[0]);
            if(new Set(keys).size!==keys.length||keys.includes('UNTIL')&&keys.includes('COUNT'))throw Error('重复规则异常');
          }
        }
        if (!first('DTSTART')) throw Error('缺少开始时间');
        const start=parseDate(first('DTSTART'));
        const allDay=val('DTSTART').length===8;
        let duration=allDay?DAY:0;
        if (first('DTEND')) duration=parseDate(first('DTEND'))-start;
        else if (val('DURATION')) {
          const d=/^P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$/.exec(val('DURATION'));
          if (!d) throw Error('日程时长异常');
          duration=(+d[1]||0)*DAY+((+d[2]||0)*3600+(+d[3]||0)*60+(+d[4]||0))*1000;
        }
        if (!(duration>0 && duration<=DAY*366)) throw Error('缺少有效结束时间');
        if (p.has('EXRULE')) throw Error('存在特殊排除规则');
        if (p.has('RRULE')) budget-=Math.max(0,Math.ceil((to-start)/DAY));
        if (budget<0) throw Error('重复日程过多');
        const extra=k=>(p.get(k)||[]).flatMap(r=>r.val.split(',').map(v=>parseDate(r,v)));
        const excluded=new Set(extra('EXDATE'));
        if (!p.has('RECURRENCE-ID')) for(const v of overrides.get(val('UID'))||[]) excluded.add(v);
        for(const t of new Set([...occurrences(p,start,to), ...extra('RDATE')])) {
          if (t>=to || t+duration<=from || excluded.has(t)) continue;
          if (events.length>=20000) throw Error('日程数超出上限');
          const event={start:t,end:t+duration};
          if(details)Object.assign(event,{title:unescapeText(val('SUMMARY')),location:unescapeText(val('LOCATION')),source:'ICS '+index,allDay});
          events.push(event);
        }
      } catch(e) {skipped++;warnings.add(e.message);}
    }
    return {events,skipped,warnings:[...warnings]};
  }
  return {calendar,readCalendar};
})(typeof module!=='undefined'?require('./common.js'):Kit);
if (typeof module!=='undefined') module.exports=Calendar;
