'use strict';
// Keep source offsets: never render or execute the submitted Markdown or HTML.
const ShelfParse=((syntax)=>{
 const MAX=256*1024,ROWS=900;
 const check=(v,code)=>{if(!v)throw Object.assign(Error(code),{code});};
 const word=(x)=>x.trim().replace(/\s+/g,' ').toLowerCase();
 const names={amp:'&',lt:'<',gt:'>',quot:'"',apos:"'",nbsp:'\u00a0',sol:'/',period:'.',colon:':',num:'#',percnt:'%'};
 const entities=s=>s.replace(/&(#(?:x[0-9a-f]{1,6}|[0-9]{1,7})|[a-z]{2,20});/ig,(all,key)=>{
   if(key[0]!=='#')return Object.hasOwn(names,key)?names[key]:all;
   const n=key[1]?.toLowerCase()==='x'?parseInt(key.slice(2),16):Number(key.slice(1));
   return n>=1&&n<=0x10ffff&&!(n>=0xd800&&n<=0xdfff)?String.fromCodePoint(n):all;
 });
 const unescape=s=>entities(s.replace(/\\([!-/:-@[-`{-~])/g,'$1'));
 function linesOf(s){
   const starts=[0];
   for(let i=0;i<s.length;i++)if(s[i]==='\n')starts.push(i+1);
   return i=>{
     let a=0,b=starts.length;
     while(b-a>1){const m=(a+b)>>1;if(starts[m]<=i)a=m;else b=m;}
     return a+1;
   };
 }
 function markup(input,base,targets,anchors,line,slugs){
   // Only take literal attributes. Never assign untrusted HTML to a DOM element.
   const token=/<!--[\s\S]*?-->|<(script|style|pre|code|textarea|xmp)\b[^>]*>[\s\S]*?(?:<\/\1\s*>|$)|<([a-z][\w-]*)\b((?:[^<>"']|"[^"]*"|'[^']*')*)>/ig;
   const lower=input.replace(/[A-Z]/g,c=>c.toLowerCase());
   for(const m of input.matchAll(token)){
     if(!m[2])continue;
     const tag=m[2].toLowerCase(),isImage=tag==='img',seen=new Set();
     check(anchors.length<=2000&&targets.length<=ROWS,'items');
     if(/^h[1-6]$/.test(tag)){
       const start=m.index+m[0].length;
       const end=lower.indexOf('</'+tag+'>',start);
       if(end>=start){
         const title=entities(input.slice(start,end).replace(/<[^>]*>/g,'')).replace(/\r/g,'');
         const id=slugs.slug(title);
         if(id)anchors.push({id,title:title.trim(),line:line(base+m.index)});
       }
     }
     const pattern=/\s([^\s"'<>\/=]+)(?:\s*=\s*("([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;
     for(const attr of m[3].matchAll(pattern)){
       const key=attr[1].toLowerCase();if(!attr[2]||seen.has(key))continue;
       seen.add(key);
       const raw=attr[3]??attr[4]??attr[5],quote=attr[5]===undefined?1:0;
       const from=base+m.index+1+m[2].length+attr.index+attr[0].length-quote-raw.length;
       const value=entities(raw);
       if(key==='id'||(tag==='a'&&key==='name')){
         if(value)anchors.push({id:value,title:value,line:line(from),custom:true});
       }else if((isImage&&key==='src')||(tag==='a'&&key==='href')){
         targets.push({from,to:from+raw.length,value,kind:isImage?'image':'link',style:'html',label:'<'+tag+'>',uses:[line(from)]});
       }
     }
   }
 }
 function heading(node,s){
   const hide=[];
   node.cursor().iterate(({name,from,to})=>{
     if(/^(?:Image|HTMLTag|Comment|LinkLabel|LinkTitle|.+Mark)$/.test(name)){
       hide.push({from,to});return false;
     }
     if(name==='URL'&&s[from-1]!=='<')hide.push({from,to});
   });
   let start=node.from,label='';
   for(const part of hide){label+=s.slice(start,part.from);start=part.to;}
   return unescape(label+s.slice(start,node.to)).trim().replace(/\r?\n/g,' ');
 }
 function parse(s){
   check(typeof s==='string'&&s.length<=MAX&&s.split('\n').every(v=>v.length<=8192),'size');
   check(!s.includes('\0')&&!/\r(?!\n)/.test(s),'encoding');
   const line=linesOf(s),text=node=>s.slice(node.from,node.to);
   const tree=syntax.parser.parse(s),definitions=new Map(),nodes=[],anchors=[],targets=[];
   const slugs=new syntax.Slugger();
   const span=(n,style='inline')=>{
     const pad=s[n.from]==='<'&&s[n.to-1]==='>'?1:0,from=n.from+pad,to=n.to-pad;
     return {from,to,value:unescape(s.slice(from,to)),style};
   };
   tree.iterate({enter(ref){
     const {name,from,to}=ref,node=ref.node;
     if(name==='LinkReference'){
       const key=node.getChild('LinkLabel'),url=node.getChild('URL');
       if(key&&url&&!definitions.has(word(text(key))))definitions.set(word(text(key)),span(url,'definition'));
       return false;
     }
     if(name==='HTMLTag'||name==='HTMLBlock'){
       markup(text(node),from,targets,anchors,line,slugs);return false;
     }
     if(/^(ATX|Setext)Heading\d$/.test(name)){
       const title=heading(node,s),id=slugs.slug(title);
       if(id)anchors.push({id,title,line:line(from)});
     }
     if(name==='Link'||name==='Image')nodes.push(node);
     if(name==='URL'&&!['Link','Image','LinkReference'].includes(node.parent?.name)){
       const raw=text(node),value=/^[^:/\s]+@[^:/\s]+$/.test(raw)?'mailto:'+raw:raw;
       targets.push({from,to,value,kind:'link',style:'auto',label:'',uses:[line(from)]});
     }
     check(targets.length<=ROWS&&nodes.length<=ROWS*3&&anchors.length<=2000,'items');
   }});
   const shared=new Map();
   for(const node of nodes){
     const ref=node.getChild('LinkLabel'),marks=node.getChildren('LinkMark');
     if(marks.length<2)continue;
     const url=node.getChildren('URL').find(x=>x.from>=marks[1].to);
     const pos=node.from,at=line(pos),label=s.slice(marks[0].to,marks[1].from);
     const kind=node.name==='Image'?'image':'link';
     const push=part=>targets.push({...part,label,kind,uses:[at]});
     if(url){push(span(url));continue;}
     if(marks.length>=4){push({from:marks[2].to,to:marks.at(-1).from,value:'',style:'inline'});continue;}
     if(!ref&&s[node.to]==='('){
       // Common mistake: a literal space in an otherwise simple destination.
       const m=/^\( *([^()<>\r\n"]{1,900}?) *\)/.exec(s.slice(node.to,node.to+908));
       if(m&&m[1].includes(' ')){
         const begin=node.to+m[0].indexOf(m[1]);
         push({from:begin,to:begin+m[1].length,value:unescape(m[1]),style:'space'});
       }else push({from:pos,to:node.to,value:text(node),style:'syntax'});
       continue;
     }
     const key=word(ref&&text(ref)!=='[]'?text(ref):'['+label+']'),part=definitions.get(key);
     if(part){
       if(shared.has(part.from)){
         const target=shared.get(part.from);target.uses.push(at);
         if(kind==='image')target.kind='image';
       }else{
         const row={...part,label,kind,uses:[at]};
         targets.push(row);shared.set(part.from,row);
       }
     }else if(ref||kind==='image'){
       push({from:pos,to:node.to,value:ref?text(ref):text(node),style:'undefined'});
     }
   }
   check(targets.length<=ROWS&&anchors.length<=2000,'items');
   targets.sort((a,b)=>a.from-b.from||a.to-b.to);
   for(const row of targets){
     row.raw=s.slice(row.from,row.to);row.line=line(row.from);
   }
   return {anchors,targets};
 }
 return {parse,linesOf,check,MAX,ROWS};
})(typeof module!=='undefined'?require('./vendor/syntax'):ShelfSyntax);
if(typeof module!=='undefined')module.exports=ShelfParse;
