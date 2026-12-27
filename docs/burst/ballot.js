'use strict';
// Self-contained review sheet. The only variable image inputs are fresh
// rasterizations with numeric labels. No filenames, EXIF or external URLs.
const BurstBallot=(()=>{
 function review(key,english){
   const by=id=>document.getElementById(id);
   const tr=(zh,en)=>english?en:zh;
   const token=[...crypto.getRandomValues(new Uint8Array(8))].map(v=>v.toString(16).padStart(2,'0')).join('');
   const picks=new Set();
   function update(){
     by('count').textContent=picks.size+' / 36';
     by('out').value=picks.size?'BP1:'+key+':'+token+':'+[...picks].map(Number).sort((a,b)=>a-b).join(','):'';
     by('copy').disabled=!picks.size;
     by('msg').textContent='';
   }
   for(const input of document.querySelectorAll('input')){
     input.checked=false;
     input.onchange=()=>{
       if(input.checked&&picks.size===36){
         input.checked=false;by('msg').textContent=tr('最多选择 36 张。','Select up to 36.');return;
       }
       if(input.checked)picks.add(input.value);else picks.delete(input.value);
       update();
     };
   }
   for(const row of document.querySelectorAll('button[data-image]')){
     row.onclick=()=>{
       by('large').src=row.firstElementChild.src;
       by('number').textContent=row.firstElementChild.alt;
       by('zoom').showModal();
     };
   }
   by('close').onclick=()=>by('zoom').close();
   by('copy').onclick=async()=>{
     const out=by('out');
     try{await navigator.clipboard.writeText(out.value);by('msg').textContent=tr('已复制。请把短码发回给选片人。','Copied. Send this response to the editor.');}
     catch{out.focus();out.select();by('msg').textContent=tr('请手动复制选中的短码。','Copy the selected response manually.');}
   };
   update();
 }
 function html(items,key,en){
   BurstGroup.check(/^[0-9a-f]{16}$/.test(key)&&items.length>0&&items.length<=BurstGroup.limits.count,'vote');
   const tr=(zh,eng)=>en?eng:zh;
   const tiles=items.map(({thumb:s,index:i})=>{
     BurstGroup.check(Number.isSafeInteger(i)&&i>=0&&i<BurstGroup.limits.count,'vote');
     BurstGroup.check(/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(s),'image');
     const no=BurstGroup.label(i);
     return '<article><button data-image type="button" aria-label="'+tr('放大 ','Enlarge ')+no+'"><img src="'+s+'" alt="#'+no+'" loading="lazy"></button>'+
       '<label><input type="checkbox" value="'+(i+1)+'"> #'+no+'</label></article>';
   }).join('');
   return '<!doctype html><html lang="'+tr('zh-CN','en')+'"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'+
     '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'; img-src data:; script-src \'unsafe-inline\'; base-uri \'none\'; form-action \'none\'">'+
     '<title>CampusKit · '+tr('一起选片','Photo ballot')+'</title><style>'+
     '*{box-sizing:border-box}body{margin:0;background:#f2f6f0;color:#163b31;font:15px/1.5 system-ui,sans-serif}main{margin:auto;width:min(94%,1100px)}'+
     'h1{font-size:25px;margin:24px 0 8px}p{margin:6px 0 14px}.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(230px,100%),1fr));gap:12px;margin-bottom:15px}'+
     'article{background:white;border-radius:12px;overflow:hidden;border:2px solid white}article:has(:checked){border-color:#13634d;background:#e3f4d2}'+
     'input{width:20px;height:20px;accent-color:#14634c}label{display:flex;align-items:center;padding:8px;gap:7px;cursor:pointer;font-weight:600}'+
     'button,textarea{font:inherit;border-radius:10px;border:0;padding:10px}button{background:#155c4c;color:white;cursor:pointer}button:disabled{opacity:.55}'+
     'button[data-image]{padding:0;width:100%;display:block;border-radius:0;background:#e9edeb}img{display:block;width:100%;height:210px;object-fit:contain}'+
     'footer{position:sticky;bottom:0;background:#fff;padding:12px;border-top:1px solid #d6e3d5;border-radius:12px}section{display:flex;align-items:center;gap:10px;flex-wrap:wrap}'+
     'textarea{width:100%;height:54px;font:13px/1.35 monospace;resize:vertical;background:#f2f6f3;word-break:break-all;margin-top:8px}'+
     'dialog{border:0;border-radius:14px;padding:12px;width:min(94%,760px)}dialog::backdrop{background:#10221dbd}dialog img{height:auto;max-height:70vh;margin-bottom:10px}'+
     '@media(max-width:560px){.grid{grid-template-columns:1fr 1fr;gap:7px}img{height:146px}#msg{font-size:12px}}'+
     '@media print{footer,dialog{display:none}article{break-inside:avoid}.grid{grid-template-columns:1fr 1fr 1fr}img{height:130px}}'+
     '</style></head><body><main><h1>'+tr('一起选片','Pick photos')+' · '+key.slice(-5)+'</h1><p>'+
     tr('点照片放大，勾选你推荐的编号。把底部短码发回给选片人。每次打开会生成新的回复，请仅交一份。此页包含活动照片，请勿擅自转发。','Tap a photo to enlarge. Check your picks and return the code below. Reopening creates a new response. Submit once. This page contains photos. Keep it private.')+'</p>'+
     '<div class="grid">'+tiles+'</div><footer><section><b id="count"></b><button id="copy">'+tr('复制选择短码','Copy response')+'</button><span id="msg" role="status"></span></section>'+
     '<textarea id="out" aria-label="'+tr('选择短码','Response')+'" readonly></textarea></footer></main>'+
     '<dialog id="zoom"><img id="large" alt=""><section><b id="number"></b><button id="close">'+tr('关闭','Close')+'</button></section></dialog>'+
     '<script>('+review.toString()+')("'+key+'",'+(en?'true':'false')+');<'+ '/script></body></html>';
 }
 return {html};
})();
