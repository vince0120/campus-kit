'use strict';
// Compare visible words and individual CJK characters. Ignore punctuation,
// spaces, width and case. Punctuation can vary across subtitle editions.
const Dictation=(()=>{
 const tokenize=text=>text.normalize('NFKC').match(/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]|[\p{L}\p{M}\p{N}]+/gu)?.flatMap(s=>s.split(/([\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}])/u).filter(Boolean))||[];
 function compare(typed,answer){
   const a=tokenize(typed),b=tokenize(answer);
   const n=a.length,m=b.length;
   if(!n||!m||n*m>300000||m+n>2000)return null;
   const lower=x=>x.toLowerCase(),A=a.map(lower),B=b.map(lower);
   const dp=Array.from({length:n+1},()=>new Uint16Array(m+1));
   for(let i=1;i<=n;i++)for(let j=1;j<=m;j++){
     dp[i][j]=A[i-1]===B[j-1]?dp[i-1][j-1]+1:Math.max(dp[i-1][j],dp[i][j-1]);
   }
   const steps=[];
   for(let i=n,j=m;i||j;){
     if(i&&j&&A[i-1]===B[j-1]){steps.push(['match',b[--j]]);i--;}
     else if(j&&(!i||dp[i][j-1]>=dp[i-1][j]))steps.push(['add',b[--j]]);
     else steps.push(['remove',a[--i]]);
   }
   return {steps:steps.reverse(),match:dp[n][m],typed:n,target:m};
 }
 return {tokenize,compare};
})();
if(typeof module!=='undefined')module.exports=Dictation;
