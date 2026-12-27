// A share card built from the actual inline illustrations on the landing page.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),path=require('node:path');
const {pathToFileURL}=require('node:url');
(async()=>{
 const browser=await chromium.launch({channel:process.env.CHANNEL||undefined});
 try{
   const page=await browser.newPage({viewport:{width:1280,height:640},deviceScaleFactor:1});
   const from=path.resolve(__dirname,'..','docs','index.html');
   await page.goto(pathToFileURL(from).href);
   await page.evaluate(()=>{
     const images=['meet','bind','replay','folio'].map(slug=>{
       const source=document.querySelector('.tile[href="'+slug+'/"]');
       const art=source.querySelector('.art').cloneNode(true);
       art.classList.add(...Array.from(source.classList).filter(n=>n!=='tile'&&n!=='card'));
       return art;
     });
     const mark=document.querySelector('.brand svg').cloneNode(true);
     document.body.innerHTML='<section class="copy"><div class="wordmark">CampusKit</div><h1>课间工具箱</h1><p>查课件、交作业、约同学</p><div class="badges"><span>无需注册</span><b>·</b><span>本机处理</span><b>·</b><span>离线可用</span></div></section><div class="preview"></div>';
     document.querySelector('.wordmark').prepend(mark);
     document.querySelector('.preview').append(...images);
   });
   await page.addStyleTag({content:[
     'body{width:1280px;height:640px;display:grid;align-items:center;grid-template-columns:1fr 1fr;overflow:hidden;background:#0e3e35;color:#fff;isolation:isolate}',
     'body:before{content:"";position:absolute;inset:0;background-image:radial-gradient(#ffffff21 1.3px,transparent 1.7px);background-size:23px 23px;mask-image:linear-gradient(90deg,transparent 35%,#000);z-index:-1}',
     '.copy{padding:0 0 0 82px}',
     '.wordmark{display:flex;align-items:center;gap:14px;font:700 40px/1 "Segoe UI",sans-serif;letter-spacing:-1.5px}',
     '.wordmark svg{width:56px;height:56px}.wordmark rect{fill:#1a6e5c}',
     'h1{font-size:91px;letter-spacing:-3px;margin:39px 0 15px;line-height:1.23;color:#efffd3}',
     '.copy p{font-size:34px;letter-spacing:1px}.badges{color:#bbddcf;font-size:23px;margin-top:52px;display:flex;align-items:center;gap:16px}.badges b{color:#b7ef80}',
     '.preview{display:grid;width:544px;grid-template-columns:1fr 1fr;gap:14px;transform:rotate(-6deg);justify-self:center;margin-right:42px}',
     '.art{border-radius:31px;height:222px;box-shadow:0 10px 25px #07272124}.preview .miniweek{transform:scale(1.03) rotate(-2deg)}',
     '.preview .pages{transform:rotate(11deg) scale(1.07)}.preview .cue{transform:rotate(2deg)}.preview .folio{transform:rotate(12deg) scale(1.06)}'
   ].join('\n')});
   await page.evaluate(()=>document.fonts.ready);
   const buf=await page.screenshot({path:path.join(path.dirname(from),'preview.png')});
   assert.ok(buf.length<1000000);
   console.log('Preview 1280 x 640',buf.length,'bytes');
 }finally{await browser.close();}
})();
