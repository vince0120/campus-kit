'use strict';
// Write only a new in-memory v11 exchange database, never an existing collection.
// Plain text and a small allowlist of locally encoded images are the only fields.
const CardPackage=(()=>{
 const enc=new TextEncoder();
 const zip=typeof module==='undefined'?Packet:require('../collect/zip.js');
 const sql=[
  'CREATE TABLE col(id integer primary key,crt integer,mod integer,scm integer,ver integer,dty integer,usn integer,ls integer,conf text,models text,decks text,dconf text,tags text)',
  'CREATE TABLE notes(id integer primary key,guid text,mid integer,mod integer,usn integer,tags text,flds text,sfld integer,csum integer,flags integer,data text)',
  'CREATE TABLE cards(id integer primary key,nid integer,did integer,ord integer,mod integer,usn integer,type integer,queue integer,due integer,ivl integer,factor integer,reps integer,lapses integer,left integer,odue integer,odid integer,flags integer,data text)',
  'CREATE TABLE revlog(id integer primary key,cid integer,usn integer,ease integer,ivl integer,lastIvl integer,factor integer,time integer,type integer)',
  'CREATE TABLE graves(usn integer,oid integer,type integer)'
 ];
 const modelId=1759126647321;
 const css='.card{font:21px/1.6 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;color:#163631;background:#fafcfb;text-align:left;padding:12px;overflow-wrap:anywhere}'+
   '.box{max-width:760px;margin:0 auto}.face{white-space:pre-wrap}.solution{color:#066a55;font-weight:600}'+
   '.cite{font-size:15px;margin-top:20px;opacity:.83}#answer{border:0;border-top:1px solid #86ad9d;margin:20px 0}'+
   'img{display:block;max-width:100%;max-height:75vh;height:auto;margin:12px auto;object-fit:contain}'+
   '.nightMode.card,.night_mode.card{color:#f1f6f3;background:#142722}.nightMode .solution,.night_mode .solution{color:#b9f6cb}';
 const question='<div class="box"><div class="face">{{Prompt}}</div></div>';
 const answer='<div class="box"><div class="face">{{Prompt}}</div><hr id="answer"><div class="face solution">{{Solution}}</div>{{#Source}}<div class="cite">{{Source}}</div>{{/Source}}</div>';
 function model(){
   const flds=['Key','Prompt','Solution','Source'].map((name,ord)=>({name,ord,sticky:false,rtl:false,font:'Arial',size:20,media:[]}));
   return {id:modelId,name:'CampusKit · Study cards 1',type:0,mod:1759126647,usn:-1,sortf:1,did:null,css,
     latexPre:'',latexPost:'',latexsvg:false,req:[[0,'any',[1]]],flds,
     tmpls:[{name:'Recall',ord:0,qfmt:question,afmt:answer,bqfmt:'',bafmt:'',did:null}]};
 }
 function deck(id,name,mod){
   return {id,name,mod,usn:-1,dyn:0,conf:1,desc:'',collapsed:false,browserCollapsed:false,extendNew:0,extendRev:0,
     lrnToday:[0,0],revToday:[0,0],newToday:[0,0],timeToday:[0,0]};
 }
 const deckName=v=>String(v??'').normalize('NFC').trim().replace(/[ \t]+/g,' ');
 const validName=v=>!!v&&v===deckName(v)&&v.length<=96&&!/[\p{Cc}\p{Cs}\u202a-\u202e\u2066-\u2069<>"'&\[\]{}:]/u.test(v)&&!/^default$/i.test(v);
 const identity=r=>r.id?['id',r.id]:['prompt',r.front];
 const validTag=t=>t.length<=80&&/^[\p{L}\p{M}\p{N}_.+#/-]+(?:::[\p{L}\p{M}\p{N}_.+#/-]+)*$/u.test(t);
 const clean=v=>String(v??'').replace(/\r\n?/g,'\n').replace(/[\x00-\x09\x0b-\x1f\x7f]/g,' ').normalize('NFC');
 const escape=v=>clean(v).replace(/[&<>"'\[\]{}]/g,c=>'&#'+c.codePointAt(0)+';').replace(/\n/g,'<br>');
 function field(text,image){
   if(image&&!/^ck_[0-9a-f]{40}\.(jpg|png)$/.test(image))throw Error('media');
   return escape(text)+(image?'<img src="'+image+'">':'');
 }
 function digest(data,algorithm='SHA-256'){
   if(!globalThis.crypto?.subtle)throw Error('digest');
   return crypto.subtle.digest(algorithm,typeof data==='string'?enc.encode(data):data).then(v=>new Uint8Array(v));
 }
 const hex=bytes=>Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('');
 async function key(namespace,row){
   // Separate fields avoid ambiguous joins. A stable ID lets students edit
   // the prompt; otherwise the prompt text contributes to identity.
   const hash=await digest(JSON.stringify(['CampusKit/Stack',namespace,...identity(row)]));
   const uid='ck_'+hex(hash.slice(0,16));
   // Anki's csum is the first 32 bits of SHA-1 of the plain first field.
   const sum=await digest(uid,'SHA-1');
   return {uid,sum:new DataView(sum.buffer).getUint32(0)};
 }
 async function mediaName(data,ext='jpg'){
   if(!['jpg','png'].includes(ext))throw Error('media');
   return 'ck_'+hex((await digest(data)).slice(0,20))+'.'+ext;
 }
 async function database(sqlite,namespace,name,rows,now){
   const mod=Math.floor(now/1000);
   const dh=await digest(JSON.stringify(['deck',namespace]));
   const did=1300000000000+parseInt(hex(dh.slice(0,5)),16)%400000000000;
   const all=await Promise.all(rows.map(row=>key(namespace,row)));
   if(new Set(all.map(x=>x.uid)).size!==rows.length)throw Error('duplicate');
   const db=new sqlite.Database();
   try{
     db.run('BEGIN');
     for(const table of sql)db.run(table);
     for(const [table,cols] of [['cards','nid'],['cards','did,queue,due'],['notes','csum'],['notes','usn'],['cards','usn'],['revlog','usn'],['revlog','cid']])
       db.run('CREATE INDEX ck_'+table+'_'+cols.split(',')[0]+' ON '+table+'('+cols+')');
     const decks={1:deck(1,'Default',0),[did]:deck(did,name,mod)};
     const c={curDeck:did,activeDecks:[did],curModel:modelId,nextPos:rows.length+1};
     db.run('INSERT INTO col VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)',[1,mod-mod%86400,now,now,11,0,0,0,
        JSON.stringify(c),JSON.stringify({[modelId]:model()}),JSON.stringify(decks),'{}','{}']);
     const notes=db.prepare('INSERT INTO notes VALUES(?,?,?,?,-1,?,?,?,?,0,?)');
     const cards=db.prepare('INSERT INTO cards VALUES(?,?,?,0,?,-1,0,0,?,0,0,0,0,0,0,0,0,?)');
     try{
       rows.forEach((r,i)=>{
         const {uid,sum}=all[i];
         const tags=r.tags.length?' '+r.tags.map(clean).join(' ')+' ':'';
         const values=[uid,field(r.front,r.frontImage),field(r.back,r.backImage),escape(r.source)].join('\x1f');
         const id=now-rows.length+i;
         notes.run([id,uid,modelId,mod,tags,values,clean(r.front).replace(/\n/g,' '),sum,'']);
         cards.run([id,id,did,mod,i+1,'{}']);
       });
     }finally{notes.free();cards.free();}
     db.run('COMMIT');
     const out=db.export();
     if(out.length>32*1024*1024)throw Error('size');
     return out;
   }finally{db.close();}
 }
 async function archive({sqlite,namespace,name,rows,media,now=Date.now(),progress}){
   if(!rows.length||rows.length>2000)throw Error('rows');
   if(!validName(name)||namespace!==name)throw Error('name');
   let length=0;
   for(const row of rows){
     if(!(row.front||row.frontImage&&row.id)||!(row.back||row.backImage))throw Error('fields');
     if(!Array.isArray(row.tags)||row.tags.length>40||!row.tags.every(validTag))throw Error('tag');
     for(const text of [row.id,row.front,row.back,row.source,...row.tags]){
       if(typeof text!=='string'||text.length>12000||text!==clean(text).trim())throw Error('fields');
       if((length+=text.length)>2400000)throw Error('size');
     }
   }
   const db=await database(sqlite,namespace,name,rows,now);
   const entries=[],index={};
   const ids=new Set(rows.flatMap(r=>[r.frontImage,r.backImage]).filter(Boolean));
   if(ids.size>1900)throw Error('size');
   let total=0;
   for(const img of ids){
     const data=media.get(img);
     if(!data?.size)throw Error('media');
     if((total+=data.size)>80*1048576)throw Error('size');
     const n=String(entries.length);index[n]=img;entries.push({name:n,file:data});
   }
   return zip.archive([{name:'collection.anki2',file:new Blob([db])},
    {name:'media',file:new Blob([JSON.stringify(index)])},...entries],progress);
 }
 return {escape,clean,validName,deckName,identity,validTag,mediaName,key,database,archive};
})();
if(typeof module!=='undefined')module.exports=CardPackage;
