'use strict';
// Runs inside a short-lived worker for a single file. Only plain strings,
// booleans and message fingerprints come back to the review queue.
function campusLetters(createMime){
 const {Mime,plain}=createMime();
 const sanitize=value=>String(value??'').replace(/\r\n?/g,'\n')
   .replace(/[\u0000-\u0008\u000b-\u001f\u007f-\u009f\u200b\u202a-\u202e\u2066-\u2069\ufeff]/gu,'');
 const line=s=>sanitize(s).replace(/\s+/gu,' ').trim();
 const hash=async value=>{
   const bytes=typeof value==='string'?new TextEncoder().encode(value):value;
   const digest=await crypto.subtle.digest('SHA-256',bytes);
   return Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,'0')).join('');
 };
 function trimQuote(value){
   const result=[];
   let quoted=false;
   for(const row of sanitize(value).split('\n')){
     const text=row.trim();
     if(/^(?:>|＞|[-_]{4,}\s*(?:original message|forwarded message|原始邮件|转发邮件)|(?:from|发件人|寄件人)\s*[:：]|begin forwarded message|在.{0,300}(?:写道|寫道)[：:]|on .{0,400}wrote\s*:)/i.test(text)){
       quoted=true;break;
     }
     result.push(row.trimEnd());
   }
   return {body:result.join('\n').replace(/\n{3,}/g,'\n\n').trim(),quoted};
 }
 function identifiers(s){
   const ids=new Set();
   for(const hit of String(s||'').matchAll(/<([^<>\s@]{1,160}@[^<>\s@]{1,200})>/g))ids.add(hit[1]);
   return [...ids];
 }
 async function read(data){
   if(data.byteLength>4194304||!data.byteLength)throw Error('size');
   const msg=await Mime.parse(data,{maxPartCount:120,maxHeadersSize:98304,maxNestingDepth:16,
     forceRfc822Attachments:true,maxRfc822NestingDepth:0});
   const fields=key=>msg.headers.filter(f=>f.key===key).map(f=>f.value);
   if(!['from','date','subject','message-id','to'].some(key=>fields(key).length))throw Error('headers');
   const htmlOnly=!msg.text&&!!msg.html;
   let source=msg.text||'',cut=false;
   if(htmlOnly){
     const match=msg.html.search(/<blockquote\b|<(?:div|section|table)\b[^>]{0,550}?\b(?:gmail_quote|yahoo_quoted|divRplyFwdMsg|moz-cite-prefix)\b/i);
     cut=match>=0;source=plain(cut?msg.html.slice(0,match):msg.html);
   }
   const {body,quoted}=trimQuote(source);
   const idValues=fields('message-id'),ids=identifiers(idValues.join(' '));
   const parents=identifiers([...fields('references'),...fields('in-reply-to')].join(' '));
   const invalid=['subject','date','from','message-id','in-reply-to','references'].some(key=>fields(key).length>1)||
       ids.length>1||parents.length>32;
   const subject=line(msg.subject);
   const dt=/^(?:19|20|21)\d{2}-\d{2}-\d{2}T\d\d:\d\d:\d\d\.\d{3}Z$/.test(msg.date||'')?msg.date:'';
   if(!subject&&!body)throw Error('empty');
   return {
     subject:subject.slice(0,320),body:body.slice(0,6000),
     sender:line(msg.from?.name||'').slice(0,120),date:dt,
     quoted:cut||quoted,clipped:body.length>6000||subject.length>320,invalid,
     forwarded:/^(?:fwd?|转发|轉寄)\s*[:：]/i.test(subject),
     attached:msg.attachments?.length||0,htmlOnly,
     digest:await hash(data),mid:ids.length===1&&!invalid?await hash(ids[0]):'',
     refs:invalid?[]:await Promise.all(parents.map(hash))
   };
 }
 return {read,trimQuote};
}
if(typeof module==='object')module.exports=campusLetters;
