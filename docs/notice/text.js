'use strict';
// Cue words are navigation aids. Never infer which deadline is binding.
const NoticeText=(()=>{
 const month=String.raw`\b(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\.?\s+\d{1,2}(?:st|nd|rd|th)?(?:,?\s+\d{4})?\b`;
 const digits=String.raw`\d{4}[-/.年]\d{1,2}[-/.月]\d{1,2}日?|\d{1,2}月\d{1,2}[日号]?|\d{1,2}\/\d{1,2}(?:\/\d{2,4})?|\d{1,2}[:：]\d{2}(?:[:：]\d{2})?(?:\s?[ap]\.?m\.?)?|\d{1,2}\s?[ap]\.?m\.?\b|\d{1,2}点(?:半|\d{1,2}分?)?`;
 const week=String.raw`(?:下|本|这|上)?(?:星期|周|礼拜)[一二三四五六日天\d]|今天|明天|后天|今[早午晚]|明[早午晚]|\b(?:mon(?:day)?|tue(?:sday)?|wed(?:nesday)?|thu(?:rsday)?|fri(?:day)?|sat(?:urday)?|sun(?:day)?)\b`;
 const date='(?:'+[month,digits,week].join('|')+')';
 const when=new RegExp(date,'iu');
 const atoms=new RegExp(date+'|[a-z]+[0-9]*|[0-9]+(?:[.][0-9]+)?(?:%|％)?|[ \\t]+|.','giu');
 const parts=s=>s.match(atoms)||[];
 const tags=[
   ['time',/(?:截止|时间|日期|报名期|提前|延期|推迟|延长|时限|时长|今晚|上午|中午|下午|晚上|原定|学期|开考|[零一二三四五六七八九十]+点|\b(?:by|due|deadline|time|until|rescheduled|extended|before|noon|midnight)\b)/iu],
   ['place',/地点|位置|教室|会场|教学楼|校区|场地|实验楼|机房|报告厅|体育馆|图书馆|会议室|宿舍|[栋室楼厅]|\b(?:room|venue|hall|theat(?:er|re)|campus|building|location|auditorium)\b/iu],
   ['link',/https?:\/\/|⟨[^⟩]+⟩|邮箱|网址|链接|在线表格|网盘|二维码|[\w.+-]{1,64}@[\w-]{1,128}\.[a-z]{2,24}|\b(?:link|url|e-?mail)\b/iu],
   ['file',/附件|文件|压缩包|材料|模板|模版|申请表|报名表|盖章|签名|纸质|电子版|份数|格式|(?:\.|\b)(?:pdf|docx?|xlsx?|pptx?|zip|rar|csv|jpe?g|png)\b|\b(?:attachments?|templates?|files?|copies)\b/iu],
   ['who',/仅限|范围|对象|资格|年级|本科生|研究生|硕士生|博士生|名额|每[组人队]|不得|必须|无需|禁止|不再|取消|要求|限[制额定]|人数|至少|至多|\b(?:eligible|eligibility|requir(?:ed|ements?)|only|must|cancel(?:led|ed)?|mandatory|optional|no longer|prohibited|minimum|maximum|groups? of)\b/iu]
 ];
 function cues(before,after){
   const s=(before+'\n'+after).normalize('NFKC');
   const bare=s.replace(/(?:https?:\/\/|⟨)[^\s⟩]+⟩?/gi,' ');
   const keys=tags.filter(([key,re])=>re.test(key==='link'||key==='file'?s:bare)||key==='time'&&when.test(bare)).map(([k])=>k);
   return keys.length?keys:['else'];
 }
 // The row matcher may group related sentences. A token diff is lossless
 // regardless of the pairing. The old and new strings always reconstruct.
 function spans(a,b,budget={left:280000}){
   if(a===b)return [{a,b,same:true}];
   const l=parts(a),r=parts(b);
   let start=0,stop=0;
   while(start<Math.min(l.length,r.length)&&l[start]===r[start])start++;
   while(stop<Math.min(l.length,r.length)-start&&l[l.length-1-stop]===r[r.length-1-stop])stop++;
   const n=l.length-start-stop,m=r.length-start-stop,k=m+1;
   const out=[];
   function push(x,y,same=false){
     if(!x&&!y)return;
     const last=out.at(-1);
     if(last&&last.same===same){last.a+=x;last.b+=y;}
     else out.push({a:x,b:y,same});
   }
   const equal=s=>push(s,s,true);
   equal(l.slice(0,start).join(''));
   if(!n||!m||n*m>Math.min(280000,budget.left)){
     push(l.slice(start,start+n).join(''),r.slice(start,start+m).join(''));
   }else{
     budget.left-=n*m;
     const best=new Uint32Array((n+1)*k);
     for(let i=n-1;i>=0;i--)for(let j=m-1;j>=0;j--){
       const p=i*k+j;
       best[p]=l[i+start]===r[j+start]?1+best[p+k+1]:Math.max(best[p+k],best[p+1]);
     }
     let i=0,j=0;
     while(i<n||j<m){
       const p=i*k+j;
       if(i<n&&j<m&&l[start+i]===r[start+j]){equal(l[start+i]);i++;j++;}
       else if(j===m||i<n&&best[p+k]>=best[p+1])push(l[start+i++],'');
       else push('',r[start+j++]);
     }
   }
   if(stop)equal(l.slice(-stop).join(''));
   return out;
 }
 return {when,cues,spans,parts};
})();
if(typeof module==='object')module.exports=NoticeText;
