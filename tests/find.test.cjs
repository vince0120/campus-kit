'use strict';
const test=require('node:test'),a=require('node:assert/strict');
const F=require('../docs/find.js'),E=require('../docs/english.js');
const {questions,inside,outside}=require('./find-cases.cjs');
const ids=(s,scope)=>F.suggest(s,scope).map(m=>m.slug);
test('Each tool has a suggestion rule and two directory search examples',()=>{
 const cards=Object.keys(E.cards).sort();
 a.deepEqual(F.slugs.slice().sort(),cards);
 a.deepEqual(Object.keys(questions).sort(),cards);
 for(const [key,samples] of Object.entries(questions)){
   a.equal(samples.length,2);
   for(const q of samples){
     const [item]=F.suggest(q);
     a.equal(item?.slug,key,q);
     a.match(item.labels[0],/\p{Script=Han}/u);a.doesNotMatch(item.labels[1],/\p{Script=Han}/u);
   }
 }
});
test('Printed scans and images are searchable, handwriting and audio stay out of scope',()=>{
 for(const q of ['Can I OCR images?','照片转文字','如何识别图片上的文字','从扫描图提取文字','How to search a scanned PDF','Image to text'])a.equal(ids(q)[0],'ocr',q);
 for(const q of ['录音转文字','识别图片中的手写文字','Can it OCR handwriting?', 'Extract text from video'])a.deepEqual(ids(q),[],q);
});
test('Additional paraphrases and out-of-scope requests stay separated',()=>{
 for(const [key,q] of Object.entries(inside))a.equal(ids(q)[0],key,q);
 for(const q of outside)a.deepEqual(ids(q),[],q);
});
test('Word boundaries, punctuation, plural forms and mixed scripts',()=>{
 for(const [q,k] of [['Where can I study?','rooms'],['哪天都有空','meet'],['同学有空吗','meet'],
   ['对比两版ＰＤＦ','delta'],['Arrange slides for double-sided printing!','handout'],
   ['一张纸印多页课件','handout'],['给论文加装订边','gutter'],['Check binding margins before duplex printing','gutter'],
   ['Did the calendar miss any classes?','audit'],['Compare slides in a revised PDF','delta'],
   ['Lectures, keywords & PＤＦs','folio'],['谁没交作业？','collect']])a.equal(ids(q)[0],k);
 for(const q of ['Which classification?','subtitle','teammate','复习','课件','pdf','目录','a','Ⅳ',null,[],{},'©  <>','照片'.repeat(2000)])a.deepEqual(ids(q),[],String(q).slice(0,32));
});
test('Independent clues, explicit ambiguity, bounded and filterable results',()=>{
 for(const q of ['自习','自习自习','校准','标定','哇课件课件','教室教室'])a.deepEqual(ids(q),[]);
 const q='想查漏课再找自习室';
 a.deepEqual(ids(q),['rooms','audit']);
 a.deepEqual(ids(q,new Set(['audit','meet'])),['audit']);
 a.deepEqual(ids(q,new Set(['meet'])),[]);
 a.deepEqual(ids(q,new Set()),[]);
 a.deepEqual(ids('两张板书照片怎么合并'),['board']);
 a.equal(ids('把黑板照片合并成PDF')[0],'bind');
 a.equal(ids('课件更新 学分缺口 互批 答题卡 反向题 字幕校时').length,3);
});
