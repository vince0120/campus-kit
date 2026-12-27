'use strict';
const GradeOutput=(()=>{
 const G=typeof module!=='undefined'?require('./engine'):Grades;
 const {plain,display,same,at,passes}=G;
 const minText=n=>n===null?'满分仍不够':plain(n)+' 分';
 const range=(low,high,digits=2)=>same(low,high)?display(low,digits):display(low,digits)+' – '+display(high,digits);
 const rounding=unit=>unit===100?'总评四舍五入到整数':unit===10?'总评四舍五入到一位小数':'总评不取整';
 function nearTarget(f,p,digits){
   const text=display(f,digits);
   if(!p.unit&&f.n<BigInt(p.target)*f.d&&text===display(G.frac(p.target),digits))return '＜'+text;
   return text;
 }
 const dropped=g=>{
   if(!g.drop)return '保留全部 '+g.items.length+' 项';
   const labels=side=>'去掉第 '+g[side].dropped.join('、')+' 项';
   return labels('low')===labels('high')?'两端都'+labels('low'):'下限'+labels('low')+'，上限'+labels('high');
 };
 function explanation(p,value,side){
   if(value===null){
     const total=at(p,p.max,side);
     return '卷面满分 '+plain(p.max)+' 时，计入总评约 '+nearTarget(total.recorded,p,4)+'，仍低于目标。';
   }
   const below=value-p.step,actual=at(p,value,side);
   const text='卷面 '+plain(value)+' 分时，原始总评约 '+display(actual.raw,4)+(p.unit?'，按规则取整后 '+display(actual.recorded,p.unit===10?1:0):'')+'，达到目标。';
   if(below<0)return text+'已是 0 分。';
   if(below<p.floor)return text+'再少一步为 '+plain(below)+' 分，低于卷面门槛 '+plain(p.floor)+' 分。';
   const before=at(p,below,side);
   return text+'再少一步为 '+plain(below)+' 分，计入总评约 '+nearTarget(before.recorded,p,4)+'，低于目标。';
 }
 function forecast(p,score){
   const low=at(p,score,'low'),high=at(p,score,'high');
   const state=score<p.floor?['fail','未过卷面门槛']:passes(p,score,'low')?['yes','两端均达标']:
     passes(p,score,'high')?['maybe','取决于待定成绩']:['fail','两端均未达标'];
   const precision=p.unit===100?0:p.unit===10?1:2;
   return {kind:state[0],message:state[1],label:score<p.floor?'加权参考值':'总评试算',
     score:[...new Set([low,high].map(x=>nearTarget(x.recorded,p,precision)))].join(' – ')};
 }
 const safe=text=>text.replace(/[\x00-\x1f\x7f]/g,' ').slice(0,70);
 function report(p,value){
   const f=forecast(p,value);
   const lines=['期末要几分 · 课程试算单','',safe(p.name),'目标总评 '+plain(p.target)+' / 100 · '+rounding(p.unit),
     '卷面满分 '+plain(p.max)+' · 卷面至少 '+plain(p.floor)+' · 期末占比 '+plain(p.weight)+'% · 卷面步长 '+plain(p.step),
     '平时分合计贡献 '+range(p.low,p.high)+' 分，待定 '+p.unpublished+' 项。','',
     '未出分项取各自上限时，卷面最低 '+minText(p.best),'未出分项取各自下限时，卷面最低 '+minText(p.safe),
     '试考 '+plain(value)+' 分，'+f.label+' '+f.score+'。'+f.message+'。','',
     '平时成绩'];
   p.groups.forEach(g=>{
     lines.push(safe(g.title)+' · '+plain(g.weight)+'% · '+(g.method==='points'?'得分合计除以满分合计':'各次得分率等权')+' · '+dropped(g),
      '  '+g.items.map(t=>(t.locked?'!':'')+(t.low===t.high?plain(t.low):plain(t.low)+'~'+plain(t.high))+'/'+plain(t.max)).join('  '),
      '  得分率 '+range(g.low.percentage,g.high.percentage)+'%，贡献 '+range(g.low.points,g.high.points)+' 分。');
   });
   lines.push('','最低分验算','取上限 · '+explanation(p,p.best,'high'),'取下限 · '+explanation(p,p.safe,'low'),
    '','其他目标（未出分项取上限 / 取下限）',...p.targets.map(t=>plain(t.goal)+' 分  '+minText(t.best)+' / '+minText(t.safe)),
    '','! 表示该成绩必保留。去掉指定次数后，保留本组得分率最高的组合。区间假设各项都能同时取到上下限。显示值为近似数，判定使用完整精度。',
    '仅按填写的规则试算。未考虑曲线调分、额外加分、补考或考试资格。以课程说明为准。','');
   return lines.join('\r\n');
 }
 return {dropped,minText,range,rounding,explanation,forecast,report};
})();
if(typeof module!=='undefined')module.exports=GradeOutput;
