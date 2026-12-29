'use strict';
const capture=require('./demo-capture.cjs'),a=require('node:assert/strict');
capture({
 slug:'gap',labels:['跳过停顿','Pause Skipper'],width:1120,height:800,
 css:'header,.intro,footer{display:none!important}main.shell{width:96%;padding-top:20px}#desk{gap:14px}.player,.list,.finder,.options,#score{padding:14px 18px}#wave,#seek{height:112px}.playRow{padding:12px 0}.pause{padding:9px 0}#tools{padding:8px 0}.captionRow{padding:10px 0}#modal{max-height:96vh}',
 ready:'#desk[data-ready=yes] .pause',
 async walk({p,title,snap,click}){
   await title('40 秒的单摆实验，缩短 4 处停顿省下 16.14 秒','Four pauses save 16.14 seconds in a 40-second demo.');
   await snap(2150,'start');
   await title('想保留思考时间？点一下，第一段停顿就回来了','Want time to think? Keep the first pause.');
   await click('[data-toggle="0"]');a.equal(await p.innerText('#score strong'),'00:27.76');
   await snap(1950,'keep');await click('#undo');
   await title('老师在原声 35.50 秒提到的公式，精听版里在哪？','Where did the formula at 35.50 s go?');
   await click('#notes');await snap(2050,'notes');
   await title('点定位，在 19.36 秒找到同一句话','At 19.36 s in the review, the same line is still there.');
   await click('#answer button');a.match(await p.innerText('#line'),/one point six/);
   await snap(1950,'answer');
   await title('切回原声，仍在同一句。字幕和笔记跟着走','Switch back without losing the sentence.');
   await click('#raw');a.equal(await p.innerText('#now'),'00:35');await snap(2050,'raw');
   await title('这段录音里藏着一句轻声的提醒。你听到了吗？','Can you catch the quiet reminder? Try the quiz.');
   await click('#badge');await p.waitForSelector('#choices');
   await p.waitForFunction(()=>document.querySelector('#listenPlayer').readyState>0);
   await snap(2150,'quiz');
 }
}).catch(e=>{console.error(e.message.slice(0,430));process.exitCode=1;});
