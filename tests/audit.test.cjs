'use strict';
const test=require('node:test'),a=require('node:assert/strict');
const R=require('../docs/audit/rules.js'),S=require('../docs/audit/sheet.js'),A=require('../docs/audit/compare.js');
const D=require('../docs/audit/sample.js'),X=require('../docs/changes/workbook.js');
const K=require('../docs/shared/common.js'),C=require('../docs/shared/calendar.js');
const {input,source,cal}=D.demo();
const cfg=R.term(input),monday=cfg.first;
const event=(title,h=8,day=0,room='101')=>({title,location:room,start:monday+day*K.DAY+h*3600000,end:monday+day*K.DAY+(h+1)*3600000});
const ics=items=>'BEGIN:VCALENDAR\nVERSION:2.0\n'+items.map(s=>'BEGIN:VEVENT\n'+s+'\nEND:VEVENT\n').join('')+'END:VCALENDAR\n';
test('Parity belongs to one interval. A lone make-up week survives both parity settings',()=>{
 for(const [raw,normal,reversed] of [
   ['1-4(单),6',[1,3,6],[2,4,6]],
   ['1-6(单),7-10',[1,3,5,7,8,9,10],[2,4,6,7,8,9,10]],
   ['1-6单周、8-10（双周）',[1,3,5,8,10],[2,4,6,9]],
   ['1-4 (odd), 6, 8-11(even)',[1,3,6,8,10],[2,4,6,9,11]],
   ['第３周至第５周（每周）',[3,4,5],[3,4,5]],
   ['1-3（周）',[1,2,3],[1,2,3]]
 ]){
   a.deepEqual(R.weekList(raw,17),normal);a.deepEqual(R.weekList(raw,17,true),reversed);
 }
 for(const text of ['第3-17周','3-17周(每周)','3-17 weeks','Weeks 3-17'])a.deepEqual(R.weekList(text,17),Array.from({length:15},(_,i)=>i+3));
 for(const text of ['0','2(单),4','3-4,4','3-17','1 3','单,6','1-3,','6-3','1..3','第1-3周(某周)'])a.throws(()=>R.weekList(text,16));
 a.deepEqual(R.weekList('even',5),[2,4]);a.deepEqual(R.weekList('每周',4),[1,2,3,4]);
});
test('Every valid interval and both parities up to 32 weeks agree with direct enumeration',()=>{
 for(let n=1;n<=32;n++)for(let start=1;start<=n;start++)for(let end=start;end<=n;end++){
   for(const [parity,modifier] of [[-1,''],[1,'单周'],[0,'双周']]){
     const rule=start+'-'+end+modifier;
     const expected=Array.from({length:end-start+1},(_,i)=>i+start).filter(i=>parity<0||i%2===parity);
     if(expected.length)a.deepEqual(R.weekList(rule,n),expected);else a.throws(()=>R.weekList(rule,n),/weekEmpty/);
   }
 }
});
test('School bells, date moves, electives, collisions and empty move diagnostics',()=>{
 a.deepEqual(R.timeSpan('[01-02节]',cfg.bells),[480,580]);
 a.deepEqual(R.timeSpan('第3节',cfg.bells),[600,645]);
 a.deepEqual(R.timeSpan('08:10 — 09:45',[]),[490,585]);
 for(const raw of ['3-2','13','12:30-12:01','0-3','０８：６０-09:30','19:00-24:01'])a.throws(()=>R.timeSpan(raw,cfg.bells));
 a.throws(()=>R.bells('09:00-10:00\n09:30-10:30'),/bellOrder/);
 for(const moves of ['2027-02-28|off','2027-03-01|2027-03-01','2027-03-01|x\n2027-03-01|2027-03-02|B','2027-03-03|休||1-2'])a.throws(()=>R.term({...input,moves}));
 const plan=R.term({...input,moves:'2027-03-01|2027-03-02|A|2|B 108\n2027-03-02|2027-03-03|C\n2027-03-04|off\n2027-03-05|off'});
 const events=[event('A'),event('B',12),event('C',9,1),event('D',10,3),event('A',9,7)];
 const out=R.adjust(events,plan);
 a.equal(out.events.length,4);a.equal(out.changes.length,3);a.equal(out.unmatched[0].line,4);
 a.equal(out.events[0].location,'B 108');a.equal(K.date(out.events[0].start),'2027-03-02');
 a.equal(out.events[0].start,monday+K.DAY+535*60000);
 a.equal(out.events[3].start,events[4].start);a.equal(out.events[1].start,events[1].start);
 a.equal(out.events[2].start,monday+K.DAY*2+9*3600000);
 const overlap=R.adjust([event('A'),event('B',8,1)],R.term({...input,moves:'2027-03-01|2027-03-02'}));
 a.equal(A.compare(overlap.events,[],cfg).rows.filter(x=>x.flag).length,2);
});
test('Cell-level audit includes unsupported text, mixed cells, formula errors and merged spans',()=>{
 const table=X.delimited('新课表\n节次\t周一\t周二\t周三\t周四\n1\t高等数学 1-6（周）[01-02节] @ A205\t"英语|1-6单周|A202\n听力|1-6双周|A203"\t缺少周次\t#VALUE!\n2\t\t\t\t\n备注\t另行通知\n');
 table.merges=[{start:3,end:5,col:1}];
 table.bad.set(3,[4]);
 // A CSV record may span physical lines. XLSX merged ranges need consecutive row numbers.
 a.equal(S.headers(table)[0].index,1);
 a.equal(S.records(table,1).entries[0].problem,'merge');
 table.rows[3].line=4;table.merges[0].end=4;
 const sheet=S.records(table,1);
 const data=S.compile(sheet,new Map(),cfg);
 a.equal(data.events.length,12);a.equal(data.pending,4);
 a.equal(data.list[0].events[0].end,monday+580*60000);
 a.equal(data.list[1].rows[1].title,'听力');
 a.equal(data.list[3].problem,'unread');
 const edits=new Map(data.list.filter(x=>x.problem).map(e=>[e.id,{ignored:true}]));
 edits.set('D3',{fields:[{title:'化学',day:'3',when:'1',weeks:'1,2',room:'C'}]});
 const after=S.compile(sheet,edits,cfg);
 a.equal(after.ignored,3);a.equal(after.pending,0);a.equal(after.events.length,14);
 a.equal(S.compile(sheet,new Map(),cfg).pending,4);
 table.wide=[{start:3,col:1,last:2}];
 a.equal(S.records(table,1).entries[0].problem,'merge');
});
test('One cell with mismatched explicit periods blocks export. Header selection and before-error review are reversible',()=>{
 const sheet=S.records(X.delimited('节次\tMonday\tTue\n1-2\t实验 1-4周[3-4节] @ B\t无法识别'),0);
 const d=A.analyze(sheet,null,{...input,moves:''});
 a.equal(d.raw.list[0].problem,'periodDiff');a.equal(d.raw.pending,2);
 a.throws(()=>A.exportICS(d),/blocked/);
 const rows=X.delimited('课程名称\t上课周次\t开始时间\t结束时间\t上课星期\t上课地点\nA\t第1周\t8:00\t8:45\t星期四\t001\nB\t2\t9:00\t10:00\t3\tD');
 const flat=S.compile(S.records(rows,0),new Map(),cfg);
 a.equal(flat.events.length,2);a.equal(flat.events[0].location,'001');a.equal(flat.events[0].start,monday+3*K.DAY+8*3600000);
 a.throws(()=>S.records(X.delimited('节次\t周一\t周一\n1\ta\tb'),0),/repeat/);
});
test('Calendar comparison reads folded text, transparent entries, overrides and exclusions without changing busy-only users',()=>{
 const old='UID:base\nSUMMARY:课\\,题\\;一\\\\二\nLOCATION:甲\\,乙\nDTSTART;TZID=Asia/Shanghai:20270301T080000\nDTEND;TZID=Asia/Shanghai:20270301T090000\nRRULE:FREQ=WEEKLY;COUNT=6\nEXDATE;TZID=Asia/Shanghai:20270308T080000\nRDATE;TZID=Asia/Shanghai:20270310T080000';
 const replaced='UID:base\nRECURRENCE-ID:20270315T080000\nSUMMARY:新教室\nDTSTART:20270316T080000\nDURATION:PT1H';
 const removed='UID:base\nRECURRENCE-ID:20270322T080000\nSTATUS:CANCELLED';
 const free='SUMMARY:Study\n  group\nTRANSP:TRANSPARENT\nDTSTART:20270301T013000Z\nDURATION:PT1H';
 const text=ics([old,replaced,removed,free]);
 const data=A.calendar(text,cfg);
 a.equal(data.events.length,6);
 a.equal(data.events[0].title,'课,题;一\\二');a.equal(data.events[0].location,'甲,乙');
 a.equal(data.events.at(-1).title,'Study group');
 a.ok(!data.events.some(e=>['2027-03-08','2027-03-15','2027-03-22'].includes(K.date(e.start))));
 const busy=C.readCalendar(text,cfg.first,cfg.stop).events;
 a.equal(busy.length,5);a.deepEqual(Object.keys(busy[0]),['start','end']);
});

