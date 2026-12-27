'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const R=require('../docs/rooms/routes.js'),B=require('../docs/rooms/records.js'),S=require('../docs/rooms/sample.js');
const C=require('../docs/shared/calendar.js'),K=require('../docs/shared/common.js');
const room=(name,area,free)=>S.fields(name,area,'*',free);
const plans=cfg=>R.solve(R.prepare(cfg));
const rejected=(fn,code)=>assert.throws(fn,e=>e.code===code);

test('Rooms · seat eligibility is a positive intersection minus bookings',()=>{
 assert.deepEqual(R.ranges('０８：００至10:00、09:45–11:20,11:20-12:05'),[[480,725]]);
 const common=R.intersection(R.ranges('9:00-22:00'),R.ranges('08:00-12:00 14:00-23:00'));
 assert.deepEqual(R.subtract(common,R.ranges('10:30-11:00, 11:40-15:00, 20:30-24:00')),[[540,630],[660,700],[900,1230]]);
 const raw=S.demo();raw.rooms.push(S.fields('Room A','Lab','','*'),S.fields('Room B','Lab','*','*','both',false,'*'));
 assert.deepEqual(R.prepare(raw).rooms.slice(4).map(r=>r.why),['mode','unknown','closed','occupied']);
 assert.equal(R.prepare({...raw,power:true}).rooms[2].why,'outlet');
 for(const s of ['24:01','60:00','12:60','24:00'])rejected(()=>R.clock(s),'clock');
 rejected(()=>R.span('23:20-1:30'),'span');
 assert.equal(R.clock('24:00',true),1440);
});
test('Rooms · bilingual demo, change budgets, terminal travel and backup path',()=>{
 for(const en of [false,true]){
   const cfg=R.prepare(S.demo(en)),p=R.solve(cfg);
   assert.deepEqual(p.map(x=>x.minutes),[147,194,194,194]);
   assert.deepEqual(p[1].stops.map(s=>[s.name,s.start,s.end,s.leave]),[['N 203',802,899,902],['E 406',910,1007,1010]]);
   assert.equal(p[1].arrival,1012);
   assert.equal(p[1].slack,8);
   assert.deepEqual(p[3],p[1]);
   assert.equal(R.solve(cfg,2,cfg.rooms[0].id)[1].minutes,166);
 }
});
test('Rooms · explicit links, blocked paths, pinned departures and ties',()=>{
 const raw={...S.defaults(),min:20,start:'09:00',end:'11:10',from:'A',to:'C',walk:null,rooms:[room('B1','B','*')]};
 assert.deepEqual(plans(raw),[null,null,null,null]);
 raw.times='A | B | 7\nC | B | 15';
 assert.equal(plans(raw)[0].minutes,97);
 assert.equal(plans({...raw,times:'A|B|x\nC|B|15',walk:8})[0],null);
 const pinned=plans({...raw,pin:'b1'})[0];
 assert.equal(pinned.minutes,104);assert.equal(pinned.stops[0].leg,0);
 raw.rooms.push(room('A1','A','*'));
 raw.times+='\nA | C | 8';
 assert.equal(plans(raw)[3].stops.length,1);
 assert.equal(plans(raw)[3].stops[0].name,'A1');
 raw.rooms[0].free='09:05-11:30';
 assert.equal(plans({...raw,pin:'B1'})[0],null);
 rejected(()=>R.prepare({...raw,times:'A|B|8\nB|A|9'}),'duplicateWalk');
 rejected(()=>R.prepare({...raw,pin:'A2'}),'pin');
 rejected(()=>R.prepare({...raw,rooms:[room('A1','A','*'),room('Ａ１','B','*')]}),'duplicate');
});
test('Rooms · closing margins, returning to a space and missing the last walk',()=>{
 const data={...S.defaults(),pack:2,reserve:5,early:6,min:28,local:4,start:'08:00',end:'10:00',to:'L',
   rooms:[room('A','L','08:00-08:35,09:00-11:30')]};
 const p=plans(data)[1];
 assert.equal(p.stops.length,2);assert.equal(p.stops[0].leave,510);
 assert.equal(p.stops[1].wait,26);assert.equal(p.arrival,594);
 assert.equal(p.minutes,76);
 assert.equal(plans({...data,min:29})[3].minutes,48);
 assert.equal(plans({...data,early:120})[3],null);
});
test('Rooms · untimed cells, untrusted names, grid ambiguity and safe list round trip',()=>{
 const grid='教室\t楼栋\t允许自习\t用途\t09:00-10:00\t10:00-12:00\t12:00-13:20\n东一\t东\t*\t安静\t空闲\t?\t占用\n东二\t东\t*\t均可\t';
 const result=B.fromText(grid);
 assert.equal(result.rooms[0].free,'09:00-10:00');assert.equal(result.rooms[0].busy,'12:00-13:20');
 assert.equal(result.rooms[1].free,'');
 rejected(()=>B.fromText(grid.replace('空闲','借给别人')),'cell');
 rejected(()=>B.fromText(grid.replace('10:00-12:00','09:40-12:00')),'overlap');
 rejected(()=>B.fromText(grid.replace('用途','用途\t空闲')),'mixed');
 for(const en of [true,false])assert.deepEqual(B.fromText(B.tsv(S.demo().rooms,en)).rooms,S.demo().rooms);
 const csv='Room,Building,Allowed,Free,Use,Note\n"=10+1",A,*,"09:00-11:30, 15:20-19:15",Talk,ignored';
 assert.deepEqual(B.fromText(csv).extra,['F']);
 assert.ok(B.tsv(B.fromText(csv).rooms).includes("'=10+1"));
});
test('Rooms · invalid settings and dates cannot enter a backup or carry stale observations',()=>{
 const d=S.demo();
 d.pin=d.rooms[0].name;d.rooms[0].seen='13:20';d.rooms[1].skip=true;
 const raw=B.backup(d,3,true);
 assert.deepEqual(B.restore(raw),{data:d,budget:3,demo:true});
 rejected(()=>B.restore(raw.replace('"budget":3','"budget":5')),'backup');
 rejected(()=>B.restore(raw.replace('"quiet"','"club"')),'backup');
 rejected(()=>B.restore(raw.replace('2027-03-16','2027-02-29')),'backup');
 const next=B.withDate(d,'2027-03-17');
 assert.equal(next.pin,'');assert.ok(next.rooms.every(r=>!r.skip&&!r.seen&&!r.free&&!r.open&&!r.busy));
 assert.equal(plans(next)[3],null);
 const confirmed=B.withDate(d,'2027-03-17',true);
 assert.equal(confirmed.rooms[3].busy,d.rooms[3].busy);
 assert.equal(confirmed.rooms[0].seen,'');assert.equal(confirmed.rooms[1].skip,false);
 assert.equal(d.rooms[1].skip,true);
});
test('Rooms · busy intervals round outwards, merge and retain no calendar details',()=>{
 const day='2027-03-16',start=K.midnight(day);
 const data=C.calendar([[54,80],[70,130],[260,290],[350,366]].map(([s,e])=>({
   start:start+s*60000+1000,end:start+e*60000+1000,title:'Private class',location:'Private room'
 })));
 const hours=B.gaps(data,day);
 assert.deepEqual(hours,{occupied:[[54,131],[260,291],[350,367]],between:[[131,260],[291,350]]});
 assert.ok(!JSON.stringify(hours).includes('Private'));
 rejected(()=>B.gaps(data.replace('DTSTART:','DTSTART;TZID=Unknown/City:'),day),'partial');
 rejected(()=>B.gaps(data.replace('DTSTART:','DTSTART:20270316T020000\r\nDTSTART:'),day),'partial');
 rejected(()=>B.gaps(data.replace('BEGIN:VEVENT','BEGIN:VEVENT\r\nBEGIN:VEVENT'),day),'calendar');
});
test('Rooms · end-based reminders round-trip with no unsolicited alarm in ordinary calendars',()=>{
 const cfg=R.prepare(S.demo()),p=R.solve(cfg)[1],out=B.ics(cfg,p,5);
 assert.equal(out.match(/TRIGGER;RELATED=END:-PT5M/g).length,2);
 assert.match(out,/DTSTART:20270316T052200Z/);
 assert.deepEqual(B.gaps(out,cfg.date).occupied,[[802,899],[910,1007]]);
 assert.doesNotMatch(B.ics(cfg,p,0),/VALARM/);
 assert.doesNotMatch(C.calendar([{start:0,end:10000,title:'Other'}]),/VALARM/);
 assert.match(C.calendar([{start:0,end:10000,title:'Other',reminder:5}]),/TRIGGER:-PT5M/);
 assert.doesNotMatch(C.calendar([{start:0,end:10000,title:'Other',beforeEnd:5}]),/TRIGGER/);
 const small=R.prepare({...S.defaults(),start:'09:00',end:'09:05',pack:0,reserve:0,early:0,min:1,rooms:[room('A','A','*')]});
 assert.match(B.ics(small,R.solve(small)[0],10),/TRIGGER;RELATED=END:-PT5M/);
});
