'use strict';
// The only comparison input is text. Never navigate, fetch, or instantiate
// imported elements. A detached HTML template gives us inert text and links.
const NoticeRead=(()=>{
 const size=120000,lines=900,htmlSize=2000000;
 function check(ok,k='limit'){if(!ok)throw Error(k);}
 function checkText(raw){
   check(typeof raw==='string'&&raw.length<=size);
   const text=raw.replace(/^\uFEFF/,'').replace(/\r\n?|\u2028|\u2029/g,'\n');
   check(!/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F-\u009F\ud800-\udfff]/u.test(text),'encoded');
   return text;
 }
 function scan(raw,bySentence=false){
   const text=checkText(raw),rows=[];
   let invisible=false;
   const dupe=new Map();
   text.split('\n').forEach((line,i)=>{
     const sections=bySentence?line.split(/(?<=[。！？；])|(?<=[.!?;])(?=\s)/u):[line];
     for(const [j,piece] of sections.entries()){
       const value=piece.trim();
       if(!value)continue;
       if(/[\u200B\u202a-\u202e\u2066-\u2069\ufeff]/u.test(value))invisible=true;
       check(rows.length<lines,'rows');
       const index=rows.length;
       const row={i:index,n:i+1,k:j+1,value,key:value.normalize('NFC')};
       rows.push(row);
       dupe.set(row.key,(dupe.get(row.key)||0)+1);
     }
   });
   for(const row of rows)row.copies=dupe.get(row.key);
   return {rows,text,invisible};
 }
 const blocks=new Set('address article aside blockquote caption dd div dl dt fieldset figcaption figure footer form h1 h2 h3 h4 h5 h6 header hr li main nav ol p pre section table tr ul'.split(' '));
 const omit=new Set('audio canvas embed iframe noscript object script style svg template video head title link base meta input button textarea select'.split(' '));
 function html(raw){
   check(typeof raw==='string'&&raw.length<=htmlSize,'html');
   const template=document.createElement('template');
   template.innerHTML=raw;
   const out=[];
   let nodes=0,links=0,images=0,ignored=0;
   function visit(node,level,pre=false){
     check(++nodes<=40000&&level<=96,'html');
     if(node.nodeType===3){
       const s=node.nodeValue.replace(/\u00a0/g,' ');
       out.push(pre?s:s.replace(/[ \n\r\t\f]+/g,' '));
       return;
     }
     if(node.nodeType!==1)return;
     const tag=node.localName;
     if(omit.has(tag)||node.hasAttribute('hidden')||node.getAttribute('aria-hidden')==='true'){
       ignored++;return;
     }
     if(tag==='img'){
       images++;
       const label=node.getAttribute('alt')?.trim();
       if(label)out.push('['+label+']');
       return;
     }
     if(tag==='br'){out.push('\n');return;}
     const breaks=blocks.has(tag);
     if(breaks)out.push('\n');
     const start=out.length;
     for(const child of node.childNodes)visit(child,level+1,pre||tag==='pre');
     if(tag==='a'){
       const href=node.getAttribute('href')?.trim();
       if(href&&!/^(#|(?:javascript|vbscript|data|file|blob):)/i.test(href)){
         // getAttribute retains the literal target, including relative links.
         if(href.length<=4096&&!/[\u0000-\u001f\u007f]/u.test(href)){
           links++;
           if(out.slice(start).join('').trim()!==href)out.push(' ⟨'+href+'⟩');
         }else ignored++;
       }else if(href)ignored++;
     }
     if(tag==='td'||tag==='th')out.push('\t');
     if(breaks)out.push('\n');
   }
   for(const n of template.content.childNodes)visit(n,1);
   const text=out.join('').split('\n').map(s=>s.trim()).filter(Boolean).join('\n');
   check(text,'empty');
   return {text:checkText(text),links,images,ignored};
 }
 async function file(f){
   check(f&&f.size>0,'empty');
   check(f.size<=htmlSize,'html');
   let raw;
   try{raw=new TextDecoder('utf-8',{fatal:true}).decode(await f.arrayBuffer());}
   catch{throw Error('encoded');}
   if(/\.html?$/i.test(f.name))return {...html(raw),rich:true};
   check(/\.(txt|md|markdown|csv|tsv|log)$/i.test(f.name),'format');
   return {text:checkText(raw),rich:false};
 }
 // Visible substitutes for invisible directional controls in text previews.
 const visible=s=>s.replace(/[\u200B\u202a-\u202e\u2066-\u2069\ufeff]/gu,
   ch=>'⟦U+'+ch.codePointAt(0).toString(16).toUpperCase().padStart(4,'0')+'⟧');
 return {size,lines,htmlSize,checkText,scan,html,file,visible};
})();
if(typeof module==='object')module.exports=NoticeRead;
