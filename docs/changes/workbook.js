'use strict';
// Bounded, read-only importer for ordinary OOXML schedules. Only workbook
// metadata, styles, shared strings and the chosen sheet are inflated.
// No macro, formula, external relationship or embedded object is executed.
const ExamSheet=(()=>{
 const PacketReader=typeof module!=='undefined'?require('../collect/zip.js'):Packet;
 const MiB=1048576,ROWS=10000,COLS=120,CELLS=210000;
 function fail(code,where=''){throw Object.assign(new Error(code),{code,where});}
 function decode(bytes){
   try{return new TextDecoder('utf-8',{fatal:true}).decode(bytes);}catch{fail('encoding');}
 }
 async function archive(file,limitMiB=24){
   if(!file||file.size<22)fail('zip');
   if(!Number.isInteger(limitMiB)||limitMiB<1||limitMiB>96||file.size>limitMiB*MiB)fail('big');
   const bytes=new Uint8Array(await file.arrayBuffer()),view=new DataView(bytes.buffer);
   const u16=i=>view.getUint16(i,true),u32=i=>view.getUint32(i,true);
   let end=bytes.length-22;
   const minimum=Math.max(0,end-65535);
   while(end>=minimum&&(u32(end)!==0x06054b50||end+22+u16(end+20)!==bytes.length))end--;
   if(end<minimum||u16(end+4)||u16(end+6)||u16(end+8)!==u16(end+10))fail('zip');
   const entries=u16(end+10),offset=u32(end+16);
   if(!entries||entries>4096||offset+u32(end+12)!==end)fail('zip');
   const dir=new Map();
   let at=offset;
   for(let k=0;k<entries;k++){
     if(at+46>end||u32(at)!==0x02014b50||u16(at+34)!==0)fail('zip');
     const method=u16(at+10),check=u32(at+16),size=u32(at+20),raw=u32(at+24);
     const n=u16(at+28),len=46+n+u16(at+30)+u16(at+32),local=u32(at+42);
     if(!n||at+len>end||local+30>offset||u16(at+8)&1)fail('zip');
     const name=decode(bytes.subarray(at+46,at+46+n));
     if(dir.has(name)||name.includes('\0')||name.split('/').includes('..'))fail('zip');
     dir.set(name,{method,size,raw,local,check});at+=len;
   }
   if(at!==end)fail('zip');
   async function bytesOf(name){
     const rec=dir.get(name);if(!rec)fail('part');
     const {method,size,raw,local,check}=rec;
     if(raw>14*MiB)fail('big');
     if(u32(local)!==0x04034b50||u16(local+8)!==method||u16(local+6)&1)fail('zip');
     const start=local+30+u16(local+26)+u16(local+28);
     if(start+size>offset||decode(bytes.subarray(local+30,local+30+u16(local+26)))!==name)fail('zip');
     const compressed=bytes.subarray(start,start+size);
     let result;
     if(method===0){
       if(raw!==size)fail('zip');
       result=compressed;
     }else if(method===8){
       if(!globalThis.DecompressionStream)fail('browser');
       let stream;
       try{stream=new DecompressionStream('deflate-raw');}catch{fail('browser');}
       const reader=new Blob([compressed]).stream().pipeThrough(stream).getReader();
       result=new Uint8Array(raw);
       let n=0;
       try{
         while(true){
           const part=await reader.read();if(part.done)break;
           if(n+part.value.length>raw){await reader.cancel();fail('zip');}
           result.set(part.value,n);n+=part.value.length;
         }
       }catch{fail('zip');}
       if(n!==raw)fail('zip');
     }else fail('zip');
     if(await PacketReader.crc(new Blob([result]))!==check)fail('zip');
     return result;
   }
   return {has:name=>dir.has(name),bytes:bytesOf,read:async name=>decode(await bytesOf(name))};
 }
 const pad=(n,k=2)=>String(n).padStart(k,'0');
 function numberKind(id,format=''){
   if([14,15,16,17,27,28,29,30,31,34,35,36,50,51,52,53,54,55,56,57,58].includes(id))return 'date';
   if([18,19,20,21,32,33,45,47].includes(id))return 'time';
   if(id===22)return 'datetime';
   if(id===46)return 'elapsed';
   const raw=format.split(';')[0].replace(/"[^"]*"|\\.|_.|\*./g,'').toLowerCase();
   if(/\[[hms]+\]/.test(raw))return 'elapsed';
   const simple=raw.replace(/\[[^\]]*\]/g,'');
   if(/^0{2,20}$/.test(simple))return simple;
   const date=/[yd]/.test(simple),time=/[hs]/.test(simple);
   return date&&time?'datetime':date?'date':time?'time':'raw';
 }
 function serial(value,kind,is1904=false){
   if(kind==='raw'||!kind)return value;
   if(/^0+$/.test(kind))return /^\d+$/.test(value)?value.padStart(kind.length,'0'):value;
   const n=Number(value);
   if(!Number.isFinite(n)||n<0||n>=2958466)return value;
   const rounded=Math.round(n*86400000);
   const days=Math.floor(rounded/86400000),t=rounded%86400000;
   const seconds=Math.floor(t/1000);
   const span=(kind==='elapsed'?days*24:0)+Math.floor(seconds/3600);
   const time=pad(span)+':'+pad(Math.floor(seconds/60)%60)+
    (seconds%60||t%1000?':'+pad(seconds%60):'')+(t%1000?'.'+pad(t%1000,3):'');
   if(kind==='elapsed'||kind==='time')return time;
   if(!is1904&&days===60)fail('serial');
   const base=is1904?Date.UTC(1904,0,1):Date.UTC(1899,11,31);
   const day=new Date(base+(days-(days>60&&!is1904?1:0))*86400000);
   if(day.getUTCFullYear()>9999)fail('serial');
   const d=day.toISOString().slice(0,10);
   // Keep a hidden time component visible, even on date-only styles.
   return d+(kind==='datetime'||t?' '+time:'');
 }
 function colName(index){
   let result='';
   for(let k=index+1;k;k=Math.floor((k-1)/26))result=String.fromCharCode(65+(k-1)%26)+result;
   return result;
 }
 function address(value){
   const m=/^\$?([a-z]{1,3})\$?([1-9]\d{0,6})$/i.exec(value);
   if(!m)fail('part');
   const col=[...m[1].toUpperCase()].reduce((n,c)=>n*26+c.charCodeAt(0)-64,0)-1;
   return {line:+m[2],col};
 }
 function xml(s,root){
   if(/<!DOCTYPE|<!ENTITY/i.test(s))fail('part');
   const doc=new DOMParser().parseFromString(s,'application/xml');
   if(doc.documentElement.localName!==root||doc.getElementsByTagName('parsererror').length)fail('part');
   return doc.documentElement;
 }
 const children=(el,name)=>el?[...el.children].filter(n=>n.localName===name):[];
 const child=(el,name)=>el?[...el.children].find(n=>n.localName===name):null;
 const yes=s=>s==='1'||s==='true';
 function rich(el){
   if(!el)return '';
   return [...el.children].map(v=>v.localName==='t'?v.textContent:v.localName==='r'?child(v,'t')?.textContent||'':'').join('')
     .replace(/_x([0-9a-f]{4})_/gi,(_,hex)=>String.fromCharCode(parseInt(hex,16)));
 }
 function resolved(to){
   if(!to||/[\\?#:]/.test(to))fail('part');
   const path=to.startsWith('/')?[]:['xl'];
   for(const p of to.split('/')){
     if(!p||p==='.')continue;
     if(p==='..'){if(!path.length)fail('part');path.pop();}
     else path.push(p);
   }
   return path.join('/');
 }
 function readStyles(root){
   const formats=new Map(children(child(root,'numFmts'),'numFmt').map(el=>[+el.getAttribute('numFmtId'),el.getAttribute('formatCode')||'']));
   return children(child(root,'cellXfs'),'xf').map(el=>{
     const id=+el.getAttribute('numFmtId');
     return numberKind(id,formats.get(id));
   });
 }

 function worksheet(root,strings,styles,is1904){
   const rows=[],byLine=new Map(),merges=[],richCells=[];
   const notes={hidden:0,hiddenCols:0,formulas:0,unread:0,large:0,merged:0};
   const bad=new Map(),hiddenRows=new Set(),hiddenCols=new Set(),formulaCols=new Map();
   let n=0,last=0,max=0,total=0;
   for(const col of children(child(root,'cols'),'col'))if(yes(col.getAttribute('hidden'))||col.hasAttribute('width')&&Number(col.getAttribute('width'))===0){
     notes.hiddenCols++;
     for(let i=Math.max(1,+col.getAttribute('min'));i<=Math.min(COLS,+col.getAttribute('max'));i++)hiddenCols.add(i-1);
   }
   for(const node of children(child(root,'sheetData'),'row')){
     const line=node.hasAttribute('r')?Number(node.getAttribute('r')):last+1;
     if(!Number.isInteger(line)||line<=last||line>1048576)fail('part');
     last=line;
     if(yes(node.getAttribute('hidden'))||node.hasAttribute('ht')&&Number(node.getAttribute('ht'))===0)hiddenRows.add(line);
     const cells=[];
     let prev=-1;
     for(const cell of children(node,'c')){
       const pos=cell.hasAttribute('r')?address(cell.getAttribute('r')):{line,col:prev+1};
       const c=pos.col;
       if(pos.line!==line||c<=prev)fail('part');
       prev=c;
       const type=cell.getAttribute('t')||'n',formula=!!child(cell,'f'),value=child(cell,'v')?.textContent||'';
       if(type==='e'&&!formula&&cell.hasAttribute('vm'))richCells.push({line,col:c,vm:cell.getAttribute('vm')});
       if(!value&&!formula&&type!=='inlineStr'&&type!=='e')continue;
       if(++n>CELLS||c>=COLS)fail('big');
       if(formula){
         notes.formulas++;
         if(!formulaCols.has(line))formulaCols.set(line,[]);
         formulaCols.get(line).push(c);
       }
       let v=value;
       if(type==='e'||formula&&!value){
         if(!bad.has(line))bad.set(line,[]);
         bad.get(line).push(c);notes.unread++;
         v=type==='e'?value||'#ERROR':'#NO_CACHE';
       }else if(type==='s'){
         const i=Number(value);
         if(!/^\d+$/.test(value)||typeof strings[i]!=='string')fail('part');
         v=strings[i];
       }else if(type==='inlineStr')v=rich(child(cell,'is'));
       else if(type==='b')v=value==='1'?'TRUE':'FALSE';
       else if(type==='n'){
         if(/^\d{16,}$/.test(value))notes.large++;
         v=serial(value,styles[+cell.getAttribute('s')],is1904);
       }else if(type==='d')v=value.replace(/T00:00:00(?:\.0+)?$/,'').replace('T',' ');
       else if(type!=='str')fail('part');
       if(v.length>12000||(total+=v.length)>4000000)fail('big');
       if(!v.trim())continue;
       cells[c]=v.trim();max=Math.max(max,c+1);
     }
     if(cells.length){
       if(hiddenRows.has(line))notes.hidden++;
       if(rows.length>=ROWS||max*(rows.length+1)>CELLS)fail('big');
       rows.push({line,cells});byLine.set(line,cells);
     }
   }
   const wide=[];
   let span=0;
   for(const range of children(child(root,'mergeCells'),'mergeCell')){
     const [from,to]=(range.getAttribute('ref')||'').split(':');if(!to)continue;
     const a=address(from),b=address(to);
     if(a.col<b.col&&byLine.get(a.line)?.[a.col]){
       if(wide.length>=10000)fail('big');
       wide.push({start:a.line,end:b.line,col:a.col,last:b.col});
     }
     // Title bands spanning several columns are not reliable row labels.
     if(a.col!==b.col||a.line>=b.line||!byLine.get(a.line)?.[a.col])continue;
     if((span+=b.line-a.line)>CELLS)fail('big');
     merges.push({start:a.line,end:b.line,col:a.col});notes.merged++;
   }
   const drawings=children(root,'drawing').map(d=>[...d.attributes].find(a=>a.localName==='id')?.value);
   return {rows,bad,merges,notes,wide,hiddenRows,hiddenCols,formulaCols,drawings,richCells};
 }
 async function workbook(file){
   const zip=await archive(file);
   const info=xml(await zip.read('xl/workbook.xml'),'workbook');
   const rel=xml(await zip.read('xl/_rels/workbook.xml.rels'),'Relationships');
   const map=new Map();let sst='xl/sharedStrings.xml',styles='xl/styles.xml';
   for(const r of children(rel,'Relationship')){
     if(r.getAttribute('TargetMode')==='External')continue;
     const kind=(r.getAttribute('Type')||'').split('/').at(-1);
     if(!['worksheet','styles','sharedStrings'].includes(kind))continue;
     const path=resolved(r.getAttribute('Target'));
     if(kind==='worksheet')map.set(r.getAttribute('Id'),path);
     if(kind==='sharedStrings')sst=path;
     if(kind==='styles')styles=path;
   }
   const sheets=children(child(info,'sheets'),'sheet').map(el=>{
     const id=[...el.attributes].find(x=>x.localName==='id')?.value;
     return {name:el.getAttribute('name')||'',hidden:!!el.getAttribute('state')&&el.getAttribute('state')!=='visible',path:map.get(id)};
   }).filter(x=>x.path);
   if(!sheets.length||sheets.length>256)fail('part');
   const is1904=yes(child(info,'workbookPr')?.getAttribute('date1904'));
   const strings=zip.has(sst)?children(xml(await zip.read(sst),'sst'),'si').map(rich):[];
   const kinds=zip.has(styles)?readStyles(xml(await zip.read(styles),'styleSheet')):[];
   return {sheets,is1904,zip,read:async i=>{
     if(!sheets[i])fail('part');
     return worksheet(xml(await zip.read(sheets[i].path),'worksheet'),strings,kinds,is1904);
   }};
 }
 // Allow merged title rows and irregular footnotes before header selection.
 // Keep the first physical line of multiline cells for review in the source.
 function delimited(input,delimiter=''){
   if(typeof input!=='string'||input.length>4000000)fail('big');
   const s=input.replace(/^\ufeff/,'').replace(/\r\n?/g,'\n');
   if(/[\0\ufffd]/.test(s))fail('encoding');
   if(!delimiter)delimiter=s.slice(0,16000).includes('\t')?'\t':',';
   const rows=[];
   let cells=[],field='',quoted=false,done=false,line=1,start=1,width=0;
   const add=()=>{
     if(field.length>12000||cells.length>=COLS)fail('big');
     cells.push(field.trim());field='';done=false;
   };
   for(let i=0;i<=s.length;i++){
     const c=i===s.length?'\n':s[i];
     if(quoted){
       if(c==='"'&&s[i+1]==='"'){field+='"';i++;}
       else if(c==='"'){quoted=false;done=true;}
       else{field+=c;if(c==='\n')line++;}
     }else if(c==='\n'){
       add();
       if(cells.some(Boolean)){
         width=Math.max(width,cells.length);
         if(rows.length>=ROWS||width*(rows.length+1)>CELLS)fail('big');
         rows.push({line:start,cells});
       }
       line++;start=line;cells=[];
     }else if(c===delimiter)add();
     else if(done){if(c!==' ')fail('csv',line);}
     else if(c==='"'&&!field.trim()){quoted=true;field='';}
     else field+=c;
   }
   if(quoted)fail('csv',start);
   return {rows,bad:new Map(),notes:{},merges:[]};
 }
 function layout(raw,header,fill=true){
   if(!raw.rows[header]||raw.rows.length<=header+1)fail('header');
   const head=raw.rows[header],rest=raw.rows.slice(header+1);
   const width=Math.max(head.cells.length,...rest.map(r=>r.cells.length));
   if(width<2)fail('columns');
   if(width*rest.length>CELLS)fail('big');
   const names=Array.from({length:width},(_,i)=>head.cells[i]||'['+colName(i)+']');
   const rows=rest.map(r=>({line:r.line,values:Array.from({length:width},(_,i)=>r.cells[i]||''),bad:[...(raw.bad.get(r.line)||[])],inherited:[]}));
   let filled=0;
   if(fill){
     const lines=new Map(rows.map(r=>[r.line,r]));
     for(const area of raw.merges){
       const source=lines.get(area.start);
       if(!source||source.bad.includes(area.col))continue;
       for(let k=area.start+1;k<=area.end;k++){
         const row=lines.get(k);
         if(row&&!row.values[area.col]){
           row.values[area.col]=source.values[area.col];row.inherited.push(area.col);filled++;
         }
       }
     }
   }
   return {names,rows,headerLine:head.line,notes:{...raw.notes,filled}};
 }
 return {fail,decode,archive,colName,address,serial,numberKind,workbook,delimited,layout,xml};
})();
if(typeof module!=='undefined')module.exports=ExamSheet;
