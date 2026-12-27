'use strict';
const SurveyFiles=(()=>{
 const fmt=(x,places=3)=>x==null?'—':x.toFixed(places).replace(/^-0(?=\.0+$)/,'0');
 const direction=c=>c.reverse?'反向':'正向';
 const codes=cs=>cs.map(c=>c.code).join('、')||'无';
 function notes(z){
   const {result:r,records,cols,rules:t,counts:c}=z;
   const messages=[];
   if(r.n<2)messages.push('至少需要 2 份完整答卷才可能计算相关和 α。');
   else{
     if(r.alpha===null)messages.push('总分没有变化，无法计算原始 α。');
     if(r.alpha<0)messages.push('α 为负。请核查计分方向、量尺和题目是否属于同一维度。');
     const flat=cols.filter((_,i)=>r.items[i].sd===0);
     if(flat.length)messages.push(codes(flat)+' 在纳入样本中取值相同。题间平均相关已跳过相关系数未定义的题对。');
     const neg=cols.filter((_,i)=>r.items[i].rest<0);
     if(neg.length)messages.push(codes(neg)+' 与其余题的总分负相关。请对照原题意，工具不会自动反向或删题。');
   }
   if(c.groups>c.settled)messages.push('有 '+(c.groups-c.settled)+' 组重复编号待核对，这些答卷暂不纳入。');
   if(!t.id)messages.push('未设置编号列，未核对重复或空编号。');
   if(records.length>r.n&&t.id&&c.noId)messages.push('空编号答卷 '+c.noId+' 份，暂不纳入。');
   return messages;
 }
 function report(z){
   const {result:r,records,cols,rules:t,counts:c}=z;
   return [
     '# 问卷核分 · 单一维度汇总','',
     '录入 '+records.length+' 份答卷，纳入 '+r.n+' 份，暂不纳入 '+z.excluded+' 份。所有统计使用同一批完整记录。','',
     '取值范围为 '+t.low+' 至 '+t.high+'。共 '+r.k+' 题，反向计分题为 '+codes(cols.filter(c=>c.reverse))+'。反向分按上下限之和减去原分计算。','',
     '含缺答 '+c.missing+' 份，值异常 '+c.invalid+' 份。'+(t.id?'空编号 '+c.noId+' 份，重复编号共 '+c.groups+' 组，已选定 '+c.settled+' 组。':'未按编号检查重复。')+'同一份答卷可有多种问题。','',
     '| 统计量 | 值 |','|:--|--:|',
     '| 个人均分的平均值 | '+fmt(r.mean)+' |',
     '| 个人均分的样本标准差 | '+fmt(r.sd)+' |',
     '| 原始 Cronbach α | '+fmt(r.alpha)+' |',
     '| 题间平均相关 | '+fmt(r.meanR)+' |',
     '| 有效题对 | '+r.pairCount+' / '+r.maxPairs+' |','',
     '| 题号 | 计分 | 均值 | 样本标准差 | 题余相关 | 去掉此题的 α |',
     '|:--|:--|--:|--:|--:|--:|',
     ...cols.map((c,i)=>{const item=r.items[i];return '| '+[c.code,direction(c),fmt(item.mean),fmt(item.sd),fmt(item.rest),fmt(item.without)].join(' | ')+' |';}),'',
     ...notes(z).map(text=>'- '+text),'',
     '题号按计分规则中的顺序编号。题余相关指该题与其余题总分的 Pearson 相关。题间平均相关只包含有定义的题对。横线表示无法计算。','',
     'α 只能描述这批答卷的内部一致性。请另核查量表结构、样本来源和测量效度。不要只依据 α 调整题目。','',
     '由 [CampusKit 问卷核分](https://vince0120.github.io/campus-kit/survey/) 生成。',''
   ].join('\n');
 }
 // No user-provided labels, IDs, response text or free-form headers enter exports.
 function detail(z){
   const rows=[['源行','是否纳入','状态','重复组','总分','个人均分',...z.cols.map(c=>c.code+(c.reverse?'_反':'_正'))]];
   for(const row of z.records){
     rows.push([row.line,row.used?'是':'否',row.problems.join('；')||(row.selected?'重复组已选定':'完整'),
       row.group||'',row.sum??'',row.used?fmt(row.mean,6):'',...row.values.map(x=>x??'')]);
   }
   return '\ufeff'+rows.map(row=>row.join(',')).join('\r\n')+'\r\n';
 }
 function colors(n){
   const ramp=['#bc6026','#d47a37','#e9984f','#f6b86f','#f7d4a0','#dce2d8','#a7d8c6','#70c2ab','#3d9d8a','#207e70','#11594e'];
   return Array.from({length:n},(_,i)=>ramp[Math.round(i*10/(n-1))]);
 }
 function chart(z){
   const {result:r,rules:t,cols}=z;
   const colorsHere=colors(t.high-t.low+1);
   const height=180+r.k*44;
   const bar=(x,y,w,h,c)=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" fill="'+c+'"/>';
   const text=(x,y,s,size=15)=>'<text x="'+x+'" y="'+y+'" font-size="'+size+'" fill="#163a31">'+s+'</text>';
   const out=['<svg xmlns="http://www.w3.org/2000/svg" width="930" height="'+height+'" viewBox="0 0 930 '+height+'" role="img" aria-label="计分后各题分布">',
     bar(0,0,930,height,'white'),'<g font-family="Microsoft YaHei, sans-serif">',
     text(30,38,'计分后各题分布',23),text(758,38,'纳入 '+r.n+' 份答卷',15)];
   colorsHere.forEach((c,i)=>out.push(bar(30+66*i,60,15,15,c),text(51+66*i,73,t.low+i)));
   out.push(text(30,108,'题号'),text(150,108,'各分值人数占比'),text(738,108,'均值'),text(812,108,'题余相关'));
   r.items.forEach((item,i)=>{
     const y=125+i*44;
     out.push(text(30,y+17,cols[i].code+(cols[i].reverse?' 反向':'')),bar(150,y,555,22,'#f2f5f2'));
     let total=0;
     item.counts.forEach((n,j)=>{
       if(!n)return;
       const x=150+total*555/r.n;
       out.push(bar(x,y,n*555/r.n,22,colorsHere[j]));total+=n;
     });
     out.push(text(738,y+17,fmt(item.mean)),text(812,y+17,fmt(item.rest)));
   });
   out.push(text(30,height-20,'题号按计分规则顺序排列。题余相关为该题与其余题总分的相关。横线表示无法计算。',14),'</g></svg>');
   return out.join('');
 }
 return {report,detail,notes,fmt,colors,chart};
})();
if(typeof module!=='undefined')module.exports=SurveyFiles;
