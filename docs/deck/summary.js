'use strict';
const DeckSummary=(()=>{
 const extra=i=>i.where!=='inside';
 const count=(array,fn)=>array.reduce((n,x)=>n+Number(fn(x)),0);
 function describe(r){
   const local=r.items.filter(i=>i.where==='local'),missing=r.items.filter(i=>i.where==='broken');
   const external=r.items.filter(i=>i.where==='web'||i.where==='other');
   const unique=rows=>new Set(rows.map(i=>i.ref)).size;
   const labels=new Set([...r.families.keys(),...r.layoutFonts.keys(),...r.fontParts.keys()]);
   const need=r.slides.filter(s=>s.items.some(extra)).map(s=>s.num);
   return {
     local,missing,external,need,
     paths:unique(local),links:unique(external),
     saved:unique(r.items.filter(i=>i.where==='inside')),
     notes:count(r.slides,s=>s.notes),hidden:count(r.slides,s=>s.hidden),comments:count(r.slides,s=>s.comments),
     fixable:local.filter(i=>i.canFix),fonts:[...labels]
   };
 }
 function ranges(arr){
   const spans=[];
   for(const n of arr){
     const end=spans.at(-1);
     if(end&&end[1]+1===n)end[1]=n;
     else if(!end||end[1]!==n)spans.push([n,n]);
   }
   return spans.map(([a,b])=>a===b?a:a+'–'+b).join(', ');
 }
 const terms={
   image:['图片','Image'],video:['视频','Video'],audio:['音频','Audio'],media:['媒体','Media'],
   hyperlink:['超链接','Link'],object:['其他对象','Object'],part:['引用','Reference'],
   inside:['已内嵌','In file'],local:['引用本机文件','Local link'],web:['网址','Online'],broken:['内部缺失','Missing part'],
   other:['其他外链','Other link'],notes:['讲者备注','Speaker notes'],comments:['批注','Comments'],hidden:['隐藏页','Hidden slide']
 };
 const term=(k,t)=>Object.hasOwn(terms,k)?t(...terms[k]):t('其他','Other');
 const flags=s=>['notes','hidden','comments'].filter(v=>s[v]);
 // A separate allowlist for outgoing checklists keeps file names, document
 // strings, private link targets, fonts and note bodies out of shared text.
 function checklist(r,checked,t,copy=false){
   const d=describe(r);
   const out=[
     t('换机试播清单','Presentation checklist')+' · CampusKit · '+(copy?t('修复副本','Rebuilt copy'):t('原件','Original')),
     t('共 '+r.slides.length+' 页，已试播 '+checked.size+' 页','Slides checked '+checked.size+' / '+r.slides.length),
     t('本机引用 '+d.paths+' 项，内部缺失 '+d.missing.length+' 项，其他外链 '+d.links+' 项',
       'Local links '+d.paths+' · Missing references '+d.missing.length+' · Other external links '+d.links),
     t('页面之外的外链 '+r.other.length+' 条，另查图表、备注和母版。','External references outside slides '+r.other.length+'. Check charts, notes and masters.'),
     t('确认投影机上的字体、排版、翻页、音频和视频。发给他人前检查隐藏内容。','Verify fonts, layout, transitions, sound and video on the room computer. Review hidden content before sharing.'),
     ''
   ];
   for(const slide of r.slides){
     const parts=new Map();
     for(const i of slide.items){
       if(i.where==='inside'&&i.kind==='image')continue;
       const label=term(i.kind,t)+' · '+term(i.where,t);
       parts.set(label,(parts.get(label)||0)+1);
     }
     const tags=[...flags(slide).map(k=>term(k,t)),...[...parts].map(([k,v])=>k+(v>1?' × '+v:''))];
     out.push((checked.has(slide.num)?'[x] ':'[ ] ')+t('第 '+slide.num+' 页','Slide '+slide.num)+(tags.length?'   '+tags.join(' / '):''));
   }
   return out.join('\n');
 }
 return {describe,ranges,term,flags,checklist,extra};
})();
if(typeof module!=='undefined')module.exports=DeckSummary;
