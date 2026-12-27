'use strict';
// Render a social card using the same puzzle, solver and SVG scene as the app.
const {chromium}=require('playwright'),a=require('node:assert/strict');
const path=require('node:path'),{pathToFileURL}=require('node:url');
(async()=>{
 const browser=await chromium.launch({channel:process.env.CHANNEL||undefined});
 try{
   const p=await browser.newPage({viewport:{width:1280,height:640},deviceScaleFactor:1});
   await p.context().setOffline(true);
   await p.goto(pathToFileURL(path.resolve('docs/views/index.html')).href+'#TV1-2-22-22-f');
   const counts=await p.evaluate(()=>{
     const target=Views.decode(location.hash),z=Views.solve(target);
     function model(heights,index){
       if(Views.diff(target,Views.project(target.n,heights)))throw Error('Inconsistent projection');
       return '<div class="model"><svg viewBox="0 0 560 376">'+Projector.scene(2,heights,34,29,index,[],true)+
         '</svg><span>'+Views.sum(heights)+'</span></div>';
     }
     const brand=document.querySelector('.brand').innerHTML;
     document.body.innerHTML='<div class="copy"><div class="logo">'+brand+'</div>'+
       '<p>三视练习台　 /　 THREE-VIEW LAB</p><h1>一样的三视图，<br>几种搭法？</h1>'+
       '<h2>Same views. How many builds?</h2></div>'+
       '<div class="showcase">'+model(z.least,1)+model(z.most,0)+
       '<div class="targets">'+['正视图','右视图','俯视图'].map(s=>'<div><div class="silhouette"><i></i><i></i><i></i><i></i></div>'+s+'</div>').join('')+'</div></div>';
     return [Views.sum(z.least),Views.sum(z.most),Number(z.ways)];
   });
   a.deepEqual(counts,[6,8,7]);
   await p.addStyleTag({content:`
     body{background:#103663;display:grid;grid-template-columns:510px 1fr;align-items:center;padding:52px 55px 52px 67px;gap:27px;color:white}
     .logo{display:flex;align-items:center;gap:17px;font:700 36px "Segoe UI",sans-serif;letter-spacing:-1.4px}
     .logo svg{width:62px;height:62px}
     .copy p{font-size:22px;letter-spacing:.8px;color:#bedcfd;font-weight:650;margin:77px 0 25px}
     h1{font-size:70px;line-height:1.34;letter-spacing:-2px;font-weight:750}
     h2{color:#e1efff;font-size:28px;margin-top:28px;font-weight:570;letter-spacing:-.25px}
     .showcase{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:18px;transform:rotate(-3deg)}
     .model{background-color:#f4faff;position:relative;border-radius:27px;display:grid;place-items:center;height:272px;box-shadow:0 6px #7eaee0}
     .model svg{width:115%;max-width:none;position:absolute;top:45px}
     .model span{position:absolute;left:15px;top:13px;color:white;background:#215ca7;border-radius:15px;text-align:center;font:740 34px/52px "Segoe UI",sans-serif;width:52px}
     .targets{grid-column:1/-1;display:flex;gap:62px;justify-content:center;padding:23px 0 19px;background:#d7ebff;border-radius:27px;box-shadow:0 6px #7eaee0}
     .targets>div{text-align:center;display:grid;gap:11px;font-size:21px;font-weight:650;color:#1a446f}
     .silhouette{display:grid;grid-template-columns:auto auto;gap:4px}
     .silhouette i{background:#418bcf;width:44px;height:44px;border-radius:7px;border:2px solid #2e6ca5}
   `});
   await p.evaluate(()=>document.fonts.ready);
   a.deepEqual(await p.evaluate(()=>[document.body.scrollWidth,document.body.scrollHeight]),[1280,640]);
   await p.screenshot({path:process.argv[2]||'docs/views/challenge.png'});
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
