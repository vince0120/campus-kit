'use strict';
const CardPoll=(()=>{
  const {letters,ok}=typeof module==='undefined'?VoteCard:require('./card.js');
  const legal=(id,choice)=>ok(id)&&letters.includes(choice);
  // Never count a repeated card twice. A different reading requires an explicit decision.
  function batch(detections,limit,seen){
    if(!ok(limit))throw Error('Card limit');
    const counts=new Map();
    for(const v of detections){
      if(!legal(v.id,v.choice))throw Error('Invalid vote');
      counts.set(v.id,(counts.get(v.id)||0)+1);
    }
    const out={add:[],same:[],conflict:[],duplicate:[],outside:[]};
    for(const v of detections){
      const {id,choice}=v;
      if(counts.get(id)===0)continue;
      const reason=id>limit?'outside':counts.get(id)>1?'duplicate':!seen.has(id)?'add':seen.get(id)===choice?'same':'conflict';
      out[reason].push(v);counts.set(id,0);
    }
    return out;
  }
  function stable(history,frame){
    const byId=new Map();
    for(const v of frame)byId.set(v.id,byId.has(v.id)?null:v);
    const next=new Map();
    for(const [id,v] of byId)if(v){
      const old=history.get(id);
      next.set(id,{...v,frames:old?.choice===v.choice?old.frames+1:1});
    }
    return next;
  }
  function report(first,last){
    let pairs=0,changed=0;
    const grid=letters.map(()=>[0,0,0,0]),before=[0,0,0,0],after=[0,0,0,0];
    for(const votes of [first,last])for(const [id,choice] of votes)if(!legal(id,choice))throw Error('Invalid vote');
    for(const [id,c] of first)if(last.has(id)){
      const i=letters.indexOf(c),j=letters.indexOf(last.get(id));
      grid[i][j]++;before[i]++;after[j]++;pairs++;if(i!==j)changed++;
    }
    return {pairs,changed,kept:pairs-changed,firstOnly:first.size-pairs,lastOnly:last.size-pairs,before,after,grid};
  }
  // Keep raw answers, user-supplied text and IDs out of the export.
  function csv(r){
    const rows=[['matched','changed','unchanged','first_only','second_only'],
      [r.pairs,r.changed,r.kept,r.firstOnly,r.lastOnly],[],['first_to_second',...letters,'first_total']];
    letters.forEach((x,i)=>rows.push([x,...r.grid[i],r.before[i]]));
    rows.push(['second_total',...r.after,r.pairs]);
    return rows.map(row=>row.join(',')).join('\r\n')+'\r\n';
  }
  function question(a){
    if(!Array.isArray(a)||a.length!==5||a.some((v,i)=>typeof v!=='string'||!v.trim()||v.length>(i?70:240)||/[\u0000-\u0008\u000b-\u001f\u007f\u202a-\u202e\u2066-\u2069]/u.test(v)))throw Error('Invalid question');
    return a.map(v=>v.trim());
  }
  const demo=['ABCACBDBCAC','BBBABCBBBC-B'].map(row=>
    Array.from(row,(choice,i)=>({id:i+1,choice})).filter(v=>v.choice!=='-'));
  return {batch,stable,report,csv,question,demo};
})();
if(typeof module!=='undefined')module.exports=CardPoll;
