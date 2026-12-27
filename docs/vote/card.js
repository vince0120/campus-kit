'use strict';
// The CK64 grid is purpose-built for this tool. Bit zero is the top left
// interior cell. A fixed black surround and a white quiet zone frame the grid.
const VoteCard=(()=>{
  const words=[
    27621157,12351688,12000529,18664717,9375475,6005182,24695228,16605921,
    16489545,20850020,31725388,6239480,11134663,19307673,10712236,24914530,
    7462973,31955012,8941229,1537451,24021489,5474012,26307997,3695356,
    27767220,3915060,19703685,26978846,12211111,26015923,17780581,30918792,
    25353612,23924978,23503133,16870014,3836774,10215297,6509017,14230575,
    28741895,13259343,6773562,26582593,12423826,2022932,22063958,29450069,
    26464939,31361316,6412213,5205897,28755534,7151979,24681346,20412935,
    14403014,17427371,28469356,5676381,29166809,29220941,17460444,2292674
  ];
  const letters=['A','B','C','D'];
  function ok(id){return Number.isInteger(id)&&id>0&&id<=words.length;}
  function ink(id,x,y){
    return x===0||y===0||x===6||y===6||!!(words[id-1]&(1<<((y-1)*5+x-1)));
  }
  function svg(id,up='A'){
    if(!ok(id)||!letters.includes(up))throw Error('CK64');
    let path='',labels='';
    for(let y=0;y<7;y++)for(let x=0;x<7;x++){
      if(ink(id,x,y))path+='M'+(150+100*x)+' '+(150+100*y)+'h100v100h-100z';
    }
    for(const [i,v] of letters.entries()){
      labels+='<g transform="rotate('+90*i+' 500 500)"><text x="500" y="88" text-anchor="middle" font-family="Arial,sans-serif" font-weight="700" font-size="74">'+v+'</text>'+
        '<text x="62" y="67" font-family="Arial,sans-serif" font-size="42">'+String(id).padStart(2,'0')+'</text></g>';
    }
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 1000" width="1000" height="1000" role="img" aria-label="CK64 '+id+' ↑ '+up+'"><rect width="1000" height="1000" fill="#fff"/><g transform="rotate('+(-90*letters.indexOf(up))+' 500 500)">'+
      '<path d="'+path+'" fill="#000" shape-rendering="crispEdges"/>'+labels+'</g></svg>';
  }
  const variants=[];
  for(let id=1;id<=words.length;id++)for(const [k,choice] of letters.entries())for(const mirror of [false,true]){
    let bits=0;
    for(let y=0;y<5;y++)for(let x=0;x<5;x++){
      let c=x,r=y;
      for(let j=0;j<k;j++)[c,r]=[4-r,c]; // map a view coordinate to the printed grid
      if(ink(id,c+1,r+1))bits|=1<<(5*y+(mirror?4-x:x));
    }
    variants.push({id,choice,mirror,bits});
  }
  function match(bits){
    for(const v of variants){
      const d=bits^v.bits;
      if((d&(d-1))===0)return {id:v.id,choice:v.choice,mirror:v.mirror,errors:d?1:0};
    }
    return null;
  }
  return {ok,words,letters,svg,ink,variants,match};
})();
if(typeof module!=='undefined')module.exports=VoteCard;
