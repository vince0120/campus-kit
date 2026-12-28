'use strict';
const capture=require('./demo-capture.cjs'),a=require('node:assert/strict');
capture({
 slug:'duo',labels:['双语对读','Parallel Captions'],width:1080,height:736,
 css:'header,.intro h1,footer,#footnote{display:none!important}.intro{padding-block:10px}.intro p{margin:0}.intro button{padding-block:6px}main.shell{width:96%}#work{margin-top:12px}#list{max-height:444px}#study,#groups{padding:16px}.lines{margin:10px 0}.cue{padding:12px 15px}#track{margin-top:8px}#track svg{height:26px}#attempt{height:60px}.groupEdit{padding-top:10px}',
 ready:'#list button[aria-current]',
 async walk({p,title,snap,click,point}){
   await title('英文分成两条，中文只有一条','Two English cues line up with one Chinese cue.');
   await snap(1900,'pair');
   await title('选下一句，这里刚好反过来','Move on. Now one English cue spans two Chinese cues.');
   await click('#next');await snap(1600);
   await title('遮住英文，试着默写这句话','Hide A and type the English sentence from memory.');
   await point('#blind');await p.selectOption('#blind','A');
   await p.fill('#attempt','Place a 1 m pole on flat ground.');
   await snap(1700,'practice');
   await title('看漏了哪些词，再试一次','Check the missing and extra words.');
   await click('#reveal');a.match(await p.textContent('#match'),/upright/);
   await snap(2400,'check');
   await title('标星，只把这组带进闪卡','Star this pair and export it as a flashcard.');
   await click('#star');await snap(1300);
   await click('#output');await p.selectOption('#scope','star');
   await snap(1350,'out');
   const [file]=await Promise.all([p.waitForEvent('download'),click('#tsv',750)]);
   a.match(file.suggestedFilename(),/\.tsv$/);
 }
}).catch(e=>{console.error(e);process.exitCode=1;});
