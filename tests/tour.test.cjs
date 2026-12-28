'use strict';
const fs=require('node:fs'),{test}=require('node:test'),a=require('node:assert/strict');
const T=require('../docs/tour/examples.js'),E=require('../docs/english.js');
test('Walkthrough routes contain only the example ID, display step and language',()=>{
 for(const entry of T.entries){
   a.ok(E.available(entry.slug));a.equal(entry.labels[1],E.cards[entry.slug][0]);
   a.equal(entry.steps.length,3);a.ok(entry.steps.every(s=>s.length===4&&s.every(Boolean)));
   if(entry.pair)a.ok(entry.pair.length===2&&entry.pair.every(i=>!!entry.steps[i])&&entry.compare.length===2);
   for(let i=0;i<(entry.pair?4:3);i++){
     const d=T.parse(T.fragment(entry,i));a.deepEqual(d,{entry,i});
     for(const en of [false,true]){
       const u=new URL(T.share(entry,i,en));
       a.equal(u.origin,'https://vince0120.github.io');
       a.equal(u.pathname,'/campus-kit/tour.html');
       a.equal(u.search,en?'?lang=en':'');
       a.deepEqual(T.parse(u.hash),d);
       const target=entry.slug+'/'+T.locale(en)+(entry.hash||'');
       a.equal(T.destination(entry,en),target);
       a.equal(T.destination(entry,en,true),'CampusKit-'+entry.slug+'.html'+T.locale(en)+(entry.hash||''));
     }
   }
 }
 for(const h of ['#<private>','#kit=views','#../../private','#grid/compare','#board/0','#ocr/4','#views/2/foo','#views/3?x=123','#notatool/1']){
   const {entry,i}=T.parse(h);
   a.equal(i,0);a.ok(['board','grid'].includes(entry.slug));
   a.ok(!T.share(entry,i,false).includes('private'));
 }
});
test('Every preview is a local WebP from a built-in sample and fits within the archive budget',()=>{
 const files=fs.readdirSync('docs/tour').filter(s=>s.endsWith('.webp')).sort();
 a.deepEqual(T.files.slice().sort(),files);
 let bytes=0;
 for(const file of files){
   const b=fs.readFileSync('docs/tour/'+file);
   a.equal(b.toString('ascii',0,4),'RIFF');a.equal(b.toString('ascii',8,12),'WEBP');
   bytes+=b.length;
 }
 a.ok(bytes<2000000);
 const cover=fs.readFileSync('docs/tour/cover.png');
 a.equal(cover.readUInt32BE(16),1280);a.equal(cover.readUInt32BE(20),640);
 a.ok(fs.readFileSync('docs/tour.html','utf8').includes('/tour/cover.png'));
});

test('The four questions keep answers in memory and only retry mistakes',()=>{
 const Q=require('../docs/tour/quiz.js');
 a.equal(Q.items.length,4);a.equal(new Set(Q.items.map(q=>q.slug)).size,4);
 for(const q of Q.items){
   const target=T.pick(q.slug).entry;
   a.equal(target.slug,q.slug);a.ok(target.steps[q.front]&&target.steps[q.back]);
   a.equal(q.choices.length,3);a.ok(q.choices[q.answer]);
   for(const part of [...q.choices,q.subject,q.prompt,q.alt,q.why])a.ok(part.length===2&&part.every(Boolean));
 }
 for(let hits=0;hits<16;hits++){
   let round=Q.newRound();const wrong=[];
   for(let n=0;n<4;n++){
     a.equal(Q.forward(round),round);
     a.equal(Q.mark(round,3),round);a.equal(Q.mark(round,NaN),round);
     const q=Q.current(round),miss=!!(hits&(1<<n));
     round=Q.mark(round,(q.answer+(miss?1:0))%3);
     a.equal(Q.mark(round,q.answer),round);
     if(miss)wrong.push(n);
     round=Q.forward(round);
   }
   a.ok(round.done);a.equal(Q.current(round),undefined);
   a.deepEqual(Q.misses(round),wrong);a.equal(Q.forward(round),round);
   if(wrong.length){
     let retry=Q.newRound(Q.misses(round));
     for(let i of wrong){
       a.equal(Q.current(retry),Q.items[i]);retry=Q.forward(Q.mark(retry,Q.items[i].answer));
     }
     a.ok(retry.done);a.deepEqual(Q.misses(retry),[]);
   }
   a.equal(Q.share(false),'https://vince0120.github.io/campus-kit/tour.html#quiz');
   a.equal(Q.share(true),'https://vince0120.github.io/campus-kit/tour.html?lang=en#quiz');
 }
});
