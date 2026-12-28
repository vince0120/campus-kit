'use strict';
const NotesSheet=(()=>{
 const check=(value,code='draft')=>{if(!value)throw Error(code);};
 const t=(en,zh,english)=>en?english:zh;
 const plain=s=>typeof s==='string'&&!/[\0\u0001-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/.test(s);
 const clean=s=>s.replace(/\r\n?/g,'\n');
 function initial(slides,mode='text'){
   return {items:slides.map(v=>({include:!v.hidden,note:v.note,memo:'',star:false})),
    title:'',paper:'A4',per:3,lines:2,content:'both',mode};
 }
 const included=state=>state.items.flatMap((x,i)=>x.include?[i]:[]);
 const noteOn=state=>state.content==='both'||state.content==='note';
 const memoOn=state=>state.content==='both'||state.content==='memo';
 function valid(slides,s){
   check(s&&['both','note','memo','blank'].includes(s.content)&&['text','image'].includes(s.mode));
   check(['A4','Letter'].includes(s.paper)&&[2,3].includes(s.per)&&[0,2,4].includes(s.lines));
   check(plain(s.title)&&s.title.length<=100&&Array.isArray(s.items)&&s.items.length===slides.length);
   let n=0;
   for(const x of s.items){
     check(x&&typeof x.include==='boolean'&&typeof x.star==='boolean'&&plain(x.note)&&plain(x.memo));
     check(x.note.length<=64000&&x.memo.length<=16000,'size');
     n+=x.note.length+x.memo.length;
   }
   check(n<=3200000,'size');
   return s;
 }
 // Only edits are saved. Original files have to be selected again and
 // matched by their SHA-256 digests. Hidden slides need a new opt-in.
 function serialize(source,state,map,focus){
   valid(source.slides,state);
   const settings={...state};delete settings.items;
   const edits=state.items.map((x,i)=>({
     include:x.include,star:x.star,memo:x.memo,...(x.note===source.slides[i].note?{}:{note:x.note})
   }));
   const raw=JSON.stringify({format:'CampusKit/SlideNotes',version:1,fingerprint:source.fingerprint,settings,edits,map,focus});
   check(raw.length<=8000000,'size');
   return raw;
 }
 function restore(text,source,matcher){
   check(text.length<=8000000,'size');
   let data;try{data=JSON.parse(text);}catch{throw Error('draft');}
   check(data?.format==='CampusKit/SlideNotes'&&data.version===1);
   const {fingerprint,slides,info}=source;
   check(typeof fingerprint==='string'&&fingerprint&&data.fingerprint===fingerprint,'fingerprint');
   const {settings,edits,map,focus}=data;
   check(settings&&Array.isArray(edits)&&edits.length===slides.length&&Number.isInteger(focus)&&slides[focus]);
   const state=initial(slides);
   for(const k of ['title','paper','per','lines','content','mode'])state[k]=settings[k];
   state.items=edits.map((x,i)=>{
     check(x&&typeof x.include==='boolean');
     return {note:Object.hasOwn(x,'note')?x.note:slides[i].note,memo:x.memo,include:x.include&&!slides[i].hidden,star:x.star};
   });
   valid(slides,state);
   if(info){
     matcher.checkMap(map,slides.length,info.m);
     check(map.every((x,i)=>x.manual||x.j===-1||x.j===info.rows[i].j));
   }else check(Array.isArray(map)&&!map.length);
   check(state.mode!=='image'||source.hasImages);
   return {state,focus,map:map.map(({j,manual})=>({j,manual}))};
 }
 function dimensions(state,measure){
   const [w,h]=state.paper==='Letter'?[612,792]:[595.3,841.9];
   const width=w-82,height=h-84;
   const split=state.per===3 ? .412 : .455;
   const left=Math.round(width*split),right=width-left;
   const lines=state.title&&measure?wrap(state.title,width*.55,measure).length:1;
   const slot=Math.floor((height-73-29*Math.max(0,lines-1))/state.per);
   check(slot>120,'title');
   return {w,h,width,height,left,right,slot,
     capacity:Math.floor((slot-25)/16),picture:{w:left-19,h:slot-48}};
 }
 function wrap(s,max,measure){
   // Break long paragraphs by grapheme, preferring a recent word boundary.
   // Concatenation of fragments is lossless, including spaces and soft breaks.
   const out=[];
   const cut=typeof Intl.Segmenter==='function'?new Intl.Segmenter(undefined,{granularity:'grapheme'}):null;
   for(const [i,line] of clean(s).split('\n').entries()){
     if(i)out[out.length-1]+='\n';
     const parts=cut?Array.from(cut.segment(line),x=>x.segment):Array.from(line);
     let start=0;
     if(!parts.length)out.push('');
     while(start<parts.length){
       let last=-1,end=start;
       for(;end<parts.length;end++){
         const x=parts[end];
         if(end>start&&measure(parts.slice(start,end+1).join(''))>max)break;
         if(/[\s.,。?!，。！？;；、]/u.test(x))last=end+1;
         if(end-start>=100){end++;break;}
       }
       if(end<parts.length&&last>start+.58*(end-start))end=last;
       out.push(parts.slice(start,end).join(''));
       start=end;
     }
   }
   return out;
 }
 function build(slides,state,assets,en,measure){
   valid(slides,state);
   const dims=dimensions(state,measure),{left,right,capacity}=dims;
   const parts=[],photos=state.mode==='image';
   const rules=state.content==='blank'?Math.max(4,state.lines):state.lines;
   for(const [i,item] of state.items.entries()){
     if(!item.include)continue;
     const s=slides[i],image=photos&&assets?.get(i)||null;
     const title=s.title||t(en,'第 '+s.num+' 张','Slide '+s.num);
     const first=image?'':s.text||title;
     const side=first?wrap(first,(left-18)*.91,measure):[];
     const content=[];
     if(noteOn(state)&&item.note.trim())content.push({role:'note',text:item.note});
     if(memoOn(state)&&item.memo.trim())content.push({role:'memo',text:item.memo});
     const blocks=content.map(o=>({...o,lines:wrap(o.text,(right-18)*.91,measure)}));
     let part=0;
     do{
       const text=side.splice(0,capacity-2).join('');
       const entries=[];
       let room=capacity;
       while(room>1&&blocks.length){
         const b=blocks[0];
         const label=b.role==='memo'?t(en,'我的笔记','My notes'):t(en,'讲者备注','Speaker notes');
         const lines=b.lines.splice(0,room-1);
         const value=lines.join('');
         entries.push({role:b.role,text:value,label});
         room-=1+lines.length;
         if(!b.lines.length)blocks.shift();
       }
       const space=blocks.length?0:Math.min(rules,Math.max(0,Math.floor((room-1)*.78)));
       const picture=!part?image:null;
       const label=t(en,'第 '+s.num+' 张','Slide '+s.num)+(s.hidden?t(en,'（隐藏）',' (hidden)'):'')+
          (part?t(en,'，续 '+part,', continued '+part):'');
       parts.push({index:i,num:s.num,title,label,text,entries,part,picture,space});
       part++;
       check(parts.length<=900,'pages');
     }while(blocks.length||side.length);
   }
   check(parts.length,'none');
   const sheets=[];
   for(let i=0;i<parts.length;i+=state.per)sheets.push(parts.slice(i,i+state.per));
   return {sheets,dims,title:state.title.trim()||t(en,'课件讲义','Lecture handout'),
     left:t(en,'课件','Slides'),right:state.content==='blank'?t(en,'留白','Writing space'):t(en,'笔记','Notes')};
 }
 const escape=value=>value.replace(/[\\\x60*_{}\[\]()<>#+.!|~&$-]/g,c=>'\\'+c);
 function markdown(slides,state,en){
   valid(slides,state);check(included(state).length,'none');
   const lines=['# '+escape(state.title.trim()||t(en,'课件讲义','Lecture handout')),''];
   for(const i of included(state)){
     const s=slides[i],it=state.items[i];
     const label=t(en,'第 '+s.num+' 张','Slide '+s.num)+(s.hidden?t(en,'（隐藏）',' (hidden)'):'');
     lines.push('## '+label+(s.title?'  '+escape(s.title):''),'');
     if(s.text&&s.text!==s.title)lines.push(escape(s.text).replaceAll('\n','  \n'),'');
     if(noteOn(state)&&it.note.trim())lines.push('### '+t(en,'讲者备注','Speaker notes'),'',escape(it.note).replaceAll('\n','  \n'),'');
     if(memoOn(state)&&it.memo.trim())lines.push('### '+t(en,'我的笔记','My notes'),'',escape(it.memo).replaceAll('\n','  \n'),'');
   }
   return lines.join('\n');
 }
 return {initial,included,noteOn,memoOn,valid,serialize,restore,dimensions,wrap,build,markdown};
})();
if(typeof module!=='undefined')module.exports=NotesSheet;
