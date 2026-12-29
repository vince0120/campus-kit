'use strict';
const test=require('node:test'),a=require('node:assert/strict');
const B=require('../docs/apply/engine'),vendor=require('../docs/apply/vendor/postal');
const L=require('../docs/apply/letters')(vendor);
const id=n=>n.toString(16).padStart(16,'0');
function base(){
 const book=B.blank();
 book.jobs=[['Harbor Lab','Data Intern','HL-001'],['Harbor Lab','Lab Intern','HL-002'],['Eon','Data Intern','EO-904'],
  ['Harbor Lab','Video Intern','HL-003'],['归舟','产品实习','XZ-010'],['Harbor Lab','C++ Intern','Q-921']]
  .map(([company,role,code],i)=>({company,role,code,id:id(i+1),applied:'2026-01-31'}));
 book.events=[
   {id:id(7),job:id(4),kind:'rejected',when:'2026-02-01T19:00',mid:'1'.repeat(64),digest:'2'.repeat(64),note:''},
   {id:id(8),job:id(1),kind:'interview',when:'2026-02-02T19:00',mid:'3'.repeat(64),digest:'4'.repeat(64),note:''}
 ];
 return B.valid(book);
}
const match=(subject,other={},book=base())=>B.match(book,{subject,...other});
test('Company alone does not identify an application. Closed roles and unknown IDs require review.',()=>{
 a.deepEqual(match('Harbor Lab').blockers,['many']);
 a.equal(match('Harbor Lab · Video Intern').best,'');
 a.ok(match('Harbor Lab · Video Intern').blockers.includes('closed'));
 a.equal(match('Data Intern').best,'');
 a.equal(match('Harbor Lab Data Intern').best,id(1));
 a.equal(match('Update',{sender:'Harbor Lab',body:'Data Intern'}).best,'');
 a.equal(match('归舟校园招聘 产品实习').best,id(5));
 a.equal(match('Harbor Lab C++ Intern').best,id(6));
 a.equal(match('Harbor Lab C Intern').best,'');
 a.equal(match('Harbor Labs Data Intern').best,'');
 a.equal(match('Interview',{refs:['3'.repeat(64)]}).best,id(1));
 a.equal(match('Interview',{refs:['1'.repeat(64)]}).best,'');
 a.equal(match('Eon',{refs:['3'.repeat(64)]}).best,'');
 a.equal(match('Interview',{refs:['1'.repeat(64),'3'.repeat(64)]}).best,'');
});
test('Labels, term boundaries and ambiguity guard evidence across companies',()=>{
 for(const label of ['Application ID: HL-002','Application #HL-002','申请编号ＨＬ－００２','Application No. HL-002.']){
   a.equal(match(label).best,id(2));
 }
 for(const label of ['Application identity','Application notice','Job ID: HL-002','职位编号 HL-002','https://mail.invalid/?application#HL-002']){
   a.deepEqual(match(label).labels.codes,[]);
 }
 for(const subject of ['Eon Data Intern Application ID: HL-001','Harbor Lab Lab Intern Application ID: HL-002X',
   '归舟 产品实习 申请编号 XZ-01001','Application ID: HL-001\nRole: Office Intern','Harbor Lab Data Intern and Lab Intern',
   'Harbor Lab Data Intern\nCompany: Another','Application ID: HL-001\nApplication ID: HL-002']){
   a.equal(match(subject).best,'',subject);
 }
 const b=base();b.jobs[2].code='HL-002';
 a.equal(match('Application ID HL-002',{},b).best,'');
 a.equal(match('Application ID HL-002, Eon',{},b).best,id(3));
});
test('Subject, quote and attachment handling for rendered text never require a DOM',async()=>{
 const source='Subject: =?UTF-8?B?6Z2i6K+V?=\r\nMessage-ID: <this@replies.example>\r\nDate: 28 Feb 2026 21:39:00 -0800\r\n'+
   'References: <first@replies.example>\r\n  <second@replies.example>\r\nIn-Reply-To: <second@replies.example>\r\n'+
   'Content-Type: text/html; charset=utf-8\r\n\r\n<p>Harbor Lab</p><img src="https://track.invalid/"><script>Lab Intern</script><div class="gmail_quote">Data Intern</div>';
 const m=await L.read(Buffer.from(source));
 a.equal(m.subject,'面试');a.equal(m.date,'2026-03-01T05:39:00.000Z');
 a.equal(m.refs.length,2);a.match(m.mid,/^[a-f0-9]{64}$/);a.equal(m.quoted,true);
 a.equal(m.body,'Harbor Lab');a.equal(B.match(base(),m).best,'');
 a.equal((await L.read(Buffer.from(source))).digest,m.digest);
 const plain=L.trimQuote('Re: Update\nNew\n在 2026-08-08 12:00 对方写道：\nApplication ID HL-002');
 a.deepEqual(plain,{body:'Re: Update\nNew',quoted:true});
 a.equal(L.trimQuote('Hello\n> Application ID HL-002').body,'Hello');
});
test('Invalid files, duplicate identities, forwarded mail and long messages stay out of suggested matches',async()=>{
 for(const bad of [Buffer.from('hello'),Buffer.alloc(0),Buffer.alloc(4*1024*1024+1)])await a.rejects(L.read(bad));
 const msg=await L.read(Buffer.from('Subject: Application ID HL-001\r\nSubject: other\r\n\r\n'+ 'x'.repeat(6500)));
 a.ok(msg.clipped&&msg.invalid);a.equal(B.match(base(),msg).best,'');
 const message=await L.read(Buffer.from('Subject: Fwd: Application ID HL-002\r\n\r\nWarm wishes'));
 a.ok(message.forwarded);a.equal(B.match(base(),message).best,'');
 const b=base(),m={subject:'Application ID HL-001',mid:'e'.repeat(64)};
 a.ok(B.match(b,m,[m,{...m}]).blockers.includes('reused'));
 a.ok(match(m.subject,{digest:'2'.repeat(64)}).blockers.includes('duplicate'));
 a.ok(match(m.subject,{mid:'3'.repeat(64)}).blockers.includes('reused'));
});
test('Stage cues coexist without changing a log or guessing a final decision',()=>{
 const book=base(),source=JSON.stringify(book);
 const r=match('Harbor Lab Data Intern: thank you for your interview',{body:'We are not moving forward.'},book);
 a.deepEqual(r.signals,['interview','rejected']);a.equal(r.best,id(1));
 a.deepEqual(B.signals('笔试后可安排面试，未通过则另行通知'),['test','interview','rejected']);
 a.equal(JSON.stringify(book),source);a.equal(B.status(book,id(1)),'interview');
});
test('Time order, notes, ties, reopening and the effect of older entries',()=>{
 const b=base(),e={...b.events[1],id:id(12),digest:'',mid:''};
 const update=attrs=>B.changes(b,{...e,...attrs});
 a.deepEqual(update({kind:'test',when:'2026-02-01T20:00'}),{before:'interview',after:'interview',earlier:true,tie:false,unusual:false});
 a.ok(update({kind:'test'}).tie);a.ok(update({kind:'test'}).unusual);
 a.ok(update({job:id(4)}).unusual);a.equal(update({job:id(4),kind:'note'}).after,'rejected');
 a.ok(update({kind:'rejected',when:'2026-02-01T17:00'}).unusual);
 a.equal(update({kind:'offer'}).after,'offer');
 a.equal(update({kind:'note'}).after,'interview');
});
test('A restored log validates references, field allowlists, dates, limits and duplicate digests',()=>{
 const b=base();
 a.deepEqual(B.valid(JSON.parse(JSON.stringify(b))),b);
 for(const edit of [
   x=>x.events.push({...x.events[0],id:id(12)}),
   x=>x.jobs[0].body='Private',x=>x.events[0].job=id(100),
   x=>x.events[0].kind='constructor',x=>x.events[0].when='2026-02-02T25:00',
   x=>x.jobs[0].applied='2026-02-29',x=>x.jobs[1].code='hl-001',
   x=>x.events[0].when='2026-01-25T03:45',x=>x.events[0].mid='<not-a-hash@example.invalid>',
   x=>x.tasks.push({}),x=>x.jobs=Array(251).fill(b.jobs[0]),x=>x.jobs[0].company='x\nATTENDEE'
 ]){
   const next=structuredClone(b);edit(next);a.throws(()=>B.valid(next));
 }
});
test('CSV formulas, all-day dates, line folding and generic calendar privacy',()=>{
 const b=base();
 b.tasks=[{id:id(11),job:id(1),date:'2028-02-29',title:'A,B;'+('实习'.repeat(38)),done:false},
   {id:id(12),job:id(1),date:'2028-03-02',title:'secret',done:true}];
 B.valid(b);
 const full=B.agenda(b,''),generic=B.agenda(b,'Follow up');
 a.match(full,/DTSTART;VALUE=DATE:20280229\r\nDTEND;VALUE=DATE:20280301/);
 a.match(full,/SUMMARY:A\\,B\\;/);a.doesNotMatch(full,/secret/);
 a.ok(full.split('\r\n').every(line=>Buffer.byteLength(line)<=75));
 a.doesNotMatch(generic,/Harbor|实习|secret|HL-001/);a.match(generic,/SUMMARY:Follow up/);
 a.equal(B.csv([['=TEST','+A',' -10','＠X','a"b']]),'\ufeff"\'=TEST","\'+A","\' -10","\'＠X","a""b"\r\n');
});
