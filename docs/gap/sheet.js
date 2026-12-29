'use strict';
// Portable lookup. The generated file receives integer times only. No
// user-supplied text, file paths, media or source metadata go into the HTML.
const GapSheet=(()=>{
 function locate(cuts,t,rev){
   let l=0,r=cuts.length;
   while(l<r){
     const i=(l+r)>>>1;
     if(cuts[i][rev?2:0]<=t)l=i+1;
     else r=i;
   }
   if(!l)return {time:t};
   const [a,b,at]=cuts[l-1];
   if(rev)return t===at?{time:b,join:[a,b]}:{time:t+b-at};
   return t<b?{time:at,skipped:true}:{time:t-b+at};
 }
 function start(cuts,original,length,en,find){
   'use strict';
   const get=id=>document.getElementById(id);
   const t=(z,e)=>en?e:z;
   const stamp=ms=>{
     const n=Math.floor(ms/1000),two=k=>String(k).padStart(2,'0');
     return (n>=3600?two(Math.floor(n/3600))+':':'')+two(Math.floor(n/60)%60)+':'+two(n%60)+'.'+String(ms%1000).padStart(3,'0');
   };
   function parse(raw){
     const m=/^(?:(?:(\d{1,2}):)?(\d{1,2}):)?(\d{1,7})(?:[.,](\d{1,3}))?$/.exec(raw.trim());
     if(!m||m[2]&&(m[3].length!==2||+m[3]>59||+m[2]>59))return -1;
     return ((Number(m[1]||0)*60+Number(m[2]||0))*60+Number(m[3]))*1000+Number((m[4]||'').padEnd(3,'0'));
   }
   const player=get('player'),entry=get('entry'),answer=get('answer'),mode=get('mode');
   let url='',target=0,bad=false;
   function update(){
     const rev=mode.value==='review',ms=parse(entry.value);
     if(ms<0||ms>(rev?length:original)){
       answer.textContent=t('输入分:秒或总秒数，不能超过当前版本时长。','Enter mm:ss or seconds within the selected recording.');
       target=null;
     }else{
       const out=find(cuts,ms,rev);
       target=rev?ms:out.time;
       answer.textContent=out.join?t('拼接处，原声 ','Join in original ')+stamp(out.join[0])+' → '+stamp(out.join[1]):
        (out.skipped?t('已跳过，精听版拼接于 ','Skipped. Review join at '):rev?t('原声 ','Original '):t('精听版 ','Review '))+stamp(out.time);
     }
     get('seek').disabled=target===null;
   }
   function draw(){
     document.documentElement.lang=en?'en':'zh-CN';
     document.title=get('title').textContent=t('时间互查','Find a time');
     get('language').textContent=t('English','中文');
     get('summary').textContent=t('原声 ','Original ')+stamp(original)+t(' → 精听版 ',' → review ')+stamp(length);
     get('rev').textContent=t('精听版','Review');
     get('src').textContent=t('原声','Original');
     get('label').textContent=t('输入分:秒或总秒数','Enter mm:ss or seconds');
     get('optional').textContent=t('可选 · 打开同一包里的 review.wav','Optional · open review.wav from the same ZIP');
     get('seek').textContent=t('跳到精听版','Seek in review');
     get('where').textContent=t('查正在听的位置','Find current time');
     get('warn').textContent=bad?t('无法播放或长度不同。请核对音频。','Cannot play or duration differs. Check the audio.'):'';
     get('footer').textContent=t('这张表只含时间信息。音频留在本机，仅核对时长。','This sheet contains times only. Audio stays local. Only duration is checked.');
     update();
   }
   get('language').onclick=()=>{en=!en;draw();};
   mode.onchange=entry.oninput=update;
   get('file').onchange=e=>{
     const file=e.target.files[0];if(!file)return;
     player.pause();
     get('audio').hidden=true;bad=false;draw();
     if(url)URL.revokeObjectURL(url);
     url=URL.createObjectURL(file);
     player.onloadedmetadata=()=>{
       bad=!Number.isFinite(player.duration)||Math.abs(player.duration*1000-length)>2;
       get('audio').hidden=bad;
       draw();
     };
     player.onerror=()=>{bad=true;get('audio').hidden=true;draw();};
     player.src=url;
   };
   get('seek').onclick=()=>{if(target!==null)player.currentTime=target/1000;};
   get('where').onclick=()=>{
     mode.value='review';entry.value=stamp(Math.min(length,Math.round(player.currentTime*1000)));update();
   };
   draw();
 }
 function make(map,en=false){
   const data=[map.cuts.map(({a,b,at})=>[a,b,at]),map.duration,map.length,!!en];
   if(![map.duration,map.length,...data[0].flat()].every(Number.isSafeInteger))throw Error('time');
   return '<!doctype html><html lang="'+(en?'en':'zh-CN')+'"><head><meta charset="utf-8">'+
    '<meta name="viewport" content="width=device-width,initial-scale=1">'+
    '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'; script-src \'unsafe-inline\'; media-src blob:; base-uri \'none\'; form-action \'none\'">'+
    '<title>CampusKit</title><style>'+
    'body{margin:28px auto;padding:0 12px;max-width:580px;background:#f5f6f1;color:#163635;font:16px/1.55 system-ui,sans-serif}'+
    'main,footer{padding:clamp(15px,4vw,30px)}main{background:white;border:1px solid #dce4da;border-radius:18px}'+
    'button,select,input{padding:9px;border:1px solid #b9ccc2;border-radius:8px;background:white;color:inherit;font:inherit;box-sizing:border-box;min-width:0;max-width:100%}'+
    'button{cursor:pointer;color:#10604d;font-weight:600}#language{float:right}#entry{flex:1;width:110px}#summary,#answer{font-variant-numeric:tabular-nums;font-weight:650}'+
    'label{display:block;margin:16px 0 6px;font-size:14px}.row{display:flex;gap:8px}#answer{border-radius:10px;background:#133c38;color:#e0ff90;padding:18px;margin:18px 0 24px;font-size:20px}'+
    'audio{width:100%;margin:12px 0}#audio button{font-size:14px;margin:2px}footer{font-size:13px;color:#436557}#warn{color:#954112}</style></head><body>'+
    '<main><button id="language"></button><b>CampusKit</b><h1 id="title"></h1><p id="summary"></p>'+
    '<label for="entry" id="label"></label><div class="row"><select id="mode" aria-labelledby="title"><option id="rev" value="review"></option><option id="src" value="source"></option></select><input id="entry" value="00:00"></div>'+
    '<div role="status" id="answer"></div><label for="file" id="optional"></label><input id="file" type="file" accept=".wav"><div role="alert" id="warn"></div>'+
    '<div id="audio" hidden><audio controls preload="metadata" id="player"></audio><button id="seek"></button><button id="where"></button></div></main>'+
    '<footer id="footer"></footer><script>('+start.toString()+')(...'+JSON.stringify(data)+','+locate.toString()+');<\/script></body></html>';
 }
 return {make,locate};
})();
if(typeof module!=='undefined')module.exports=GapSheet;