test('Equal counts hide five discrepancies. Repair exports one gap and carries no source annotations',()=>{
 for(const en of [true,false]){
   const d=D.demo(en);
   for(const src of [d.source,S.records(X.delimited(D.grid(en)),0)]){
     const x=A.analyze(src,d.cal,d.input);
     a.equal(x.expected.length,28);a.equal(x.actual.length,28);
     a.deepEqual(x.counts,{same:24,extra:1,moved:1,time:1,missing:1,room:1});
     const choices=x.rows.filter(v=>v.safe);
     a.equal(choices.length,1);a.equal(choices[0].l.week,6);
     const patch=A.exportICS(x,new Set([choices[0].id]));
     a.equal(A.calendar(patch,x.cfg).events.length,1);
     a.doesNotMatch(patch,/DESCRIPTION:|row|@example|R2|[()]单/);
     a.throws(()=>A.exportICS(x,new Set([x.rows.find(r=>r.kind==='extra').id])),/blocked/);
     a.throws(()=>A.exportICS(x,new Set()),/blocked/);
     const complete=A.exportICS(x);
     const verify=A.analyze(src,complete,d.input);
     a.deepEqual(verify.counts,{same:28});
     const calendars=A.analyze({ics:complete},d.cal,{...d.input,moves:''});
     a.equal(calendars.expected.length,28);a.equal(calendars.rows.filter(y=>y.kind==='same').length,24);
     const single=A.analyze(src,null,d.input);
     a.ok(single.patchBlocked);a.deepEqual(single.counts,{plan:28});
   }
 }
});
test('One-to-one pairing consumes exact matches before candidates. Unrelated entries never cause a repair',()=>{
 const courses=[event('A'),event('A',12),event('B',14)];
 const swapped=[event('A',12),event('A',8,0,'B'),event('A',8,0,'C'),event('C',14)];
 const x=A.compare(courses,swapped,cfg);
 a.equal(x.rows.filter(e=>e.kind==='same').length,1);
 a.equal(x.rows.find(e=>e.kind==='missing').safe,false);
 a.equal(x.rows.filter(e=>e.kind==='extra').length,2);
 a.equal(x.rows.find(e=>e.kind==='title').r.title,'C');
 const d=A.compare([event('Lab')],[event('Physics')],cfg,A.aliases('Physics | Lab'));
 a.equal(d.rows[0].kind,'same');a.equal(d.rows[0].r.title,'Physics');
 a.throws(()=>A.aliases('Physics | Lab\nphysics | Other'),/alias/);
 a.equal(A.compare([event('Lab')],[event('Math',9)],cfg).rows[0].safe,true);
 a.equal(A.compare([event('Lab')],[event('Math',8.5)],cfg).rows[0].safe,false);
});
test('Partial calendars and unresolved adjustments never produce a blind import file',()=>{
 const bad=ics([
   'DTSTART;VALUE=DATE:20270311\nSUMMARY:Day',
   'DTSTART:20270302T220000\nDTEND:20270303T010000\nSUMMARY:Overnight',
   'DTSTART;TZID=America/New_York:20270302T151500\nDURATION:PT1H\nSUMMARY:Class',
   'DTSTART:20270302T151500\nDURATION:PT1H\nRRULE:FREQ=MONTHLY\nSUMMARY:Class',
   'DTSTART:20270302T151500\nDURATION:PT1H\nRRULE:FREQ=DAILY;COUNT=1;COUNT=2\nSUMMARY:Class',
   'DTSTART:20270302T151500\nDURATION:PT1H\nSUMMARY:Class',
   'DTSTART:20270302T151500\nDURATION:PT1H'
 ]);
 const x=A.analyze(source,bad,input);
 a.equal(x.other.excluded,2);a.equal(x.other.skipped,3);a.equal(x.other.missingName,1);
 a.ok(x.patchBlocked);a.throws(()=>A.exportICS(x,new Set([x.rows.find(r=>r.safe).id])),/blocked/);
 a.equal(A.analyze(source,cal,{...input,alias:'A | B'}).partialOther,true);
 const stale=A.analyze(source,cal,{...input,moves:'2027-03-07 | off'});
 a.ok(stale.unfit&&stale.patchBlocked);
 a.throws(()=>A.exportICS(A.analyze({ics:bad},cal,{...input,moves:''})),/blocked/);
 a.throws(()=>A.analyze({ics:'bad'},cal,input),/calendar/);
});
test('A CSV report quotes spreadsheet formula prefixes and never includes arbitrary source rows',()=>{
 const src=S.records(X.delimited('课程\t星期\t时间\t周次\t地点\t其他\n=1+1\t三\t10:30-11:30\t1\t＋room\tPRIVATE'),0);
 const x=A.analyze(src,null,{...input,moves:''});
 const text=A.report(x,{fields:['status'],plan:'test'});
 a.match(text,/"'=1\+1"/);a.match(text,/"'＋room"/);a.doesNotMatch(text,/PRIVATE/);
});
test('Fuzzed overlap index and conservation across 700 synthetic timetables with duplicates',()=>{
 let seed=23993;
 const pick=n=>((seed=seed*48271%2147483647)%n);
 for(let k=0;k<700;k++){
   const make=()=>Array.from({length:pick(26)},()=>{
     const e=event('ABC'[pick(3)],7+pick(12)/2,pick(3),String(pick(3)));
     e.end=e.start+(pick(6)+1)*15*60000;return e;
   });
   const a1=make(),a2=make(),out=A.compare(a1,a2,cfg);
   const intersect=(u,v)=>u.start<v.end&&v.start<u.end;
   for(const [side,list] of [['l',a1],['r',a2]]){
     const items=out.rows.flatMap(row=>row[side]?[row[side]]:[]);
     a.equal(items.length,list.length);a.equal(new Set(items.map(x=>x.seq)).size,list.length);
     for(const x of items)a.equal(x.clash!==undefined,list.some((y,i)=>x.seq!==i&&intersect(x,y)));
   }
   for(const row of out.rows)if(row.kind==='missing'){
     a.equal(!!row.collision,a2.some(e=>intersect(e,row.l)));
     if(row.safe)a.equal(a1.concat(a2).filter(e=>intersect(e,row.l)).length,1);
   }
 }
});

