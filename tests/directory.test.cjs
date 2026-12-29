'use strict';
const test=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const D=require('../docs/directory');
const known=new Set(fs.readdirSync('docs').filter(k=>fs.existsSync(path.join('docs',k,'index.html'))));
test('All workflow presets are canonical and point to current tools',()=>{
 for(const [name,keys] of D.presets){
  const hash=D.encode(keys,known);
  a.ok(hash.startsWith('#kit='));
  a.equal(D.title(keys),name+'工具单');
  a.deepEqual(D.decode(hash,known),keys);
 }
 a.equal(D.decode('#team',known),null);
 a.equal(D.decode('',known),null);
});
test('Unknown, repeated, overlong and free-form values never enter a shared directory',()=>{
 for(const item of ['','plan,plan','meet,','__proto__','constructor','meet;plan','plan%2Cmeet',
   'https://example.com','<img>','meet#note','.','meet?notes=test','u'.repeat(400),[...known].join(',')]){
   a.throws(()=>D.decode('#kit='+item,known));
 }
 a.throws(()=>D.encode([null],known));
 a.throws(()=>D.encode(['name&x'],new Set(['name&x'])));
});
test('Reorder, remove and capacity keep a valid unique sequence',()=>{
 const list=['meet','plan','due'];
 a.deepEqual(D.change(list,'meet','up'),list);
 a.deepEqual(D.change(list,'due','down'),list);
 a.deepEqual(D.change(list,'plan','up'),['plan','meet','due']);
 a.deepEqual(D.change(list,'plan','down'),['meet','due','plan']);
 a.deepEqual(D.change(list,'plan','toggle'),['meet','due']);
 a.deepEqual(D.change(list,'review','toggle'),[...list,'review']);
 a.deepEqual(list,['meet','plan','due']);
 let selected=[];
 for(const slug of known)selected=D.change(selected,slug,'toggle');
 a.equal(selected.length,D.max);
 a.deepEqual(D.decode(D.encode(selected,known),known),selected);
});

test('older kit links keep their titles and original tools',()=>{
 for(const [name,old] of [['Exam week','grade,review,folio,replay,due'],['Exam week','grade,review,folio,replay,bubble,due'],
    ['Lab report','motion,uncertainty,pair,cite,bind'],['Teaching','handout,vote,bubble,collect,peer'],
    ['Lab report','motion,plot,calibrate,uncertainty,pair,cite,bind'],['Move-in','dorm,rota,share,shuttle'],
    ['Lecture notes','board,folio,sync,replay'],['Teaching','links,handout,vote,board,bubble,collect,peer'],
    ['Bilingual class','links,views,vote,board,plot,uncertainty'],['Between classes','audit,rooms,review'],
    ['Club event','meet,rota,share,scrub'],['Bilingual class','views,vote,uncertainty']]){
   const decoded=D.decode('#kit='+old,known);
   a.equal(decoded.join(','),old);a.equal(D.title(decoded,true),name+' kit');
 }
});
