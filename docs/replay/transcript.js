'use strict';
const Transcript=(()=>{
  const two=n=>String(n).padStart(2,'0');
  function parseTime(s){
    const match=/^(?:(\d{1,3}):)?(\d{1,2}):(\d{2})(?:[,.](\d{1,3}))?$/.exec(s);
    if(!match || Number(match[2])>59||Number(match[3])>59)throw Error('时间码格式无效');
    return ((Number(match[1]||0)*60+Number(match[2]))*60+Number(match[3]))*1000+Number((match[4]||'').padEnd(3,'0'));
  }
  function clock(ms,fraction=false){
    const t=Math.floor(ms/1000);
    return (t>=3600?two(Math.floor(t/3600))+':':'')+two(Math.floor(t/60)%60)+':'+two(t%60)+(fraction?'.'+String(ms%1000).padStart(3,'0'):'');
  }
  function textOf(lines){
    return lines.join(' ').replace(/<\/?(?:i|b|u|c|v|ruby|rt|lang|font)(?:[ .][^<>]*)?>|<\d{1,2}:[\d:.]+>/gi,'')
      .replace(/&(amp|lt|gt|nbsp|quot|apos);/g,(_,k)=>({amp:'&',lt:'<',gt:'>',nbsp:' ',quot:'"',apos:"'"}[k]))
      .replace(/\s+/g,' ').trim();
  }
  function parse(data){
    if(typeof data!=='string'||data.length>3000000)throw Error('请使用不超过 3 MB 的 UTF-8 字幕文件');
    const lines=data.replace(/^\ufeff/,'').replace(/\r\n?/g,'\n').split('\n').map(x=>x.trim());
    if (data.includes('\u0000')||data.includes('\ufffd'))throw Error('文件编码异常，请转为 UTF-8 再试');
    const cues=[];
    let ignored=0;
    if(data.includes('-->')){
      let i=0;
      while(i<lines.length) {
        const line=lines[i++];
        if(/^(?:NOTE|STYLE|REGION)(?:\s|$)/.test(line)){while(i<lines.length&&lines[i])i++;continue;}
        if(!line.includes('-->'))continue;
        const m=/^([\d:,.]+)\s*-->\s*([\d:,.]+)(?:\s+.*)?$/.exec(line);
        const content=[];
        while(i<lines.length && lines[i] && !lines[i].includes('-->')) {
          if(/^\d+$/.test(lines[i])&&lines[i+1]?.includes('-->')&&content.length)break;
          content.push(lines[i++]);
        }
        try{
          if(!m)throw Error();
          const a=parseTime(m[1]),b=parseTime(m[2]),text=textOf(content);
          if(b<=a||!text)throw Error();
          cues.push({a,b,text});
        }catch{ignored++;}
      }
    }else{
      for(const line of lines){
        if(!line)continue;
        const match=/^[【[(（]?\s*((?:\d{1,3}:)?\d{1,2}:\d{2}(?:[,.]\d{1,3})?)\s*[】\])）]?\s*(?:[-–]\s*)?(.+)$/.exec(line);
        try{
          if(!match||!match[2].trim())throw Error();
          cues.push({a:parseTime(match[1]),b:null,text:textOf([match[2]])});
        } catch{ignored++;}
      }
    }
    if(!cues.length)throw Error('没有读到有效时间码。支持 SRT、WebVTT 或每行以 [分:秒] 开头的文本。');
    cues.sort((x,y)=>x.a-y.a);
    let estimated=false;
    cues.forEach((cue,i)=>{
      if(cue.b!=null)return;
      estimated=true;
      const next=cues[i+1]?.a;
      cue.b=next>cue.a?Math.min(cue.a+30000,next):cue.a+6000;
    });
    validateCues(cues);
    return {cues,ignored,estimated};
  }
  function validateCues(cues){
    if(!Array.isArray(cues)||!cues.length||cues.length>30000)throw Error('每份字幕支持 1–30000 条');
    let len=0,prev=0;
    for (const x of cues) {
      if(!x || !Number.isSafeInteger(x.a)||!Number.isSafeInteger(x.b)||x.a<prev||x.b<=x.a||x.b>3600000000||
         typeof x.text!=='string'||!x.text.trim()||x.text.length>6000)throw Error('字幕内容或时间码异常，单条最长 6000 字');
      prev=x.a;len+=x.text.length;
    }
    if(len>3000000)throw Error('字幕文本超过上限');
  }
  function normalized(s) {
    return s.normalize('NFKC').toLowerCase().replace(/[\s\p{P}\u200b]/gu,'');
  }
  function index(cues){
    const starts=[],parts=[];
    let n=0;
    cues.forEach((c,i)=>{
      if (i>0&&c.a-cues[i-1].b>10000){parts.push('\0');n++;}
      starts.push(n);
      const text=normalized(c.text);
      parts.push(text);n+=text.length;
    });
    return {starts,all:parts.join('')};
  }
  function locate(starts,n){
    let l=0,r=starts.length;
    while(l<r){
      const m=Math.floor((l+r)/2);
      if(starts[m]<=n)l=m+1;else r=m;
    }
    return l-1;
  }
  function find(idx,needle) {
    if(!needle.trim())return idx.starts.map((_,i)=>({first:i,last:i}));
    const key=normalized(needle).replaceAll('\0','');
    if(!key)return [];
    let pos=-1;
    const out=[];
    while((pos=idx.all.indexOf(key,pos+1))!==-1){
      const first=locate(idx.starts,pos),last=locate(idx.starts,pos+key.length-1);
      if(out.at(-1)?.first!==first || out.at(-1)?.last!==last)out.push({first,last});
    }
    return out;
  }
  function excerpt(cues,first,last){
    if(!Number.isInteger(first)||!Number.isInteger(last)||first<0||last<first||last>=cues.length)throw Error('片段位置无效');
    const selected=cues.slice(first,last+1);
    return {a:selected[0].a,b:selected.reduce((end,c)=>Math.max(end,c.b),0),
        text:selected.map(c=>c.text).join(' ').replace(/(?<=\p{Script=Han}) (?=\p{Script=Han})/gu,'')};
  }
  function cloze(text,answer) {
    const target=normalized(answer.trim());
    if(!target)throw Error('请先选择想遮住的词');
    const map=[],normalizedChars=[];
    let offset=0;
    for (const c of text){
      const key=normalized(c);
      for(let i=0;i<key.length;i++)map.push([offset,offset+c.length]);
      normalizedChars.push(key);offset+=c.length;
    }
    const joined=normalizedChars.join('');
    let pos=0,at=0,front='';
    while((pos=joined.indexOf(target,pos))!==-1) {
      front+=text.slice(at,map[pos][0])+'［　？　］';pos+=target.length;at=map[pos-1][1];
    }
    if(!at)throw Error('在选中片段里没找到这个词');
    front+=text.slice(at);
    if (!normalized(front.replaceAll('［　？　］','')))throw Error('片段太短，请多选一句作为上下文');
    return {front,back:answer.trim()};
  }
  function clip(cue,offsetSec,leadSec,durationSec){
    const a=Math.max(0,cue.a/1000+offsetSec-leadSec);
    const b=Math.min(durationSec,cue.b/1000+offsetSec+0.35);
    if(!Number.isFinite(a)||!Number.isFinite(b)||cue.a/1000+offsetSec>=durationSec||b<=a)throw Error('时间超出媒体范围，请检查文件和时间偏移');
    return {a,b};
  }
  function validateCard(c,len) {
    if(!c||!Number.isInteger(c.first)||!Number.isInteger(c.last)||c.first<0||c.last<c.first||c.last>=len||c.last-c.first>100)throw Error('卡片关联的原文范围无效');
    if(typeof c.front!=='string'||typeof c.back!=='string'||!c.front.trim()||!c.back.trim()||c.front.length>1200||c.back.length>3000)throw Error('请填写问题与答案，分别不超过 1200 和 3000 字');
  }
  function restore(raw) {
    if(typeof raw!=='string'||raw.length>16000000)throw Error('项目文件过大');
    let x;
    try{x=JSON.parse(raw);}catch{throw Error('文件不是有效的回听卡项目');}
    if(x?.format!=='campus-replay-1'||typeof x.title!=='string'||!x.title.trim()||x.title.length>80||
      !Array.isArray(x.cards)||x.cards.length>500||!Number.isFinite(x.offset)||Math.abs(x.offset)>3600)throw Error('项目格式或版本不受支持');
    validateCues(x.cues);
    x.cards.forEach(c=>validateCard(c,x.cues.length));
    return {title:x.title,cues:x.cues.map(({a,b,text})=>({a,b,text})),
      cards:x.cards.map(({first,last,front,back,known})=>({first,last,front,back,known:!!known})),offset:x.offset};
  }
  function project({title,cues,cards,offset}){
    const s=JSON.stringify({format:'campus-replay-1',title,cues,cards,offset});
    restore(s);return s;
  }
  const compact=s=>s.replace(/\s+/g,' ').trim();
  const markdown=s=>compact(s).replace(/[\\*_[\]<>#`|]/g,'\\$&');
  function source(cues,c) {
    const x=excerpt(cues,c.first,c.last);
    return clock(x.a,true)+'–'+clock(x.b,true);
  }
  function notes({title,cues,cards,offset=0}) {
    return ['# '+markdown(title),'','字幕时间码，媒体偏移 '+offset+' 秒。','',...cards.flatMap((c,i)=>[
      '## '+(i+1)+'. '+markdown(c.front),'',markdown(c.back),'',
      '> '+source(cues,c)+'　'+markdown(excerpt(cues,c.first,c.last).text),''
    ])].join('\n');
  }
  function field(s){
    const text=compact(s);
    return /["\t]/.test(text)||text.startsWith('#')?'"'+text.replace(/"/g,'""')+'"':text;
  }
  function anki({title,cues,cards}) {
    const unique=new Set();
    return ['#separator:Tab','#html:false',...cards.map(c=>{
      const front=field(c.front);
      if (unique.has(front)) throw Error('有重复的问题，请改成可区分的题目再导出 Anki');
      unique.add(front);
      return front+'\t'+field(c.back+'　〔'+title+' · '+source(cues,c)+'〕');
    }),''].join('\n');
  }
  return {parseTime,clock,parse,normalized,index,find,excerpt,cloze,clip,validateCard,restore,project,notes,anki};
})();
if (typeof module!=='undefined')module.exports=Transcript;
