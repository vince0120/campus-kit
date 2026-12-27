'use strict';
const BibOutput=(()=>{
 const I=typeof module==='undefined'?BibInput:require('./read.js');
 const D=typeof module==='undefined'?BibDesk:require('./desk.js');
 const keys=Object.keys(I.fields);
 const display=v=>Array.isArray(v)?v.join('; '):v;
 function csv(rows){
   const cell=value=>{
     let v=String(value??'');
     if(/^[=+\-@]/u.test(v.normalize('NFKC').replace(/^[\p{Cf}\p{Z}\s]+/gu,'')))v="'"+v;
     return '"'+v.replaceAll('"','""')+'"';
   };
   return '\uFEFF'+rows.map(r=>r.map(cell).join(',')).join('\r\n')+'\r\n';
 }
 function table(output){
   return csv([['记录号',...Object.values(I.fields),'来源数','原始记录号'],...output.map(({record:r,ids})=>
     [D.label(r.id),...keys.map(k=>display(r[k])),ids.length,ids.map(D.label).join(' ')])]);
 }
 function trace(lib,audit){
   return csv([['原始记录号','来源序号','文件名','源条目序号','引用键或源 ID','原题名','源 DOI','候选组','处理','输出记录号','采用字段','人工确认差异','读取提醒'],
     ...audit.map(a=>{
       const r=lib.records[a.id];
       return [D.label(r.id),r.file+1,lib.sources[r.file].name,r.at,r.key,r.title,r.doi,a.group<0?'':a.group+1,a.decision,
         D.label(a.base),a.fields.map(k=>I.fields[k]).join(' / '),a.confirmed?'是':'',r.alerts.join(' / ')];
     })]);
 }
 function ris(output,code=D.label){
   const lines=[];
   const add=(tag,text)=>{if(text)lines.push(tag+'  - '+I.clean(text));};
   for(const {record:r} of output){
     add('TY',r.type);add('ID',code(r.id));add('TI',r.title);
     for(const au of r.authors)add('AU',au);
     add('PY',r.year);add('DO',r.doi);
     add(r.type==='JOUR'?'JF':'T2',r.venue);
     add('VL',r.volume);add('IS',r.issue);
     const pages=/^([a-z]?\d+)\s*[-–—]\s*([a-z]?\d+)$/i.exec(r.pages);
     if(pages){add('SP',pages[1]);add('EP',pages[2]);}else add('SP',r.pages);
     add('SN',r.serial);add('PB',r.publisher);add('LA',r.language);add('UR',r.url);
     for(const kw of r.keywords)add('KW',kw);
     add('AB',r.abstract);lines.push('ER  - ','');
   }
   return lines.join('\r\n')+'\r\n';
 }
 function bundle(lib){
   const {output,audit}=D.collect(lib);
   return {'references.ris':ris(output),'references.csv':table(output),'sources.csv':trace(lib,audit)};
 }
 return {csv,display,table,trace,ris,bundle};
})();
if(typeof module!=='undefined')module.exports=BibOutput;
