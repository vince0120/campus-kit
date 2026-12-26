'use strict';
const Meet = (({addDay,encode,decode,midnight,randomId,time,week,shortDate,DAY})=>{
  const startMin=480, step=30, rows=30, count=rows*7;
  const lengths=[30,60,90,120,150,180];
  const blank=val=>Array(count).fill(!!val);
  const at=(d,r)=>d*rows+r;
  const clock=r=>time(startMin+r*step);
  const span=(r,k)=>clock(r)+'–'+clock(r+k);
  const label=(start,d)=>shortDate(addDay(start,d))+' '+week(addDay(start,d));
  const absolute=(start,d,r)=>midnight(start)+d*DAY+(startMin+r*step)*60000;
  function clean(s,max) {
    if (typeof s!=='string' || !s.trim() || s.length>max || /[\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069]/.test(s)) throw Error('请检查名称和长度');
    return s.trim();
  }
  function room(title,start,length,id=randomId()) {
    if (!/^[0-9a-f]{16}$/.test(id) || !lengths.includes(length) || start<'2000-01-01' || start>'2099-12-24') throw Error('邀约参数无效');
    midnight(start);
    return {title:clean(title,48),start,length,id};
  }
  const invite=r=>'#join='+encode(JSON.stringify([r.title,r.start,r.length,r.id]));
  function join(hash) {
    try {
      if (!hash.startsWith('#join=')) throw Error();
      const a=JSON.parse(decode(hash.slice(6)));
      if (!Array.isArray(a) || a.length!==4 || typeof a[3]!=='string') throw Error();
      return room(...a);
    } catch {throw Error('邀请链接不完整，请向发起人索取新链接');}
  }
  const alphabet='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
  function pack(bits) {
    if (bits.length!==count || bits.some(x=>typeof x!=='boolean')) throw Error('时段数量错误');
    let s='';
    for(let i=0;i<count;i+=6) {
      let n=0;
      for(let j=0;j<6;j++) n=(n<<1)|Number(bits[i+j]);
      s+=alphabet[n];
    }
    return s;
  }
  function unpack(s) {
    if (s.length!==count/6 || !/^[a-zA-Z0-9_-]+$/.test(s)) throw Error('时段数据损坏');
    return Array.from({length:count},(_,i)=>!!(alphabet.indexOf(s[Math.floor(i/6)]) & (32>>(i%6))));
  }
  // Check accidental transcription errors only. Codes are readable, not encrypted or signed.
  function check(s) {
    let n=1;
    for (const c of s) n=(n*31+c.charCodeAt(0))%1000003;
    return n.toString(36).padStart(4,'0');
  }
  function reply(r,member) {
    const s=['CK1',r.id,r.start,encode(clean(member.name,16)),pack(member.bits)].join('.');
    return s+'.'+check(s);
  }
  function readReplies(r,text) {
    if (text.length>50000) throw Error('请分批粘贴回执');
    const all=text.match(/CK1\.[\w.-]+/g)||[];
    if (!all.length || all.length!==(text.match(/CK1\./g)||[]).length) throw Error('请粘贴 CK1. 开头的完整回执');
    const seen=new Set();
    return all.map(raw=>{
      const fields=raw.split('.');
      const [,id,start,n,bits,checksum]=fields;
      if (fields.length!==6 || check(fields.slice(0,5).join('.'))!==checksum) throw Error('回执不完整或已损坏，请重新复制');
      if (id!==r.id || start!==r.start) throw Error('混入了其他邀约的回执，请检查后再导入');
      const name=clean(decode(n),16);
      if (seen.has(name)) throw Error('同一批里有重名回执，请每人保留一份');
      seen.add(name);
      return {name,bits:unpack(bits),required:false};
    });
  }
  function freeFrom(r,events,buffer=0,initial=blank(true)) {
    const bits=initial.slice(), base=midnight(r.start);
    for (const {start,end} of events) {
      const first=(start-buffer*60000-base)/60000;
      const last=(end+buffer*60000-base)/60000;
      for (let d=0;d<7;d++) {
        const offset=d*1440+startMin;
        for (let i=Math.max(0,Math.floor((first-offset)/step)); i<Math.min(rows,Math.ceil((last-offset)/step)); i++) bits[at(d,i)]=false;
      }
    }
    return bits;
  }
  function slots(r,members,now=0) {
    if (!members.length) return [];
    const k=r.length/step, output=[];
    for (let d=0;d<7;d++) for (let i=0;i<=rows-k;i++) {
      const start=absolute(r.start,d,i);
      if (start<now) continue;
      const yes=[],no=[];
      let ok=true;
      for (const m of members) {
        let free=true;
        for(let j=0;j<k;j++) if (!m.bits[at(d,i+j)]) {free=false;break;}
        (free?yes:no).push(m.name);
        if (m.required && !free) ok=false;
      }
      if (ok && yes.length) output.push({d,i,k,yes,no,start,end:start+r.length*60000});
    }
    return output.sort((a,b)=>b.yes.length-a.yes.length || a.start-b.start);
  }
  // Prefer distinct windows when offering a short list, while keeping the best turnout first.
  function shortlist(all,limit=4) {
    const items=[];
    for(const s of all) {
      if (items.some(x=>s.start<x.end && x.start<s.end)) continue;
      items.push(s);
      if (items.length>=limit) break;
    }
    return items;
  }
  function sample(start) {
    const r=room('小组展示彩排',start,90,'0000000000000000');
    const members=['阿岚','小林','许言','可可','江南'].map(name=>({name,bits:blank(),required:false}));
    const ranges=[
      [[0,4,8],[0,16,23],[1,12,20],[2,4,10],[2,22,28],[3,12,16],[4,16,24],[5,6,15],[6,15,25]],
      [[0,2,6],[0,17,21],[1,3,8],[1,13,18],[2,20,27],[3,12,20],[4,18,24],[5,4,12],[6,19,27]],
      [[0,17,23],[1,13,21],[2,6,13],[2,22,26],[3,2,10],[4,6,11],[4,18,22],[5,14,20],[6,4,13]],
      [[0,3,9],[0,16,19],[1,14,20],[2,21,28],[3,3,9],[3,14,22],[4,4,11],[4,16,23],[5,5,12],[6,16,22]],
      [[0,6,10],[0,20,27],[1,12,18],[2,18,26],[3,4,11],[3,14,18],[4,17,23],[5,4,13],[6,14,26]]
    ];
    ranges.forEach((list,n)=>list.forEach(([d,a,b])=>members[n].bits.fill(true,at(d,a),at(d,b))));
    return {r,members};
  }
  return {startMin,step,rows,count,lengths,blank,at,clock,span,label,absolute,room,invite,join,pack,unpack,reply,readReplies,freeFrom,slots,shortlist,sample};
})(typeof module!=='undefined'?require('../shared/common.js'):Kit);
if (typeof module!=='undefined') module.exports=Meet;
