'use strict';
const PairOut=((Stats)=>{
 const {fmt}=Stats;
 const one=s=>String(s).replace(/\s+/g,' ').trim();
 const xml=s=>one(s).replace(/[&"<>']/g,k=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[k]));
 const short=(s,n)=>{
   const units=Array.from(one(s));return units.length>n?units.slice(0,n-1).join('')+'…':units.join('');
 };
 // Quote text cells for common spreadsheet importers, including formula prefixes.
 function cell(value){
   if(typeof value==='number')return String(value);
   const s=String(value??'');
   return '"'+(/^[\s\u200b\ufeff]*[=+@\-＝＋＠－]/u.test(s)?"'":'')+s.replace(/"/g,'""')+'"';
 }
 function csv(z){
   const {c,data}=z;
   const cols=[c.method,...c.keys,...c.controls,...(c.status<0?[]:[c.status]),c.metric];
   const fields=cols.map(id=>'原表 · '+data.headers[id]);
   const rows=[['原表'+data.unit+'号','方案位置','是否纳入','未纳入原因',...fields,'B - A'+(z.percent?'（百分点）':'')]];
   for(const r of z.records)rows.push([r.line,r.side.toUpperCase(),r.reason?'否':'是',r.reason,
      ...cols.map(i=>i===c.metric&&r.m&&!r.m.percent?r.m.x:r.cells[i]),r.delta]);
   return '\ufeff'+rows.map(row=>row.map(cell).join(',')).join('\r\n')+'\r\n';
 }
 const md=s=>one(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/([\\|_*~[\]()#\x60!])/g,'\\$1');
 const suffix=z=>z.percent?' 个百分点':'';
 const pairText=(z,s,sign=false)=>s?fmt(s.mean,sign)+(s.sd===null?'':' ± '+fmt(s.sd))+(sign?suffix(z):z.percent?'%':''):'—';
 function report(z){
   const {data,c}=z,H=data.headers;
   const names=ids=>ids.map(i=>md(H[i])).join('、')||'无';
   const result=[
     '# 实验对照记录','',
     '- 方案列为 '+md(H[c.method])+'。A 为 '+md(c.left)+'，B 为 '+md(c.right)+'。',
     '- 指标为 '+md(H[c.metric])+'，越'+(c.lower?'低':'高')+'越好。差值始终按 B − A 计算。'+(z.percent?'输入为百分数，差值单位为百分点。':''),
     '- 以 '+names(c.keys)+' 配对。需要一致的条件为 '+names(c.controls)+'。',
     '- '+(c.status<0?'没有筛选运行状态。':'状态列为 '+md(H[c.status])+'，仅纳入 '+c.ok.map(md).join('、')+'。'),
     '- 原表 '+data.rows.length+' 条，其他方案或空方案 '+z.other+' 条。当前两组共 '+z.records.length+' 条，其中 '+z.omitted+' 条未纳入。',
     '- 有完整编号的 '+z.total+' 组中纳入 '+z.pairs.length+' 对。另有 '+z.unassigned.length+' 条缺少配对值。',
     '- 每个编号的每一侧恰有一条状态入选的记录，指标为数值且核对条件完整一致时计入。完成记录重复时整对排除。', ''
   ];
   if(z.diff){
     result.push('## 配对结果','',
       '| 方案 | 均值 ± 样本标准差 | 中位数 |','|:--|--:|--:|',
       '| A · '+md(c.left)+' | '+pairText(z,z.a)+' | '+fmt(z.a.median)+(z.percent?'%':'')+' |',
       '| B · '+md(c.right)+' | '+pairText(z,z.b)+' | '+fmt(z.b.median)+(z.percent?'%':'')+' |',
       '| B − A | '+pairText(z,z.diff,true)+' | '+fmt(z.diff.median,true)+suffix(z)+' |','',
       'B 较优 '+z.wins+' 对，持平 '+z.ties+' 对，A 较优 '+z.losses+' 对。标准差分母采用 n − 1，只有一对时不报告标准差。','');
     if(z.interval95)result.push('配对均值差的 95% t 置信区间为 ['+z.interval95.map(x=>fmt(x,true,5)).join(', ')+']'+suffix(z)+'，自由度 '+(z.pairs.length-1)+'。假设配对间独立，配对差值可用正态模型描述。','');
     if(c.ci&&!z.interval95)result.push('有效配对不足两组或差值无波动，未计算区间。','');
     if(z.varies.length)result.push('以下未核对列在至少一对中取值不同，请判断是否影响可比性。'+names(z.varies.map(x=>x.col))+'。','');
     result.push('## 纳入明细','',
       '| '+c.keys.map(i=>md(H[i])).join(' | ')+' | A '+data.unit+'号 | B '+data.unit+'号 | A | B | B − A |',
       '|'+':--|'.repeat(c.keys.length)+'--:|--:|--:|--:|--:|');
     for(const p of z.pairs)result.push('| '+p.key.map(md).join(' | ')+' | '+[p.a.line,p.b.line,p.a.m.x,p.b.m.x,fmt(p.delta,true,6)].join(' | ')+' |');
     result.push('');
   }else result.push('没有满足要求的配对，无法计算差值。','');
   if(z.reasons.size){
     result.push('## 未纳入的原表记录','');
     const indices=new Map();
     for(const r of z.records)if(r.reason){
       if(!indices.has(r.reason))indices.set(r.reason,[]);
       indices.get(r.reason).push(r.line);
     }
     for(const [why,list] of indices)result.push('- '+md(why)+'（'+list.length+' 条），原表'+data.unit+'号 '+list.join('、')+'。');
     result.push('');
   }
   result.push('这里只描述导入记录中满足所选条件的配对。编号相同不足以证明独立或可比。缺跑和排除可能改变结论，请同时核对明细和原始实验设置。','',
     '由 [CampusKit 实验对照台](https://vince0120.github.io/campus-kit/pair/) 在浏览器本地生成。','');
   return result.join('\n');
 }
 function chart(z,start=0,count=10,compact=false){
   const {data,c,pairs}=z;
   if(!pairs.length)return '';
   const rows=pairs.slice(start,start+count),width=compact?346:754;
   const top=compact?83:78,step=compact?39:36,height=top+step*rows.length+43;
   const left=compact?73:155,right=width-(compact?70:95),center=(left+right)/2;
   let scale=0;
   for(const p of pairs)scale=Math.max(scale,Math.abs(p.delta));
   const max=scale||1,span=(right-left)/2;
   const text=(x,y,s,anchor='start',color='#425b58',size=13,bold=false)=>
     '<text x="'+x+'" y="'+y+'" fill="'+color+'" text-anchor="'+anchor+'" font-size="'+size+'" font-weight="'+(bold?650:450)+'">'+xml(s)+'</text>';
   const line=(x,y,x2,y2,color,dash='')=>'<line x1="'+x+'" y1="'+y+'" x2="'+x2+'" y2="'+y2+'" stroke="'+color+'"'+(dash?' stroke-dasharray="'+dash+'"':'')+'/>';
   const metric=short(data.headers[c.metric],compact?12:30);
   const title='B − A  ·  '+metric+(z.percent?'（百分点）':'');
   const caption='A  '+short(c.left,compact?9:22)+'    /    B  '+short(c.right,compact?9:22)+'   ·   '+(c.lower?'越低越好':'越高越好');
   const svg=[
     '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 '+width+' '+height+'" width="'+width+'" height="'+height+'" role="img" aria-label="每组配对差值，右侧为正，左侧为负" font-family="Segoe UI, PingFang SC, Microsoft YaHei, sans-serif">',
     '<rect width="100%" height="100%" rx="10" fill="#fff"/>',
     text(8,19,title,'start','#193b35',compact?14:16,true),
     text(width-7,19,(start+1)+'–'+(start+rows.length)+' / '+pairs.length,'end','#506964',12),
     text(8,43,caption,'start','#57706b',compact?11.5:13),
     text(8,top-12,short(c.keys.map(i=>data.headers[i]).join(' / '),compact?5:13),'start','#63736f',12),
     text(width-7,top-12,'差值','end','#63736f',12),
     line(center,top-4,center,height-35,'#96a9a3'),
     line(left,top-4,left,height-35,'#d2ded8','4 4'),line(right,top-4,right,height-35,'#d2ded8','4 4')
   ];
   for(const [idx,p] of rows.entries()){
     const y=top+idx*step+step/2,x=center+span*p.delta/max,color=p.better==='tie'?'#70847e':p.better==='b'?'#0c835e':'#c76333';
     const label=p.key.join(' / '),delta=fmt(p.delta,true);
     svg.push('<g><title>'+xml(label+'  A '+p.a.m.x+'  B '+p.b.m.x+'  Δ '+delta)+'</title>',
       text(8,y+4,short(label,compact?5:15),'start','#284641',compact?11:13,true),
       line(left,y,right,y,'#e6ede8'),
       '<rect x="'+Math.min(center,x)+'" y="'+(y-5)+'" width="'+Math.abs(center-x)+'" height="10" rx="4" fill="'+color+'"/>',
       '<circle cx="'+x+'" cy="'+y+'" r="4.5" fill="'+color+'"/>',
       text(width-7,y+4,delta,'end',color,compact&&delta.length>7?9:compact?12:14,true),'</g>');
   }
   svg.push(text(left,height-13,fmt(-max),'middle','#687670',11),text(center,height-13,'0','middle','#425b58',12,true),
     text(right,height-13,fmt(max,true),'middle','#687670',11),'</svg>');
   return svg.join('');
 }
 return {csv,report,chart,short,pairText,suffix,cell};
})(typeof module!=='undefined'?require('./stats.js'):PairStats);
if(typeof module!=='undefined')module.exports=PairOut;
