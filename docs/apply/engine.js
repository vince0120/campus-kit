'use strict';
const ApplyBook=(()=>{
 const FORMAT='campuskit-applications-1',stages=['applied','test','interview','offer','accepted','rejected','withdrawn','note'];
 const closed=k=>['rejected','withdrawn','accepted'].includes(k);
 const blank=()=>({format:FORMAT,jobs:[],events:[],tasks:[]});
 const clean=s=>String(s??'').replace(/[\u0000-\u001f\u007f-\u009f\u200b\u202a-\u202e\u2066-\u2069\ufeff]/gu,' ').replace(/\s+/gu,' ').trim();
 const norm=s=>clean(s).normalize('NFKC').toLowerCase();
 const ok=(v,code='format')=>{if(!v)throw Error(code);};
 const validDate=d=>typeof d==='string'&&/^(?:19|20|21)\d\d-\d\d-\d\d$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d;
 const validTime=d=>typeof d==='string'&&d.length===16&&validDate(d.slice(0,10))&&/^T(?:[01]\d|2[0-3]):[0-5]\d$/.test(d.slice(10));
 const field=(s,n,required=false)=>typeof s==='string'&&s.length<=n&&clean(s)===s&&(!required||norm(s).length>0);
 const idPattern=/^[a-f0-9]{16}$/,fingerprint=/^(?:[a-f0-9]{64})?$/;
 const validCode=s=>typeof s==='string'&&(!s||/^[a-z0-9][a-z0-9._/-]{1,38}[a-z0-9]$/i.test(s));
 function valid(book){
   const used=new Set(),jobs=new Map(),hashes=new Set(),jobKeys=new Set();
   function ensureId(id){
     ok(typeof id==='string'&&idPattern.test(id)&&!used.has(id));used.add(id);
   }
   function keys(o,expected){
     ok(o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===expected.split(' ').length&&expected.split(' ').every(k=>Object.hasOwn(o,k)));
   }
   keys(book,'events format jobs tasks');
   ok(book.format===FORMAT&&[book.jobs,book.events,book.tasks].every(Array.isArray));
   ok(book.jobs.length<=250&&book.events.length<=2500&&book.tasks.length<=1000,'full');
   for(const j of book.jobs){
     keys(j,'applied code company id role');ensureId(j.id);
     ok(field(j.company,90,true)&&field(j.role,110,true),'name');
     ok(validCode(j.code),'code');ok(validDate(j.applied),'date');
     const key=JSON.stringify([norm(j.company),j.code?'id':'role',norm(j.code||j.role)]);
     ok(!jobKeys.has(key),'copy');jobKeys.add(key);jobs.set(j.id,j);
   }
   for(const e of book.events){
     keys(e,'digest id job kind mid note when');ensureId(e.id);
     ok(jobs.has(e.job)&&stages.includes(e.kind)&&field(e.note,180));
     ok(validTime(e.when),'time');ok(e.when.slice(0,10)>=jobs.get(e.job).applied,'early');
     ok([e.digest,e.mid].every(s=>typeof s==='string'&&fingerprint.test(s)));
     if(e.digest){ok(!hashes.has(e.digest),'duplicate');hashes.add(e.digest);}
   }
   for(const a of book.tasks){
     keys(a,'date done id job title');ensureId(a.id);
     ok(jobs.has(a.job)&&field(a.title,160,true)&&typeof a.done==='boolean','task');
     ok(validDate(a.date),'date');
   }
   return book;
 }
 const compare=(a,b)=>a<b?-1:a>b?1:0;
 function log(book,job){
   return book.events.filter(e=>e.job===job).sort((a,b)=>compare(a.when,b.when));
 }
 function status(book,job){
   return log(book,job).filter(e=>e.kind!=='note').at(-1)?.kind||'applied';
 }
 // Report both adjacent status changes for a backdated insertion.
 function changes(book,event){
   const before=status(book,event.job);
   const next={...book,events:[...book.events,event]};
   const after=status(next,event.job),notesOnly=event.kind==='note';
   const ordered=log(next,event.job).filter(e=>e.kind!=='note');
   const i=ordered.indexOf(event);
   const previous=ordered[i-1]?.kind||'applied',following=ordered[i+1]?.kind;
   const unusual=(a,b)=>!!b&&(closed(a)||stages.indexOf(a)>stages.indexOf(b));
   return {before,after,earlier:!notesOnly&&!!following,
     tie:!notesOnly&&ordered.some(e=>e!==event&&e.when===event.when),
     unusual:!notesOnly&&(unusual(previous,event.kind)||unusual(event.kind,following))};
 }
 function pending(book){
   return book.tasks.filter(t=>!t.done).sort((a,b)=>compare(a.date,b.date));
 }
 const extractLabels=source=>{
   const companies=new Set(),roles=new Set(),codes=new Set();
   const text=String(source??'').normalize('NFKC');
   const expression=/(?:^|[^a-z0-9])(?:申请(?:流水号|编号|单号|号|id)|投递(?:编号|号|id)|application[ \t]*(?:(?:id|number|no\.?|ref(?:erence)?)(?![a-z0-9_])|#))[ \t]*[:#=-]?[ \t]*([a-z0-9][a-z0-9._/-]{1,38}[a-z0-9])(?![a-z0-9_/-]|\.[a-z0-9])/gi;
   for(const m of text.matchAll(expression))codes.add(m[1].toUpperCase());
   for(const row of text.split(/\r?\n/)){
     let m;
     if((m=/^\s*(?:公司(?:名称)?|企业(?:名称)?|雇主|company|employer)\s*:\s*(.+)/i.exec(row)))companies.add(clean(m[1]).slice(0,90));
     if((m=/^\s*(?:申请(?:职位|岗位)|应聘岗位|岗位(?:名称)?|职位(?:名称)?|position|role|job title)\s*:\s*(.+)/i.exec(row)))roles.add(clean(m[1]).slice(0,110));
   }
   return {companies:[...companies],roles:[...roles],codes:[...codes]};
 };
 function mention(haystack,needle){
   // ASCII boundaries keep AI apart from "mail" and QA apart from QAT.
   const word=c=>!!c&&/[a-z0-9_+#]/i.test(c);
   let k=haystack.indexOf(needle);
   for(;k>=0;k=haystack.indexOf(needle,k+1)){
     if((!word(needle[0])||!word(haystack[k-1]))&&(!word(needle.at(-1))||!word(haystack[k+needle.length])))return true;
   }
   return false;
 }

 function signals(s){
   const text=norm(s),hits=[];
   // These are text cues. No event or status is written from a match.
   const rules={
     applied:/已收到.{0,12}(?:投递|简历|申请)|投递成功|申请已提交|application (?:was |has been )?received|thank you for applying|we (?:have )?received your application/,
     test:/笔试|在线测评|在线测试|机试|编程测试|\b(?:online (?:assessment|test)|coding (?:challenge|test)|take.home assignment)\b/,
     interview:/面试|面谈|初面|复面|终面|\binterview(?:s|ing)?\b|phone screen/,
     offer:/录用通知|录取通知|发放.{0,6}offer|\b(?:offer (?:letter|of employment)|pleased to offer|extend (?:you )?an offer|job offer)\b/,
     rejected:/未(?:能)?通过|遗憾地|不再推进|暂不匹配|不予录用|不会进入下一|not (?:be )?(?:moving|proceeding|going) (?:ahead|forward)|other candidates|regret to inform|not (?:been )?selected|unsuccessful|not be progressing|decline your application/
   };
   for(const [kind,re] of Object.entries(rules))if(re.test(text))hits.push(kind);
   return hits;
 }
 function match(book,mail,others=[]){
   const source=[mail.subject,mail.body].join('\n').replace(/(?:https?:\/\/|www\.)[^\s]+|[^\s@]{1,190}@[^\s@]+/ig,' ');
   const text=norm(source),labels=extractLabels(source);
   const replies=new Set(mail.refs||[]);
   const threads=new Set(),hits=[],blockers=[];
   const seen=book.events.find(e=>mail.digest&&e.digest===mail.digest);
   if(seen)blockers.push('duplicate');
   if(mail.mid&&(book.events.some(e=>e.mid===mail.mid)||others.some(m=>m!==mail&&m.mid===mail.mid)))blockers.push('reused');
   if(mail.invalid||mail.forwarded||mail.clipped)blockers.push('review');
   for(const e of book.events)if(e.mid&&replies.has(e.mid))threads.add(e.job);
   const fieldSets={company:new Set(),role:new Set(),code:new Set(),thread:threads};
   const state=new Map(book.jobs.map(j=>[j.id,'applied']));
   for(const e of [...book.events].sort((a,b)=>compare(a.when,b.when)))if(e.kind!=='note')state.set(e.job,e.kind);
   for(const j of book.jobs){
     const keys=[];
     for(const k of ['company','role']){
       const search=norm(j[k]);
       if(search.length>=2&&mention(text,search)){
         fieldSets[k].add(j.id);keys.push(k);
       }
     }
     if(j.code&&labels.codes.includes(j.code.toUpperCase())){fieldSets.code.add(j.id);keys.push('code');}
     if(threads.has(j.id))keys.push('thread');
     if(keys.length)hits.push({job:j.id,keys,closed:closed(state.get(j.id))});
   }
   const evidence=Object.values(fieldSets).filter(s=>s.size);
   const options=hits.filter(x=>evidence.every(s=>s.has(x.job)));
   const firm=options.length===1&&options[0],candidate=firm&&book.jobs.find(j=>j.id===firm.job);
   if((evidence.length&&!options.length)||threads.size>1)blockers.push('conflict');
   if(labels.codes.length>1||labels.companies.length>1||labels.roles.length>1)blockers.push('multiple');
   if(labels.codes.length&&!fieldSets.code.size)blockers.push('unknown');
   // A second company or role can indicate a forwarded thread, even if a
   // unique application number narrows the intersection to one candidate.
   for(const [k,words] of [['company',labels.companies],['role',labels.roles]]){
     const mentioned=new Set(book.jobs.filter(j=>fieldSets[k].has(j.id)).map(j=>norm(j[k])));
     if(mentioned.size>1)blockers.push('multiple');
     if(candidate&&words.some(w=>norm(w)!==norm(candidate[k])))blockers.push('conflict');
   }
   if(options.length>1)blockers.push('many');
   const strong=firm&&(firm.keys.includes('code')||firm.keys.includes('thread')||
     firm.keys.includes('company')&&firm.keys.includes('role'));
   if(!strong&&!blockers.length)blockers.push('weak');
   if(firm?.closed)blockers.push('closed');
   const best=strong&&!blockers.length?firm.job:'';
   hits.sort((a,b)=>Number(b.job===best)-Number(a.job===best)||b.keys.length-a.keys.length);
   return {labels,hits,best,blockers:[...new Set(blockers)],signals:signals(source)};
 }
 function csv(rows){
   const q=value=>{
     const text=String(value);
     return '"'+(/^[\s\uFEFF]*[=+\-@＝＋－＠]/u.test(text)?"'":'')+text.replaceAll('"','""')+'"';
   };
   return '\uFEFF'+rows.map(row=>row.map(q).join(',')).join('\r\n')+'\r\n';
 }
 function agenda(book,generic,separator=' · ',now=new Date()){
   function fold(value){
     let text='',width=0;
     for(const ch of value){
       const len=new TextEncoder().encode(ch).length;
       if(width+len>75){text+='\r\n ';width=1;}
       width+=len;text+=ch;
     }
     return text;
   }
   const esc=s=>s.replace(/\\/g,'\\\\').replace(/([,;])/g,'\\$1').replace(/\r\n?|\n/g,'\\n');
   const date=s=>s.replaceAll('-','');
   const stamp=now.toISOString().slice(0,19).replace(/[-:]/g,'')+'Z';
   const lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//CampusKit//Application Inbox//EN','CALSCALE:GREGORIAN'];
   for(const a of pending(book)){
     const job=book.jobs.find(j=>j.id===a.job);
     const dayAfter=new Date(Date.parse(a.date)+86400000).toISOString().slice(0,10);
     lines.push('BEGIN:VEVENT','UID:'+a.id+'@apply.campus-kit','DTSTAMP:'+stamp,'DTSTART;VALUE=DATE:'+date(a.date),
       'DTEND;VALUE=DATE:'+date(dayAfter),'TRANSP:TRANSPARENT','CLASS:PRIVATE',
       'SUMMARY:'+esc(generic||[a.title,job.company,job.role].join(separator)),'END:VEVENT');
   }
   return lines.concat('END:VCALENDAR','').map(fold).join('\r\n');
 }
 return {blank,valid,clean,validDate,validTime,validCode,signals,match,log,status,changes,closed,stages,pending,csv,agenda};
})();
if(typeof module==='object')module.exports=ApplyBook;
