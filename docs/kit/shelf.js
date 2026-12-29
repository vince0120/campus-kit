'use strict';
// Generate a small, self-contained bilingual directory. All labels come
// from the shipped directory. Do not copy page markup, search or URL state.
const KitShelf=(()=>{
 function size(bytes){
   if(bytes<1e6)return Math.ceil(bytes/1000)+' KB';
   return (bytes/1e6).toFixed(2)+' MB';
 }
 const styles=[
   '*{box-sizing:border-box}html{color:#172f2b;background:#f5f6f2;font:15px/1.55 system-ui,"Microsoft Yahei",sans-serif;font-variant-numeric:tabular-nums}',
   'html:lang(en) .zh,html:lang(zh) .en{display:none}body,h1,h2,p,ol{margin:0}a{color:#126752;text-decoration:none}a:hover{text-decoration:underline}a:focus-visible{outline:3px solid #126752;outline-offset:3px}',
   'main{width:min(92%,810px);margin:0 auto;padding:22px 0 40px}header,footer,header b,.label,.tag{display:flex;align-items:center;gap:9px}header,footer,.label{justify-content:space-between}footer,.label{flex-wrap:wrap}',
   'header b{font-size:20px;letter-spacing:-.6px}header a,.label,.tag,footer{font-size:13px;font-weight:600}',
   'section{margin:30px 0 15px;padding:22px 24px;border-radius:20px;background:#124f43;color:white}',
   '.tag{color:#dff69a;font-size:13px}.tag:before{content:"";width:8px;height:8px;border-radius:8px;background:currentColor}',
   'h1{font-size:clamp(24px,5vw,34px);margin:7px 0;letter-spacing:-.02em;line-height:1.3}section p{font-size:14px;color:#deeee5}',
   'ol{padding:0;list-style:none;display:grid;gap:10px}li a{display:grid;grid-template-columns:auto minmax(0,1fr) auto;align-items:center;gap:16px;padding:16px 20px;background:white;color:#172f2b;border:1px solid #dce7e0;border-radius:16px}',
   'li a:hover{border-color:#126752;text-decoration:none;background:#fcfffb}li b{border-radius:12px;background:#e6f5ec;color:#126752;display:grid;place-items:center;width:42px;height:42px;font-size:16px}li:nth-child(3n+2) b{background:#fcebd8;color:#9b451a}li:nth-child(3n+3) b{background:#eeecfb;color:#504796}',
   'li h2{font-size:18px;line-height:1.3;overflow-wrap:anywhere}small{font-weight:500;font-size:12px;color:#5c7168}li p{font-size:14px;color:#52665e;margin-top:4px}i{font-size:21px;color:#126752;font-style:normal}aside{margin-top:20px;color:#52665e;font-size:13px}footer{margin-top:18px;border-top:1px solid #dae4dd;padding-top:18px}',
   '@media(max-width:500px){section{padding:17px;margin-top:21px}li a{padding:14px 11px;gap:10px}li b{align-self:start;font-size:13px;width:28px;height:28px;border-radius:8px}.label{gap:2px 8px}li p{font-size:13px}li h2{font-size:16px}i{font-size:17px}footer{justify-content:flex-start;gap:12px 20px}}'
 ].join('');
 const mark='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 38 38" width="34" height="34" fill="none" aria-hidden="true">'+
   '<rect width="38" height="38" rx="12" fill="#126752"/><path d="M8 12.5 19 7l11 5.5v6L19 24 8 18.5z" fill="#dcf78c"/>'+
   '<path d="m8 22 11 5.5L30 22v4L19 31.5 8 26z" fill="white"/><path d="m8 13 11 5.5L30 13" stroke="#126752" stroke-width="2"/></svg>';
 function render(recipe,known,en){
   const {h}=Kit,{base,title}=Directory,list=recipe.list,hash=Directory.encode(list,known);
   const pair=(zh,eng)=>'<span class="zh">'+h(zh)+'</span><span class="en">'+h(eng)+'</span>';
   const titleZF=title(list),titleEN=title(list,true);
   const start=[
     'CampusKit · '+titleZF+' / '+titleEN,
     '', '请先把 ZIP 完整解压到同一个文件夹，再打开 index.html。点左上角 CampusKit 可返回这份工具单。',
     'Extract the whole ZIP into one folder. Open index.html. Use the CampusKit logo to return to this list.',
     '',...list.map((id,i)=>{
       const item=known.get(id);
       return (i+1)+'. '+item.cn[0]+' / '+item.eng[0]+'  '+KitPack.fileName(id);
     }),
     '','包外工具、在线分享与 GitHub 需要联网。','Tools outside this kit, shared web links and GitHub require a connection.',
     '',base+hash,'https://github.com/vince0120/campus-kit',''
   ].join('\r\n');
   const cards=recipe.sources.map(({id,name,size:n},i)=>{
     const {cn,eng}=known.get(id),avail=CampusEnglish.available(id);
     const link=(english)=>'<a class="'+(english?'en':'zh')+'" href="'+h(name)+(english?(avail?'?lang=en':'?directory=en'):'')+'">'+
       '<b>'+String(i+1).padStart(2,'0')+'</b><div><div class="label"><h2>'+h(english?eng[0]:cn[0])+'</h2>'+
       '<small>'+(avail?'':(english?'Chinese UI · ':''))+size(n+KitPack.count('data-subset="'+list.join(',')+'" '))+'</small></div>'+
       '<p>'+h(english?eng[1]:cn[1])+'</p></div><i aria-hidden="true">→</i></a>';
     return '<li>'+link(false)+link(true)+'</li>';
   }).join('');
   const index='<!doctype html>\n<html lang="'+(en?'en':'zh-CN')+'"><head><meta charset="utf-8">'+
     '<meta name="viewport" content="width=device-width, initial-scale=1"><meta name="referrer" content="no-referrer">'+
     '<title>CampusKit · '+h(titleZF)+' / '+h(titleEN)+'</title><style>'+styles+'</style>'+
     '<script>const ui=new URLSearchParams(location.search).get("lang");if(ui==="zh"||ui==="en")document.documentElement.lang=ui==="en"?"en":"zh-CN";<'+'/script></head>'+
     '<body><main><header><b>'+mark+'CampusKit</b><a href="index.html?lang=en" class="zh" lang="en">English</a>'+
     '<a href="index.html?lang=zh" class="en" lang="zh-CN">中文</a></header>'+
     '<section><div class="tag">'+pair('离线可用 · '+list.length+' 款工具','Offline · '+list.length+(list.length===1?' tool':' tools'))+
     '</div><h1>'+pair(titleZF,titleEN)+'</h1><p>'+pair('点开工具就能用。点左上角 CampusKit 回到这里。','Open any tool. Choose CampusKit at the top left to return here.')+
     '</p></section><ol>'+cards+'</ol><aside>'+pair('包外工具、在线分享和 GitHub 需要联网。','Other tools, shared web links and GitHub need a connection.')+'</aside>'+
     '<footer><div><a class="zh" href="'+base+hash+'">调整在线工具单 ↗</a><a class="en" href="'+base+'?lang=en'+hash+'">Edit online ↗</a></div>'+
     '<a href="https://github.com/vince0120/campus-kit">'+pair('☆ 去 GitHub 点 Star ↗','☆ Star on GitHub ↗')+'</a></footer></main></body></html>\n';
   return {index,start};
 }
 return {size,render};
})();
