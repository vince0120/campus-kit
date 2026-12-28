'use strict';
const {test}=require('node:test'),a=require('node:assert/strict');
const G=require('../docs/grid/detect.js'),M=require('../docs/grid/model.js'),K=require('../docs/shared/common.js');
const A=require('../docs/audit/sheet.js'),R=require('../docs/audit/rules.js'),C=require('../docs/shared/calendar.js');
const settings={mode:'one',start:'2027-03-01',weeks:16,bells:'08:00-08:45\n08:55-09:40\n10:00-10:45\n11:00-11:45',moves:'',confirmed:true,zone:'Asia/Shanghai'};
const card={id:'abc1',day:1,first:1,last:2,weeks:'1-16',title:'力学',room:'A101',checked:true};
const fail=(code,fn)=>a.throws(fn,e=>e.code===code);
const timestamp=t=>new Date(t).toISOString();
function paint(dark=false){
 const w=660,h=940,rgba=new Uint8Array(w*h*4);
 const draw=(x0,y0,bw,bh,color)=>{
   for(let y=y0;y<y0+bh;y++)for(let x=x0;x<x0+bw;x++)rgba.set(color,(y*w+x)*4);
 };
 draw(0,0,w,h,dark?[12,16,23,255]:[248,249,250,255]);
 const nums=[[1,1,2],[2,1,2],[3,2,3],[2,3,4],[5,5,6],[1,5,7],[4,7,8]];
 for(const [day,first,last] of nums){
   const x=69+(day-1)*118,y=174+(first-1)*88;
   draw(x,y,106,(last-first+1)*88-11,day===5?[216,201,241,255]:[110,120,209,255]);
   for(let i=0;i<3;i++)draw(x+10,y+18+i*23,73,8,[250,252,255,255]);
 }
 for(let i=0;i<8;i++){
   draw(0,170+i*88,52,83,[205,208,220,255]);
   draw(10,188+i*88,31,15,[60,60,60,255]);
 }
 draw(200,101,88,52,[67,120,250,255]);draw(210,112,50,9,[255,255,255,255]);
 return {rgba,w,h,nums};
}
test('Whole card regions survive glyph holes on either theme. Exclude the time rail and day selector',()=>{
 for(const dark of [false,true]){
   const {rgba,w,h,nums}=paint(dark),boxes=G.boxes(rgba,w,h);
   a.equal(boxes.length,nums.length);
   const {scale}=G.infer(boxes);
   const rows=boxes.map(b=>{const v=G.locate(b,scale);return [v.day,v.first,v.last].join(':');});
   a.deepEqual(rows.sort(),nums.map(v=>v.join(':')).sort());
 }
 a.equal(G.infer([]),null);
 a.deepEqual(G.boxes(new Uint8Array(4*80*80),80,80),[]);
 a.throws(()=>G.boxes(new Uint8Array(0),999999,999999));
});
test('An anchor can correct a crop that starts on Wednesday in period 3',()=>{
 const boxes=[{x:.11,y:.2,w:.14,h:.21},{x:.41,y:.42,w:.14,h:.21}];
 const scale=G.calibrate(boxes,0,3,3,4);
 const row=G.locate(boxes[1],scale);
 a.deepEqual([row.day,row.first,row.last],[5,5,6]);
 a.throws(()=>G.calibrate(boxes,0,8,1,2));
 a.throws(()=>G.calibrate(boxes,0,2,2,1));
});
test('The left column carries empty morning slots and a lunch break across the grid',()=>{
 const w=640,h=1024,pixels=new Uint8Array(w*h*4);
 const top=i=>100+(i-1)*96+(i>=5?65:0);
 const list=[[1,3,4],[4,3,4],[2,5,5],[4,5,7],[1,7,8],[5,7,8]].map(([d,i,j])=>({
   x:(75+(d-1)*112)/w,y:(top(i)+5)/h,w:102/w,h:((j-i+1)*96-10)/h
 }));
 const labels=(p)=>{for(let y=p-6;y<=p+6;y++)for(let x=29;x<38;x++)pixels.fill(255,4*(w*y+x),4*(w*y+x+1));};
 for(let i=1;i<=8;i++)labels(top(i)+48);
 const base=G.infer(list).scale,rail=G.infer(list,pixels,w,h).scale;
 a.equal(rail.rail.ys.length,8);
 a.equal(G.locate(list[0],base).first,1);a.equal(G.locate(list[0],rail).first,3);
 a.deepEqual(list.map(b=>G.locate(b,rail).last),[4,4,5,7,8,8]);
 const shifted=G.calibrate(list,0,1,5,6,rail);
 a.equal(G.locate(list[4],shifted).first,9);
 const B=require('../docs/grid/bells.js');
 const marked=B.suggest({width:w,height:h},rail,[{last:8}]);
 a.equal(marked.spans.length,8);
 const cells=B.cells(marked,w,h);
 a.ok(cells[4].y-cells[3].y>.15);
 a.ok(Math.abs(cells[4].y*h-top(5))<=.51);
 fail('box',()=>B.cells({...marked,count:3},w,h));
 a.ok(!G.calibrate(list,0,1,3,3,rail).rail);
 // Starting a new scale at the first afternoon row leaves earlier rows
 // alone, even if a later edit creates a box in the morning.
 const pm=G.calibrate(list,2,2,5,5);
 const split=G.fromHere(base,pm,list[2]);
 a.equal(G.locate(list[0],split.scale).first,1);
 a.equal(G.locate(list[2],split.scale).first,5);
 a.equal(G.locate(list[4],split.scale).first,7);
 const latest=G.fromHere(split.scale,G.calibrate(list,4,1,9,10),list[4]).scale;
 a.equal(G.locate(list[4],latest).last,10);
 a.equal(G.locate(list[3],latest).last,7);
 a.equal(G.fromHere(latest,pm,list[2]).scale.segments.length,1);
});
test('OCR candidates keep explicit times and weeks separate from room digits',()=>{
 const guess=(...vs)=>M.suggest(vs.map(text=>({text})));
 a.deepEqual(guess('经济学导','论','@ 教学楼','C105','孙老师'),{title:'经济学导论',room:'教学楼 C105',when:'',range:'',extra:false});
 a.equal(guess('数据结构','A 208','1-16周(单)').range,'1-16周(单)');
 a.equal(guess('Calculus','Room A105','08:15–09:30').when,'08:15-09:30');
 a.equal(guess('Calculus','23:30-00:30').extra,true);
 a.equal(guess('英语','A101').range,'');
 a.equal(guess('英语','A101').room,'A101');
 a.equal(guess('设计课 @ E102').title,'设计课');
});
test('A weekly screenshot never repeats, even if a card lists a teaching range',()=>{
 const result=M.schedule([card],settings);
 a.equal(result.events.length,1);
 a.equal(timestamp(result.events[0].start),'2027-03-01T00:00:00.000Z');
 const different={...settings,bells:'08:15-09:00\n09:10-09:55'};
 const later=M.schedule([card],different);
 a.equal(timestamp(later.events[0].start),'2027-03-01T00:15:00.000Z');
 const fixed=M.schedule([{...card,fixed:true,when:'11:00-12:00'}],different);
 a.equal(timestamp(fixed.events[0].start),'2027-03-01T03:00:00.000Z');
 a.ok(M.schedule([{...card,first:0}],settings).errors.size);
 a.ok(M.schedule([{...card,first:5,last:5}],settings).errors.size);
 fail('start',()=>M.schedule([card],{...settings,start:'2027-03-02'}));
});
test('Alternating courses can share a box. Moves skip cancelled classes without duplicate UID values',()=>{
 const input={...settings,mode:'term',weeks:8,moves:'2027-03-01 | 休\n2027-03-15 | 2027-03-20 | 力学 | 3-4 | L 103'};
 const data=M.schedule([{...card,weeks:'1-6(单),8'},{...card,id:'c2',title:'热学',weeks:'2,4,6'}],input);
 a.equal(data.events.length,6);a.equal(data.changes.length,2);a.equal(data.clashes.count,0);
 a.equal(data.events[1].location,'L 103');
 const text=M.calendar(data,input,{now:1,reminder:10});
 a.equal(text,M.calendar(data,input,{now:1,reminder:10}));
 a.equal(new Set(text.match(/^UID:.+$/gm)).size,6);a.equal((text.match(/TRIGGER:-PT10M/g)||[]).length,6);
 a.equal(C.readCalendar(text,data.cfg.first,data.cfg.stop).events.length,6);
 const empty=M.schedule([{...card,weeks:''}],input);
 fail('invalid',()=>M.calendar(empty,input));
});
test('No silent skips, omissions, overlaps or unsafe spreadsheet cells',()=>{
 const b={...card,id:'other',room:'=test',title:'=1+1'},two=M.schedule([card,b],settings);
 a.equal(two.clashes.count,1);fail('clash',()=>M.calendar(two,settings));
 a.match(M.calendar(two,settings,{accept:true}),/SUMMARY:=1\+1/);
 a.match(M.csv(two,settings),/"'=1\+1".+?"'=test"/);
 fail('settings',()=>M.calendar(two,{...settings,confirmed:false},{accept:true}));
 fail('unchecked',()=>M.calendar(M.schedule([{...card,checked:false}],settings),settings));
 fail('unmatched',()=>M.calendar(M.schedule([card],{...settings,moves:'2027-03-02 | off'}),settings));
 fail('none',()=>M.calendar(M.schedule([{...card,ignore:true}],settings),settings));
 fail('limit',()=>M.schedule([card,card],settings));
 a.equal(M.schedule([card,{...b,fixed:true,when:'09:40-10:00'}],settings).clashes.count,0);
});
test('Campus time is independent of the browser, including daylight saving gaps and folds',()=>{
 const zone=M.zoneConverter('America/New_York');
 const at=(d,minutes)=>K.midnight(d)+60000*minutes;
 a.equal(timestamp(zone(at('2027-03-13',480))),'2027-03-13T13:00:00.000Z');
 a.equal(timestamp(zone(at('2027-03-15',480))),'2027-03-15T12:00:00.000Z');
 fail('dst',()=>zone(at('2027-03-14',150)));
 fail('dst',()=>zone(at('2027-11-07',90)));
 fail('zone',()=>M.zoneConverter('Campus/Invalid'));
 a.equal(timestamp(M.zoneConverter('Asia/Kathmandu')(at('2027-03-12',240))),'2027-03-11T22:15:00.000Z');
 const cfg={...settings,zone:'America/New_York',mode:'term',weeks:3};
 const text=M.calendar(M.schedule([{...card,weeks:'1-3'}],cfg),cfg);
 a.match(text,/DTSTART:20270308T130000Z/);a.match(text,/DTSTART:20270315T120000Z/);
});

test('A single clock is not a pair. Overlaps and odd duration surface before acceptance',()=>{
 const B=require('../docs/grid/bells.js');
 a.deepEqual(B.times('1 8:00 08:45'),{raw:'1 8:00 08:45',from:'08:00',to:'08:45',single:''});
 for(const raw of ['11:45','13:00 11:00','9:00 9:30 11:15','12:84 13:20','08.15'])a.equal(B.times(raw).from,'');
 const flags=B.inspect(['08:00 08:45','10:30 14:15','11:25 12:10','15:00'].map(B.times));
 a.equal(flags[0].size,0);a.ok(flags[1].has('length')&&flags[1].has('overlap')&&flags[2].has('overlap')&&flags[3].has('missing'));
 const b=B.suggest({height:1200,width:880},{top:.2,left:.1,dy:.08,dx:.145},[{last:8}]);
 a.equal(B.cells(b,880,1200).length,8);
 fail('box',()=>B.cells({...b,count:0},880,1200));
 fail('box',()=>B.cells({...b,h:.95},880,1200));
});
