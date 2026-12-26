const test=require('node:test'),assert=require('node:assert/strict');
const K=require('../docs/shared/common.js');
const C=require('../docs/shared/calendar.js');
const start=K.midnight('2026-12-28'),end=start+7*K.DAY;
const ics=(...items)=>'BEGIN:VCALENDAR\r\nVERSION:2.0\r\n'+items.map(s=>'BEGIN:VEVENT\r\n'+s+'\r\nEND:VEVENT\r\n').join('')+'END:VCALENDAR\r\n';
const read=(...items)=>C.readCalendar(ics(...items),start,end);
test('UTC, fixed campus TZ, floating and folded lines',()=>{
 const x=read('DTSTART:20261228T010000Z\nDTEND:20261228T020000Z','DTSTART;TZID=Asia/Shanghai:20261228T090000\nDURATION:PT1H','DTSTART:20261228T09\r\n 0000\nDTEND:20261228T100000');
 assert.equal(x.events.length,3);
 for (const e of x.events) assert.deepEqual(e,{start:start+9*3600000,end:start+10*3600000});
});
test('biweekly timetable, COUNT, EXDATE, RDATE and excluded odd week',()=>{
 const item='DTSTART:20261214T090000\nDTEND:20261214T100000\nRRULE:FREQ=WEEKLY;INTERVAL=2;COUNT=4;BYDAY=MO,WE\nEXDATE:20261230T090000\nRDATE:20261231T090000';
 const x=read(item);
 assert.deepEqual(x.events.map(e=>K.date(e.start)),['2026-12-28','2026-12-31']);
 assert.equal(C.readCalendar(ics(item),start-7*K.DAY,start).events.length,0);
 assert.equal(read(item.replace('COUNT=4','COUNT=2')).events.length,1);
});
test('recurrence override and cancellation remove original day',()=>{
 const master='UID:abc\nDTSTART:20261228T090000\nDURATION:PT30M\nRRULE:FREQ=DAILY;UNTIL=20261230T090000';
 const changed='UID:abc\nRECURRENCE-ID:20261228T090000\nDTSTART:20261228T110000\nDURATION:PT30M';
 const cancel='UID:abc\nRECURRENCE-ID:20261229T090000\nSTATUS:CANCELLED';
 assert.deepEqual(read(master,changed,cancel).events.map(e=>new Date(e.start).toISOString()),['2026-12-30T01:00:00.000Z','2026-12-28T03:00:00.000Z']);
});
test('ignore free events, warn for unknown zones and recurrence, support all-day',()=>{
 const x=read('DTSTART;VALUE=DATE:20261229','TRANSP:TRANSPARENT\nDTSTART:20261230','DTSTART:20261229\nRRULE:FREQ=MONTHLY','DTSTART;TZID=America/New_York:20261229T010000\nDURATION:PT30M');
 assert.equal(x.events.length,1);
 assert.equal(x.events[0].end-x.events[0].start,K.DAY);
 assert.equal(x.skipped,2);
 assert.throws(()=>C.readCalendar('no calendar',start,end));
});
test('UTC export uses CRLF, 75-byte folds, escaped text and round trips with nested alarm',()=>{
 const event={title:'开会,换行\n伪造;内容\\'+('👩🏻‍🎓'.repeat(20)),start:start+36000000,end:start+39600000,reminder:30,location:'教室,北'};
 const out=C.calendar([event]);
 assert.ok(out.endsWith('END:VCALENDAR\r\n'));
 for(const line of out.split('\r\n')) assert.ok(Buffer.byteLength(line)<=75);
 assert.ok(out.includes('DTSTART:20261228T020000Z'));
 assert.ok(out.includes('SUMMARY:开会\\,换行\\n伪造\\;内容\\\\'));
 assert.deepEqual(C.readCalendar(out,start,end).events,[{start:event.start,end:event.end}]);
});
