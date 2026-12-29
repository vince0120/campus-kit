'use strict';
const LineFiles=(()=>{
 const S=typeof module==='undefined'?LineShape:require('./shape.js');
 const D=typeof module==='undefined'?LineData:require('./data.js');
 const V=typeof module==='undefined'?LineDraw:require('./draw.js');
 const h=V.h;
 const schema='CampusKit-Lines/1';
 const limit=12*1024*1024;
 const ok=z=>{if(!z)throw Error('project');};
 function description(d,m,en,notes=''){
   const details=V.alt(d,m,en);
   return details+(notes.trim()?'\n'+notes.trim():'');
 }
 function choice(data){
   const source={};
   for(const key of Object.keys(S.defaults))source[key]=data[key];
   return S.settings(source);
 }
 function save(d,m,notes){
   const cfg=choice(m.cfg);
   // All-blank selected groups may still define an endpoint of the x axis.
   const series=[...d.series,...d.blankGroups].map(g=>[g.name,g.points.map(p=>[p.x,p.y])]);
   const doc={schema,cfg,x:d.xName,y:d.yName,date:d.date,percent:d.percent,series,notes};
   return JSON.stringify(doc);
 }
 function restore(text){
   ok(typeof text==='string'&&text.length<=limit);
   let p;
   try{p=JSON.parse(text);}catch{throw Error('project');}
   ok(p?.schema===schema&&p.cfg&&typeof p.date==='boolean'&&typeof p.percent==='boolean');
   ok(typeof p.x==='string'&&typeof p.y==='string'&&typeof p.notes==='string'&&p.notes.length<=1200);
   ok(Array.isArray(p.series)&&p.series.length>0&&p.series.length<=12);
   const cfg=choice(p.cfg),names=new Set(),rows=[['x','series','value']];
   for(const g of p.series){
     ok(Array.isArray(g)&&g.length===2&&typeof g[0]==='string'&&g[0]===D.title(g[0]));
     const [name,points]=g;
     ok(!names.has(name)&&Array.isArray(points)&&points.length);
     names.add(name);
     for(const row of points){
       ok(Array.isArray(row)&&row.length===2&&rows.length<=30000);
       const [x,y]=row;
       ok(Number.isFinite(x)&&(y===null||Number.isFinite(y)));
       if(p.date)ok(Number.isSafeInteger(x)&&x>=-719528&&x<=2932896);
       rows.push([p.date?D.iso(x):String(x),name,y===null?'':String(y)+(p.percent?'%':'')]);
     }
   }
   // A local project is data, not a sheet to open in spreadsheet software.
   // Re-quote the strings and pass them through the ordinary table validator.
   const raw=rows.map(row=>row.map(v=>'"'+v.replaceAll('"','""')+'"').join(',')).join('\n');
   const table=D.read(raw,','),d=D.parse(table);
   d.xName=D.title(p.x);d.yName=p.y?D.title(p.y):'';
   return {cfg,d,notes:p.notes};
 }
 function webpage(d,m,en,svg,notes){
   const t=(a,b)=>en?b:a;
   const th=s=>'<th scope="col">'+h(s)+'</th>';
   const caption=m.cfg.title||m.cfg.y||t('折线图','Line chart');
   const tag=m.cfg.x||d.xName;
   const selected=[...d.series,...d.blankGroups];
   const body=selected.map((g,i)=>{
     const rows=g.points.map(p=>'<tr><th scope="row">'+h(D.label(d,p.x))+'</th><td>'+
       (p.y===null?t('缺测','Missing'):h(D.value(d,p.y)))+'</td></tr>');
     return '<section><h2 id="s'+i+'">'+h(g.name)+'</h2><table><caption>'+h(g.name)+' · '+
       g.points.length+t(' 个位置',' recorded positions')+'</caption><thead><tr>'+th(tag)+
       th(m.cfg.y||d.yName||t('数值','Value'))+'</tr></thead><tbody>'+rows.join('')+'</tbody></table></section>';
   });
   return '<!doctype html><html lang="'+t('zh-CN','en')+'"><head><meta charset="utf-8">'+
     '<meta name="viewport" content="width=device-width,initial-scale=1">'+
     '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'; base-uri \'none\'">'+
     '<title>'+h(caption)+'</title><style>body{color:#172b32;background:white;margin:1rem auto;padding:0 1rem;'+
     'max-width:62rem;font:1rem/1.6 system-ui,sans-serif;overflow-wrap:anywhere}svg{display:block;width:100%;height:auto;margin:1em 0}'+
     'h1{line-height:1.2}a{color:#0c5245}nav{display:flex;flex-wrap:wrap;gap:1em}p{white-space:pre-wrap}'+
     'table{border-collapse:collapse;width:100%;font-variant-numeric:tabular-nums}th,td{text-align:left;padding:.38rem;border-bottom:1px solid #abbab7}'+
     'caption{text-align:left;color:#42555b}section{margin:2em 0}h2{break-after:avoid}tr{break-inside:avoid}</style></head><body><main>'+
     '<h1>'+h(caption)+'</h1><nav>'+selected.map((g,i)=>'<a href="#s'+i+'">'+h(g.name)+'</a>').join('')+'</nav>'+
     svg+'<p>'+h(description(d,m,en,notes))+'</p>'+(m.cfg.credit?'<p>'+h(m.cfg.credit)+'</p>':'')+
     '<p>'+t('按横轴排序。明确空值显示为缺测。未提供的时刻不另造记录。','Sorted by x. Explicit blanks are marked as missing. Unlisted positions are not inferred.')+'</p>'+
     body.join('')+'</main></body></html>';
 }
 function pixels(m){
   const width=Math.round(m.mm/25.4*300);
   return {width,height:Math.round(width*m.height/m.w)};
 }
 async function png(m,xml){
   const {width,height}=pixels(m);
   if(width*height>16000000||height>14400)throw Error('pixels');
   const src=URL.createObjectURL(new Blob([xml],{type:'image/svg+xml'}));
   try{
     const img=new Image();img.src=src;await img.decode();
     const canvas=document.createElement('canvas');
     canvas.width=width;canvas.height=height;
     const ctx=canvas.getContext('2d');
     if(!ctx)throw Error('pixels');
     ctx.fillStyle='white';ctx.fillRect(0,0,width,height);ctx.drawImage(img,0,0,width,height);
     return await new Promise((resolve,reject)=>canvas.toBlob(data=>data?resolve(data):reject(Error('pixels')),'image/png'));
   }finally{URL.revokeObjectURL(src);}
 }
 return {description,save,restore,webpage,pixels,png};
})();
if(typeof module==='object')module.exports=LineFiles;
