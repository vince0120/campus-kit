const test=require('node:test'),assert=require('node:assert/strict');
const D=require('../docs/due/parse.js'),K=require('../docs/shared/common.js'),C=require('../docs/shared/calendar.js');
const base='2026-12-27';
const read=line=>D.scan(line,base);
const when=line=>{const x=read(line);return [x.iso,x.clock,x.length];};
test('per-line message dates anchor relative deadlines',()=>{
 assert.deepEqual(when('【英语】明晚八点半提交小组作业'),['2026-12-28','20:30',1]);
 assert.deepEqual(when('[2026-12-23 09:01]【实验】明早八点一刻开会'),['2026-12-24','08:15',1]);
 assert.deepEqual(when('【2026/12/31】跨年活动后天中午一点开始'),['2027-01-02','13:00',1]);
 assert.deepEqual(when('下周日晚上九点三刻截止'),['2027-01-03','21:45',1]);
 assert.deepEqual(when('下下星期一上午十点领资料'),['2027-01-04','10:00',1]);
 assert.deepEqual(when('周三十点班会'),['2026-12-30','10:00',1]);
});
test('absolute dates, Unicode and end-of-day rollover',()=>{
 assert.deepEqual(when('作业 ２０２７／０１／０４ ２３：５９'),['2027-01-04','23:59',1]);
 assert.deepEqual(when('作业 12月31日 24:00'),['2027-01-01','00:00',1]);
 assert.deepEqual(when('【选修】明晚十二点前报名'),['2026-12-29','00:00',1]);
 assert.deepEqual(when('实验 1月4日 23:59 前交'),['2027-01-04','23:59',1]);
 assert.ok(read('1/4 9:15 签到').notes.some(n=>n.includes('月/日')));
 assert.ok(read('2027年1月1号（周一）14:00 签到').notes.some(n=>n.includes('不一致')));
});
test('a time range must not create a second date from the middle digits',()=>{
 for (const sep of ['至','-','–','—','~','～']){
  const x=read('2027年1月1日（周五）14:00'+sep+'16:00 试讲');
  assert.deepEqual([x.iso,x.clock,x.length,x.title],['2027-01-01','14:00',120,'试讲']);
  assert.equal(x.notes.length,0);
 }
 assert.deepEqual(when('明天下午2点到4点讨论'),['2026-12-28','14:00',120]);
 assert.deepEqual(when('明天 22:00-01:00 讨论'),['2026-12-28','',1]);
});
test('reschedule keeps the new date and time, never silently reuses a previous clock',()=>{
 const x=read('【英语】演讲原定周三 19:00，改为下周五 20:30');
 assert.equal(x.change,true);
 assert.deepEqual([x.title,x.iso,x.clock,x.evidence.length],['【英语】演讲','2027-01-01','20:30',4]);
 assert.deepEqual(when('明晚八点讨论改为九点'),['2026-12-28','',1]);
 assert.deepEqual(when('明晚八点讨论改为晚上九点'),['2026-12-28','21:00',1]);
 assert.ok(read('明晚八点讨论改为九点').notes.includes('未写上下午'));
 assert.equal(read('【高数】原定周四晚上七点考试，改为周六').clock,'');
 const list=D.parse('【英语】明晚八点演讲\n【英语】演讲取消',base);
 assert.ok(list[0].notes.some(n=>n.includes('同主题')));
 assert.ok(list[1].stop);
});
test('invalid and missing values, non-date URLs, and multiple dates do not get approved',()=>{
 for(const line of ['2027-02-29 15:00 交','周五前交','今天 24:01 报到','9月30日 12:63 演讲','今天 15:00 或 17:00 讨论','明天和后天晚上8点开会','见 https://example.com/2027-02-23/09:00/report','今天 12:00']){
  const x=read(line);assert.throws(()=>D.asEvent(x),undefined,line);assert.equal(x.state,'pending');
 }
 assert.throws(()=>D.parse(' ',base));assert.throws(()=>D.parse('a'.repeat(801),base));
 assert.throws(()=>D.parse('a\n'.repeat(121),base));
});
test('calendar conflicts are half-open, skipped rows are not included',()=>{
 const list=D.parse('【高数】明天 08:00-09:00 补课\n【语文】明天 08:45 交作业\n【活动】明天 09:00 签到',base);
 const busy=[{start:K.midnight('2026-12-28')+8*3600000,end:K.midnight('2026-12-28')+9*3600000}];
 assert.deepEqual(D.inspect(list,busy,0),[['与课表冲突','与第 2 条冲突'],['与课表冲突','与第 1 条冲突'],[]]);
 list[1].state='skip';assert.deepEqual(D.inspect(list,busy,0),[['与课表冲突'],[],[]]);
 assert.deepEqual(D.approved(list,30),[]);
});
test('only confirmed edits are exported, ordered, with duplicate protection',()=>{
 const list=D.parse('明天 14:00 【测验】\n今天 13:00 整理材料\n第三条今天 14:00 个人秘密',base);
 list[0].state=list[1].state='ok';list[0].title='修改后的标题';
 const out=D.approved(list,180),ics=C.calendar(out);
 assert.equal(out[0].title,'整理材料');assert.equal(out.length,2);
 assert.ok(!ics.includes('个人秘密')&&!ics.includes('测验'));
 assert.ok(ics.includes('TRIGGER:-PT180M'));
 assert.match(D.checklist(out),/^- \[ \] 2026-12-27 13:00 整理材料/);
 assert.throws(()=>D.approved([...list,list[0]]));
});
test('a month of generated ranges parses at half-hour increments for every hour',()=>{
 for(let day=1;day<=31;day++)for(let hour=0;hour<24;hour++){
  const iso='2027-01-'+K.pad(day),t=K.pad(hour);
  const x=read(iso+' '+t+':00-'+t+':30 预习');
  assert.deepEqual([x.iso,x.clock,x.length],[iso,t+':00',30]);
 }
});
