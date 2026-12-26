'use strict';
const Folio=(()=>{
  const norm=s=>s.normalize('NFKC').toLowerCase().replace(/\u00ad|[\s\u200b\u200c\ufeff]/gu,'');
  const edgeKey=s=>norm(s).replace(/\d+/g,'0');
  const pageNo=/^(?:[第\-–—]?\s*\d+\s*(?:页|[-–—]|\/\s*\d+)?|page\s*\d+(?:\s*of\s*\d+)?)$/i;
  function prepare(texts){
    const edges=new Map();
    const parts=texts.map(t=>t.trim().split(/\r?\n/).map(x=>x.trim()).filter(Boolean));
    for(const lines of parts) {
      if(lines.length<2)continue;
      for(const s of new Set([lines[0],lines.at(-1)])){
        const k=edgeKey(s);
        if(k.length<75)edges.set(k,(edges.get(k)||0)+1);
      }
    }
    const threshold=Math.max(3,Math.ceil(texts.length*.6));
    const skip=s=>pageNo.test(s)||(edges.get(edgeKey(s))||0)>=threshold;
    return parts.map((lines,i)=>{
      const raw=lines.join('\n');
      let left=0,right=lines.length;
      if(lines.length>1&&skip(lines[0]))left++;
      if(right-left>1&&skip(lines.at(-1)))right--;
      const body=lines.slice(left,right).join('\n');
      return {n:i+1,raw,full:norm(raw),bridge:norm(body),body,thin:norm(body).length<4};
    });
  }
  function topics(s){
    if(s.length>8000)throw Error('提纲太长，请拆分处理');
    const out=[],seen=new Set();
    for(const line of s.split(/\r?\n/)){
      const aliases=line.split(/[|｜]/).map(x=>x.trim()).filter(x=>norm(x));
      if(!aliases.length)continue;
      if(aliases.length>6||aliases.some(a=>a.length>90))throw Error('一行最多 6 种写法，每个关键词最多 90 字');
      if(seen.has(norm(aliases[0])))continue;
      seen.add(norm(aliases[0]));
      out.push({name:aliases[0],aliases,keys:[...new Set(aliases.map(norm))]});
    }
    if(!out.length)throw Error('请输入要找的知识点，每行一个');
    if(out.length>60)throw Error('一次最多 60 个知识点');
    return out;
  }
  function bridge(a,b,key){
    if(key.length<2||!a.bridge||!b.bridge)return false;
    const start=a.bridge.slice(1-key.length),end=b.bridge.slice(0,key.length-1);
    return (start+end).includes(key);
  }
  function search(docs,topic,trim=true){
    const hits=[];
    for(let id=0;id<docs.length;id++){
      const pages=docs[id].pages;
      for(let i=0;i<pages.length;i++){
        const a=pages[i],b=pages[i+1];
        const key=topic.keys.find(k=>(trim?a.bridge:a.full).includes(k));
        if(key)hits.push({id,from:a.n,to:a.n,key,trim});
        const cross=b&&topic.keys.find(k=>bridge(a,b,k));
        if(cross)hits.push({id,from:a.n,to:b.n,key:cross});
      }
    }
    return hits;
  }
  function snippet(docs,hit){
    const pages=docs[hit.id].pages;
    const a=pages[hit.from-1],b=pages[hit.to-1];
    const text=hit.from===hit.to?(hit.trim?a.body:a.raw):a.body.slice(-280)+' '+b.body.slice(0,280);
    const query=hit.key,n=norm(text).indexOf(query);
    if(n<0)return {pre:'',mark:'',post:text.slice(0,130)};
    let i=0,offset=0,x=0,y=0;
    for(const c of text){
      const k=norm(c).length;
      if(i<=n&&n<i+k)x=offset;
      if(i+k>=n+query.length){y=offset+c.length;break;}
      i+=k;offset+=c.length;
    }
    const tidy=s=>s.replace(/\s+/g,' ');
    return {pre:(x>44?'…':'')+tidy(text.slice(Math.max(0,x-44),x)),mark:tidy(text.slice(x,y)),post:tidy(text.slice(y,y+66))+(text.length>y+66?'…':'')};
  }
  function compress(pages){
    const sorted=[...new Set(pages)].sort((a,b)=>a-b),ranges=[];
    let i=0;
    while(i<sorted.length) {
      const a=sorted[i];
      while(i+1<sorted.length&&sorted[i+1]===sorted[i]+1)i++;
      ranges.push(a===sorted[i]?String(a):a+'–'+sorted[i]);
      i++;
    }
    return ranges.join('、');
  }
  function collect(hits,excluded=new Set()){
    const grouped=new Map();
    hits.forEach((hit,i)=>{
      if(excluded.has(i))return;
      if(!grouped.has(hit.id))grouped.set(hit.id,[]);
      grouped.get(hit.id).push(hit.from,hit.to);
    });
    return Array.from(grouped,([id,pages])=>({id,pages:compress(pages)}));
  }
  const letter=id=>String.fromCharCode(65+id);
  function describe(groups){
    return groups.map(g=>letter(g.id)+' · '+g.pages).join('　/　');
  }
  const md=s=>s.replace(/[\n\r\t]+/g,' ').replace(/[\\*_[\]<>#`|]/g,'\\$&');
  function markdown(docs,rows){
    return ['# 讲义页签','','按 PDF 物理页码计数，第一页为 1。','',
      ...docs.map((d,i)=>'- '+letter(i)+'　'+md(d.name)+'（'+d.pages.length+' 页）'),
      '','| 知识点 | 文件 · 页码 | 备注 |','|:--|:--|:--|',
      ...rows.map(r=>'| '+md(r.name)+' | '+(describe(collect(r.hits,r.excluded))||(r.hits.length?'已排除':'未找到'))+' | '+md(r.note)+' |'),''].join('\n');
  }
  return {norm,prepare,topics,search,snippet,compress,collect,describe,letter,markdown};
})();
if(typeof module!=='undefined')module.exports=Folio;
