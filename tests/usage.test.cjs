'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const {day,first,message,actions,routeFor}=require('../docs/shared/usage.js');
const root=path.join(__dirname,'../docs');
const origin='https://vince0120.github.io';
const date=s=>day(Date.parse(s+'T12:00:00+08:00'));
const slugs=fs.readdirSync(root).filter(f=>fs.existsSync(path.join(root,f,'index.html'))).sort();

test('Only the published CampusKit routes can originate counts',()=>{
  assert.deepEqual(Object.keys(actions).sort(),slugs);
  for(const slug of slugs){
    for(const suffix of ['','index.html'])assert.equal(routeFor(origin,'/campus-kit/'+slug+'/'+suffix),slug);
    assert.match(actions[slug],/^[A-Za-z0-9 ]+$/);
  }
  for(const path of ['/campus-kit/','/campus-kit/index.html'])assert.equal(routeFor(origin,path),'home');
  assert.equal(routeFor(origin,'/campus-kit/tour.html'),'tour');
  for(const host of ['http://localhost','null',origin+'.example','http://vince0120.github.io'])assert.equal(routeFor(host,'/campus-kit/'),'');
  for(const p of ['/campus-kit/unknown/','/campus-kit/grade/myfile','/campus-kit/toString/','/campus-kit/grade/?raw=test','/campus-kit/grade/#abc','/campus-kit/home/','/other/'])assert.equal(routeFor(origin,p),'');
});
test('Beijing day, Monday and calendar-month boundaries are independent',()=>{
  const time=s=>day(Date.parse(s));
  assert.equal(time('2026-12-31T15:59:59.999Z')+1,time('2026-12-31T16:00:00.000Z'));
  assert.equal(first(undefined,date('2027-01-03')),15);
  assert.equal(first(date('2027-01-01'),date('2027-01-01')),0);
  assert.equal(first(date('2027-01-01'),date('2027-01-02')),1);
  assert.equal(first(date('2027-01-03'),date('2027-01-04')),3);
  assert.equal(first(date('2026-12-31'),date('2027-01-01')),5);
  assert.equal(first(date('2027-01-31'),date('2027-02-01')),7);
  assert.equal(first(date('2027-01-20'),date('2027-01-01')),0);
  for(const garbage of ['yesterday',-5,1.2,1e40,null,false,{},[]])assert.equal(first(garbage,20733),15);
});
test('Different tools count independently, and a single browser counts once site-wide',()=>{
  const log={};
  const note=(slug,kind,d)=>{
    const {key,all,body}=message(log,slug,kind,date(d));
    log[key]=log[all]=date(d);return body;
  };
  assert.equal(note('home','view','2027-01-01'),'1|home|view|15|15');
  assert.equal(note('grade','view','2027-01-01'),'1|grade|view|15|0');
  assert.equal(note('grade','use','2027-01-01'),'1|grade|use|15|15');
  assert.equal(note('grade','use','2027-01-01'),'1|grade|use|0|0');
  assert.equal(note('rally','use','2027-01-01'),'1|rally|use|15|0');
  assert.equal(note('rally','use','2027-01-04'),'1|rally|use|3|3');
  assert.equal(note('grade','use','2027-01-04'),'1|grade|use|3|0');
  assert.equal(note('rally','out','2027-01-04'),'1|rally|out|15|15');
  for(const [slug,action] of [['home','out'],['tour','use'],['__proto__','view'],['grade','email'],['input','use'],['rally','out|injected']])
    assert.equal(message({},slug,action,1),null);
});
test('Only online editions include the participation script or count destination',()=>{
  const read=f=>fs.readFileSync(path.join(root,f),'utf8').replaceAll('\r','');
  const {standalone}=require('../docs/kit/pack');
  for(const file of [...slugs.map(s=>s+'/index.html'),'tour.html','index.html']){
    const source=read(file);
    assert.equal((source.match(/shared\/usage\.js" data-online defer/g)||[]).length,1,file);
    if(source.includes('connect-src '))assert.match(source,/connect-src https:\/\/[A-Za-z0-9.-]+\.chatgpt\.site\/api\/count;/);
    const offline=standalone(file,read);
    assert.equal(['shared/usage.js','/api/count;', 'chatgpt.site','campuskit:output','campuskit.usage.v1'].some(k=>offline.includes(k)),false,file);
    if(source.includes('connect-src '))assert.ok(offline.includes("connect-src 'none';"),file);
  }
});