test('Sheet backup keeps original rows and intentional edits. No raw calendars or selected repairs survive',()=>{
 const P=require('../docs/audit/project.js');
 const state={name:'My sheet',cal:cal+'PERSONAL',source,input,edits:new Map([['R2',{ignored:true}],['R5',{fields:[{...source.entries[3].fields[0],title:'Edited class'}]}]]),targetName:'PRIVATE'};
 const text=P.backup(state);
 a.doesNotMatch(text,/PERSONAL|PRIVATE|DTSTART/);
 const next=P.restore(text);
 a.equal(next.cal,null);a.equal(next.demo,false);
 const raw=A.analyze(next.source,next.cal,next.input,next.edits).raw;
 a.equal(raw.ignored,1);a.equal(raw.events.length,25);a.equal(raw.list[3].rows[0].title,'Edited class');
 for(const mutate of [s=>s.type='other',s=>s.edits.push(['R7',{ignored:true}]),s=>s.source.entries[0].id='<b>bad</b>',s=>s.source.entries[1].id='R2',s=>s.input.weeks=500,s=>s.source.entries[1].fields=[]]){
   const x=JSON.parse(text);mutate(x);a.throws(()=>P.restore(JSON.stringify(x)),/backup/);
 }
});
test('Calendar text preserves surrounding spaces and escaped punctuation during export and re-import',()=>{
 const original={...event('  Lab; wave, test  ',9,0,' A, Lab; Hall '),id:'example'};
 const restored=A.calendar(C.calendar([original]),cfg).events[0];
 a.equal(restored.title,original.title);a.equal(restored.location,original.location);
});
