'use strict';
// Rebuild the tiny geometric marker set used for paper polling.
// Perceptual distance covers four rotations AND reflected camera frames.
const N=5;
let state=12272026;
const sample=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state>>>7;};
function count(n){
 let sum=0;
 while(n){n&=n-1;sum++;}
 return sum;
}
function render(bits,k,mirror){
 let word=0;
 for(let y=0;y<N;y++)for(let x=0;x<N;x++){
   if(!(bits&(1<<(N*y+x))))continue;
   let c=x,r=y;
   for(let i=0;i<k;i++)[c,r]=[N-1-r,c];
   if(mirror)c=N-1-c;
   word|=1<<(N*r+c);
 }
 return word;
}
function usable(bits){
 const n=count(bits);
 if(n!==12&&n!==14)return false;
 for(let i=0;i<5;i++){
   const line=count((bits>>>(5*i))&31);
   const col=count((bits>>>i)&0x108421);
   if(line<1||line>=5||col<1||col>=5)return false;
 }
 return true;
}
const chosen=[],variants=[];
for(let i=0;i<8000000&&chosen.length<64;i++){
 const bits=sample();
 if(!usable(bits)||variants.some(word=>count(bits^word)<8))continue;
 const options=Array.from({length:8},(_,k)=>render(bits,k%4,k>=4));
 if(options.slice(1).some(word=>count(bits^word)<8))continue;
 variants.push(...options);chosen.push(bits);
}
if(chosen.length!==64)throw Error('Insufficient distinct cards');
for(let i=0;i<chosen.length;i+=8)console.log('    '+chosen.slice(i,i+8).join(',')+',');
